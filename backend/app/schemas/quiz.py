from typing import Literal
from pydantic import BaseModel, Field


# -----------------------------
# Quiz Generation
# -----------------------------

class QuizGenerateRequest(BaseModel):
    topic_name: str = Field(min_length=2, max_length=200)
    question_count: int = Field(default=5, ge=1, le=20)
    difficulty: Literal["easy", "medium", "hard"] = "medium"


# -----------------------------
# Quiz Question Schemas
# -----------------------------

class QuizQuestionCreate(BaseModel):
    question_text: str
    options: list[str] = Field(min_length=4, max_length=4)
    correct_answer: Literal["A", "B", "C", "D"]
    explanation: str
    difficulty: Literal["easy", "medium", "hard"] = "medium"


class QuizQuestionResponse(BaseModel):
    id: str
    question_text: str
    options: list[str]
    difficulty: Literal["easy", "medium", "hard"]


# -----------------------------
# Quiz Schemas
# -----------------------------

class QuizCreate(BaseModel):
    subject_id: str
    title: str
    topic_name: str
    question_count: int


class QuizResponse(BaseModel):
    id: str
    subject_id: str
    title: str
    topic_name: str | None = None
    question_count: int
    created_at: str
    questions: list[QuizQuestionResponse] = Field(default_factory=list)


# -----------------------------
# Quiz Submission
# -----------------------------

class QuizAnswer(BaseModel):
    question_id: str
    selected_answer: Literal["A", "B", "C", "D"]


class QuizSubmitRequest(BaseModel):
    answers: list[QuizAnswer]


# -----------------------------
# Quiz Evaluation
# -----------------------------

class QuestionResult(BaseModel):
    question_id: str
    question_text: str
    options: list[str]
    selected_answer: str | None
    correct_answer: str
    is_correct: bool
    explanation: str


class QuizAttemptResponse(BaseModel):
    attempt_id: str
    quiz_id: str
    score: int
    total_questions: int
    percentage: float
    results: list[QuestionResult]
    completed_at: str


# -----------------------------
# Quiz Attempt History
# -----------------------------

class QuizAttemptSummary(BaseModel):
    id: str
    quiz_id: str
    score: int
    total_questions: int
    started_at: str
    completed_at: str | None = None


class QuizAttemptStartedResponse(BaseModel):
    id: str
    quiz_id: str
    score: int
    total_questions: int
    started_at: str
    completed_at: str | None = None
