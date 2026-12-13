import uuid
from datetime import datetime, date

from fastapi import APIRouter, HTTPException, status

from app.database import get_connection
from app.schemas.study import SubjectCreate, SubjectResponse

router = APIRouter(prefix="/subjects", tags=["Subjects"])


@router.post("/", response_model=SubjectResponse, status_code=status.HTTP_201_CREATED)
def create_subject(subject: SubjectCreate):
    subject_id = str(uuid.uuid4())
    created_at = datetime.utcnow().isoformat()

    with get_connection() as connection:
        connection.execute(
            """
            INSERT INTO subjects (
                id, name, exam_date, description, created_at
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                subject_id,
                subject.name,
                subject.exam_date.isoformat(),
                subject.description,
                created_at,
            ),
        )

    return SubjectResponse(
        id=subject_id,
        name=subject.name,
        exam_date=subject.exam_date,
        description=subject.description,
        created_at=created_at,
    )


@router.get("/", response_model=list[SubjectResponse])
def get_subjects():
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT * FROM subjects ORDER BY exam_date ASC"
        ).fetchall()

    return [
        SubjectResponse(
            id=row["id"],
            name=row["name"],
            exam_date=date.fromisoformat(row["exam_date"]),
            description=row["description"],
            created_at=row["created_at"],
        )
        for row in rows
    ]


@router.get("/{subject_id}", response_model=SubjectResponse)
def get_subject(subject_id: str):
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM subjects WHERE id = ?",
            (subject_id,),
        ).fetchone()

    if not row:
        raise HTTPException(
            status_code=404,
            detail="Subject not found",
        )

    return SubjectResponse(
        id=row["id"],
        name=row["name"],
        exam_date=date.fromisoformat(row["exam_date"]),
        description=row["description"],
        created_at=row["created_at"],
    )


@router.delete("/{subject_id}")
def delete_subject(subject_id: str):
    with get_connection() as connection:
        cursor = connection.execute(
            "DELETE FROM subjects WHERE id = ?",
            (subject_id,),
        )

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Subject not found",
            )

    return {"message": "Subject deleted successfully"}
