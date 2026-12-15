"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Brain,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileText,
  GraduationCap,
  History,
  LoaderCircle,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  X,
  Zap,
} from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Subject {
  id: string;
  name: string;
  exam_date: string;
}

interface Quiz {
  id: string;
  subject_id: string;
  title: string;
  topic_name: string | null;
  question_count: number;
  created_at: string;
}

interface QuizQuestion {
  id: string;
  question_text: string;
  options: string[];
  difficulty: string;
}

interface QuizDetails extends Quiz {
  questions: QuizQuestion[];
}

interface Attempt {
  id: string;
  quiz_id: string;
  score: number;
  total_questions: number;
  started_at: string;
  completed_at: string | null;
}

interface QuestionResult {
  question_id: string;
  question_text: string;
  options: string[];
  selected_answer: string | null;
  correct_answer: string;
  is_correct: boolean;
  explanation: string;
}

interface QuizResult {
  attempt_id: string;
  quiz_id: string;
  score: number;
  total_questions: number;
  percentage: number;
  results: QuestionResult[];
  completed_at: string;
}

interface ResumeAttemptResponse {
  attempt: Attempt;
  quiz: QuizDetails;
  selected_answers: Record<string, string>;
}

const navigation = [
  { label: "Overview", href: "/", icon: Target },
  { label: "Documents", href: "/documents", icon: FileText },
  { label: "Study Planner", href: "/study-planner", icon: CalendarDays },
  { label: "Quiz Center", href: "/quizzes", icon: Brain },
];

const answerLetters = ["A", "B", "C", "D"];

function formatDate(value: string) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value: string) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function difficultyStyle(difficulty: string) {
  switch (difficulty.toLowerCase()) {
    case "easy":
      return "bg-emerald-50 text-emerald-700";
    case "hard":
      return "bg-rose-50 text-rose-700";
    default:
      return "bg-amber-50 text-amber-700";
  }
}

export default function QuizzesPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);

  const [selectedSubject, setSelectedSubject] = useState("");
  const [topicName, setTopicName] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState("medium");

  const [currentQuiz, setCurrentQuiz] =
    useState<QuizDetails | null>(null);

  const [currentAttempt, setCurrentAttempt] =
    useState<Attempt | null>(null);

  const [selectedAnswers, setSelectedAnswers] =
    useState<Record<string, string>>({});

  const [result, setResult] = useState<QuizResult | null>(null);
  const [attemptHistory, setAttemptHistory] = useState<Attempt[]>([]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [savingAnswer, setSavingAnswer] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // API helper
  async function apiRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      throw new Error(
        data?.detail || `Request failed (${response.status})`
      );
    }

    return data as T;
  }

  // Keep the current quiz and attempt in the URL.
  function updateQuizUrl(quizId?: string, attemptId?: string) {
    const params = new URLSearchParams();

    if (quizId) params.set("quizId", quizId);
    if (attemptId) params.set("attemptId", attemptId);

    const query = params.toString();

    window.history.replaceState(
      {},
      "",
      query
        ? `${window.location.pathname}?${query}`
        : window.location.pathname
    );
  }

  // Load subjects and quizzes.
  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [subjectData, quizData] = await Promise.all([
        apiRequest<Subject[]>("/api/subjects/"),
        apiRequest<Quiz[]>("/api/quizzes/"),
      ]);

      setSubjects(subjectData);
      setQuizzes(quizData);

      setSelectedSubject((previous) => {
        if (subjectData.some((subject) => subject.id === previous)) {
          return previous;
        }

        return subjectData[0]?.id ?? "";
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load quiz data."
      );
    } finally {
      setLoading(false);
    }
  }

  // Restore quiz state when opening a URL with quizId / attemptId.
  useEffect(() => {
    async function initializePage() {
      await loadData();

      const params = new URLSearchParams(window.location.search);
      const quizId = params.get("quizId");
      const attemptId = params.get("attemptId");

      if (quizId && attemptId) {
        try {
          const data = await apiRequest<ResumeAttemptResponse>(
            `/api/quiz-attempts/${attemptId}`
          );

          if (data.quiz.id !== quizId) {
            throw new Error("Attempt does not belong to this quiz.");
          }

          setCurrentQuiz(data.quiz);

          if (data.attempt.completed_at) {
            const savedResult = await apiRequest<QuizResult>(
              `/api/quiz-attempts/${attemptId}/result`
            );

            setResult(savedResult);
            setCurrentAttempt(null);
            setSelectedAnswers({});
          } else {
            setCurrentAttempt(data.attempt);
            setSelectedAnswers(data.selected_answers);
          }
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to restore quiz."
          );
          updateQuizUrl();
        }
      } else if (quizId) {
        await handleOpenQuiz(quizId);
      }
    }

    initializePage();
  }, []);

  // Generate quiz.
  async function handleGenerateQuiz(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();

    if (!selectedSubject) {
      setError("Please select a subject.");
      return;
    }

    if (!topicName.trim()) {
      setError("Please enter a topic name.");
      return;
    }

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const quiz = await apiRequest<QuizDetails>(
        `/api/quizzes/generate/${selectedSubject}`,
        {
          method: "POST",
          body: JSON.stringify({
            topic_name: topicName.trim(),
            question_count: questionCount,
            difficulty,
          }),
        }
      );

      setTopicName("");
      await loadData();

      setCurrentQuiz(quiz);
      setCurrentAttempt(null);
      setSelectedAnswers({});
      setResult(null);
      setAttemptHistory([]);

      updateQuizUrl(quiz.id);

      setSuccess("Your quiz has been generated successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Quiz generation failed."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // Open an existing quiz.
  async function handleOpenQuiz(quizId: string) {
    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const quiz = await apiRequest<QuizDetails>(
        `/api/quizzes/${quizId}`
      );

      setCurrentQuiz(quiz);
      setCurrentAttempt(null);
      setSelectedAnswers({});
      setResult(null);
      setAttemptHistory([]);

      updateQuizUrl(quizId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to open quiz."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // Resume an unfinished attempt.
  async function handleResumeAttempt(
    quizId: string,
    attemptId: string
  ) {
    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const data = await apiRequest<ResumeAttemptResponse>(
        `/api/quiz-attempts/${attemptId}`
      );

      if (data.quiz.id !== quizId) {
        throw new Error("Attempt does not belong to this quiz.");
      }

      setCurrentQuiz(data.quiz);
      setCurrentAttempt(data.attempt);
      setSelectedAnswers(data.selected_answers);
      setResult(null);
      setAttemptHistory([]);

      updateQuizUrl(quizId, attemptId);
      setSuccess("Your previous quiz progress has been restored.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to resume attempt."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // Load attempt history.
  async function handleLoadHistory(quizId: string) {
    setActionLoading(true);
    setError("");

    try {
      const history = await apiRequest<Attempt[]>(
        `/api/quiz-attempts/quiz/${quizId}`
      );

      setAttemptHistory(history);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load attempt history."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // Start a new attempt.
  async function handleStartQuiz() {
    if (!currentQuiz) return;

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const attempt = await apiRequest<Attempt>(
        `/api/quiz-attempts/${currentQuiz.id}/start`,
        { method: "POST" }
      );

      setCurrentAttempt(attempt);
      setSelectedAnswers({});
      setResult(null);
      setAttemptHistory([]);

      updateQuizUrl(currentQuiz.id, attempt.id);
      setSuccess("Quiz started. Good luck!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to start quiz."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // Select and autosave an answer.
  async function handleSelectAnswer(
    questionId: string,
    answer: string
  ) {
    if (!currentAttempt || actionLoading) return;

    setSelectedAnswers((previous) => ({
      ...previous,
      [questionId]: answer,
    }));

    setSavingAnswer(questionId);

    try {
      await apiRequest(
        `/api/quiz-attempts/${currentAttempt.id}/answers`,
        {
          method: "POST",
          body: JSON.stringify({
            question_id: questionId,
            selected_answer: answer,
          }),
        }
      );

      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? `Answer could not be saved: ${err.message}`
          : "Answer could not be saved."
      );
    } finally {
      setSavingAnswer(null);
    }
  }

  // Submit quiz.
  async function handleSubmitQuiz() {
    if (!currentAttempt || !currentQuiz) return;

    if (savingAnswer) {
      setError("Please wait while your latest answer is being saved.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to submit your quiz?"
    );

    if (!confirmed) return;

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const answers = Object.entries(selectedAnswers).map(
        ([question_id, selected_answer]) => ({
          question_id,
          selected_answer,
        })
      );

      const quizResult = await apiRequest<QuizResult>(
        `/api/quiz-attempts/${currentAttempt.id}/submit`,
        {
          method: "POST",
          body: JSON.stringify({ answers }),
        }
      );

      setResult(quizResult);
      setCurrentAttempt(null);

      await handleLoadHistory(currentQuiz.id);

      setSuccess("Quiz submitted successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to submit quiz."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // Reopen a saved result.
  async function handleViewResult(attemptId: string) {
    setActionLoading(true);
    setError("");

    try {
      const savedResult = await apiRequest<QuizResult>(
        `/api/quiz-attempts/${attemptId}/result`
      );

      setResult(savedResult);
      updateQuizUrl(savedResult.quiz_id, attemptId);
      setCurrentAttempt(null);
      setSelectedAnswers({});
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to retrieve quiz result."
      );
    } finally {
      setActionLoading(false);
    }
  }

  function closeQuiz() {
    updateQuizUrl();
    setCurrentQuiz(null);
    setCurrentAttempt(null);
    setSelectedAnswers({});
    setResult(null);
    setAttemptHistory([]);
    setError("");
    setSuccess("");
  }

  const answeredCount = Object.keys(selectedAnswers).length;
  const totalQuestions = currentQuiz?.questions.length ?? 0;
  const progress =
    totalQuestions > 0
      ? Math.round((answeredCount / totalQuestions) * 100)
      : 0;

  const selectedSubjectName =
    subjects.find((subject) => subject.id === selectedSubject)?.name;

  const completedAttempts = attemptHistory.filter(
    (attempt) => attempt.completed_at
  );

  const inProgressAttempts = attemptHistory.filter(
    (attempt) => !attempt.completed_at
  );

  const correctCount =
    result?.results.filter((item) => item.is_correct).length ?? 0;

  const incorrectCount =
    result ? result.total_questions - result.score : 0;

  // Loading screen.
  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
          <LoaderCircle size={20} className="animate-spin text-indigo-600" />
          Loading your Quiz Center...
        </div>
      </main>
    );
  }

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
              const active = item.href === "/quizzes";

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
            className="hidden items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-indigo-200 hover:text-indigo-600 sm:inline-flex"
          >
            <CalendarDays size={16} />
            Study Planner
          </Link>
        </div>

        <div className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/quizzes";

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
        {/* Page heading */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              <Brain size={14} />
              Test what you know
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              AI Quiz Center
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              Generate quizzes from your study materials, practice at your
              own pace, and understand every answer with AI-powered explanations.
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={actionLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-indigo-200 hover:text-indigo-600 disabled:opacity-50"
          >
            <RotateCcw size={16} />
            Refresh
          </button>
        </section>

        {/* Messages */}
        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            <div className="flex items-center gap-2">
              <X size={17} className="shrink-0" />
              {error}
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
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
              <CheckCircle2 size={17} />
              {success}
            </div>
            <button
              type="button"
              onClick={() => setSuccess("")}
              aria-label="Dismiss success"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Hero */}
        {!currentQuiz && (
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-7 text-white shadow-lg shadow-indigo-100 sm:p-10">
            <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full border-[45px] border-white/5" />
            <div className="pointer-events-none absolute -bottom-32 right-1/4 h-72 w-72 rounded-full bg-violet-400/10 blur-3xl" />

            <div className="relative z-10 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="max-w-2xl">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-indigo-50">
                  <Sparkles size={14} />
                  Powered by Gemini AI
                </div>

                <h2 className="text-2xl font-extrabold leading-tight sm:text-4xl">
                  Turn preparation into progress.
                </h2>

                <p className="mt-3 max-w-xl text-sm leading-7 text-indigo-100 sm:text-base">
                  Create topic-wise assessments from your uploaded notes.
                  Practice, check your understanding, and learn from detailed
                  explanations.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href="#generate-quiz"
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 transition hover:bg-indigo-50"
                  >
                    <Plus size={17} />
                    Create a quiz
                  </a>

                  <a
                    href="#quiz-library"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15"
                  >
                    Explore quiz library
                    <ArrowRight size={16} />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:min-w-[270px]">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                  <Brain size={20} className="text-indigo-100" />
                  <p className="mt-4 text-3xl font-extrabold">
                    {quizzes.length}
                  </p>
                  <p className="mt-1 text-xs font-medium text-indigo-100">
                    Quizzes created
                  </p>
                </div>

                <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                  <BookOpen size={20} className="text-indigo-100" />
                  <p className="mt-4 text-3xl font-extrabold">
                    {subjects.length}
                  </p>
                  <p className="mt-1 text-xs font-medium text-indigo-100">
                    Subjects
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Generate quiz */}
        {!currentQuiz && (
          <section
            id="generate-quiz"
            className="scroll-mt-28 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Sparkles size={21} />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold">
                    Generate a new quiz
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Choose a subject, topic, and difficulty.
                  </p>
                </div>
              </div>

              <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700">
                AI powered
              </span>
            </div>

            <form onSubmit={handleGenerateQuiz}>
              <div className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <div>
                  <label
                    htmlFor="quiz-subject"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Select subject
                  </label>
                  <select
                    id="quiz-subject"
                    required
                    value={selectedSubject}
                    onChange={(event) =>
                      setSelectedSubject(event.target.value)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="">Choose a subject</option>
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="quiz-topic"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Topic name
                  </label>
                  <input
                    id="quiz-topic"
                    required
                    minLength={2}
                    maxLength={200}
                    value={topicName}
                    onChange={(event) => setTopicName(event.target.value)}
                    placeholder="e.g. Linear Regression"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="quiz-count"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Number of questions
                  </label>
                  <select
                    id="quiz-count"
                    value={questionCount}
                    onChange={(event) =>
                      setQuestionCount(Number(event.target.value))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    {[5, 10, 15, 20].map((count) => (
                      <option key={count} value={count}>
                        {count} questions
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="quiz-difficulty"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Difficulty
                  </label>
                  <select
                    id="quiz-difficulty"
                    value={difficulty}
                    onChange={(event) => setDifficulty(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm capitalize outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6">
                <p className="max-w-lg text-xs leading-5 text-slate-500">
                  Questions are generated using the study material assigned
                  to the selected subject.
                </p>

                <button
                  type="submit"
                  disabled={actionLoading || !subjects.length}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {actionLoading ? (
                    <>
                      <LoaderCircle size={17} className="animate-spin" />
                      Generating quiz...
                    </>
                  ) : (
                    <>
                      <Sparkles size={17} />
                      Generate quiz
                    </>
                  )}
                </button>
              </div>
            </form>

            {!subjects.length && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start gap-3">
                  <CircleHelp size={19} className="mt-0.5 text-amber-700" />
                  <div>
                    <p className="text-sm font-bold text-amber-800">
                      No subjects available
                    </p>
                    <p className="mt-1 text-xs text-amber-700">
                      Create a subject and assign analyzed documents before
                      generating a quiz.
                    </p>
                  </div>
                </div>
                <Link
                  href="/study-planner"
                  className="inline-flex items-center gap-1 text-sm font-bold text-amber-800 hover:underline"
                >
                  Open planner
                  <ArrowRight size={14} />
                </Link>
              </div>
            )}
          </section>
        )}

        {/* Quiz library */}
        {!currentQuiz && (
          <section id="quiz-library" className="scroll-mt-28">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-violet-50 p-2 text-violet-600">
                    <Brain size={19} />
                  </div>
                  <h2 className="text-xl font-extrabold">Your quiz library</h2>
                </div>
                <p className="mt-2 text-sm text-slate-500">
                  Revisit your generated quizzes and keep practicing.
                </p>
              </div>

              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                {quizzes.length} {quizzes.length === 1 ? "quiz" : "quizzes"}
              </span>
            </div>

            {quizzes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Brain size={27} />
                </div>
                <h3 className="mt-4 font-bold text-slate-800">
                  Your quiz library is empty
                </h3>
                <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                  Generate your first quiz from your uploaded study material.
                  Your saved quizzes will appear here.
                </p>
                <a
                  href="#generate-quiz"
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700"
                >
                  <Plus size={16} />
                  Create your first quiz
                </a>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {quizzes.map((quiz) => {
                  const subject = subjects.find(
                    (item) => item.id === quiz.subject_id
                  );

                  return (
                    <article
                      key={quiz.id}
                      className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-indigo-200 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          <Brain size={21} />
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                          Saved quiz
                        </span>
                      </div>

                      <h3 className="mt-5 line-clamp-2 text-base font-extrabold text-slate-900">
                        {quiz.title}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {quiz.topic_name || "General practice"}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
                          <CircleHelp size={13} />
                          {quiz.question_count} questions
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
                          <BookOpen size={13} />
                          {subject?.name ?? "Subject"}
                        </span>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                        <span className="text-xs text-slate-400">
                          {formatDate(quiz.created_at)}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleOpenQuiz(quiz.id)}
                          disabled={actionLoading}
                          className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 transition hover:text-indigo-800 disabled:opacity-50"
                        >
                          Open quiz
                          <ChevronRight size={16} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Selected quiz */}
        {currentQuiz && !result && (
          <section className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <button
                  type="button"
                  onClick={closeQuiz}
                  className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  <ArrowLeft size={16} />
                  Back to quiz library
                </button>

                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
                  <Brain size={14} />
                  Assessment
                </div>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {currentQuiz.title}
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  {currentQuiz.topic_name || "General practice"} ·{" "}
                  {currentQuiz.questions.length} questions
                </p>
              </div>

              {!currentAttempt && (
                <button
                  type="button"
                  onClick={() => handleLoadHistory(currentQuiz.id)}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-indigo-200 hover:text-indigo-600 disabled:opacity-50"
                >
                  <History size={16} />
                  Attempt history
                </button>
              )}
            </div>

            {/* Attempt history */}
            {attemptHistory.length > 0 && !currentAttempt && (
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-2">
                  <History size={19} className="text-indigo-600" />
                  <h3 className="font-extrabold">Previous attempts</h3>
                </div>

                {inProgressAttempts.length > 0 && (
                  <div className="mt-5">
                    <p className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-700">
                      In progress
                    </p>
                    <div className="space-y-3">
                      {inProgressAttempts.map((attempt) => (
                        <div
                          key={attempt.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-100 bg-amber-50/50 p-4"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-800">
                              Unfinished attempt
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              Started {formatDateTime(attempt.started_at)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              handleResumeAttempt(currentQuiz.id, attempt.id)
                            }
                            disabled={actionLoading}
                            className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-700 disabled:opacity-50"
                          >
                            <Play size={14} />
                            Resume
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {completedAttempts.length > 0 && (
                  <div className="mt-5">
                    <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                      Completed attempts
                    </p>
                    <div className="space-y-3">
                      {completedAttempts.map((attempt) => (
                        <div
                          key={attempt.id}
                          className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-800">
                              Score: {attempt.score}/{attempt.total_questions}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {formatDateTime(
                                attempt.completed_at || attempt.started_at
                              )}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleViewResult(attempt.id)}
                            disabled={actionLoading}
                            className="text-sm font-bold text-indigo-600 hover:underline disabled:opacity-50"
                          >
                            View result
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* No attempt history */}
            {attemptHistory.length === 0 && !currentAttempt && (
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
                <div className="mx-auto max-w-md py-5 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                    <Play size={25} />
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold">
                    Ready to test your knowledge?
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    This quiz contains {currentQuiz.questions.length} questions.
                    Your answers will be evaluated after submission, with
                    explanations for every question.
                  </p>

                  <button
                    type="button"
                    onClick={handleStartQuiz}
                    disabled={actionLoading}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {actionLoading ? (
                      <LoaderCircle size={17} className="animate-spin" />
                    ) : (
                      <Play size={17} />
                    )}
                    Start quiz
                  </button>
                </div>
              </div>
            )}

            {/* Active quiz */}
            {currentAttempt && (
              <>
                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-800">
                        Your progress
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Your answers are automatically saved.
                      </p>
                    </div>

                    <span className="text-sm font-extrabold text-indigo-600">
                      {answeredCount}/{totalQuestions} answered
                    </span>
                  </div>

                  <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                    <span>{progress}% complete</span>
                    <span>
                      {totalQuestions - answeredCount} remaining
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  {currentQuiz.questions.map((question, index) => {
                    const selected = selectedAnswers[question.id];

                    return (
                      <article
                        key={question.id}
                        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-extrabold text-indigo-700">
                            QUESTION {index + 1}
                          </span>

                          <div className="flex items-center gap-2">
                            {savingAnswer === question.id && (
                              <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                                <LoaderCircle
                                  size={13}
                                  className="animate-spin"
                                />
                                Saving
                              </span>
                            )}
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${difficultyStyle(
                                question.difficulty
                              )}`}
                            >
                              {question.difficulty}
                            </span>
                          </div>
                        </div>

                        <h3 className="mt-5 text-base font-bold leading-7 text-slate-900 sm:text-lg">
                          {question.question_text}
                        </h3>

                        <div className="mt-5 space-y-3">
                          {question.options.map((option, optionIndex) => {
                            const letter = answerLetters[optionIndex];
                            const isSelected = selected === letter;

                            return (
                              <button
                                key={letter}
                                type="button"
                                disabled={actionLoading}
                                onClick={() =>
                                  handleSelectAnswer(question.id, letter)
                                }
                                aria-pressed={isSelected}
                                className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left text-sm transition ${
                                  isSelected
                                    ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100"
                                    : "border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50"
                                } disabled:cursor-not-allowed`}
                              >
                                <span
                                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                                    isSelected
                                      ? "bg-indigo-600 text-white"
                                      : "bg-slate-100 text-slate-600"
                                  }`}
                                >
                                  {isSelected ? (
                                    <Check size={15} />
                                  ) : (
                                    letter
                                  )}
                                </span>

                                <span className="pt-1 leading-6 text-slate-700">
                                  {option}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </article>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                  <div>
                    <p className="text-sm font-bold text-slate-800">
                      Ready to submit?
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Unanswered questions will be marked incorrect.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleSubmitQuiz}
                    disabled={actionLoading || Boolean(savingAnswer)}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {actionLoading ? (
                      <>
                        <LoaderCircle size={17} className="animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={17} />
                        Submit quiz
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {/* Results */}
        {result && (
          <section className="space-y-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <button
                  type="button"
                  onClick={closeQuiz}
                  className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  <ArrowLeft size={16} />
                  Back to quiz library
                </button>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600">
                  <Trophy size={15} />
                  Assessment completed
                </div>
                <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                  Your quiz results
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Review your answers and understand where you can improve.
                </p>
              </div>
            </div>

            {/* Score summary */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-7 text-white shadow-lg shadow-indigo-100 sm:p-10">
              <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />

              <div className="relative z-10 grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold">
                    <Award size={14} />
                    Your performance
                  </div>

                  <h3 className="mt-5 text-5xl font-extrabold tracking-tight sm:text-6xl">
                    {result.percentage}%
                  </h3>

                  <p className="mt-3 text-sm text-indigo-100">
                    You scored {result.score} out of {result.total_questions}{" "}
                    questions correctly.
                  </p>

                  <p className="mt-2 text-xs text-indigo-200">
                    Completed {formatDateTime(result.completed_at)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:min-w-[260px]">
                  <div className="rounded-2xl border border-white/15 bg-white/10 p-5">
                    <CheckCircle2 size={21} className="text-emerald-200" />
                    <p className="mt-4 text-3xl font-extrabold">
                      {correctCount}
                    </p>
                    <p className="mt-1 text-xs font-medium text-indigo-100">
                      Correct answers
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/15 bg-white/10 p-5">
                    <X size={21} className="text-rose-200" />
                    <p className="mt-4 text-3xl font-extrabold">
                      {incorrectCount}
                    </p>
                    <p className="mt-1 text-xs font-medium text-indigo-100">
                      Incorrect answers
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Answer review */}
            <div>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 className="text-xl font-extrabold">Answer review</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Correct answers and explanations for every question.
                  </p>
                </div>

                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                  {result.results.length} questions reviewed
                </span>
              </div>

              <div className="space-y-4">
                {result.results.map((item, index) => (
                  <article
                    key={item.question_id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-slate-600">
                          Q{index + 1}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                            item.is_correct
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {item.is_correct ? (
                            <CheckCircle2 size={13} />
                          ) : (
                            <X size={13} />
                          )}
                          {item.is_correct ? "Correct" : "Incorrect"}
                        </span>
                      </div>
                    </div>

                    <h4 className="mt-4 text-base font-bold leading-7 text-slate-900">
                      {item.question_text}
                    </h4>

                    <div className="mt-5 space-y-2.5">
                      {item.options.map((option, optionIndex) => {
                        const letter = answerLetters[optionIndex];
                        const isCorrect = item.correct_answer === letter;
                        const isSelected = item.selected_answer === letter;

                        return (
                          <div
                            key={letter}
                            className={`flex flex-wrap items-start justify-between gap-2 rounded-xl border p-3.5 text-sm ${
                              isCorrect
                                ? "border-emerald-300 bg-emerald-50"
                                : isSelected
                                  ? "border-rose-300 bg-rose-50"
                                  : "border-slate-200 bg-white"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span className="font-extrabold text-slate-500">
                                {letter}.
                              </span>
                              <span className="leading-6 text-slate-700">
                                {option}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              {isCorrect && (
                                <span className="text-xs font-bold text-emerald-700">
                                  Correct answer
                                </span>
                              )}
                              {isSelected && !isCorrect && (
                                <span className="text-xs font-bold text-rose-700">
                                  Your answer
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {!item.selected_answer && (
                      <p className="mt-3 text-xs font-semibold text-amber-700">
                        You did not answer this question.
                      </p>
                    )}

                    <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-4">
                      <div className="flex items-center gap-2 text-sm font-bold text-indigo-900">
                        <Sparkles size={16} />
                        Explanation
                      </div>
                      <p className="mt-2 text-sm leading-6 text-indigo-900/80">
                        {item.explanation}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* Result actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div>
                <p className="font-bold text-slate-800">
                  Keep improving your score
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Reattempt this quiz or choose another topic to practice.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setCurrentAttempt(null);
                    setSelectedAnswers({});
                    setAttemptHistory([]);
                    setSuccess("");
                    setError("");
                    if (currentQuiz) updateQuizUrl(currentQuiz.id);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  <RotateCcw size={16} />
                  Try again
                </button>

                <button
                  type="button"
                  onClick={closeQuiz}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-700"
                >
                  Quiz library
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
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
              Practice. Understand. Improve.
            </span>
          </div>
        </footer>
      </div>
    </main>
  );
}
