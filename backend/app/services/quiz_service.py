import json
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

from app.schemas.quiz import QuizQuestionCreate


# Load environment variables from backend/.env
BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")


def generate_quiz_questions(
    topic_name: str,
    context_text: str,
    question_count: int = 5,
    difficulty: str = "medium"
) -> list[dict]:

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise ValueError("GEMINI_API_KEY is not configured.")

    if not context_text.strip():
        raise ValueError("Study material cannot be empty.")

    if not 1 <= question_count <= 20:
        raise ValueError("Question count must be between 1 and 20.")

    if difficulty not in ["easy", "medium", "hard"]:
        raise ValueError("Invalid difficulty level.")

    client = genai.Client(api_key=api_key)

    prompt = f"""
You are an expert exam question generator.

Generate exactly {question_count} multiple-choice questions
based ONLY on the study material provided below.

Topic: {topic_name}
Difficulty: {difficulty}

Requirements:
1. Every question must have exactly four options.
2. Each option must be a distinct and plausible answer.
3. Exactly one option must be correct.
4. Use option labels A, B, C, and D.
5. Include a clear explanation of the correct answer.
6. Questions must test understanding, not just memorization.
7. Do not repeat questions.
8. Do not introduce facts that are not supported by the study material.
9. Match the requested difficulty level.

Return ONLY valid JSON in this format:

{{
    "questions": [
        {{
            "question_text": "Question goes here?",
            "options": [
                "Option A",
                "Option B",
                "Option C",
                "Option D"
            ],
            "correct_answer": "B",
            "explanation": "Explanation of the correct answer.",
            "difficulty": "{difficulty}"
        }}
    ]
}}

STUDY MATERIAL:
{context_text[:20000]}
"""

    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.4
        )
    )

    if not response.text:
        raise ValueError("Gemini returned an empty response.")

    try:
        result = json.loads(response.text)
    except json.JSONDecodeError as exc:
        raise ValueError("Gemini returned invalid JSON.") from exc

    questions = result.get("questions")

    if not isinstance(questions, list):
        raise ValueError("Invalid quiz response format.")

    if len(questions) != question_count:
        raise ValueError(
            f"Expected {question_count} questions, "
            f"but received {len(questions)}."
        )

    validated_questions = []

    for question in questions:
        validated = QuizQuestionCreate.model_validate(question)
        validated_questions.append(validated.model_dump())

    return validated_questions
