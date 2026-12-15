
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  GraduationCap,
  LoaderCircle,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  Target,
  TrendingUp,
  X,
  Zap,
} from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Subject {
  id: string;
  name: string;
  exam_date: string;
  description: string | null;
  created_at: string;
}

interface StudyTask {
  id: string;
  subject_id: string;
  topic_name: string;
  priority: "high" | "medium" | "low";
  difficulty: "easy" | "medium" | "hard";
  scheduled_date: string;
  duration_minutes: number;
  is_completed: boolean;
  created_at: string;
}

interface StudySettings {
  daily_study_hours: number;
  updated_at: string;
}

interface StudyPlanResult {
  message: string;
  subject: string;
  total_created: number;
  unscheduled_topics: string[];
}

const navigation = [
  { label: "Overview", href: "/", icon: Target },
  { label: "Documents", href: "/documents", icon: FileText },
  { label: "Study Planner", href: "/study-planner", icon: CalendarDays },
  { label: "Quiz Center", href: "/quizzes", icon: Brain },
];

function getLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(value: string) {
  if (!value) return "—";

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours === 0) return `${remainingMinutes} min`;
  if (remainingMinutes === 0) return `${hours} hr`;

  return `${hours} hr ${remainingMinutes} min`;
}

const priorityStyles = {
  high: "bg-rose-50 text-rose-700 ring-rose-200",
  medium: "bg-amber-50 text-amber-700 ring-amber-200",
  low: "bg-slate-100 text-slate-600 ring-slate-200",
};

const difficultyStyles = {
  easy: "bg-emerald-50 text-emerald-700",
  medium: "bg-blue-50 text-blue-700",
  hard: "bg-violet-50 text-violet-700",
};

export default function StudyPlannerPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [settings, setSettings] = useState<StudySettings | null>(null);

  const [name, setName] = useState("");
  const [examDate, setExamDate] = useState("");
  const [description, setDescription] = useState("");

  const [dailyHours, setDailyHours] = useState("5");
  const [selectedSubject, setSelectedSubject] = useState("");

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingTask, setUpdatingTask] = useState<string | null>(null);

  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [unscheduledTopics, setUnscheduledTopics] = useState<string[]>([]);

  const [today, setToday] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [subjectsRes, tasksRes, settingsRes] = await Promise.all([
        fetch(`${API_URL}/api/subjects/`),
        fetch(`${API_URL}/api/study-tasks/`),
        fetch(`${API_URL}/api/study-settings/`),
      ]);

      if (!subjectsRes.ok || !tasksRes.ok || !settingsRes.ok) {
        throw new Error("Unable to load study planner data.");
      }

      const subjectsData: Subject[] = await subjectsRes.json();
      const tasksData: StudyTask[] = await tasksRes.json();
      const settingsData: StudySettings = await settingsRes.json();

      setSubjects(subjectsData);
      setTasks(tasksData);
      setSettings(settingsData);
      setDailyHours(String(settingsData.daily_study_hours));

      setSelectedSubject((current) => {
        if (subjectsData.some((subject) => subject.id === current)) {
          return current;
        }

        return subjectsData[0]?.id ?? "";
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setToday(getLocalDate());
    loadData();
  }, []);

  async function handleAddSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/api/subjects/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          exam_date: examDate,
          description: description.trim() || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to create subject.");
      }

      setName("");
      setExamDate("");
      setDescription("");
      setShowSubjectForm(false);

      await loadData();

      setSelectedSubject(data.id);
      setSuccess("Subject created successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create subject."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSettings() {
    const hours = Number(dailyHours);

    if (!Number.isFinite(hours) || hours < 0.5 || hours > 24) {
      setError("Daily study hours must be between 0.5 and 24.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/api/study-settings/`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          daily_study_hours: hours,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to save settings.");
      }

      setSettings(data);
      setSuccess("Daily study preferences updated successfully.");
      setShowSettings(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save settings."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleGeneratePlan() {
    if (!selectedSubject) {
      setError("Please select a subject first.");
      return;
    }

    setGenerating(true);
    setError("");
    setSuccess("");
    setUnscheduledTopics([]);

    try {
      const response = await fetch(
        `${API_URL}/api/study-plans/generate/${selectedSubject}`,
        { method: "POST" }
      );

      const data: StudyPlanResult & { detail?: string } =
        await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to generate study plan.");
      }

      await loadData();

      setSuccess(
        `${data.message} ${data.total_created} new ${
          data.total_created === 1 ? "task" : "tasks"
        } created.`
      );

      setUnscheduledTopics(data.unscheduled_topics ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to generate study plan."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleToggleTask(task: StudyTask) {
    if (updatingTask) return;

    setUpdatingTask(task.id);
    setError("");

    const nextStatus = !task.is_completed;

    setTasks((current) =>
      current.map((item) =>
        item.id === task.id
          ? { ...item, is_completed: nextStatus }
          : item
      )
    );

    try {
      const response = await fetch(
        `${API_URL}/api/study-tasks/${task.id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            is_completed: nextStatus,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to update task.");
      }

      setTasks((current) =>
        current.map((item) => (item.id === task.id ? data : item))
      );
    } catch (err) {
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id
            ? { ...item, is_completed: task.is_completed }
            : item
        )
      );

      setError(
        err instanceof Error ? err.message : "Unable to update task."
      );
    } finally {
      setUpdatingTask(null);
    }
  }

  const activeSubject = subjects.find(
    (subject) => subject.id === selectedSubject
  );

  const subjectTasks = tasks
    .filter((task) => task.subject_id === selectedSubject)
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));

  const completedTasks = subjectTasks.filter(
    (task) => task.is_completed
  ).length;

  const pendingTasks = subjectTasks.length - completedTasks;

  const completion =
    subjectTasks.length > 0
      ? Math.round((completedTasks / subjectTasks.length) * 100)
      : 0;

  const todayTasks = subjectTasks.filter(
    (task) => task.scheduled_date === today
  );

  const upcomingTasks = subjectTasks.filter(
    (task) => task.scheduled_date > today
  );

  const overdueTasks = subjectTasks.filter(
    (task) => task.scheduled_date < today && !task.is_completed
  );

  const todayCompleted = todayTasks.filter(
    (task) => task.is_completed
  ).length;

  const todayMinutes = todayTasks.reduce(
    (total, task) => total + task.duration_minutes,
    0
  );

  const totalStudyMinutes = subjectTasks.reduce(
    (total, task) => total + task.duration_minutes,
    0
  );

  const daysRemaining = activeSubject
    ? Math.max(
        0,
        Math.ceil(
          (new Date(`${activeSubject.exam_date}T00:00:00`).getTime() -
            new Date(`${today}T00:00:00`).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  function renderTask(task: StudyTask) {
    const isUpdating = updatingTask === task.id;

    return (
      <div
        key={task.id}
        className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 transition ${
          task.is_completed
            ? "border-emerald-100 bg-emerald-50/40"
            : "border-slate-200 bg-white hover:border-indigo-200"
        }`}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            disabled={Boolean(updatingTask)}
            onClick={() => handleToggleTask(task)}
            aria-label={
              task.is_completed
                ? "Mark task incomplete"
                : "Mark task complete"
            }
            className="mt-0.5 shrink-0 text-slate-300 transition hover:text-emerald-600 disabled:opacity-50"
          >
            {isUpdating ? (
              <LoaderCircle
                size={22}
                className="animate-spin text-indigo-500"
              />
            ) : (
              <CheckCircle2
                size={22}
                className={
                  task.is_completed ? "text-emerald-600" : ""
                }
              />
            )}
          </button>

          <div className="min-w-0">
            <h3
              className={`break-words text-sm font-bold ${
                task.is_completed
                  ? "text-slate-400 line-through"
                  : "text-slate-800"
              }`}
            >
              {task.topic_name}
            </h3>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <CalendarDays size={13} />
                {formatDate(task.scheduled_date)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock3 size={13} />
                {formatDuration(task.duration_minutes)}
              </span>
              <span className="capitalize">{task.difficulty} difficulty</span>
            </div>
          </div>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-[11px] font-bold capitalize ring-1 ring-inset ${
            priorityStyles[task.priority]
          }`}
        >
          {task.priority} priority
        </span>
      </div>
    );
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
          <LoaderCircle size={20} className="animate-spin text-indigo-600" />
          Loading your study planner...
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
              const active = item.href === "/study-planner";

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
            href="/documents"
            className="hidden items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 sm:inline-flex"
          >
            <FileText size={16} />
            Documents
          </Link>
        </div>

        <div className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/study-planner";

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
              <CalendarDays size={14} />
              Plan your preparation
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Intelligent Study Planner
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              Turn your study material into a structured plan. Stay
              consistent, track your progress, and prepare with confidence.
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-indigo-200 hover:text-indigo-600 disabled:opacity-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </section>

        {/* Notifications */}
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
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-7 text-white shadow-lg shadow-indigo-100 sm:p-10">
          <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full border-[45px] border-white/5" />
          <div className="pointer-events-none absolute -bottom-32 right-1/4 h-72 w-72 rounded-full bg-violet-400/10 blur-3xl" />

          <div className="relative z-10 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-indigo-50">
                <Sparkles size={14} />
                Your personalized preparation plan
              </div>

              <h2 className="text-2xl font-extrabold leading-tight sm:text-4xl">
                Make every study session count.
              </h2>

              <p className="mt-3 max-w-xl text-sm leading-7 text-indigo-100 sm:text-base">
                Organize your subjects, generate a schedule from your AI
                analyzed documents, and turn your goals into daily progress.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowSubjectForm(true);
                    setShowSettings(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 transition hover:bg-indigo-50"
                >
                  <Plus size={17} />
                  Add a subject
                </button>

                <Link
                  href="/documents"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15"
                >
                  <FileText size={17} />
                  Manage documents
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:min-w-[270px]">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                <BookOpen size={20} className="text-indigo-100" />
                <p className="mt-4 text-3xl font-extrabold">
                  {subjects.length}
                </p>
                <p className="mt-1 text-xs font-medium text-indigo-100">
                  Subjects
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                <CheckCircle2 size={20} className="text-indigo-100" />
                <p className="mt-4 text-3xl font-extrabold">
                  {completedTasks}
                </p>
                <p className="mt-1 text-xs font-medium text-indigo-100">
                  Tasks completed
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Add subject and settings */}
        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Plus size={21} />
                </div>
                <div>
                  <h2 className="font-bold">Manage subjects</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Add a subject and its exam date.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowSubjectForm((previous) => !previous);
                  setShowSettings(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-indigo-200 hover:text-indigo-600"
              >
                {showSubjectForm ? <X size={14} /> : <Plus size={14} />}
                {showSubjectForm ? "Close" : "Add subject"}
              </button>
            </div>

            {showSubjectForm && (
              <form
                onSubmit={handleAddSubject}
                className="mt-6 space-y-4 border-t border-slate-100 pt-5"
              >
                <div>
                  <label
                    htmlFor="subject-name"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Subject name
                  </label>
                  <input
                    id="subject-name"
                    required
                    minLength={2}
                    maxLength={100}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="e.g. Machine Learning"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="subject-exam-date"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Exam date
                  </label>
                  <input
                    id="subject-exam-date"
                    required
                    type="date"
                    min={today}
                    value={examDate}
                    onChange={(event) => setExamDate(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="subject-description"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Description{" "}
                    <span className="font-normal text-slate-400">
                      (optional)
                    </span>
                  </label>
                  <textarea
                    id="subject-description"
                    rows={2}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Add a short description..."
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <LoaderCircle size={16} className="animate-spin" />
                      Creating subject...
                    </>
                  ) : (
                    <>
                      <Plus size={16} />
                      Create subject
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <Settings2 size={21} />
                </div>
                <div>
                  <h2 className="font-bold">Study preferences</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Set your daily study availability.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowSettings((previous) => !previous);
                  setShowSubjectForm(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-indigo-200 hover:text-indigo-600"
              >
                <Settings2 size={14} />
                {showSettings ? "Close" : "Edit"}
              </button>
            </div>

            <div className="mt-6 rounded-xl bg-slate-50 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    Daily study availability
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Time available for preparation each day.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-extrabold text-indigo-600">
                    {settings?.daily_study_hours ?? 3}h
                  </p>
                  <p className="text-[11px] text-slate-400">per day</p>
                </div>
              </div>

              {showSettings && (
                <div className="mt-5 border-t border-slate-200 pt-5">
                  <label
                    htmlFor="daily-hours"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Available hours per day
                  </label>
                  <input
                    id="daily-hours"
                    type="number"
                    min="0.5"
                    max="24"
                    step="0.5"
                    value={dailyHours}
                    onChange={(event) => setDailyHours(event.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />

                  <button
                    type="button"
                    onClick={handleSaveSettings}
                    disabled={saving}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {saving ? (
                      <LoaderCircle size={16} className="animate-spin" />
                    ) : (
                      <Check size={16} />
                    )}
                    Save preferences
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Subject selector */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <BookOpen size={20} />
                </div>
                <h2 className="text-xl font-extrabold tracking-tight">
                  Your subjects
                </h2>
              </div>
              <p className="mt-2 text-sm text-slate-500">
                Select a subject to view its study plan and preparation progress.
              </p>
            </div>

            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
              {subjects.length} {subjects.length === 1 ? "subject" : "subjects"}
            </span>
          </div>

          {subjects.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
              <BookOpen size={30} className="mx-auto text-slate-400" />
              <h3 className="mt-3 font-bold text-slate-800">
                No subjects added yet
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Create your first subject to start organizing your preparation.
              </p>
              <button
                type="button"
                onClick={() => setShowSubjectForm(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
              >
                <Plus size={16} />
                Add your first subject
              </button>
            </div>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {subjects.map((subject) => {
                const active = selectedSubject === subject.id;
                const subjectTaskList = tasks.filter(
                  (task) => task.subject_id === subject.id
                );
                const subjectCompleted = subjectTaskList.filter(
                  (task) => task.is_completed
                ).length;
                const subjectProgress =
                  subjectTaskList.length > 0
                    ? Math.round(
                        (subjectCompleted / subjectTaskList.length) * 100
                      )
                    : 0;

                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubject(subject.id);
                      setUnscheduledTopics([]);
                      setSuccess("");
                    }}
                    aria-pressed={active}
                    className={`rounded-2xl border p-5 text-left transition ${
                      active
                        ? "border-indigo-300 bg-indigo-50/60 ring-2 ring-indigo-100"
                        : "border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                        <BookOpen size={19} />
                      </div>

                      {active && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                          <Check size={12} />
                          Selected
                        </span>
                      )}
                    </div>

                    <h3 className="mt-4 font-bold text-slate-900">
                      {subject.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Exam: {formatDate(subject.exam_date)}
                    </p>

                    <div className="mt-4 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-500">
                        {subjectCompleted}/{subjectTaskList.length} tasks
                      </span>
                      <span className="font-bold text-indigo-600">
                        {subjectProgress}%
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all"
                        style={{ width: `${subjectProgress}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {subjects.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6">
              <div>
                <p className="text-sm font-bold text-slate-800">
                  Ready to organize your preparation?
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Generate tasks from topics identified in your uploaded documents.
                </p>
              </div>

              <button
                type="button"
                onClick={handleGeneratePlan}
                disabled={!selectedSubject || generating}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <LoaderCircle size={17} className="animate-spin" />
                    Generating plan...
                  </>
                ) : (
                  <>
                    <Sparkles size={17} />
                    Generate study plan
                  </>
                )}
              </button>
            </div>
          )}

          {unscheduledTopics.length > 0 && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <h3 className="text-sm font-bold text-amber-800">
                Some topics could not be scheduled
              </h3>
              <p className="mt-1 text-xs text-amber-700">
                There wasn't enough available study time before the exam.
              </p>
              <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-amber-800">
                {unscheduledTopics.map((topic, index) => (
                  <li key={`${topic}-${index}`}>{topic}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Selected subject workspace */}
        {activeSubject && (
          <>
            {/* Subject banner */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-600">
                  Current preparation
                </p>
                <h2 className="mt-1 text-xl font-extrabold">
                  {activeSubject.name}
                </h2>
                {activeSubject.description && (
                  <p className="mt-1 text-sm text-slate-500">
                    {activeSubject.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 rounded-xl bg-amber-50 px-4 py-3">
                <CalendarDays size={20} className="text-amber-600" />
                <div>
                  <p className="text-lg font-extrabold text-amber-700">
                    {daysRemaining}
                  </p>
                  <p className="text-[11px] font-semibold text-amber-700">
                    Days until exam
                  </p>
                </div>
              </div>
            </section>

            {/* Stats */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-500">
                    Total tasks
                  </span>
                  <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                    <BookOpen size={19} />
                  </div>
                </div>
                <p className="mt-4 text-3xl font-extrabold">
                  {subjectTasks.length}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Planned study sessions
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-500">
                    Completed
                  </span>
                  <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                    <CheckCircle2 size={19} />
                  </div>
                </div>
                <p className="mt-4 text-3xl font-extrabold text-emerald-600">
                  {completedTasks}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Tasks successfully completed
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-500">
                    Pending
                  </span>
                  <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                    <Clock3 size={19} />
                  </div>
                </div>
                <p className="mt-4 text-3xl font-extrabold text-amber-600">
                  {pendingTasks}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Tasks remaining
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-500">
                    Overall progress
                  </span>
                  <div className="rounded-xl bg-violet-50 p-2.5 text-violet-600">
                    <TrendingUp size={19} />
                  </div>
                </div>
                <p className="mt-4 text-3xl font-extrabold text-indigo-600">
                  {completion}%
                </p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                    style={{ width: `${completion}%` }}
                  />
                </div>
              </div>
            </section>

            {/* Daily progress */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                      <Target size={20} />
                    </div>
                    <h2 className="text-xl font-extrabold">
                      Daily study progress
                    </h2>
                  </div>
                  <p className="mt-2 text-sm text-slate-500">
                    Your progress for {formatDate(today)}.
                  </p>
                </div>

                <span className="text-2xl font-extrabold text-indigo-600">
                  {todayTasks.length > 0
                    ? Math.round((todayCompleted / todayTasks.length) * 100)
                    : 0}
                  %
                </span>
              </div>

              <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-500"
                  style={{
                    width: `${
                      todayTasks.length > 0
                        ? (todayCompleted / todayTasks.length) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <span className="font-semibold text-slate-600">
                  {todayCompleted} of {todayTasks.length} tasks completed
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <Clock3 size={15} />
                  {formatDuration(todayMinutes)} planned today
                </span>
              </div>
            </section>

            {/* Today's and upcoming tasks */}
            <section className="grid gap-6 xl:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                        <CalendarDays size={19} />
                      </div>
                      <h2 className="text-lg font-extrabold">
                        Today's tasks
                      </h2>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Complete your planned sessions for today.
                    </p>
                  </div>

                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                    {todayTasks.length} tasks
                  </span>
                </div>

                <div className="mt-5 space-y-3">
                  {todayTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-9 text-center">
                      <CheckCircle2
                        size={27}
                        className="mx-auto text-slate-400"
                      />
                      <p className="mt-3 text-sm font-bold text-slate-700">
                        No tasks scheduled for today
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Generate a study plan to organize your preparation.
                      </p>
                    </div>
                  ) : (
                    todayTasks.map(renderTask)
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="rounded-lg bg-violet-50 p-2 text-violet-600">
                        <Clock3 size={19} />
                      </div>
                      <h2 className="text-lg font-extrabold">
                        Upcoming tasks
                      </h2>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Your next scheduled study sessions.
                    </p>
                  </div>

                  <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">
                    {upcomingTasks.length} tasks
                  </span>
                </div>

                <div className="mt-5 space-y-3">
                  {upcomingTasks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-9 text-center">
                      <CalendarDays
                        size={27}
                        className="mx-auto text-slate-400"
                      />
                      <p className="mt-3 text-sm font-bold text-slate-700">
                        No upcoming tasks
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Your future study sessions will appear here.
                      </p>
                    </div>
                  ) : (
                    upcomingTasks.map(renderTask)
                  )}
                </div>
              </div>
            </section>

            {/* Overdue tasks */}
            {overdueTasks.length > 0 && (
              <section className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6">
                <div className="flex items-center gap-2">
                  <Clock3 size={19} className="text-rose-600" />
                  <h2 className="font-extrabold text-rose-800">
                    Pending past sessions
                  </h2>
                  <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700">
                    {overdueTasks.length}
                  </span>
                </div>
                <p className="mt-1 text-sm text-rose-700">
                  These tasks are scheduled for earlier dates and are not yet completed.
                </p>
                <div className="mt-4 space-y-3">
                  {overdueTasks.map(renderTask)}
                </div>
              </section>
            )}

            {/* Study summary */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                  <Zap size={20} />
                </div>
                <h2 className="text-xl font-extrabold">
                  Preparation summary
                </h2>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Total planned study time
                  </p>
                  <p className="mt-2 text-2xl font-extrabold text-slate-900">
                    {formatDuration(totalStudyMinutes)}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Daily study target
                  </p>
                  <p className="mt-2 text-2xl font-extrabold text-slate-900">
                    {settings?.daily_study_hours ?? 3} hours
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Exam date
                  </p>
                  <p className="mt-2 text-2xl font-extrabold text-slate-900">
                    {formatDate(activeSubject.exam_date)}
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        {/* No selected subject */}
        {subjects.length === 0 && (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <GraduationCap
              size={36}
              className="mx-auto text-slate-400"
            />
            <h2 className="mt-4 text-lg font-extrabold">
              Your study workspace is ready
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              Add a subject with its exam date to get started. Once your
              documents are uploaded and analyzed, you can generate a
              personalized study plan.
            </p>
            <button
              type="button"
              onClick={() => setShowSubjectForm(true)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-700"
            >
              <Plus size={16} />
              Create your first subject
            </button>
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
              Small steps. Consistent progress.
            </span>
          </div>
        </footer>
      </div>
    </main>
  );
}
