
"use client";

import { useEffect, useState } from "react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// -----------------------------
// Types
// -----------------------------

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


// -----------------------------
// Page
// -----------------------------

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
  const [attemptHistory, setAttemptHistory] =
    useState<Attempt[]>([]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // -----------------------------
  // API helper
  // -----------------------------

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


function updateQuizUrl(quizId?: string, attemptId?: string) {
  const params = new URLSearchParams();

  if (quizId) {
    params.set("quizId", quizId);
  }

  if (attemptId) {
    params.set("attemptId", attemptId);
  }

  const query = params.toString();

  window.history.replaceState(
    {},
    "",
    query ? `${window.location.pathname}?${query}` : window.location.pathname
  );
}


  // -----------------------------
  // Load subjects and quizzes
  // -----------------------------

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

      if (subjectData.length > 0) {
        setSelectedSubject((previous) =>
          previous || subjectData[0].id
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load quiz data."
      );
    } finally {
      setLoading(false);
    }
  }

  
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

        if (data.attempt.completed_at) {
          const savedResult = await apiRequest<QuizResult>(
            `/api/quiz-attempts/${attemptId}/result`
          );

          setCurrentQuiz(data.quiz);
          setResult(savedResult);
          setCurrentAttempt(null);
          setSelectedAnswers({});
        } else {
          setCurrentQuiz(data.quiz);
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


  // -----------------------------
  // Generate quiz
  // -----------------------------

  async function handleGenerateQuiz() {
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

      setSuccess("Quiz generated and saved successfully.");
      setTopicName("");

      await loadData();

      // Open the generated quiz
      setCurrentQuiz(quiz);
      setCurrentAttempt(null);
      setSelectedAnswers({});
      setResult(null);
      setAttemptHistory([]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Quiz generation failed."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // -----------------------------
  // Open existing quiz
  // -----------------------------

  async function handleOpenQuiz(quizId: string) {
    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const quiz = await apiRequest<QuizDetails>(
        `/api/quizzes/${quizId}`
      );

      setCurrentQuiz(quiz);
      updateQuizUrl(quizId);
      setCurrentAttempt(null);
      setSelectedAnswers({});
      setResult(null);
      setAttemptHistory([]);

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to open quiz."
      );
    } finally {
      setActionLoading(false);
    }
  }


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
      err instanceof Error
        ? err.message
        : "Unable to resume quiz attempt."
    );
  } finally {
    setActionLoading(false);
  }
}


  // -----------------------------
  // Load attempt history
  // -----------------------------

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

  // -----------------------------
  // Start quiz attempt
  // -----------------------------

  async function handleStartQuiz() {
    if (!currentQuiz) return;

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      const attempt = await apiRequest<Attempt>(
        `/api/quiz-attempts/${currentQuiz.id}/start`,
        {
          method: "POST",
        }
      );

      setCurrentAttempt(attempt);
      setSelectedAnswers({});
      setResult(null);
      setAttemptHistory([]);

      updateQuizUrl(currentQuiz.id, attempt.id);

      setSuccess("Quiz started. Good luck!");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start quiz."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // -----------------------------
  // Select an answer
  // -----------------------------

  
async function handleSelectAnswer(
  questionId: string,
  answer: string
) {
  if (!currentAttempt) return;

  setSelectedAnswers((previous) => ({
    ...previous,
    [questionId]: answer,
  }));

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
  } catch (err) {
    setError(
      err instanceof Error
        ? `Answer could not be saved: ${err.message}`
        : "Answer could not be saved."
    );
  }
}


  // -----------------------------
  // Submit quiz
  // -----------------------------

  async function handleSubmitQuiz() {
    if (!currentAttempt || !currentQuiz) return;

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
        err instanceof Error
          ? err.message
          : "Unable to submit quiz."
      );
    } finally {
      setActionLoading(false);
    }
  }

  // -----------------------------
  // Reopen saved result
  // -----------------------------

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

  // -----------------------------
  // Helpers
  // -----------------------------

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

  function formatDate(value: string) {
    return new Date(value).toLocaleString();
  }

  const answeredCount = Object.keys(selectedAnswers).length;

  // -----------------------------
  // Loading state
  // -----------------------------

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-8">
        <p className="text-gray-600">Loading quizzes...</p>
      </main>
    );
  }

  // -----------------------------
  // Main UI
  // -----------------------------

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-8">

        {/* Header */}

        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            AI Quiz Center
          </h1>
          <p className="mt-2 text-gray-600">
            Generate quizzes, test your knowledge, and review
            your performance.
          </p>
        </div>

        {/* Messages */}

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

        {/* Generate quiz */}

        {!currentQuiz && (
          <section className="rounded-xl border bg-white p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-gray-900">
              Generate a New Quiz
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Gemini will create questions using your uploaded
              study materials.
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Select Subject
                </label>

                <select
                  value={selectedSubject}
                  onChange={(e) =>
                    setSelectedSubject(e.target.value)
                  }
                  className="w-full rounded-lg border border-gray-300 p-3 text-sm"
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
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Topic Name
                </label>

                <input
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder="e.g. Linear Regression"
                  className="w-full rounded-lg border border-gray-300 p-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Number of Questions
                </label>

                <select
                  value={questionCount}
                  onChange={(e) =>
                    setQuestionCount(Number(e.target.value))
                  }
                  className="w-full rounded-lg border border-gray-300 p-3 text-sm"
                >
                  {[5, 10, 15, 20].map((count) => (
                    <option key={count} value={count}>
                      {count} Questions
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Difficulty
                </label>

                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-3 text-sm"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>

            <button
              onClick={handleGenerateQuiz}
              disabled={actionLoading || !subjects.length}
              className="mt-6 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {actionLoading ? "Generating..." : "Generate Quiz"}
            </button>

            {!subjects.length && (
              <p className="mt-3 text-sm text-amber-700">
                Create a subject and assign analyzed documents
                before generating a quiz.
              </p>
            )}
          </section>
        )}

        {/* Quiz library */}

        {!currentQuiz && (
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">
                Your Quiz Library
              </h2>

              <button
                onClick={loadData}
                className="text-sm font-medium text-blue-600 hover:underline"
              >
                Refresh
              </button>
            </div>

            {quizzes.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-white p-10 text-center">
                <h3 className="font-semibold text-gray-800">
                  No quizzes yet
                </h3>
                <p className="mt-2 text-sm text-gray-500">
                  Generate your first quiz to get started.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {quizzes.map((quiz) => (
                  <div
                    key={quiz.id}
                    className="rounded-xl border bg-white p-5 shadow-sm"
                  >
                    <h3 className="font-semibold text-gray-900">
                      {quiz.title}
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                      {quiz.topic_name || "General"}
                    </p>

                    <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
                      <span>{quiz.question_count} questions</span>
                      <span>
                        {new Date(quiz.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <button
                      onClick={() => handleOpenQuiz(quiz.id)}
                      disabled={actionLoading}
                      className="mt-5 w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                    >
                      Open Quiz
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Selected quiz */}

        {currentQuiz && !result && (
          <section className="space-y-6">

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <button
                  onClick={closeQuiz}
                  className="mb-2 text-sm text-blue-600 hover:underline"
                >
                  ← Back to Quiz Library
                </button>

                <h2 className="text-2xl font-bold text-gray-900">
                  {currentQuiz.title}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {currentQuiz.questions.length} questions
                </p>
              </div>

              {!currentAttempt && (
                <button
                  onClick={() => handleLoadHistory(currentQuiz.id)}
                  disabled={actionLoading}
                  className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  View Attempt History
                </button>
              )}
            </div>

            {/* Attempt history */}

            {attemptHistory.length > 0 && !currentAttempt && (
              <div className="rounded-xl border bg-white p-5">
                <h3 className="font-semibold text-gray-900">
                  Previous Attempts
                </h3>

                <div className="mt-4 space-y-3">
                  {attemptHistory.map((attempt) => (
                    <div
                      key={attempt.id}
                      className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 last:border-0"
                    >
                      <div>
                        <p className="text-sm font-medium text-gray-800">
                          Score: {attempt.score}/{attempt.total_questions}
                        </p>

                        <p className="text-xs text-gray-500">
                          {formatDate(attempt.started_at)}
                        </p>
                      </div>

                      {attempt.completed_at ? (
  <button
    onClick={() => handleViewResult(attempt.id)}
    disabled={actionLoading}
    className="text-sm font-medium text-blue-600 hover:underline"
  >
    View Result
  </button>
) : (
  <button
    onClick={() =>
      handleResumeAttempt(currentQuiz.id, attempt.id)
    }
    disabled={actionLoading}
    className="text-sm font-medium text-amber-600 hover:underline"
  >
    Resume Attempt
  </button>
)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Start screen */}

            {!currentAttempt && (
              <div className="rounded-xl border bg-white p-8 text-center">
                <p className="text-gray-600">
                  This quiz contains {currentQuiz.questions.length} questions.
                </p>

                <p className="mt-2 text-sm text-gray-500">
                  Your answers will be evaluated after submission.
                </p>

                <button
                  onClick={handleStartQuiz}
                  disabled={actionLoading}
                  className="mt-6 rounded-lg bg-blue-600 px-8 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {actionLoading ? "Starting..." : "Start Quiz"}
                </button>
              </div>
            )}

            {/* Active quiz */}

            {currentAttempt && (
              <>
                <div className="rounded-xl border bg-white p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-gray-700">
                      Your Progress
                    </span>

                    <span className="text-gray-500">
                      {answeredCount}/{currentQuiz.questions.length} answered
                    </span>
                  </div>

                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{
                        width: `${
                          (answeredCount /
                            currentQuiz.questions.length) *
                          100
                        }%`,
                      }}
                    />
                  </div>
                </div>

                {currentQuiz.questions.map((question, index) => (
                  <div
                    key={question.id}
                    className="rounded-xl border bg-white p-6 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold text-gray-900">
                        Q{index + 1}. {question.question_text}
                      </h3>

                      <span className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">
                        {question.difficulty}
                      </span>
                    </div>

                    <div className="mt-5 space-y-3">
                      {question.options.map((option, optionIndex) => {
                        const answer = ["A", "B", "C", "D"][optionIndex];
                        const selected =
                          selectedAnswers[question.id] === answer;

                        return (
                          <button
                            key={answer}
                            onClick={() =>
                              handleSelectAnswer(question.id, answer)
                            }
                            className={`flex w-full items-start gap-3 rounded-lg border p-4 text-left text-sm transition ${
                              selected
                                ? "border-blue-600 bg-blue-50"
                                : "border-gray-200 hover:bg-gray-50"
                            }`}
                          >
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                                selected
                                  ? "bg-blue-600 text-white"
                                  : "bg-gray-100 text-gray-700"
                              }`}
                            >
                              {answer}
                            </span>

                            <span className="pt-1 text-gray-800">
                              {option}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-white p-5">
                  <p className="text-sm text-gray-600">
                    Unanswered questions will be marked incorrect.
                  </p>

                  <button
                    onClick={handleSubmitQuiz}
                    disabled={actionLoading}
                    className="rounded-lg bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    {actionLoading ? "Submitting..." : "Submit Quiz"}
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {/* Results */}

        {result && (
          <section className="space-y-6">

            <div className="rounded-xl border bg-white p-8 text-center shadow-sm">
              <p className="text-sm font-medium text-gray-500">
                QUIZ COMPLETED
              </p>

              <h2 className="mt-3 text-3xl font-bold text-gray-900">
                {result.percentage}%
              </h2>

              <p className="mt-2 text-gray-600">
                You scored {result.score} out of {result.total_questions}
              </p>

              <div className="mx-auto mt-6 grid max-w-sm grid-cols-2 gap-4">
                <div className="rounded-lg bg-green-50 p-4">
                  <p className="text-2xl font-bold text-green-700">
                    {result.results.filter((r) => r.is_correct).length}
                  </p>
                  <p className="text-sm text-green-700">Correct</p>
                </div>

                <div className="rounded-lg bg-red-50 p-4">
                  <p className="text-2xl font-bold text-red-700">
                    {result.total_questions - result.score}
                  </p>
                  <p className="text-sm text-red-700">Incorrect</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xl font-semibold text-gray-900">
                Answer Review
              </h3>

              {result.results.map((item, index) => (
                <div
                  key={item.question_id}
                  className="rounded-xl border bg-white p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-semibold text-gray-900">
                      Q{index + 1}. {item.question_text}
                    </h4>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                        item.is_correct
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {item.is_correct ? "Correct" : "Incorrect"}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2 text-sm">
                    {item.options.map((option, optionIndex) => {
                      const letter = ["A", "B", "C", "D"][optionIndex];
                      const isCorrect = item.correct_answer === letter;
                      const isSelected = item.selected_answer === letter;

                      return (
                        <div
                          key={letter}
                          className={`rounded-lg border p-3 ${
                            isCorrect
                              ? "border-green-300 bg-green-50"
                              : isSelected
                              ? "border-red-300 bg-red-50"
                              : "border-gray-200"
                          }`}
                        >
                          <span className="font-semibold">
                            {letter}.{" "}
                          </span>
                          {option}

                          {isCorrect && (
                            <span className="ml-2 text-xs font-medium text-green-700">
                              Correct answer
                            </span>
                          )}

                          {isSelected && !isCorrect && (
                            <span className="ml-2 text-xs font-medium text-red-700">
                              Your answer
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4 rounded-lg bg-blue-50 p-4">
                    <p className="text-sm font-semibold text-blue-900">
                      Explanation
                    </p>
                    <p className="mt-1 text-sm text-blue-800">
                      {item.explanation}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => {
                  setResult(null);
                  setCurrentAttempt(null);
                  setSelectedAnswers({});
                  setAttemptHistory([]);
                  updateQuizUrl(currentQuiz?.id);
                }}
                className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Try Again
              </button>

              <button
                onClick={closeQuiz}
                className="rounded-lg border bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Back to Quiz Library
              </button>
            </div>
          </section>
        )}

      </div>
    </main>
  );
}
