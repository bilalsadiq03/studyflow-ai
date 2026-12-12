import json
import os

from google import genai
from google.genai import types
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing from the .env file")

client = genai.Client(api_key=api_key)


def analyze_document_text(extracted_text: str) -> dict:
    """
    Analyze extracted PDF text using Gemini.
    Returns structured study material as a dictionary.
    """

    if not extracted_text or not extracted_text.strip():
        raise ValueError("Document text cannot be empty")

    # Keep the initial MVP request within a manageable size.
    document_text = extracted_text[:30000]

    prompt = f"""
    You are an AI academic study assistant.

    Analyze the following study material and extract information
    strictly from the provided content.

    Return a JSON object with this structure:

    {{
        "subject": "Identified subject name",
        "topics": [
            {{
                "name": "Topic name",
                "subtopics": ["Subtopic 1", "Subtopic 2"],
                "summary": "Clear and concise explanation",
                "key_points": ["Important point 1", "Important point 2"],
                "importance": "high"
            }}
        ]
    }}

    Rules:
    1. Identify the subject from the document.
    2. Organize related concepts into topics.
    3. Extract relevant subtopics.
    4. Write understandable summaries.
    5. Include important concepts as key points.
    6. Set importance to high, medium, or low based on
       emphasis and coverage in the source.
    7. Do not invent information absent from the document.
    8. If the subject cannot be identified, use "Unknown".
    9. Return valid JSON only.

    STUDY MATERIAL:
    {document_text}
    """

    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json"
            )
        )

        if not response.text:
            raise ValueError("Gemini returned an empty response")

        return json.loads(response.text)

    except json.JSONDecodeError as error:
        raise ValueError("Gemini returned invalid JSON") from error

    except Exception as error:
        raise RuntimeError(f"Document analysis failed: {error}") from error
