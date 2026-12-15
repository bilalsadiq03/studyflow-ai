# StudyFlow AI

**Your AI-powered workspace for smarter exam preparation.**

StudyFlow AI is an intelligent exam preparation platform that helps students organize their study materials, understand important topics, generate personalized study plans, and evaluate their preparation through AI-generated quizzes.

Instead of switching between PDFs, notes, ChatGPT, and spreadsheets, students can manage their entire exam preparation workflow in one place.

---

## Problem Statement

Students often struggle to prepare effectively for exams because their study materials are scattered across different platforms.

- Lecture notes, PDFs, syllabi, and previous-year questions are stored in different places.
- Identifying important topics and concepts takes considerable time.
- Creating a realistic study timetable is difficult.
- Tracking preparation progress manually is inconvenient.
- Students lack a structured way to test their understanding.

StudyFlow AI aims to solve these problems by bringing document understanding, AI-powered learning, study planning, and progress tracking into a single platform.

## Key Features

### 1. Document Management
- Upload PDF study materials.
- Extract text from uploaded PDFs automatically.
- View uploaded documents and their extracted content.
- Organize documents by subject.
- Associate multiple documents with a subject.

### 2. AI-Powered Document Understanding
- Analyze uploaded study materials using Google Gemini.
- Automatically identify the subject and important topics.
- Extract subtopics, summaries, and key points.
- Assign importance levels (High, Medium, Low).
- Save AI analysis results in the database.
- Retrieve previously generated analysis without making repeated AI API calls.

### 3. Intelligent Study Planner
- Create subjects and configure their exam dates.
- Set available daily study hours.
- Generate personalized study plans from analyzed documents.
- Prioritize topics based on their importance.
- Distribute study tasks across available days before the exam.
- Track completed and pending tasks.

### 4. AI Quiz Generation
- Generate multiple-choice quizzes from uploaded study materials.
- Choose a subject, topic, question count, and difficulty.
- Generate questions using Google Gemini.
- Keep correct answers and explanations hidden during the quiz.
- Automatically evaluate submitted answers.
- View scores, percentages, correct answers, and explanations.

### 5. Quiz Progress and Persistence
- Save quiz attempts and responses in the database.
- Automatically save selected answers.
- Resume an unfinished quiz after refreshing the browser.
- Review previous quiz attempts and results.
- View explanations for both correct and incorrect answers.

### 6. Centralized Dashboard
- View overall preparation statistics.
- Track daily study progress.
- Complete study tasks directly from the dashboard.
- View subject-wise preparation progress.
- Monitor upcoming exams and countdowns.
- Access recently uploaded documents.
- Review recent quiz attempts and scores.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Icons | Lucide React |
| Backend | Python, FastAPI |
| AI Integration | Google Gemini API |
| PDF Processing | PyMuPDF |
| Database | SQLite |
| Validation | Pydantic |
| Package Manager | pnpm |

---

## System Architecture

StudyFlow AI follows a frontend-backend architecture.

```text
                  STUDYFLOW AI
                       |
             Next.js Frontend
                       |
                REST API Calls
                       |
                FastAPI Backend
                       |
          +------------+------------+
          |            |            |
     Document      Study Planner   Quiz
     Management       Service     Service
          |            |            |
          +------------+------------+
                       |
                  SQLite DB
                       |
              Google Gemini API
                       |
             AI-Powered Processing
```

### Document Processing Workflow

1. A student uploads a PDF.
2. FastAPI validates and stores the document.
3. PyMuPDF extracts its text.
4. The extracted content is stored in SQLite.
5. Gemini analyzes the content and identifies important topics.
6. The structured analysis is saved in the database.
7. Students can use the analyzed topics to generate study plans and quizzes.

### Study Planning Workflow

1. Students create a subject and specify its exam date.
2. They upload and analyze documents for that subject.
3. The study planner retrieves analyzed topics.
4. Topics are prioritized according to their importance.
5. Study tasks are distributed across available days while respecting daily study-hour limits.
6. Students track their preparation by completing tasks.

### Quiz Workflow

1. Students select a subject and topic.
2. Gemini generates multiple-choice questions using the relevant study material.
3. The quiz and questions are saved in SQLite.
4. Students attempt the quiz.
5. Answers are automatically saved.
6. The backend evaluates submissions and calculates the score.
7. Students receive detailed results and explanations.

---

## Project Structure

```text
studyflow-ai/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   └── app/
│   │       ├── page.tsx
│   │       ├── documents/
│   │       │   └── page.tsx
│   │       ├── study-planner/
│   │       │   └── page.tsx
│   │       └── quizzes/
│   │           └── page.tsx
│   ├── .env.local
│   └── package.json
│
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   ├── documents.py
│   │   │   ├── subjects.py
│   │   │   ├── study_tasks.py
│   │   │   ├── study_settings.py
│   │   │   ├── study_plans.py
│   │   │   ├── quizzes.py
│   │   │   ├── quiz_attempts.py
│   │   │   └── dashboard.py
│   │   │
│   │   ├── services/
│   │   │   ├── pdf_processor.py
│   │   │   ├── ai_service.py
│   │   │   ├── study_planner.py
│   │   │   └── quiz_service.py
│   │   │
│   │   ├── schemas/
│   │   │   ├── analysis.py
│   │   │   ├── study.py
│   │   │   └── quiz.py
│   │   │
│   │   ├── database.py
│   │   └── main.py
│   │
│   ├── uploads/
│   ├── data/
│   ├── requirements.txt
│   └── .env.example
│
├── docs/
├── .gitignore
└── README.md
```

---

## Getting Started

Follow these instructions to run StudyFlow AI locally.

### Prerequisites

Make sure you have installed:

- Node.js 20+
- pnpm
- Python 3.10+
- Git
- A Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/bilalsadiq03/studyflow-ai
cd studyflow-ai
```

### 2. Configure the Backend

Navigate to the backend directory:

```bash
cd backend
```

Create and activate a virtual environment.

**Windows PowerShell:**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

**Install dependencies:**

```bash
pip install -r requirements.txt
```

Create a `.env` file inside the `backend/` directory:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Start the FastAPI server:

```bash
uvicorn app.main:app --reload
```

Backend will be available at:

`http://localhost:8000`

Interactive API documentation:

`http://localhost:8000/docs`

### 3. Configure the Frontend

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
pnpm install
```

Create `.env.local` inside `frontend/`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Start the development server:

```bash
pnpm dev
```

Frontend will be available at:

`http://localhost:3000`

---

## API Endpoints

The backend exposes REST APIs for document management, study planning, quizzes, and dashboard data.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/documents/upload` | Upload a PDF |
| GET | `/api/documents/` | List documents |
| GET | `/api/documents/{id}` | Get document details |
| POST | `/api/documents/{id}/analyze` | Analyze document using AI |
| GET | `/api/documents/{id}/analysis` | Retrieve saved analysis |
| PATCH | `/api/documents/{id}/subject` | Assign document to a subject |
| POST | `/api/subjects/` | Create a subject |
| GET | `/api/subjects/` | List subjects |
| GET | `/api/subjects/{id}` | Get subject details |
| DELETE | `/api/subjects/{id}` | Delete a subject |
| POST | `/api/study-tasks/` | Create a study task |
| GET | `/api/study-tasks/` | List study tasks |
| PATCH | `/api/study-tasks/{id}/status` | Update task completion |
| DELETE | `/api/study-tasks/{id}` | Delete a task |
| GET | `/api/study-settings/` | Get daily study settings |
| PUT | `/api/study-settings/` | Update daily study hours |
| POST | `/api/study-plans/generate/{subject_id}` | Generate a study plan |
| POST | `/api/quizzes/generate/{subject_id}` | Generate a quiz |
| GET | `/api/quizzes/` | List quizzes |
| GET | `/api/quizzes/{id}` | Get quiz questions |
| POST | `/api/quiz-attempts/{quiz_id}/start` | Start a quiz attempt |
| POST | `/api/quiz-attempts/{attempt_id}/answers` | Save quiz answers |
| POST | `/api/quiz-attempts/{attempt_id}/submit` | Submit and evaluate a quiz |
| GET | `/api/quiz-attempts/{attempt_id}` | Retrieve an attempt |
| GET | `/api/quiz-attempts/{attempt_id}/result` | Retrieve quiz results |
| GET | `/api/quiz-attempts/quiz/{quiz_id}` | Get quiz attempt history |
| GET | `/api/dashboard/` | Get dashboard statistics and activity |

---

## Database Design

StudyFlow AI uses SQLite to store application data.

The main database entities include:

- **Documents:** Uploaded PDF details, extracted text, AI analysis, and subject association.
- **Subjects:** Subject names, exam dates, and descriptions.
- **Study Tasks:** Topic-wise tasks, priorities, durations, and completion status.
- **Study Settings:** Daily study-hour preferences.
- **Quizzes:** Generated quiz metadata.
- **Quiz Questions:** Questions, options, correct answers, and explanations.
- **Quiz Attempts:** Scores, attempt timestamps, and submission status.
- **Quiz Responses:** Selected answers and evaluation results.

Foreign-key relationships maintain consistency between related records.

---

## Security and Configuration

- Keep your Gemini API key in `backend/.env`.
- Never commit `.env` or `.env.local` files.
- Configure environment variables separately for local development and deployment.
- Uploaded documents are validated before processing.
- Correct quiz answers are not exposed through the quiz-taking API.
- Quiz submissions are validated against the questions belonging to the selected quiz.

---

## Future Improvements

Potential improvements for future iterations:

- Google Drive integration for importing study materials.
- OCR support for scanned PDFs.
- Retrieval-Augmented Generation (RAG) for better contextual AI responses.
- More advanced adaptive study recommendations.
- Calendar integration and study reminders.
- Detailed learning analytics and weak-topic identification.
- Authentication and personalized student accounts.
- Deployment with persistent production database and file storage.

---

## Why StudyFlow AI?

StudyFlow AI is designed around a complete preparation workflow:

**Upload → Understand → Plan → Practice → Evaluate → Improve**

The goal is not just to help students access AI-generated answers, but to help them prepare for exams in a more organized, measurable, and effective way.

---
