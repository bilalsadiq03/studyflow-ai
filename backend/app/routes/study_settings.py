from datetime import datetime

from fastapi import APIRouter

from app.database import get_connection
from app.schemas.study import (
    StudySettingsUpdate,
    StudySettingsResponse,
)

router = APIRouter(
    prefix="/study-settings",
    tags=["Study Settings"],
)


@router.get("/", response_model=StudySettingsResponse)
def get_study_settings():
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM study_settings WHERE id = 1"
        ).fetchone()

        if row is None:
            updated_at = datetime.utcnow().isoformat()

            connection.execute(
                """
                INSERT INTO study_settings (
                    id, daily_study_hours, updated_at
                )
                VALUES (1, 3, ?)
                """,
                (updated_at,),
            )

            return StudySettingsResponse(
                daily_study_hours=3,
                updated_at=updated_at,
            )

    return StudySettingsResponse(
        daily_study_hours=row["daily_study_hours"],
        updated_at=row["updated_at"],
    )


@router.put("/", response_model=StudySettingsResponse)
def update_study_settings(settings: StudySettingsUpdate):
    updated_at = datetime.utcnow().isoformat()

    with get_connection() as connection:
        connection.execute(
            """
            INSERT INTO study_settings (
                id, daily_study_hours, updated_at
            )
            VALUES (1, ?, ?)
            ON CONFLICT(id)
            DO UPDATE SET
                daily_study_hours = excluded.daily_study_hours,
                updated_at = excluded.updated_at
            """,
            (settings.daily_study_hours, updated_at),
        )

        row = connection.execute(
            "SELECT * FROM study_settings WHERE id = 1"
        ).fetchone()

    return StudySettingsResponse(
        daily_study_hours=row["daily_study_hours"],
        updated_at=row["updated_at"],
    )
