import json
import uuid

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from app.database import get_connection
from app.schemas.quiz import (
    QuizGenerateRequest,
    QuizResponse,
    QuizQuestionResponse,
)
from app.services.quiz_service import generate_quiz_questions


router = APIRouter(prefix="/quizzes", tags=["Quizzes"])


def get_current_timestamp():
    return datetime.now(timezone.utc).isoformat()


# --------------------------------
# Generate and Save Quiz
# --------------------------------

@router.post("/generate/{subject_id}", response_model=QuizResponse)
def generate_quiz(
    subject_id: str,
    request: QuizGenerateRequest
):
    connection = get_connection()

    try:
        # Check whether subject exists
        subject = connection.execute(
            "SELECT * FROM subjects WHERE id = ?",
            (subject_id,)
        ).fetchone()

        if not subject:
            raise HTTPException(
                status_code=404,
                detail="Subject not found."
            )

        # Retrieve documents assigned to this subject
        documents = connection.execute(
            """
            SELECT filename, extracted_text, analysis_json
            FROM documents
            WHERE subject_id = ?
            """,
            (subject_id,)
        ).fetchall()

        if not documents:
            raise HTTPException(
                status_code=400,
                detail="No documents are assigned to this subject."
            )

        # Build topic-specific context
        context_parts = []

        for document in documents:
            extracted_text = document["extracted_text"] or ""

            analysis_json = document["analysis_json"]

            if analysis_json:
                analysis = json.loads(analysis_json)

                for topic in analysis.get("topics", []):
                    if (
                        topic.get("name", "").casefold()
                        == request.topic_name.casefold()
                    ):
                        context_parts.append(
                            f"Topic: {topic.get('name', '')}\n"
                            f"Summary: {topic.get('summary', '')}\n"
                            f"Key points: "
                            f"{', '.join(topic.get('key_points', []))}\n"
                            f"Subtopics: "
                            f"{', '.join(topic.get('subtopics', []))}"
                        )

            # Include extracted document content as source material
            if extracted_text.strip():
                context_parts.append(extracted_text[:20000])

        context_text = "\n\n".join(context_parts)

        if not context_text.strip():
            raise HTTPException(
                status_code=400,
                detail="No usable study material found."
            )

        # Generate questions using Gemini
        try:
            generated_questions = generate_quiz_questions(
                topic_name=request.topic_name,
                context_text=context_text,
                question_count=request.question_count,
                difficulty=request.difficulty
            )
        except ValueError as exc:
            raise HTTPException(
                status_code=400,
                detail=str(exc)
            ) from exc
        except Exception as exc:
            raise HTTPException(
                status_code=502,
                detail="Quiz generation failed. Please try again."
            ) from exc

        # Create quiz
        quiz_id = str(uuid.uuid4())
        created_at = get_current_timestamp()

        title = f"{request.topic_name} Quiz"

        connection.execute(
            """
            INSERT INTO quizzes (
                id,
                subject_id,
                title,
                topic_name,
                question_count,
                created_at
            )
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                quiz_id,
                subject_id,
                title,
                request.topic_name,
                len(generated_questions),
                created_at
            )
        )

        # Save questions
        response_questions = []

        for question in generated_questions:
            question_id = str(uuid.uuid4())

            connection.execute(
                """
                INSERT INTO quiz_questions (
                    id,
                    quiz_id,
                    question_text,
                    options_json,
                    correct_answer,
                    explanation,
                    difficulty
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    question_id,
                    quiz_id,
                    question["question_text"],
                    json.dumps(question["options"]),
                    question["correct_answer"],
                    question["explanation"],
                    question["difficulty"]
                )
            )

            response_questions.append(
                QuizQuestionResponse(
                    id=question_id,
                    question_text=question["question_text"],
                    options=question["options"],
                    difficulty=question["difficulty"]
                )
            )

        connection.commit()

        return QuizResponse(
            id=quiz_id,
            subject_id=subject_id,
            title=title,
            topic_name=request.topic_name,
            question_count=len(response_questions),
            created_at=created_at,
            questions=response_questions
        )

    except HTTPException:
        connection.rollback()
        raise

    except Exception:
        connection.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to generate and save quiz."
        )

    finally:
        connection.close()


# --------------------------------
# Get All Quizzes
# --------------------------------

@router.get("/")
def get_all_quizzes(subject_id: str | None = None):
    connection = get_connection()

    try:
        if subject_id:
            quizzes = connection.execute(
                """
                SELECT * FROM quizzes
                WHERE subject_id = ?
                ORDER BY created_at DESC
                """,
                (subject_id,)
            ).fetchall()
        else:
            quizzes = connection.execute(
                """
                SELECT * FROM quizzes
                ORDER BY created_at DESC
                """
            ).fetchall()

        return [dict(quiz) for quiz in quizzes]

    finally:
        connection.close()


# --------------------------------
# Get One Quiz with Questions
# --------------------------------

@router.get("/{quiz_id}", response_model=QuizResponse)
def get_quiz(quiz_id: str):
    connection = get_connection()

    try:
        quiz = connection.execute(
            "SELECT * FROM quizzes WHERE id = ?",
            (quiz_id,)
        ).fetchone()

        if not quiz:
            raise HTTPException(
                status_code=404,
                detail="Quiz not found."
            )

        questions = connection.execute(
            """
            SELECT id, question_text, options_json, difficulty
            FROM quiz_questions
            WHERE quiz_id = ?
            """,
            (quiz_id,)
        ).fetchall()

        question_responses = [
            QuizQuestionResponse(
                id=question["id"],
                question_text=question["question_text"],
                options=json.loads(question["options_json"]),
                difficulty=question["difficulty"]
            )
            for question in questions
        ]

        return QuizResponse(
            id=quiz["id"],
            subject_id=quiz["subject_id"],
            title=quiz["title"],
            topic_name=quiz["topic_name"],
            question_count=quiz["question_count"],
            created_at=quiz["created_at"],
            questions=question_responses
        )

    finally:
        connection.close()
