import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, UploadFile, File, HTTPException

from app.database import get_connection
from app.services.pdf_processor import extract_pdf_text

router = APIRouter(prefix="/documents", tags=["Documents"])

BASE_DIR = Path(__file__).resolve().parents[2]
UPLOAD_DIR = BASE_DIR / "uploads"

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

    # Check the PDF file signature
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

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    file_path = UPLOAD_DIR / f"{document_id}.pdf"

    try:
        file_path.write_bytes(file_content)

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
                    Path(file.filename).name,
                    str(file_path),
                    len(file_content),
                    pdf_data["page_count"],
                    pdf_data["extracted_text"],
                    datetime.now(timezone.utc).isoformat()
                )
            )

            connection.commit()

    except Exception:
        file_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=500,
            detail="Failed to save document."
        )

    return {
        "message": "Document uploaded successfully.",
        "document": {
            "id": document_id,
            "filename": Path(file.filename).name,
            "file_size": len(file_content),
            "page_count": pdf_data["page_count"],
            "created_at": datetime.now(timezone.utc).isoformat()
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
