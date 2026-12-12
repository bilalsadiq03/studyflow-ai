
"use client";

import { useEffect, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Document metadata
interface Document {
  id: string;
  filename: string;
  file_size: number;
  page_count: number;
  created_at: string;
}

// Complete document details
interface DocumentDetails extends Document {
  extracted_text: string;
}

// Individual topic analysis
interface TopicAnalysis {
  name: string;
  subtopics: string[];
  summary: string;
  key_points: string[];
  importance: "high" | "medium" | "low";
}

// Complete AI analysis
interface DocumentAnalysis {
  subject: string;
  topics: TopicAnalysis[];
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);

  const [selectedDocument, setSelectedDocument] =
    useState<DocumentDetails | null>(null);

  const [analysis, setAnalysis] =
    useState<DocumentAnalysis | null>(null);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch all uploaded documents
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

  // Upload a new PDF
  async function handleUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");
    setSelectedDocument(null);
    setAnalysis(null);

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
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Upload failed.");
      }

      setSuccess(
        "Document uploaded and processed successfully."
      );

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

  // Fetch document details and previously saved analysis
  async function fetchDocumentDetails(id: string) {
    setError("");
    setSuccess("");
    setAnalysis(null);

    try {
      // First fetch document details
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

      // Then check whether cached analysis exists
      const analysisResponse = await fetch(
        `${API_URL}/api/documents/${id}/analysis`
      );

      if (analysisResponse.ok) {
        const savedAnalysis =
          await analysisResponse.json();

        setAnalysis(savedAnalysis);

        setSuccess(
          "Previously generated AI analysis loaded."
        );
      } else if (analysisResponse.status === 404) {
        // No saved analysis yet. User can generate it.
        setAnalysis(null);
      } else {
        const analysisError =
          await analysisResponse.json();

        throw new Error(
          analysisError.detail ||
            "Unable to retrieve saved analysis."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to fetch document."
      );
    }
  }

  // Generate or retrieve AI analysis
  async function handleAnalyze() {
    if (!selectedDocument) return;

    setAnalyzing(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/api/documents/${selectedDocument.id}/analyze`,
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Document analysis failed."
        );
      }

      setAnalysis(data);

      setSuccess(
        "AI analysis loaded successfully."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to analyze document."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  // Load documents when the page opens
  useEffect(() => {
    fetchDocuments();
  }, []);

  // Format file size
  function formatSize(bytes: number) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  // Importance badge styling
  function getImportanceStyle(
    importance: TopicAnalysis["importance"]
  ) {
    switch (importance) {
      case "high":
        return "bg-red-100 text-red-700";

      case "medium":
        return "bg-yellow-100 text-yellow-700";

      default:
        return "bg-green-100 text-green-700";
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="mx-auto max-w-5xl space-y-8">

        {/* Page Header */}
        <div>
          <h1 className="text-3xl font-bold text-slate-900">
            Study Documents
          </h1>

          <p className="mt-2 text-slate-600">
            Upload, organize, and understand your study
            materials with AI.
          </p>
        </div>

        {/* Upload Section */}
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

        {/* Notifications */}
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

        {/* Uploaded Documents */}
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
                  onClick={() =>
                    fetchDocumentDetails(doc.id)
                  }
                  className="rounded-xl border bg-white p-5 text-left transition hover:border-blue-400"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-semibold text-slate-800">
                        📄 {doc.filename}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {doc.page_count} pages ·{" "}
                        {formatSize(doc.file_size)}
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

        {/* Selected Document */}
        {selectedDocument && (
          <section className="space-y-5 rounded-xl border bg-white p-6">

            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Document Details
              </h2>

              <p className="text-sm text-slate-500">
                {selectedDocument.filename}
              </p>
            </div>

            {/* AI Analysis Controls */}
            <div className="rounded-lg bg-blue-50 p-5">
              <h3 className="font-semibold text-slate-900">
                ✨ AI-Powered Document Analysis
              </h3>

              <p className="mt-1 text-sm text-slate-600">
                Identify subjects, topics, summaries, and
                important concepts from your study material.
              </p>

              <button
                onClick={handleAnalyze}
                disabled={analyzing}
                className="mt-4 rounded-lg bg-blue-600 px-5 py-3 font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {analyzing
                  ? "Analyzing document..."
                  : analysis
                    ? "Refresh Analysis"
                    : "✨ Analyze with AI"}
              </button>
            </div>

            {/* Extracted Text */}
            <div className="space-y-3">
              <h3 className="font-semibold text-slate-900">
                Extracted Document Content
              </h3>

              <div className="max-h-[400px] overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-7 text-slate-700">
                {selectedDocument.extracted_text}
              </div>
            </div>
          </section>
        )}

        {/* AI Analysis Results */}
        {analysis && (
          <section className="space-y-6 rounded-xl border bg-white p-6">

            <div>
              <p className="text-sm font-medium text-blue-600">
                AI ANALYSIS RESULTS
              </p>

              <h2 className="mt-1 text-2xl font-bold text-slate-900">
                {analysis.subject}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {analysis.topics.length} topics identified
              </p>
            </div>

            {analysis.topics.length === 0 ? (
              <p className="text-slate-500">
                No topics were identified in this document.
              </p>
            ) : (
              <div className="space-y-5">
                {analysis.topics.map((topic, index) => (
                  <article
                    key={`${topic.name}-${index}`}
                    className="rounded-xl border border-slate-200 p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-lg font-semibold text-slate-900">
                        {index + 1}. {topic.name}
                      </h3>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${getImportanceStyle(
                          topic.importance
                        )}`}
                      >
                        {topic.importance} importance
                      </span>
                    </div>

                    {/* Topic Summary */}
                    <div className="mt-4">
                      <h4 className="font-medium text-slate-800">
                        Summary
                      </h4>

                      <p className="mt-1 text-sm leading-7 text-slate-600">
                        {topic.summary}
                      </p>
                    </div>

                    {/* Subtopics */}
                    {topic.subtopics.length > 0 && (
                      <div className="mt-4">
                        <h4 className="font-medium text-slate-800">
                          Subtopics
                        </h4>

                        <div className="mt-2 flex flex-wrap gap-2">
                          {topic.subtopics.map(
                            (subtopic, index) => (
                              <span
                                key={index}
                                className="rounded-md bg-slate-100 px-3 py-1 text-sm text-slate-700"
                              >
                                {subtopic}
                              </span>
                            )
                          )}
                        </div>
                      </div>
                    )}

                    {/* Key Points */}
                    {topic.key_points.length > 0 && (
                      <div className="mt-4">
                        <h4 className="font-medium text-slate-800">
                          Key Points
                        </h4>

                        <ul className="mt-2 list-inside list-disc space-y-2 text-sm text-slate-600">
                          {topic.key_points.map(
                            (point, index) => (
                              <li key={index}>{point}</li>
                            )
                          )}
                        </ul>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

      </div>
    </main>
  );
}
