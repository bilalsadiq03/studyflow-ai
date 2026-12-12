from typing import Literal

from pydantic import BaseModel, Field


class TopicAnalysis(BaseModel):
    name: str
    subtopics: list[str] = Field(default_factory=list)
    summary: str
    key_points: list[str] = Field(default_factory=list)
    importance: Literal["high", "medium", "low"]


class DocumentAnalysis(BaseModel):
    subject: str
    topics: list[TopicAnalysis] = Field(default_factory=list)
