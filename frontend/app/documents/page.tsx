
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Brain,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  FileCheck2,
  FileText,
  FileUp,
  GraduationCap,
  Layers3,
  LoaderCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Document {
  id: string;
  filename: string;
  file_size: number;
  page_count: number;
  created_at: string;
  subject_id?: string | null;
}

interface DocumentDetails extends Document {
  extracted_text: string;
}

interface Subject {
  id: string;
  name: string;
  exam_date: string;
  description?: string | null;
}

interface TopicAnalysis {
  name: string;
  subtopics: string[];
  summary: string;
  key_points: string[];
  importance: "high" | "medium" | "low";
}

interface DocumentAnalysis {
  subject: string;
  topics: TopicAnalysis[];
}

const navigation = [
  { label: "Overview", href: "/", icon: Layers3 },
  { label: "Documents", href: "/documents", icon: FileText },
  { label: "Study Planner", href: "/study-planner", icon: CalendarDays },
  { label: "Quiz Center", href: "/quizzes", icon: Brain },
];

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(date: string) {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentDetails | null>(null);
  const [analysis, setAnalysis] =
    useState<DocumentAnalysis | null>(null);

  const [showCreateSubject, setShowCreateSubject] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectDate, setNewSubjectDate] = useState("");
  const [newSubjectDescription, setNewSubjectDescription] = useState("");

  const [loading, setLoading] = useState(false);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [creatingSubject, setCreatingSubject] = useState(false);
  const [selectingDocument, setSelectingDocument] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showExtractedText, setShowExtractedText] = useState(false);

  async function fetchDocuments() {
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/documents/`);

      if (!response.ok) {
        throw new Error("Unable to fetch documents.");
      }

      const data = await response.json();
      setDocuments(data.documents ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to fetch documents."
      );
    } finally {
      setLoading(false);
    }
  }

  async function fetchSubjects() {
    setLoadingSubjects(true);

    try {
      const response = await fetch(`${API_URL}/api/subjects/`);

      if (!response.ok) {
        throw new Error("Unable to fetch subjects.");
      }

      const data = await response.json();
      setSubjects(data.subjects ?? data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load subjects."
      );
    } finally {
      setLoadingSubjects(false);
    }
  }

  async function handleCreateSubject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!newSubjectName.trim() || !newSubjectDate) {
      setError("Please enter a subject name and exam date.");
      return;
    }

    setCreatingSubject(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/api/subjects/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: newSubjectName.trim(),
          exam_date: newSubjectDate,
          description: newSubjectDescription.trim() || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to create subject.");
      }

      const createdSubject: Subject = data.subject ?? data;

      if (!createdSubject.id) {
        throw new Error("Subject was created, but its details were not returned.");
      }

      await fetchSubjects();

      setSelectedSubjectId(createdSubject.id);
      setNewSubjectName("");
      setNewSubjectDate("");
      setNewSubjectDescription("");
      setShowCreateSubject(false);

      setSuccess(
        `Subject "${createdSubject.name}" created and selected successfully.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create subject."
      );
    } finally {
      setCreatingSubject(false);
    }
  }

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");

    if (!selectedSubjectId) {
      setError("Please select a subject before uploading.");
      event.target.value = "";
      return;
    }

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
    setSelectedDocument(null);
    setAnalysis(null);

    try {
      // Step 1: Upload and process the PDF.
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

      // Step 2: Assign the uploaded document to the selected subject.
      const assignResponse = await fetch(
        `${API_URL}/api/documents/${data.document.id}/subject`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            subject_id: selectedSubjectId,
          }),
        }
      );

      const assignData = await assignResponse.json();

      if (!assignResponse.ok) {
        throw new Error(
          assignData.detail ||
            "Document uploaded, but subject assignment failed."
        );
      }

      setSuccess("Document uploaded and assigned to your subject!");

      await fetchDocuments();
      await fetchDocumentDetails(data.document.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload failed."
      );
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function fetchDocumentDetails(id: string) {
    setError("");
    setSuccess("");
    setAnalysis(null);
    setSelectedDocument(null);
    setShowExtractedText(false);
    setSelectingDocument(true);

    try {
      const response = await fetch(
        `${API_URL}/api/documents/${id}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to fetch document.");
      }

      setSelectedDocument(data.document);

      const analysisResponse = await fetch(
        `${API_URL}/api/documents/${id}/analysis`
      );

      if (analysisResponse.ok) {
        const savedAnalysis = await analysisResponse.json();
        setAnalysis(savedAnalysis);
        setSuccess("Previously generated AI analysis loaded.");
      } else if (analysisResponse.status !== 404) {
        const analysisError = await analysisResponse.json();

        throw new Error(
          analysisError.detail || "Unable to retrieve saved analysis."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to fetch document."
      );
    } finally {
      setSelectingDocument(false);
    }
  }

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
        throw new Error(data.detail || "Document analysis failed.");
      }

      setAnalysis(data);
      setSuccess("AI analysis loaded successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to analyze document."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  useEffect(() => {
    fetchDocuments();
    fetchSubjects();
  }, []);

  function getImportanceStyle(
    importance: TopicAnalysis["importance"]
  ) {
    switch (importance) {
      case "high":
        return "bg-rose-50 text-rose-700 ring-rose-200";
      case "medium":
        return "bg-amber-50 text-amber-700 ring-amber-200";
      default:
        return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    }
  }

  const selectedSubject = subjects.find(
    (subject) => subject.id === selectedSubjectId
  );

  return (
    <main className="min-h-screen bg-[#f8fafc] text-slate-900">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-5 px-5 sm:px-8 lg:px-10">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <GraduationCap size={21} />
            </div>
            <span className="text-xl font-extrabold tracking-tight">
              StudyFlow<span className="text-indigo-600"> AI</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = item.href === "/documents";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon size={17} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/study-planner"
            className="hidden items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 sm:inline-flex"
          >
            <CalendarDays size={16} />
            Study Planner
          </Link>
        </div>

        <div className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/documents";

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                  active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-500"
                }`}
              >
                <Icon size={15} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] space-y-8 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        {/* Heading */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              <BookOpen size={14} />
              Your learning resources
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Study Documents
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              Upload your notes, organize study material, and use AI
              to discover important topics and concepts.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm">
            <FileCheck2 size={17} className="text-indigo-600" />
            {documents.length} documents uploaded
          </div>
        </section>

        {/* Notifications */}
        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            <div className="flex items-center gap-2">
              <AlertCircle size={17} className="shrink-0" />
              {error}
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
              className="rounded p-1 hover:bg-rose-100"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 size={17} className="shrink-0" />
              {success}
            </div>
            <button
              type="button"
              onClick={() => setSuccess("")}
              aria-label="Dismiss success message"
              className="rounded p-1 hover:bg-emerald-100"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Upload section */}
        <section className="overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-sm">
          <div className="h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-400" />

          <div className="p-6 sm:p-8 lg:p-10">
            <div className="flex items-start gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <FileUp size={28} />
              </div>

              <div>
                <h2 className="text-xl font-bold">
                  Add your study material
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                  Select an existing subject or create a new one, then
                  upload your lecture notes, textbooks, assignments,
                  or previous year question papers.
                </p>
              </div>
            </div>

            {/* Subject selection */}
            <div className="mt-7 max-w-2xl">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="document-subject"
                  className="text-sm font-bold text-slate-700"
                >
                  Select subject <span className="text-rose-500">*</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setShowCreateSubject((previous) => !previous);
                    setError("");
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 hover:text-indigo-700"
                >
                  {showCreateSubject ? (
                    <>
                      <X size={15} />
                      Cancel
                    </>
                  ) : (
                    <>
                      <Plus size={16} />
                      Create new subject
                    </>
                  )}
                </button>
              </div>

              <select
                id="document-subject"
                value={selectedSubjectId}
                onChange={(event) =>
                  setSelectedSubjectId(event.target.value)
                }
                disabled={loadingSubjects || uploading}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
              >
                <option value="">
                  {loadingSubjects
                    ? "Loading subjects..."
                    : "Choose an existing subject"}
                </option>

                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>

              {selectedSubject && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                  <CheckCircle2 size={14} />
                  Documents will be assigned to {selectedSubject.name}.
                </p>
              )}
            </div>

            {/* Create subject form */}
            {showCreateSubject && (
              <form
                onSubmit={handleCreateSubject}
                className="mt-6 max-w-2xl rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5 sm:p-6"
              >
                <div className="mb-5 flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                    <Plus size={19} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900">
                      Create a new subject
                    </h3>
                    <p className="text-xs text-slate-500">
                      Add your subject details below.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="new-subject-name"
                      className="mb-1.5 block text-sm font-semibold text-slate-700"
                    >
                      Subject name *
                    </label>
                    <input
                      id="new-subject-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      value={newSubjectName}
                      onChange={(event) =>
                        setNewSubjectName(event.target.value)
                      }
                      placeholder="e.g. Machine Learning"
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="new-subject-date"
                      className="mb-1.5 block text-sm font-semibold text-slate-700"
                    >
                      Exam date *
                    </label>
                    <input
                      id="new-subject-date"
                      type="date"
                      required
                      min={new Date().toLocaleDateString("en-CA")}
                      value={newSubjectDate}
                      onChange={(event) =>
                        setNewSubjectDate(event.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="new-subject-description"
                      className="mb-1.5 block text-sm font-semibold text-slate-700"
                    >
                      Description{" "}
                      <span className="font-normal text-slate-400">
                        (optional)
                      </span>
                    </label>
                    <textarea
                      id="new-subject-description"
                      rows={2}
                      value={newSubjectDescription}
                      onChange={(event) =>
                        setNewSubjectDescription(event.target.value)
                      }
                      placeholder="A short description of this subject..."
                      className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateSubject(false)}
                    disabled={creatingSubject}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      creatingSubject ||
                      !newSubjectName.trim() ||
                      !newSubjectDate
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {creatingSubject ? (
                      <>
                        <LoaderCircle size={16} className="animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Plus size={16} />
                        Create subject
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Upload controls */}
            <div className="mt-7 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-6">
              <label
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white shadow-sm transition ${
                  uploading || !selectedSubjectId || subjects.length === 0
                    ? "cursor-not-allowed bg-indigo-400"
                    : "cursor-pointer bg-indigo-600 hover:bg-indigo-700"
                }`}
              >
                {uploading ? (
                  <>
                    <LoaderCircle size={18} className="animate-spin" />
                    Processing PDF...
                  </>
                ) : (
                  <>
                    <Upload size={18} />
                    Choose PDF file
                  </>
                )}

                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={handleUpload}
                  disabled={
                    uploading ||
                    !selectedSubjectId ||
                    subjects.length === 0
                  }
                />
              </label>

              <div className="text-xs leading-5 text-slate-500">
                <p>PDF format · Maximum 10 MB</p>
                <p>Automatic text extraction after upload</p>
              </div>
            </div>

            {!loadingSubjects && subjects.length === 0 && (
              <p className="mt-4 text-sm text-amber-700">
                Create your first subject above before uploading a document.
              </p>
            )}
          </div>
        </section>

        {/* Document library */}
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
                Your resources
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
                Uploaded documents
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Select a document to view its content and AI analysis.
              </p>
            </div>

            <button
              type="button"
              onClick={fetchDocuments}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-indigo-200 hover:text-indigo-600 disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
              <LoaderCircle size={18} className="animate-spin" />
              Loading your documents...
            </div>
          ) : documents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500">
                <FileText size={27} />
              </div>
              <h3 className="mt-4 font-bold text-slate-900">
                Your document library is empty
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                Upload your first PDF to organize your study material
                and generate AI-powered topic summaries.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {documents.map((doc) => {
                const isSelected = selectedDocument?.id === doc.id;
                const documentSubject = subjects.find(
                  (subject) => subject.id === doc.subject_id
                );

                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => fetchDocumentDetails(doc.id)}
                    disabled={selectingDocument}
                    aria-pressed={isSelected}
                    className={`group rounded-2xl border p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:opacity-60 ${
                      isSelected
                        ? "border-indigo-300 bg-indigo-50/50 ring-2 ring-indigo-100"
                        : "border-slate-200/80 bg-white hover:border-indigo-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                        <FileText size={21} />
                      </div>

                      {isSelected ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                          <Check size={12} />
                          Selected
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-indigo-600 opacity-0 transition group-hover:opacity-100">
                          View document
                          <ArrowRight size={13} className="ml-1 inline" />
                        </span>
                      )}
                    </div>

                    <h3 className="mt-4 truncate text-sm font-bold text-slate-900">
                      {doc.filename}
                    </h3>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span>{doc.page_count} pages</span>
                      <span>·</span>
                      <span>{formatSize(doc.file_size)}</span>
                    </div>

                    {documentSubject && (
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700">
                        <BookOpen size={13} />
                        {documentSubject.name}
                      </div>
                    )}

                    <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs text-slate-400">
                      <Clock3 size={13} />
                      Uploaded {formatDate(doc.created_at)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Document loading */}
        {selectingDocument && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-8 text-sm text-slate-500">
            <LoaderCircle size={18} className="animate-spin" />
            Loading document details and saved analysis...
          </div>
        )}

        {/* Selected document */}
        {selectedDocument && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
                  Document workspace
                </p>
                <h2 className="mt-1 break-all text-2xl font-extrabold tracking-tight">
                  {selectedDocument.filename}
                </h2>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                  <span>{selectedDocument.page_count} pages</span>
                  <span>·</span>
                  <span>{formatSize(selectedDocument.file_size)}</span>
                  <span>·</span>
                  <span>Uploaded {formatDate(selectedDocument.created_at)}</span>
                </p>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
                <CheckCircle2 size={14} />
                Processed
              </span>
            </div>

            {/* AI analysis */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-6 text-white shadow-lg shadow-indigo-100 sm:p-8">
              <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />

              <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                <div className="max-w-xl">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                    <Sparkles size={22} />
                  </div>
                  <h3 className="text-xl font-extrabold">
                    AI-powered document analysis
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-indigo-100">
                    Discover the subject, identify important topics,
                    understand key concepts, and get structured summaries
                    from your uploaded study material.
                  </p>
                  {analysis && (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-100">
                      <CheckCircle2 size={14} />
                      Analysis available for this document
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={analyzing || selectingDocument}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {analyzing ? (
                    <>
                      <LoaderCircle size={17} className="animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Sparkles size={17} />
                      {analysis ? "Load saved analysis" : "Analyze with AI"}
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Extracted text */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              <button
                type="button"
                onClick={() =>
                  setShowExtractedText((previous) => !previous)
                }
                aria-expanded={showExtractedText}
                className="flex w-full items-center justify-between gap-4 p-5 text-left transition hover:bg-slate-50 sm:px-6"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <FileText size={19} />
                  </div>
                  <div>
                    <h3 className="font-bold">Extracted document content</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      View the text extracted from your PDF.
                    </p>
                  </div>
                </div>

                {showExtractedText ? (
                  <ChevronUp size={19} className="shrink-0 text-slate-400" />
                ) : (
                  <ChevronDown size={19} className="shrink-0 text-slate-400" />
                )}
              </button>

              {showExtractedText && (
                <div className="border-t border-slate-100 p-5 sm:p-6">
                  <div className="max-h-[450px] overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-5 text-sm leading-7 text-slate-700">
                    {selectedDocument.extracted_text}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* AI analysis results */}
        {analysis && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
                  AI-generated insights
                </p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
                  {analysis.subject}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {analysis.topics.length}{" "}
                  {analysis.topics.length === 1 ? "topic" : "topics"} identified
                  from your document.
                </p>
              </div>

              <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-700">
                <CheckCircle2 size={15} />
                Analysis complete
              </div>
            </div>

            {analysis.topics.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                No topics were identified in this document.
              </div>
            ) : (
              <div className="grid gap-4 xl:grid-cols-2">
                {analysis.topics.map((topic, index) => (
                  <article
                    key={`${topic.name}-${index}`}
                    className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-indigo-200 hover:shadow-md sm:p-6"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-sm font-extrabold text-indigo-600">
                          {String(index + 1).padStart(2, "0")}
                        </div>
                        <h3 className="pt-1 text-base font-bold leading-6 text-slate-900">
                          {topic.name}
                        </h3>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ring-inset ${getImportanceStyle(
                          topic.importance
                        )}`}
                      >
                        {topic.importance} priority
                      </span>
                    </div>

                    <div className="mt-5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Summary
                      </h4>
                      <p className="mt-2 text-sm leading-7 text-slate-600">
                        {topic.summary}
                      </p>
                    </div>

                    {topic.subtopics.length > 0 && (
                      <div className="mt-5">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Subtopics
                        </h4>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {topic.subtopics.map((subtopic, subIndex) => (
                            <span
                              key={`${subtopic}-${subIndex}`}
                              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600"
                            >
                              {subtopic}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {topic.key_points.length > 0 && (
                      <div className="mt-5">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Key points
                        </h4>
                        <ul className="mt-3 space-y-2.5">
                          {topic.key_points.map((point, pointIndex) => (
                            <li
                              key={`${point}-${pointIndex}`}
                              className="flex items-start gap-2.5 text-sm leading-6 text-slate-600"
                            >
                              <CheckCircle2
                                size={16}
                                className="mt-1 shrink-0 text-emerald-500"
                              />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Footer */}
        <footer className="border-t border-slate-200 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <span className="font-semibold text-slate-500">
              StudyFlow AI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles size={13} />
              Turn your notes into a smarter study plan.
            </span>
          </div>
        </footer>
      </div>
    </main>
  );
}
