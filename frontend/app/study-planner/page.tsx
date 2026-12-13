"use client";

import { useEffect, useState } from "react";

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
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const today = new Date().toLocaleDateString("en-CA");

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

      if (subjectsData.length > 0) {
        setSelectedSubject((current) =>
          current || subjectsData[0].id
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleAddSubject(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/api/subjects/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          exam_date: examDate,
          description: description || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to create subject.");
      }

      setName("");
      setExamDate("");
      setDescription("");
      setSelectedSubject(data.id);
      setSuccess("Subject added successfully.");

      await loadData();
      setSelectedSubject(data.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSettings() {
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/api/study-settings/`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          daily_study_hours: Number(dailyHours),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to save settings.");
      }

      setSettings(data);
      setSuccess("Daily study hours updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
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
        `${data.message} ${data.total_created} new tasks created.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleToggleTask(task: StudyTask) {
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/study-tasks/${task.id}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            is_completed: !task.is_completed,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to update task.");
      }

      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? data : item
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    }
  }

  const subjectTasks = tasks.filter(
    (task) => task.subject_id === selectedSubject
  );

  const completedTasks = subjectTasks.filter(
    (task) => task.is_completed
  ).length;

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

  function formatDate(value: string) {
    return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function priorityColor(priority: StudyTask["priority"]) {
    if (priority === "high") return "bg-red-100 text-red-700";
    if (priority === "medium") return "bg-yellow-100 text-yellow-700";
    return "bg-green-100 text-green-700";
  }

  function renderTask(task: StudyTask) {
    return (
      <div
        key={task.id}
        className="flex items-start justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4"
      >
        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={task.is_completed}
            onChange={() => handleToggleTask(task)}
            className="mt-1 h-4 w-4 cursor-pointer"
          />

          <div>
            <p
              className={`font-medium ${
                task.is_completed
                  ? "text-gray-400 line-through"
                  : "text-gray-900"
              }`}
            >
              {task.topic_name}
            </p>

            <p className="mt-1 text-sm text-gray-500">
              {formatDate(task.scheduled_date)} ·{" "}
              {task.duration_minutes} minutes
            </p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${priorityColor(
            task.priority
          )}`}
        >
          {task.priority}
        </span>
      </div>
    );
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Loading your study planner...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 text-gray-900 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            StudyFlow AI
          </p>
          <h1 className="mt-2 text-3xl font-bold">
            Intelligent Study Planner
          </h1>
          <p className="mt-2 text-gray-500">
            Organize your subjects, plan your preparation and track progress.
          </p>
        </header>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Add a subject</h2>

            <form onSubmit={handleAddSubject} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Subject name
                </label>
                <input
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Machine Learning"
                  className="w-full rounded-lg border p-3 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Exam date
                </label>
                <input
                  required
                  type="date"
                  min={today}
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-full rounded-lg border p-3 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Description (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add a short description"
                  rows={2}
                  className="w-full rounded-lg border p-3 outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Add Subject"}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold">Study preferences</h2>

            <div className="mt-5">
              <label className="mb-2 block text-sm font-medium">
                Daily available study hours
              </label>

              <input
                type="number"
                min="0.5"
                max="24"
                step="0.5"
                value={dailyHours}
                onChange={(e) => setDailyHours(e.target.value)}
                className="w-full rounded-lg border p-3 outline-none focus:border-indigo-500"
              />

              <button
                onClick={handleSaveSettings}
                disabled={saving}
                className="mt-4 w-full rounded-lg border border-indigo-600 px-4 py-3 font-semibold text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
              >
                Save Preferences
              </button>

              <p className="mt-3 text-sm text-gray-500">
                Current setting: {settings?.daily_study_hours ?? 3} hours/day
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Your subjects</h2>

          {subjects.length === 0 ? (
            <p className="mt-4 text-gray-500">
              No subjects yet. Add your first subject above.
            </p>
          ) : (
            <>
              <div className="mt-4 flex flex-wrap gap-3">
                {subjects.map((subject) => (
                  <button
                    key={subject.id}
                    onClick={() => setSelectedSubject(subject.id)}
                    className={`rounded-xl border px-4 py-3 text-left ${
                      selectedSubject === subject.id
                        ? "border-indigo-600 bg-indigo-50"
                        : "border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    <p className="font-semibold">{subject.name}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      Exam: {formatDate(subject.exam_date)}
                    </p>
                  </button>
                ))}
              </div>

              <button
                onClick={handleGeneratePlan}
                disabled={!selectedSubject || generating}
                className="mt-6 rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {generating
                  ? "Generating Study Plan..."
                  : "Generate Study Plan"}
              </button>
            </>
          )}
        </section>

        {selectedSubject && (
          <>
            <section className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Total tasks</p>
                <p className="mt-2 text-3xl font-bold">
                  {subjectTasks.length}
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Completed tasks</p>
                <p className="mt-2 text-3xl font-bold text-green-600">
                  {completedTasks}
                </p>
              </div>

              <div className="rounded-2xl border bg-white p-5 shadow-sm">
                <p className="text-sm text-gray-500">Overall progress</p>
                <p className="mt-2 text-3xl font-bold text-indigo-600">
                  {completion}%
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all"
                    style={{ width: `${completion}%` }}
                  />
                </div>
              </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border bg-white p-6 shadow-sm">
                <h2 className="text-xl font-semibold">Today's tasks</h2>

                <div className="mt-4 space-y-3">
                  {todayTasks.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      No tasks scheduled for today.
                    </p>
                  ) : (
                    todayTasks.map(renderTask)
                  )}
                </div>
              </div>

              <div className="rounded-2xl border bg-white p-6 shadow-sm">
                <h2 className="text-xl font-semibold">Upcoming tasks</h2>

                <div className="mt-4 space-y-3">
                  {upcomingTasks.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      No upcoming tasks.
                    </p>
                  ) : (
                    upcomingTasks.map(renderTask)
                  )}
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
