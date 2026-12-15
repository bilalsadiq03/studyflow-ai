import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from supabase import create_client, Client


# Load backend/.env during local development.
BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")

BUCKET_NAME = "study-materials"


@lru_cache
def get_supabase_client() -> Client:
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

    if not supabase_url or not supabase_key:
        raise RuntimeError("Supabase credentials are not configured.")

    return create_client(supabase_url, supabase_key)


def upload_pdf(storage_path: str, file_content: bytes):
    client = get_supabase_client()

    return (
        client.storage
        .from_(BUCKET_NAME)
        .upload(
            path=storage_path,
            file=file_content,
            file_options={
                "content-type": "application/pdf",
                "upsert": "false",
            },
        )
    )


def delete_pdf(storage_path: str):
    client = get_supabase_client()

    return client.storage.from_(BUCKET_NAME).remove([storage_path])


def create_pdf_signed_url(
    storage_path: str,
    expires_in: int = 3600,
) -> str:
    client = get_supabase_client()

    response = (
        client.storage
        .from_(BUCKET_NAME)
        .create_signed_url(storage_path, expires_in)
    )

    return response["signedURL"]