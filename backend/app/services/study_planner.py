
import json
import uuid
from datetime import date, datetime, timedelta

from fastapi import HTTPException

from app.database import get_connection


# Default study duration based on AI-assigned importance.
TOPIC_DURATIONS = {
    "high": 90,
    "medium": 60,
    "low": 45,
}

PRIORITY_ORDER = {
    "high": 0,
    "medium": 1,
    "low": 2,
}


def generate_study_plan(subject_id: str):
    today = date.today()

    with get_connection() as connection:
        # 1. Verify subject and exam date
        subject = connection.execute(
            "SELECT * FROM subjects WHERE id = ?",
            (subject_id,),
        ).fetchone()

        if not subject:
            raise HTTPException(
                status_code=404,
                detail="Subject not found",
            )

        exam_date = date.fromisoformat(subject["exam_date"])

        if exam_date <= today:
            raise HTTPException(
                status_code=400,
                detail="Exam date must be in the future",
            )

        # 2. Get daily study hours
        settings = connection.execute(
            "SELECT daily_study_hours FROM study_settings WHERE id = 1"
        ).fetchone()

        daily_minutes = int(
            (settings["daily_study_hours"] if settings else 3) * 60
        )

        # 3. Get analyzed documents assigned to this subject
        documents = connection.execute(
            """
            SELECT id, analysis_json
            FROM documents
            WHERE subject_id = ?
            AND analysis_json IS NOT NULL
            """,
            (subject_id,),
        ).fetchall()

        if not documents:
            raise HTTPException(
                status_code=400,
                detail="No analyzed documents found for this subject",
            )

        # 4. Extract topics and remove duplicates
        topics_by_name = {}

        for document in documents:
            try:
                analysis = json.loads(document["analysis_json"])
            except json.JSONDecodeError:
                raise HTTPException(
                    status_code=422,
                    detail=f"Invalid saved analysis in document {document['id']}",
                )

            for topic in analysis.get("topics", []):
                name = topic.get("name", "").strip()

                if not name:
                    continue

                importance = topic.get("importance", "medium").lower()

                if importance not in TOPIC_DURATIONS:
                    importance = "medium"

                normalized_name = name.casefold()

                if normalized_name not in topics_by_name:
                    topics_by_name[normalized_name] = {
                        "name": name,
                        "priority": importance,
                    }
                else:
                    # Keep the highest importance if a topic
                    # appears in multiple documents.
                    existing = topics_by_name[normalized_name]

                    if PRIORITY_ORDER[importance] < PRIORITY_ORDER[
                        existing["priority"]
                    ]:
                        existing["priority"] = importance

        if not topics_by_name:
            raise HTTPException(
                status_code=400,
                detail="No topics found in the analyzed documents",
            )

        # 5. Remove topics already scheduled for this subject
        existing_tasks = connection.execute(
            """
            SELECT topic_name
            FROM study_tasks
            WHERE subject_id = ?
            """,
            (subject_id,),
        ).fetchall()

        existing_names = {
            row["topic_name"].strip().casefold()
            for row in existing_tasks
        }

        new_topics = [
            topic
            for key, topic in topics_by_name.items()
            if key not in existing_names
        ]

        if not new_topics:
            return {
                "message": "All analyzed topics are already scheduled",
                "subject": subject["name"],
                "created_tasks": [],
                "unscheduled_topics": [],
            }

        # 6. Prioritize topics
        new_topics.sort(
            key=lambda topic: PRIORITY_ORDER[topic["priority"]]
        )

        # 7. Distribute topics across available days
        available_minutes = {}
        current_day = today

        while current_day < exam_date:
            available_minutes[current_day] = daily_minutes
            current_day += timedelta(days=1)

        created_tasks = []
        unscheduled_topics = []

        for topic in new_topics:
            priority = topic["priority"]

            # Never schedule more minutes than the daily limit.
            duration = min(
                TOPIC_DURATIONS[priority],
                daily_minutes,
            )

            scheduled = False

            for scheduled_day in available_minutes:
                if available_minutes[scheduled_day] >= duration:
                    task_id = str(uuid.uuid4())
                    created_at = datetime.utcnow().isoformat()

                    connection.execute(
                        """
                        INSERT INTO study_tasks (
                            id, subject_id, topic_name,
                            priority, difficulty,
                            scheduled_date, duration_minutes,
                            is_completed, created_at
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            task_id,
                            subject_id,
                            topic["name"],
                            priority,
                            "medium",
                            scheduled_day.isoformat(),
                            duration,
                            0,
                            created_at,
                        ),
                    )

                    available_minutes[scheduled_day] -= duration

                    created_tasks.append({
                        "id": task_id,
                        "topic_name": topic["name"],
                        "priority": priority,
                        "scheduled_date": scheduled_day.isoformat(),
                        "duration_minutes": duration,
                    })

                    scheduled = True
                    break

            if not scheduled:
                unscheduled_topics.append(topic["name"])

    return {
        "message": "Study plan generated successfully",
        "subject": subject["name"],
        "exam_date": exam_date.isoformat(),
        "daily_available_minutes": daily_minutes,
        "created_tasks": created_tasks,
        "unscheduled_topics": unscheduled_topics,
        "total_created": len(created_tasks),
    }
