from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, field_validator


# Subject schemas

class SubjectCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    exam_date: date
    description: str | None = None


class SubjectResponse(BaseModel):
    id: str
    name: str
    exam_date: date
    description: str | None = None
    created_at: str


# Study task schemas

class StudyTaskCreate(BaseModel):
    subject_id: str
    topic_name: str = Field(min_length=2, max_length=200)
    priority: Literal["high", "medium", "low"] = "medium"
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    scheduled_date: date
    duration_minutes: int = Field(gt=0, le=600)


class StudyTaskResponse(BaseModel):
    id: str
    subject_id: str
    topic_name: str
    priority: Literal["high", "medium", "low"]
    difficulty: Literal["easy", "medium", "hard"]
    scheduled_date: date
    duration_minutes: int
    is_completed: bool
    created_at: str


class StudyTaskStatusUpdate(BaseModel):
    is_completed: bool


# Study settings schemas

class StudySettingsUpdate(BaseModel):
    daily_study_hours: float = Field(gt=0, le=24)


class StudySettingsResponse(BaseModel):
    daily_study_hours: float
    updated_at: str
