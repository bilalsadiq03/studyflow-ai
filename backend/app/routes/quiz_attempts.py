import json
import uuid

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from app.database import get_connection
from app.schemas.quiz import (
    QuizSubmitRequest,
    QuizAttemptResponse,
    QuizAttemptSummary,
    QuizAttemptStartedResponse,
    QuestionResult, QuizAnswer,
)


router = APIRouter(
    prefix="/quiz-attempts",
    tags=["Quiz Attempts"]
)


def get_current_timestamp():
    return datetime.now(timezone.utc).isoformat()


# --------------------------------
# Start Quiz Attempt
# --------------------------------

@router.post(
    "/{quiz_id}/start",
    response_model=QuizAttemptStartedResponse
)
def start_quiz_attempt(quiz_id: str):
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
            SELECT id FROM quiz_questions
            WHERE quiz_id = ?
            """,
            (quiz_id,)
        ).fetchall()

        if not questions:
            raise HTTPException(
                status_code=400,
                detail="This quiz has no questions."
            )

        attempt_id = str(uuid.uuid4())
        started_at = get_current_timestamp()

        connection.execute(
            """
            INSERT INTO quiz_attempts (
                id,
                quiz_id,
                score,
                total_questions,
                started_at,
                completed_at
            )
            VALUES (?, ?, ?, ?, ?, NULL)
            """,
            (
                attempt_id,
                quiz_id,
                0,
                len(questions),
                started_at
            )
        )

        connection.commit()

        return QuizAttemptStartedResponse(
            id=attempt_id,
            quiz_id=quiz_id,
            score=0,
            total_questions=len(questions),
            started_at=started_at,
            completed_at=None
        )

    except HTTPException:
        connection.rollback()
        raise

    except Exception as exc:
        connection.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to start quiz attempt."
        ) from exc

    finally:
        connection.close()


# --------------------------------
# Submit and Evaluate Quiz
# --------------------------------

@router.post(
    "/{attempt_id}/submit",
    response_model=QuizAttemptResponse
)
def submit_quiz_attempt(
    attempt_id: str,
    request: QuizSubmitRequest
):
    connection = get_connection()

    try:
        attempt = connection.execute(
            """
            SELECT * FROM quiz_attempts
            WHERE id = ?
            """,
            (attempt_id,)
        ).fetchone()

        if not attempt:
            raise HTTPException(
                status_code=404,
                detail="Quiz attempt not found."
            )

        if attempt["completed_at"] is not None:
            raise HTTPException(
                status_code=409,
                detail="This quiz attempt has already been submitted."
            )

        questions = connection.execute(
            """
            SELECT *
            FROM quiz_questions
            WHERE quiz_id = ?
            ORDER BY rowid
            """,
            (attempt["quiz_id"],)
        ).fetchall()

        if not questions:
            raise HTTPException(
                status_code=400,
                detail="No questions found for this quiz."
            )

        # Check for duplicate question IDs
        submitted_ids = [
            answer.question_id
            for answer in request.answers
        ]

        if len(submitted_ids) != len(set(submitted_ids)):
            raise HTTPException(
                status_code=400,
                detail="Duplicate question IDs are not allowed."
            )

        valid_question_ids = {
            question["id"] for question in questions
        }

        # Prevent answers from other quizzes
        if not set(submitted_ids).issubset(valid_question_ids):
            raise HTTPException(
                status_code=400,
                detail="One or more question IDs do not belong to this quiz."
            )

        answer_map = {
            answer.question_id: answer.selected_answer
            for answer in request.answers
        }

        score = 0
        results = []

        # Evaluate every question.
        # Unanswered questions are counted as incorrect.
        for question in questions:
            question_id = question["id"]

            selected_answer = answer_map.get(question_id)
            correct_answer = question["correct_answer"]

            is_correct = selected_answer == correct_answer

            if is_correct:
                score += 1

            
            connection.execute(
                """
                INSERT INTO quiz_responses (
                    id,
                    attempt_id,
                    question_id,
                    selected_answer,
                    is_correct
                )
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(attempt_id, question_id)
                DO UPDATE SET
                    selected_answer = excluded.selected_answer,
                    is_correct = excluded.is_correct
                """,
                (
                    str(uuid.uuid4()),
                    attempt_id,
                    question_id,
                    selected_answer,
                    int(is_correct)
                )
            )


            results.append(
                QuestionResult(
                    question_id=question_id,
                    question_text=question["question_text"],
                    options=json.loads(question["options_json"]),
                    selected_answer=selected_answer,
                    correct_answer=correct_answer,
                    is_correct=is_correct,
                    explanation=question["explanation"]
                )
            )

        total_questions = len(questions)
        percentage = round(
            (score / total_questions) * 100, 2
        )

        completed_at = get_current_timestamp()

        connection.execute(
            """
            UPDATE quiz_attempts
            SET score = ?, completed_at = ?
            WHERE id = ?
            """,
            (score, completed_at, attempt_id)
        )

        connection.commit()

        return QuizAttemptResponse(
            attempt_id=attempt_id,
            quiz_id=attempt["quiz_id"],
            score=score,
            total_questions=total_questions,
            percentage=percentage,
            results=results,
            completed_at=completed_at
        )

    except HTTPException:
        connection.rollback()
        raise

    except Exception as exc:
        connection.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to submit quiz attempt."
        ) from exc

    finally:
        connection.close()


# --------------------------------
# Get Quiz Attempt History
# --------------------------------

@router.get(
    "/quiz/{quiz_id}",
    response_model=list[QuizAttemptSummary]
)
def get_quiz_attempt_history(quiz_id: str):
    connection = get_connection()

    try:
        quiz = connection.execute(
            "SELECT id FROM quizzes WHERE id = ?",
            (quiz_id,)
        ).fetchone()

        if not quiz:
            raise HTTPException(
                status_code=404,
                detail="Quiz not found."
            )

        attempts = connection.execute(
            """
            SELECT *
            FROM quiz_attempts
            WHERE quiz_id = ?
            ORDER BY started_at DESC
            """,
            (quiz_id,)
        ).fetchall()

        return [
            QuizAttemptSummary(**dict(attempt))
            for attempt in attempts
        ]

    finally:
        connection.close()



# --------------------------------
# Retrieve Completed Quiz Result
# --------------------------------

@router.get(
    "/{attempt_id}/result",
    response_model=QuizAttemptResponse
)
def get_quiz_attempt_result(attempt_id: str):
    connection = get_connection()

    try:
        attempt = connection.execute(
            """
            SELECT *
            FROM quiz_attempts
            WHERE id = ?
            """,
            (attempt_id,)
        ).fetchone()

        if not attempt:
            raise HTTPException(
                status_code=404,
                detail="Quiz attempt not found."
            )

        if attempt["completed_at"] is None:
            raise HTTPException(
                status_code=400,
                detail="This quiz attempt has not been completed."
            )

        responses = connection.execute(
            """
            SELECT
                q.id AS question_id,
                q.question_text,
                q.options_json,
                q.correct_answer,
                q.explanation,
                r.selected_answer,
                r.is_correct
            FROM quiz_responses r
            JOIN quiz_questions q
                ON r.question_id = q.id
            WHERE r.attempt_id = ?
            ORDER BY q.rowid
            """,
            (attempt_id,)
        ).fetchall()

        results = [
            QuestionResult(
                question_id=row["question_id"],
                question_text=row["question_text"],
                options=json.loads(row["options_json"]),
                selected_answer=row["selected_answer"],
                correct_answer=row["correct_answer"],
                is_correct=bool(row["is_correct"]),
                explanation=row["explanation"]
            )
            for row in responses
        ]

        percentage = round(
            (attempt["score"] / attempt["total_questions"]) * 100,
            2
        )

        return QuizAttemptResponse(
            attempt_id=attempt_id,
            quiz_id=attempt["quiz_id"],
            score=attempt["score"],
            total_questions=attempt["total_questions"],
            percentage=percentage,
            results=results,
            completed_at=attempt["completed_at"]
        )

    finally:
        connection.close()



# --------------------------------
# Save an Answer During an Attempt
# --------------------------------

@router.post("/{attempt_id}/answers")
def save_quiz_answer(
    attempt_id: str,
    request: QuizAnswer
):
    connection = get_connection()

    try:
        attempt = connection.execute(
            """
            SELECT *
            FROM quiz_attempts
            WHERE id = ?
            """,
            (attempt_id,)
        ).fetchone()

        if not attempt:
            raise HTTPException(
                status_code=404,
                detail="Quiz attempt not found."
            )

        if attempt["completed_at"] is not None:
            raise HTTPException(
                status_code=409,
                detail="This quiz attempt has already been submitted."
            )

        question = connection.execute(
            """
            SELECT id
            FROM quiz_questions
            WHERE id = ? AND quiz_id = ?
            """,
            (request.question_id, attempt["quiz_id"])
        ).fetchone()

        if not question:
            raise HTTPException(
                status_code=400,
                detail="Question does not belong to this quiz."
            )

        connection.execute(
            """
            INSERT INTO quiz_responses (
                id,
                attempt_id,
                question_id,
                selected_answer,
                is_correct
            )
            VALUES (?, ?, ?, ?, 0)
            ON CONFLICT(attempt_id, question_id)
            DO UPDATE SET
                selected_answer = excluded.selected_answer,
                is_correct = 0
            """,
            (
                str(uuid.uuid4()),
                attempt_id,
                request.question_id,
                request.selected_answer
            )
        )

        connection.commit()

        return {"message": "Answer saved successfully."}

    except HTTPException:
        connection.rollback()
        raise

    except Exception as exc:
        connection.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to save answer."
        ) from exc

    finally:
        connection.close()


# --------------------------------
# Resume an Existing Quiz Attempt
# --------------------------------

@router.get("/{attempt_id}")
def resume_quiz_attempt(attempt_id: str):
    connection = get_connection()

    try:
        attempt = connection.execute(
            """
            SELECT *
            FROM quiz_attempts
            WHERE id = ?
            """,
            (attempt_id,)
        ).fetchone()

        if not attempt:
            raise HTTPException(
                status_code=404,
                detail="Quiz attempt not found."
            )

        quiz = connection.execute(
            """
            SELECT *
            FROM quizzes
            WHERE id = ?
            """,
            (attempt["quiz_id"],)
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
            ORDER BY rowid
            """,
            (quiz["id"],)
        ).fetchall()

        saved_responses = connection.execute(
            """
            SELECT question_id, selected_answer
            FROM quiz_responses
            WHERE attempt_id = ?
            """,
            (attempt_id,)
        ).fetchall()

        selected_answers = {
            row["question_id"]: row["selected_answer"]
            for row in saved_responses
            if row["selected_answer"] is not None
        }

        return {
            "attempt": dict(attempt),
            "quiz": {
                "id": quiz["id"],
                "subject_id": quiz["subject_id"],
                "title": quiz["title"],
                "topic_name": quiz["topic_name"],
                "question_count": quiz["question_count"],
                "created_at": quiz["created_at"],
                "questions": [
                    {
                        "id": question["id"],
                        "question_text": question["question_text"],
                        "options": json.loads(question["options_json"]),
                        "difficulty": question["difficulty"]
                    }
                    for question in questions
                ]
            },
            "selected_answers": selected_answers
        }

    finally:
        connection.close()
