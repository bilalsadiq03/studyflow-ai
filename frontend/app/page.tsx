
"use client";

import { useEffect, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Document {
  id: string;
  filename: string;
  file_size: number;
  page_count: number;
  created_at: string;
}

interface DocumentDetails extends Document {
  file_path: string;
  extracted_text: string;
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentDetails | null>(null);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function fetchDocuments() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/documents/`
      );

      if (!response.ok) {
        throw new Error("Unable to fetch documents.");
      }

      const data = await response.json();
      setDocuments(data.documents);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");
    setSelectedDocument(null);

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a PDF file.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must be less than 10 MB.");
      event.target.value = "";
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);

    try {
      const response = await fetch(
        `${API_URL}/api/documents/upload`,
        {
          method: "POST",
          body: formData
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Upload failed."
        );
      }

      setSuccess("Document uploaded and processed successfully.");

      await fetchDocuments();

      await fetchDocumentDetails(data.document.id);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Upload failed."
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function fetchDocumentDetails(id: string) {
    try {
      const response = await fetch(
        `${API_URL}/api/documents/${id}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to fetch document."
        );
      }

      setSelectedDocument(data.document);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to fetch document."
      );
    }
  }

  useEffect(() => {
    fetchDocuments();
  }, []);

  function formatSize(bytes: number) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="mx-auto max-w-5xl space-y-8">

        <div>
          <h1 className="text-3xl font-bold text-slate-900">
            Study Documents
          </h1>
          <p className="mt-2 text-slate-600">
            Upload and organize your study materials.
          </p>
        </div>

        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <div className="space-y-3">
            <div className="text-4xl">📄</div>

            <h2 className="text-xl font-semibold text-slate-800">
              Upload your study material
            </h2>

            <p className="text-sm text-slate-500">
              Select a PDF file. Maximum size: 10 MB.
            </p>

            <label className="inline-block cursor-pointer rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700">
              {uploading ? "Processing..." : "Choose PDF"}

              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={handleUpload}
                disabled={uploading}
              />
            </label>
          </div>
        </section>

        {error && (
          <div className="rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-lg bg-green-50 p-4 text-green-700">
            {success}
          </div>
        )}

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">
            Uploaded documents
          </h2>

          {loading ? (
            <p className="text-slate-500">
              Loading documents...
            </p>
          ) : documents.length === 0 ? (
            <div className="rounded-xl border bg-white p-8 text-center text-slate-500">
              No documents uploaded yet.
            </div>
          ) : (
            <div className="grid gap-3">
              {documents.map((doc) => (
                <button
                  key={doc.id}
                  onClick={() => fetchDocumentDetails(doc.id)}
                  className="rounded-xl border bg-white p-5 text-left transition hover:border-blue-400"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-semibold text-slate-800">
                        📄 {doc.filename}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {doc.page_count} pages · {formatSize(doc.file_size)}
                      </p>
                    </div>

                    <span className="text-sm text-blue-600">
                      View content →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {selectedDocument && (
          <section className="space-y-3 rounded-xl border bg-white p-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Extracted document content
              </h2>

              <p className="text-sm text-slate-500">
                {selectedDocument.filename}
              </p>
            </div>

            <div className="max-h-[500px] overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-7 text-slate-700">
              {selectedDocument.extracted_text}
            </div>
          </section>
        )}

      </div>
    </main>
  );
}
