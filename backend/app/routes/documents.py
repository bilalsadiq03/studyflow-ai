import uuid
import json
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, UploadFile, File, HTTPException

from app.database import get_connection
from app.services.pdf_processor import extract_pdf_text
from app.services.ai_service import analyze_document_text
from app.schemas.analysis import DocumentAnalysis

from app.services.storage_service import upload_pdf, delete_pdf

router = APIRouter(prefix="/documents", tags=["Documents"])

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Filename is required."
        )

    if Path(file.filename).suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported."
        )

    file_content = await file.read(MAX_FILE_SIZE + 1)

    if not file_content:
        raise HTTPException(
            status_code=400,
            detail="Uploaded file is empty."
        )

    if len(file_content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File size cannot exceed 10 MB."
        )

    if not file_content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=400,
            detail="Invalid PDF file."
        )

    try:
        pdf_data = extract_pdf_text(file_content)
    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    document_id = str(uuid.uuid4())
    filename = Path(file.filename).name

    # Unique path inside the private Supabase bucket.
    storage_path = f"documents/{document_id}.pdf"

    # Upload the original PDF to Supabase.
    try:
        upload_pdf(storage_path, file_content)

    except Exception as error:
        print(f"Supabase upload failed: {error}")

        raise HTTPException(
            status_code=502,
            detail="Failed to upload PDF to cloud storage."
        )

    # Save document metadata and extracted text in SQLite.
    try:
        created_at = datetime.now(timezone.utc).isoformat()

        with get_connection() as connection:
            connection.execute(
                """
                INSERT INTO documents (
                    id,
                    filename,
                    file_path,
                    file_size,
                    page_count,
                    extracted_text,
                    created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    document_id,
                    filename,
                    storage_path,
                    len(file_content),
                    pdf_data["page_count"],
                    pdf_data["extracted_text"],
                    created_at
                )
            )

            connection.commit()

    except Exception as error:
        print(f"Database save failed: {error}")

        # Avoid leaving an orphaned PDF in Supabase.
        try:
            delete_pdf(storage_path)
        except Exception as cleanup_error:
            print(f"Supabase cleanup failed: {cleanup_error}")

        raise HTTPException(
            status_code=500,
            detail="Failed to save document metadata."
        )

    return {
        "message": "Document uploaded successfully.",
        "document": {
            "id": document_id,
            "filename": filename,
            "file_size": len(file_content),
            "page_count": pdf_data["page_count"],
            "created_at": created_at
        }
    }


@router.get("/")
async def get_documents():

    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT
                id,
                filename,
                file_size,
                page_count,
                created_at
            FROM documents
            ORDER BY created_at DESC
            """
        ).fetchall()

    return {
        "documents": [dict(row) for row in rows]
    }


@router.get("/{document_id}")
async def get_document(document_id: str):

    with get_connection() as connection:
        row = connection.execute(
            """
            SELECT
                id,
                filename,
                file_size,
                page_count,
                extracted_text,
                created_at
            FROM documents
            WHERE id = ?
            """,
            (document_id,)
        ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found."
        )

    document = dict(row)

    return {
        "document": document
    }

@router.post("/{document_id}/analyze", response_model=DocumentAnalysis)
def analyze_document(document_id: str):

    # Check whether the document exists and whether analysis is saved
    with get_connection() as connection:
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT extracted_text, analysis_json
            FROM documents
            WHERE id = ?
            """,
            (document_id,)
        )

        document = cursor.fetchone()

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found"
        )

    # Return previously generated analysis
    if document["analysis_json"]:
        return DocumentAnalysis(
            **json.loads(document["analysis_json"])
        )

    extracted_text = document["extracted_text"]

    if not extracted_text:
        raise HTTPException(
            status_code=400,
            detail="No extracted text available"
        )

    try:
        # Generate analysis using Gemini
        result = analyze_document_text(extracted_text)

        # Validate response
        validated_result = DocumentAnalysis(**result)

        # Save analysis in SQLite
        analysis_json = json.dumps(
            validated_result.model_dump()
        )

        with get_connection() as connection:
            cursor = connection.cursor()

            cursor.execute(
                """
                UPDATE documents
                SET analysis_json = ?
                WHERE id = ?
                """,
                (analysis_json, document_id)
            )

            connection.commit()

        return validated_result

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail=f"AI analysis failed: {error}"
        )


@router.get("/{document_id}/analysis", response_model=DocumentAnalysis)
def get_document_analysis(document_id: str):

    with get_connection() as connection:
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT analysis_json
            FROM documents
            WHERE id = ?
            """,
            (document_id,)
        )

        document = cursor.fetchone()

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found"
        )

    if not document["analysis_json"]:
        raise HTTPException(
            status_code=404,
            detail="Analysis not available yet"
        )

    try:
        return DocumentAnalysis(
            **json.loads(document["analysis_json"])
        )

    except (ValueError, TypeError, json.JSONDecodeError):
        raise HTTPException(
            status_code=500,
            detail="Saved analysis is invalid"
        )

from pydantic import BaseModel


class DocumentSubjectUpdate(BaseModel):
    subject_id: str


@router.patch("/{document_id}/subject")
def assign_document_to_subject(
    document_id: str,
    update: DocumentSubjectUpdate,
):
    with get_connection() as connection:
        document = connection.execute(
            "SELECT id FROM documents WHERE id = ?",
            (document_id,),
        ).fetchone()

        if not document:
            raise HTTPException(
                status_code=404,
                detail="Document not found",
            )

        subject = connection.execute(
            "SELECT id FROM subjects WHERE id = ?",
            (update.subject_id,),
        ).fetchone()

        if not subject:
            raise HTTPException(
                status_code=404,
                detail="Subject not found",
            )

        connection.execute(
            """
            UPDATE documents
            SET subject_id = ?
            WHERE id = ?
            """,
            (update.subject_id, document_id),
        )

    return {
        "message": "Document assigned to subject successfully"
    }