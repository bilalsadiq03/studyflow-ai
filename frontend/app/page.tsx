
"use client";

import { useCallback, useEffect, useState } from "react";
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
  ListChecks,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  Target,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";

const API_URL =
  process.env.NEXT_API_URL || "https://studyflow-ai-mvvv.onrender.com/";

interface DashboardStats {
  total_documents: number;
  total_subjects: number;
  total_quizzes: number;
  completed_tasks: number;
  total_tasks: number;
  completion_percentage: number;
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
}

interface SubjectProgress {
  id: string;
  name: string;
  exam_date: string;
  total_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  completion_percentage: number;
}

interface UpcomingExam {
  id: string;
  name: string;
  exam_date: string;
  days_remaining: number;
  description?: string | null;
}

interface RecentDocument {
  id: string;
  filename: string;
  file_size: number;
  page_count: number;
  created_at: string;
}

interface RecentQuizAttempt {
  id: string;
  quiz_id: string;
  quiz_title: string;
  topic_name: string | null;
  subject_name: string;
  score: number;
  total_questions: number;
  percentage: number;
  completed_at: string;
}

interface DashboardData {
  stats: DashboardStats;
  today_tasks: StudyTask[];
  subject_progress: SubjectProgress[];
  upcoming_exams: UpcomingExam[];
  recent_documents: RecentDocument[];
  recent_quiz_attempts: RecentQuizAttempt[];
}

const navigation = [
  { label: "Overview", href: "/", icon: Target },
  { label: "Documents", href: "/documents", icon: FileText },
  { label: "Study Planner", href: "/study-planner", icon: CalendarDays },
  { label: "Quiz Center", href: "/quizzes", icon: Brain },
];

const modules = [
  {
    title: "Study Documents",
    description: "Upload PDFs and let AI organize your study material.",
    href: "/documents",
    icon: FileText,
    iconStyle: "bg-blue-50 text-blue-600",
    action: "Manage documents",
  },
  {
    title: "Study Planner",
    description: "Create study plans and manage your upcoming tasks.",
    href: "/study-planner",
    icon: CalendarDays,
    iconStyle: "bg-violet-50 text-violet-600",
    action: "Open planner",
  },
  {
    title: "AI Quiz Center",
    description: "Generate topic-wise quizzes and evaluate yourself.",
    href: "/quizzes",
    icon: Brain,
    iconStyle: "bg-emerald-50 text-emerald-600",
    action: "Practice now",
  },
];

function formatDate(date: string) {
  if (!date) return "—";

  // Parse date-only values in local time to avoid timezone shifts.
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00`)
    : new Date(date);

  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatFileSize(bytes: number) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingTask, setUpdatingTask] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      setError("");

      const response = await fetch(`${API_URL}/api/dashboard/`);

      if (!response.ok) {
        throw new Error("Unable to load dashboard data.");
      }

      const data: DashboardData = await response.json();
      setDashboard(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleTaskToggle = async (task: StudyTask) => {
    if (updatingTask) return;

    setUpdatingTask(task.id);

    // Optimistic update
    setDashboard((previous) => {
      if (!previous) return previous;

      const updatedTasks = previous.today_tasks.map((item) =>
        item.id === task.id
          ? { ...item, is_completed: !item.is_completed }
          : item
      );

      const completedDelta = task.is_completed ? -1 : 1;
      const updatedCompleted =
        previous.stats.completed_tasks + completedDelta;

      return {
        ...previous,
        today_tasks: updatedTasks,
        stats: {
          ...previous.stats,
          completed_tasks: updatedCompleted,
          completion_percentage:
            previous.stats.total_tasks > 0
              ? Math.round(
                  (updatedCompleted / previous.stats.total_tasks) * 10000
                ) / 100
              : 0,
        },
      };
    });

    try {
      const response = await fetch(
        `${API_URL}/api/study-tasks/${task.id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            is_completed: !task.is_completed,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to update task.");
      }

      await loadDashboard();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update task."
      );

      await loadDashboard();
    } finally {
      setUpdatingTask(null);
    }
  };

  const stats = dashboard?.stats;

  const statCards = [
    {
      label: "Study documents",
      value: stats?.total_documents ?? 0,
      icon: FileText,
      iconStyle: "bg-blue-50 text-blue-600",
      description: "Uploaded resources",
    },
    {
      label: "Subjects",
      value: stats?.total_subjects ?? 0,
      icon: BookOpen,
      iconStyle: "bg-violet-50 text-violet-600",
      description: "Subjects you're studying",
    },
    {
      label: "AI quizzes",
      value: stats?.total_quizzes ?? 0,
      icon: Brain,
      iconStyle: "bg-emerald-50 text-emerald-600",
      description: "Generated practice tests",
    },
    {
      label: "Tasks completed",
      value: `${stats?.completed_tasks ?? 0}/${stats?.total_tasks ?? 0}`,
      icon: CheckCircle2,
      iconStyle: "bg-amber-50 text-amber-600",
      description: "Overall study tasks",
    },
  ];

  const todayTasks = dashboard?.today_tasks ?? [];

  const completedToday = todayTasks.filter(
    (task) => task.is_completed
  ).length;

  const todayProgress =
    todayTasks.length > 0
      ? Math.round((completedToday / todayTasks.length) * 100)
      : 0;

  const totalMinutes = todayTasks.reduce(
    (total, task) => total + task.duration_minutes,
    0
  );

  const priorityStyles = {
    high: "bg-rose-50 text-rose-700 ring-rose-100",
    medium: "bg-amber-50 text-amber-700 ring-amber-100",
    low: "bg-slate-100 text-slate-600 ring-slate-200",
  };

  return (
    <main className="min-h-screen bg-[#f8fafc] text-slate-900">
      {/* Top navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-5 px-5 sm:px-8 lg:px-10">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
              <GraduationCap size={21} />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              StudyFlow<span className="text-indigo-600"> AI</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = item.href === "/";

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

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              aria-label="Refresh dashboard"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-indigo-600 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
            </button>

            <Link
              href="/documents"
              className="hidden items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:inline-flex"
            >
              <Upload size={16} />
              Upload notes
            </Link>
          </div>
        </div>

        {/* Mobile navigation */}
        <div className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = item.href === "/";

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                  active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-500 hover:bg-slate-50"
                }`}
              >
                <Icon size={15} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] space-y-9 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        {/* Welcome section */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 px-6 py-9 text-white shadow-xl shadow-indigo-100 sm:px-10 sm:py-11">
          <div className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border-[45px] border-white/5" />
          <div className="pointer-events-none absolute -bottom-36 right-48 h-72 w-72 rounded-full bg-white/5 blur-3xl" />

          <div className="relative z-10 max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-indigo-50">
              <Sparkles size={14} />
              YOUR PERSONAL STUDY WORKSPACE
            </div>

            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              Prepare smarter.
              <br />
              Learn with confidence.
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-7 text-indigo-100 sm:text-base">
              Your study materials, personalized plans, and AI-powered
              quizzes — all in one place. Make every study session count.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/study-planner"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-50"
              >
                Open Study Planner
                <ArrowRight size={16} />
              </Link>

              <Link
                href="/quizzes"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <Brain size={16} />
                Practice a quiz
              </Link>
            </div>
          </div>

          <div className="pointer-events-none absolute bottom-0 right-10 hidden h-52 w-52 items-center justify-center rounded-t-full border border-white/10 bg-white/5 lg:flex">
            <GraduationCap size={100} strokeWidth={1} className="text-white/50" />
          </div>
        </section>

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            <div className="flex items-center gap-2">
              <X size={17} />
              {error}
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
              className="shrink-0 rounded p-1 hover:bg-rose-100"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Overview statistics */}
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
                Your workspace
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                Preparation overview
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                A snapshot of your learning progress.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-400">
              {loading ? "Updating..." : "Live dashboard data"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {statCards.map((stat) => {
              const Icon = stat.icon;

              return (
                <div
                  key={stat.label}
                  className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-500">
                        {stat.label}
                      </p>
                      <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">
                        {loading ? "—" : stat.value}
                      </p>
                    </div>

                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${stat.iconStyle}`}
                    >
                      <Icon size={21} />
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-slate-400">
                    {stat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Today's study plan */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-5 sm:px-8">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <ListChecks size={22} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Today&apos;s Study Plan
                </h2>
                <p className="mt-0.5 text-sm text-slate-500">
                  Stay consistent and complete your daily goals.
                </p>
              </div>
            </div>

            <Link
              href="/study-planner"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 transition hover:text-indigo-700"
            >
              View full planner
              <ArrowRight size={16} />
            </Link>
          </div>

          <div className="p-6 sm:p-8">
            {/* Daily progress */}
            <div className="rounded-2xl bg-slate-50 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Target size={17} className="text-indigo-600" />
                    <p className="text-sm font-bold text-slate-800">
                      Daily progress
                    </p>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-500">
                    {loading
                      ? "Loading your tasks..."
                      : `${completedToday} of ${todayTasks.length} tasks completed today`}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-2xl font-extrabold tracking-tight text-indigo-600">
                    {loading ? "—" : `${todayProgress}%`}
                  </p>
                </div>
              </div>

              <div
                className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-valuenow={todayProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Today's study progress"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 transition-all duration-500"
                  style={{ width: `${todayProgress}%` }}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-500" />
                  {completedToday} completed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 size={15} className="text-indigo-500" />
                  {loading
                    ? "Calculating..."
                    : `${(totalMinutes / 60).toFixed(1)} hours planned`}
                </span>
              </div>
            </div>

            {/* Task list */}
            <div className="mt-6 space-y-3">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                  <LoaderCircle className="animate-spin" size={18} />
                  Loading today&apos;s tasks...
                </div>
              ) : todayTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-500">
                    <GraduationCap size={25} />
                  </div>
                  <h3 className="mt-4 font-bold text-slate-800">
                    No tasks scheduled for today
                  </h3>
                  <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">
                    Generate a study plan to organize your preparation and
                    keep track of your daily goals.
                  </p>
                  <Link
                    href="/study-planner"
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Open Study Planner
                    <ArrowRight size={15} />
                  </Link>
                </div>
              ) : (
                todayTasks.map((task) => (
                  <div
                    key={task.id}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 transition ${
                      task.is_completed
                        ? "border-emerald-100 bg-emerald-50/40"
                        : "border-slate-200 hover:border-indigo-200 hover:bg-slate-50/60"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <button
                        type="button"
                        disabled={updatingTask === task.id}
                        onClick={() => handleTaskToggle(task)}
                        aria-label={
                          task.is_completed
                            ? "Mark task incomplete"
                            : "Mark task complete"
                        }
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition disabled:opacity-50 ${
                          task.is_completed
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-slate-300 bg-white text-transparent hover:border-indigo-500"
                        }`}
                      >
                        {updatingTask === task.id ? (
                          <LoaderCircle
                            size={15}
                            className="animate-spin text-indigo-600"
                          />
                        ) : (
                          <Check size={15} />
                        )}
                      </button>

                      <div className="min-w-0">
                        <h3
                          className={`truncate text-sm font-bold ${
                            task.is_completed
                              ? "text-slate-400 line-through"
                              : "text-slate-800"
                          }`}
                        >
                          {task.topic_name}
                        </h3>
                        <p className="mt-1 text-xs capitalize text-slate-500">
                          {task.difficulty} difficulty
                          <span className="mx-1.5 text-slate-300">·</span>
                          {task.duration_minutes} minutes
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 pl-10 sm:pl-0">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold capitalize ring-1 ring-inset ${
                          priorityStyles[task.priority]
                        }`}
                      >
                        {task.priority} priority
                      </span>
                      <span className="whitespace-nowrap text-xs font-semibold text-slate-500">
                        {task.duration_minutes} min
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Subject progress */}
        <section>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
                Your learning journey
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                Subject-wise progress
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Track how much of your preparation is complete in each subject.
              </p>
            </div>

            <Link
              href="/study-planner"
              className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Manage subjects
              <ArrowRight size={15} />
            </Link>
          </div>

          {!loading && (dashboard?.subject_progress ?? []).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
              <BookOpen size={30} className="mx-auto text-slate-400" />
              <p className="mt-3 font-bold text-slate-800">
                No subjects added yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Add subjects and generate study plans to track your progress.
              </p>
              <Link
                href="/study-planner"
                className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-indigo-600"
              >
                Open Study Planner
                <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {(dashboard?.subject_progress ?? []).map((subject) => (
                <div
                  key={subject.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-indigo-200 hover:shadow-md sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-slate-900">
                        {subject.name}
                      </h3>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <CalendarDays size={13} />
                        Exam: {formatDate(subject.exam_date)}
                      </p>
                    </div>

                    <span className="text-xl font-extrabold text-indigo-600">
                      {subject.completion_percentage}%
                    </span>
                  </div>

                  <div
                    className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-valuenow={subject.completion_percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${subject.name} preparation progress`}
                  >
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                      style={{
                        width: `${subject.completion_percentage}%`,
                      }}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
                    <span className="text-emerald-600">
                      {subject.completed_tasks} completed
                    </span>
                    <span className="text-slate-500">
                      {subject.pending_tasks} pending
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-slate-400">
                    {subject.total_tasks} total study tasks
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming exams */}
        <section>
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              Stay prepared
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              Upcoming exams
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Keep track of your exam schedule and preparation.
            </p>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Loading upcoming exams...
            </div>
          ) : (dashboard?.upcoming_exams ?? []).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
              <CalendarDays size={30} className="mx-auto text-slate-400" />
              <h3 className="mt-3 font-bold text-slate-800">
                No upcoming exams
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Add exam dates in your Study Planner to see them here.
              </p>
              <Link
                href="/study-planner"
                className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-indigo-600"
              >
                Manage subjects
                <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {(dashboard?.upcoming_exams ?? []).map((exam) => {
                const progress = dashboard?.subject_progress.find(
                  (subject) => subject.id === exam.id
                );

                const urgent = exam.days_remaining <= 3;
                const approaching = exam.days_remaining <= 7;

                return (
                  <div
                    key={exam.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-indigo-200 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-bold text-slate-900">
                          {exam.name}
                        </h3>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                          <CalendarDays size={13} />
                          {formatDate(exam.exam_date)}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                          urgent
                            ? "bg-rose-50 text-rose-700"
                            : approaching
                              ? "bg-amber-50 text-amber-700"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {exam.days_remaining === 0
                          ? "Today"
                          : `${exam.days_remaining} days left`}
                      </span>
                    </div>

                    <div className="mt-6">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-500">
                          Preparation
                        </span>
                        <span className="font-bold text-slate-800">
                          {progress?.completion_percentage ?? 0}%
                        </span>
                      </div>

                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{
                            width: `${progress?.completion_percentage ?? 0}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {progress?.completed_tasks ?? 0} of{" "}
                        {progress?.total_tasks ?? 0} tasks completed
                      </span>
                      <Link
                        href="/study-planner"
                        className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:text-indigo-700"
                      >
                        View plan
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent activity */}
        <section>
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              Your activity
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              Recent activity
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Keep track of your latest uploads and quiz performance.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Recent documents */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <FileText size={19} />
                  </div>
                  <h3 className="font-bold text-slate-900">
                    Recent documents
                  </h3>
                </div>

                <Link
                  href="/documents"
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700"
                >
                  View all
                  <ArrowRight size={14} />
                </Link>
              </div>

              <div className="mt-5 space-y-4">
                {loading ? (
                  <p className="py-5 text-center text-sm text-slate-500">
                    Loading documents...
                  </p>
                ) : (dashboard?.recent_documents ?? []).length === 0 ? (
                  <div className="py-7 text-center">
                    <FileText
                      size={25}
                      className="mx-auto text-slate-300"
                    />
                    <p className="mt-2 text-sm text-slate-500">
                      No documents uploaded yet.
                    </p>
                    <Link
                      href="/documents"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-indigo-600"
                    >
                      Upload your first document
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                ) : (
                  (dashboard?.recent_documents ?? []).map((document) => (
                    <div
                      key={document.id}
                      className="flex min-w-0 items-center gap-3"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                        <FileText size={19} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-800">
                          {document.filename}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {document.page_count} pages
                          <span className="mx-1.5 text-slate-300">·</span>
                          {formatFileSize(document.file_size)}
                        </p>
                      </div>

                      <span className="shrink-0 text-right text-xs text-slate-400">
                        {formatDate(document.created_at)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent quiz attempts */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <Brain size={19} />
                  </div>
                  <h3 className="font-bold text-slate-900">
                    Recent quiz attempts
                  </h3>
                </div>

                <Link
                  href="/quizzes"
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700"
                >
                  View all
                  <ArrowRight size={14} />
                </Link>
              </div>

              <div className="mt-5 space-y-4">
                {loading ? (
                  <p className="py-5 text-center text-sm text-slate-500">
                    Loading quiz attempts...
                  </p>
                ) : (dashboard?.recent_quiz_attempts ?? []).length === 0 ? (
                  <div className="py-7 text-center">
                    <Brain size={25} className="mx-auto text-slate-300" />
                    <p className="mt-2 text-sm text-slate-500">
                      No completed quizzes yet.
                    </p>
                    <Link
                      href="/quizzes"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-indigo-600"
                    >
                      Start practicing
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                ) : (
                  (dashboard?.recent_quiz_attempts ?? []).map((attempt) => (
                    <div
                      key={attempt.id}
                      className="flex min-w-0 items-center gap-3"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                        <Brain size={19} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-800">
                          {attempt.quiz_title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {attempt.subject_name}
                          <span className="mx-1.5 text-slate-300">·</span>
                          {attempt.score}/{attempt.total_questions} correct
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm font-extrabold text-emerald-600">
                          {attempt.percentage}%
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {formatDate(attempt.completed_at)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Workspace modules */}
        <section>
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">
              Explore StudyFlow
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              Your workspace
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Jump directly into any part of your preparation.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {modules.map((module) => {
              const Icon = module.icon;

              return (
                <Link
                  href={module.href}
                  key={module.title}
                  className="group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-50"
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${module.iconStyle}`}
                  >
                    <Icon size={23} />
                  </div>

                  <h3 className="mt-5 text-lg font-bold text-slate-900">
                    {module.title}
                  </h3>

                  <p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">
                    {module.description}
                  </p>

                  <p className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-indigo-600">
                    {module.action}
                    <ArrowRight
                      size={16}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-slate-200 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <span className="font-semibold text-slate-500">
              StudyFlow AI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp size={14} />
              Make every study session count.
            </span>
          </div>
        </footer>
      </div>
    </main>
  );
}
