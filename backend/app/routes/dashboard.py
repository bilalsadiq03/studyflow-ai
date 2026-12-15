from datetime import date

from fastapi import APIRouter, HTTPException

from app.database import get_connection

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/")
def get_dashboard():
    connection = get_connection()

    try:
        cursor = connection.cursor()
        today = date.today().isoformat()

        # 1. Overall statistics
        total_documents = cursor.execute(
            "SELECT COUNT(*) FROM documents"
        ).fetchone()[0]

        total_subjects = cursor.execute(
            "SELECT COUNT(*) FROM subjects"
        ).fetchone()[0]

        total_quizzes = cursor.execute(
            "SELECT COUNT(*) FROM quizzes"
        ).fetchone()[0]

        task_stats = cursor.execute(
            """
            SELECT
                COUNT(*) AS total_tasks,
                SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END)
                    AS completed_tasks
            FROM study_tasks
            """
        ).fetchone()

        total_tasks = task_stats["total_tasks"] or 0
        completed_tasks = task_stats["completed_tasks"] or 0

        completion_percentage = (
            round((completed_tasks / total_tasks) * 100, 2)
            if total_tasks > 0
            else 0
        )

        # 2. Today's study tasks
        today_rows = cursor.execute(
            """
            SELECT
                id,
                subject_id,
                topic_name,
                priority,
                difficulty,
                scheduled_date,
                duration_minutes,
                is_completed
            FROM study_tasks
            WHERE scheduled_date = ?
            ORDER BY is_completed ASC, priority ASC
            """,
            (today,),
        ).fetchall()

        today_tasks = [
            {
                **dict(row),
                "is_completed": bool(row["is_completed"]),
            }
            for row in today_rows
        ]

        # 3. Upcoming exams
        exam_rows = cursor.execute(
            """
            SELECT
                id,
                name,
                exam_date,
                description
            FROM subjects
            WHERE exam_date >= ?
            ORDER BY exam_date ASC
            LIMIT 5
            """,
            (today,),
        ).fetchall()

        upcoming_exams = []

        for row in exam_rows:
            exam = dict(row)
            exam_date = date.fromisoformat(exam["exam_date"])

            exam["days_remaining"] = (exam_date - date.today()).days

            upcoming_exams.append(exam)

        # 4. Subject-wise preparation progress
        subject_rows = cursor.execute(
            """
            SELECT
                s.id,
                s.name,
                s.exam_date,
                COUNT(st.id) AS total_tasks,
                COALESCE(
                    SUM(
                        CASE WHEN st.is_completed = 1 THEN 1 ELSE 0 END
                    ), 0
                ) AS completed_tasks
            FROM subjects s
            LEFT JOIN study_tasks st ON s.id = st.subject_id
            GROUP BY s.id, s.name, s.exam_date
            ORDER BY s.exam_date ASC
            """
        ).fetchall()

        subject_progress = []

        for row in subject_rows:
            subject = dict(row)

            total = subject["total_tasks"]
            completed = subject["completed_tasks"]

            subject["pending_tasks"] = total - completed
            subject["completion_percentage"] = (
                round((completed / total) * 100, 2)
                if total > 0
                else 0
            )

            subject_progress.append(subject)

        # 5. Recently uploaded documents
        document_rows = cursor.execute(
            """
            SELECT
                id,
                filename,
                file_size,
                page_count,
                subject_id,
                created_at
            FROM documents
            ORDER BY created_at DESC
            LIMIT 5
            """
        ).fetchall()

        recent_documents = [
            dict(row) for row in document_rows
        ]

        # 6. Recent quiz attempts
        attempt_rows = cursor.execute(
            """
            SELECT
                qa.id,
                qa.quiz_id,
                qa.score,
                qa.total_questions,
                qa.started_at,
                qa.completed_at,
                q.title AS quiz_title,
                q.topic_name,
                s.name AS subject_name
            FROM quiz_attempts qa
            JOIN quizzes q ON qa.quiz_id = q.id
            JOIN subjects s ON q.subject_id = s.id
            WHERE qa.completed_at IS NOT NULL
            ORDER BY qa.completed_at DESC
            LIMIT 5
            """
        ).fetchall()

        recent_quiz_attempts = []

        for row in attempt_rows:
            attempt = dict(row)

            attempt["percentage"] = (
                round(
                    (attempt["score"] / attempt["total_questions"]) * 100,
                    2,
                )
                if attempt["total_questions"] > 0
                else 0
            )

            recent_quiz_attempts.append(attempt)

        return {
            "stats": {
                "total_documents": total_documents,
                "total_subjects": total_subjects,
                "total_quizzes": total_quizzes,
                "completed_tasks": completed_tasks,
                "total_tasks": total_tasks,
                "completion_percentage": completion_percentage,
            },
            "subject_progress": subject_progress,
            "today_tasks": today_tasks,
            "upcoming_exams": upcoming_exams,
            "recent_documents": recent_documents,
            "recent_quiz_attempts": recent_quiz_attempts,
        }

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to load dashboard data: {str(error)}",
        )

    finally:
        connection.close()