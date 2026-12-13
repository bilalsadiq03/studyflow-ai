
import uuid
from datetime import datetime, date

from fastapi import APIRouter, HTTPException, status

from app.database import get_connection
from app.schemas.study import (
    StudyTaskCreate,
    StudyTaskResponse,
    StudyTaskStatusUpdate,
)

router = APIRouter(prefix="/study-tasks", tags=["Study Tasks"])


def row_to_task(row):
    return StudyTaskResponse(
        id=row["id"],
        subject_id=row["subject_id"],
        topic_name=row["topic_name"],
        priority=row["priority"],
        difficulty=row["difficulty"],
        scheduled_date=date.fromisoformat(row["scheduled_date"]),
        duration_minutes=row["duration_minutes"],
        is_completed=bool(row["is_completed"]),
        created_at=row["created_at"],
    )


@router.post("/", response_model=StudyTaskResponse, status_code=status.HTTP_201_CREATED)
def create_study_task(task: StudyTaskCreate):
    task_id = str(uuid.uuid4())
    created_at = datetime.utcnow().isoformat()

    with get_connection() as connection:
        subject = connection.execute(
            "SELECT id FROM subjects WHERE id = ?",
            (task.subject_id,),
        ).fetchone()

        if not subject:
            raise HTTPException(
                status_code=404,
                detail="Subject not found",
            )

        connection.execute(
            """
            INSERT INTO study_tasks (
                id, subject_id, topic_name, priority,
                difficulty, scheduled_date, duration_minutes,
                is_completed, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                task_id,
                task.subject_id,
                task.topic_name,
                task.priority,
                task.difficulty,
                task.scheduled_date.isoformat(),
                task.duration_minutes,
                0,
                created_at,
            ),
        )

        row = connection.execute(
            "SELECT * FROM study_tasks WHERE id = ?",
            (task_id,),
        ).fetchone()

    return row_to_task(row)


@router.get("/", response_model=list[StudyTaskResponse])
def get_study_tasks(subject_id: str | None = None):
    with get_connection() as connection:
        if subject_id:
            rows = connection.execute(
                """
                SELECT * FROM study_tasks
                WHERE subject_id = ?
                ORDER BY scheduled_date ASC
                """,
                (subject_id,),
            ).fetchall()
        else:
            rows = connection.execute(
                """
                SELECT * FROM study_tasks
                ORDER BY scheduled_date ASC
                """
            ).fetchall()

    return [row_to_task(row) for row in rows]


@router.patch("/{task_id}/status", response_model=StudyTaskResponse)
def update_task_status(
    task_id: str,
    update: StudyTaskStatusUpdate,
):
    with get_connection() as connection:
        cursor = connection.execute(
            """
            UPDATE study_tasks
            SET is_completed = ?
            WHERE id = ?
            """,
            (int(update.is_completed), task_id),
        )

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Study task not found",
            )

        row = connection.execute(
            "SELECT * FROM study_tasks WHERE id = ?",
            (task_id,),
        ).fetchone()

    return row_to_task(row)


@router.delete("/{task_id}")
def delete_study_task(task_id: str):
    with get_connection() as connection:
        cursor = connection.execute(
            "DELETE FROM study_tasks WHERE id = ?",
            (task_id,),
        )

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Study task not found",
            )

    return {"message": "Study task deleted successfully"}
