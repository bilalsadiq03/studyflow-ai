
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface DashboardStats {
  documents: number;
  subjects: number;
  quizzes: number;
  completedTasks: number;
  totalTasks: number;
}

const modules = [
  {
    title: "Study Documents",
    description: "Upload PDFs and let AI organize your study material.",
    href: "/documents",
    icon: "📚",
    color: "bg-blue-50 text-blue-700",
    action: "Manage documents",
  },
  {
    title: "Study Planner",
    description: "Create study plans and manage your upcoming tasks.",
    href: "/study-planner",
    icon: "📅",
    color: "bg-violet-50 text-violet-700",
    action: "Open planner",
  },
  {
    title: "AI Quiz Center",
    description: "Generate topic-wise quizzes and evaluate yourself.",
    href: "/quizzes",
    icon: "🧠",
    color: "bg-emerald-50 text-emerald-700",
    action: "Practice now",
  },
];

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats>({
    documents: 0,
    subjects: 0,
    quizzes: 0,
    completedTasks: 0,
    totalTasks: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [documentsRes, subjectsRes, quizzesRes, tasksRes] =
          await Promise.all([
            fetch(`${API_URL}/api/documents/`),
            fetch(`${API_URL}/api/subjects/`),
            fetch(`${API_URL}/api/quizzes/`),
            fetch(`${API_URL}/api/study-tasks/`),
          ]);

        if (
          !documentsRes.ok ||
          !subjectsRes.ok ||
          !quizzesRes.ok ||
          !tasksRes.ok
        ) {
          throw new Error("Unable to load dashboard statistics.");
        }

        const [documentsData, subjects, quizzes, tasks] =
          await Promise.all([
            documentsRes.json(),
            subjectsRes.json(),
            quizzesRes.json(),
            tasksRes.json(),
          ]);

        const taskList = Array.isArray(tasks) ? tasks : tasks.tasks || [];

        setStats({
          documents: documentsData.documents?.length ?? 0,
          subjects: subjects.length,
          quizzes: quizzes.length,
          completedTasks: taskList.filter(
            (task: { is_completed: boolean }) => task.is_completed
          ).length,
          totalTasks: taskList.length,
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load dashboard."
        );
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  const statCards = [
    {
      label: "Study Documents",
      value: stats.documents,
      icon: "📄",
    },
    {
      label: "Subjects",
      value: stats.subjects,
      icon: "📘",
    },
    {
      label: "AI Quizzes",
      value: stats.quizzes,
      icon: "🧠",
    },
    {
      label: "Tasks Completed",
      value: `${stats.completedTasks}/${stats.totalTasks}`,
      icon: "✓",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-7xl space-y-9">

        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-2xl font-extrabold tracking-tight text-slate-900">
            StudyFlow<span className="text-blue-600"> AI</span>
          </Link>

          <span className="rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700">
            Your learning workspace
          </span>
        </header>

        <section className="overflow-hidden rounded-2xl bg-slate-900 p-8 text-white sm:p-12">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-widest text-blue-300">
              Your personal study assistant
            </p>

            <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-5xl">
              Prepare smarter.
              <br />
              Learn with confidence.
            </h1>

            <p className="mt-5 max-w-xl leading-7 text-slate-300">
              Keep your study materials organized, build personalized
              study plans, and test your knowledge with AI-powered quizzes.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/study-planner"
                className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
              >
                Open Study Planner →
              </Link>

              <Link
                href="/documents"
                className="rounded-lg border border-slate-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Upload Documents
              </Link>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-5">
            <h2 className="text-xl font-bold text-slate-900">
              Your Overview
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              A snapshot of your preparation.
            </p>
          </div>

          {error && (
            <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {statCards.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-500">
                    {stat.label}
                  </span>
                  <span className="text-xl">{stat.icon}</span>
                </div>

                <p className="mt-4 text-3xl font-bold text-slate-900">
                  {loading ? "—" : stat.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-5">
            <h2 className="text-xl font-bold text-slate-900">
              Your Workspace
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Jump directly into any part of your preparation.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {modules.map((module) => (
              <Link
                href={module.href}
                key={module.title}
                className="group rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-300 hover:shadow-md"
              >
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl text-2xl ${module.color}`}>
                  {module.icon}
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-900">
                  {module.title}
                </h3>

                <p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">
                  {module.description}
                </p>

                <p className="mt-5 text-sm font-semibold text-blue-600 group-hover:underline">
                  {module.action} →
                </p>
              </Link>
            ))}
          </div>
        </section>

        <footer className="border-t border-slate-200 pt-6 text-center text-sm text-slate-400">
          StudyFlow AI · Make every study session count.
        </footer>

      </div>
    </main>
  );
}
