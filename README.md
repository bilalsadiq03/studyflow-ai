# StudyFlow AI

**An AI-powered exam preparation assistant that helps students organize study materials, understand important topics, generate personalized study plans, and track their preparation progress.**

## Overview

Students often struggle to prepare for exams because their study materials are scattered across PDFs, lecture notes, question papers, and different platforms.

StudyFlow AI aims to simplify this process by bringing study resources and exam preparation workflows into one place.

Students can upload their study materials, use AI to extract important topics and concepts, organize subjects according to exam dates, generate personalized study plans, and track their daily progress.

## Features Implemented

### 1. Document Management

- Upload PDF study materials.
- Validate uploaded files before processing.
- Extract text from PDFs using PyMuPDF.
- Store uploaded documents and their metadata.
- View all uploaded documents.
- Open individual documents and read extracted text.
- Limit PDF uploads to 10 MB and 100 pages.

### 2. AI-Powered Document Understanding

- Analyze extracted PDF content using Google's Gemini API.
- Automatically identify the subject.
- Extract important topics and subtopics.
- Generate topic-wise summaries.
- Identify key points for revision.
- Classify topics based on importance:
  - High
  - Medium
  - Low
- Store AI-generated analysis in the database.
- Retrieve previously generated analysis without making repeated AI API calls.

### 3. Subject and Exam Management

- Create subjects with exam dates.
- Add optional subject descriptions.
- View all created subjects.
- View individual subject details.
- Delete subjects.
- Associate uploaded documents with specific subjects.

### 4. Intelligent Study Planner

- Configure daily available study hours.
- Generate study plans using topics extracted from uploaded documents.
- Prioritize topics according to their AI-assigned importance.
- Schedule study tasks before the examination date.
- Respect the configured daily study-time limit.
- Avoid scheduling duplicate topics.
- Identify topics that could not be scheduled.

### 5. Study Progress Tracking

- View total study tasks.
- Track completed tasks.
- Calculate overall preparation progress.
- Mark tasks as completed or pending.
- View today's study tasks.
- View upcoming study tasks.
- Persist task completion status in the database.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| AI Integration | Google Gemini API (`gemini-2.5-flash`) |
| PDF Processing | PyMuPDF |
| Database | SQLite |
| Data Validation | Pydantic |
| API Communication | REST APIs |
| Package Manager | pnpm |

## Project Structure

```text
studyflow-ai/
│
├── frontend/
│   ├── src/
│   │   └── app/
│   │       ├── documents/
│   │       │   └── page.tsx
│   │       │
│   │       └── study-planner/
│   │           └── page.tsx
│   │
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
│   │   │   └── study_plans.py
│   │   │
│   │   ├── services/
│   │   │   ├── pdf_processor.py
│   │   │   ├── ai_service.py
│   │   │   └── study_planner.py
│   │   │
│   │   ├── schemas/
│   │   │   ├── analysis.py
│   │   │   └── study.py
│   │   │
│   │   ├── database.py
│   │   └── main.py
│   │
│   ├── uploads/
│   ├── data/
│   ├── .env
│   └── requirements.txt
│
├── docs/
├── .gitignore
└── README.md
```

*The structure above shows the main implemented files. Generated database and upload directories are created by the application.*

## Getting Started

### Prerequisites

Make sure you have the following installed:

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

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv .venv
```

Activate the environment on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file inside the `backend/` directory:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Start the FastAPI development server:

```bash
uvicorn app.main:app --reload
```

Backend will be available at:

```text
http://localhost:8000
```

Interactive API documentation:

```text
http://localhost:8000/docs
```

### 3. Frontend Setup

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
pnpm install
```

Create a `.env.local` file inside `frontend/`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Start the development server:

```bash
pnpm dev
```

Frontend will be available at:

```text
http://localhost:3000
```

## API Endpoints

All API routes are served through the FastAPI backend.

### Document APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/documents/upload` | Upload a PDF document |
| GET | `/api/documents/` | Retrieve uploaded documents |
| GET | `/api/documents/{document_id}` | Retrieve document details |
| POST | `/api/documents/{document_id}/analyze` | Analyze document using Gemini |
| GET | `/api/documents/{document_id}/analysis` | Retrieve saved AI analysis |
| PATCH | `/api/documents/{document_id}/subject` | Assign document to a subject |

### Subject APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/subjects/` | Create a subject |
| GET | `/api/subjects/` | Retrieve all subjects |
| GET | `/api/subjects/{subject_id}` | Retrieve a specific subject |
| DELETE | `/api/subjects/{subject_id}` | Delete a subject |

### Study Task APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/study-tasks/` | Create a study task |
| GET | `/api/study-tasks/` | Retrieve study tasks |
| PATCH | `/api/study-tasks/{task_id}/status` | Update task completion status |
| DELETE | `/api/study-tasks/{task_id}` | Delete a study task |

### Study Settings APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/study-settings/` | Retrieve daily study preferences |
| PUT | `/api/study-settings/` | Update daily available study hours |

### Study Plan APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/study-plans/generate/{subject_id}` | Generate a study plan for a subject |

## How the Study Plan Generator Works

1. A student creates a subject and specifies its examination date.
2. The student uploads relevant PDF study materials.
3. Each document is analyzed using Gemini.
4. The student associates documents with the relevant subject.
5. The planner collects topics from the associated document analyses.
6. Topics are prioritized according to their importance.
7. The planner schedules tasks across the available days before the examination.
8. Daily study hours are respected while scheduling.
9. Students complete tasks and monitor their preparation progress.

## Database

StudyFlow AI currently uses SQLite for persistent storage.

The database includes the following main tables:

- **documents** — Uploaded document metadata, extracted text, and saved AI analysis.
- **subjects** — Subject information and examination dates.
- **study_tasks** — Scheduled topics, priorities, durations, and completion status.
- **study_settings** — Daily available study hours.

The database is initialized automatically when the backend starts.

## Current Development Status

| Module | Description | Status |
|---|---|---|
| Module 0 | Project setup and architecture | Completed |
| Module 1 | Document ingestion and PDF processing | Completed |
| Module 2 | AI-powered document understanding | Completed |
| Module 3 | Intelligent study planner | Implemented |
| Module 4 | Quiz generation and assessment | Planned |
| Module 5 | Advanced progress tracking and final improvements | Planned |

## Security and Configuration

- Keep your Gemini API key inside `backend/.env`.
- Never commit `.env` or `.env.local` files.
- Do not commit virtual environments, generated databases, uploaded documents, or build directories.
- Configure environment variables separately for local development and production.

## Future Enhancements

Planned features include:

- AI-generated topic-wise quizzes and mock tests.
- Automatic question generation from lecture notes and previous-year question papers.
- Personalized revision recommendations.
- Performance analytics and weak-topic identification.
- Spaced repetition and revision reminders.
- Improved study-plan scheduling based on topic difficulty and student performance.
- Integration with external study-resource platforms.

## Project Vision

StudyFlow AI aims to become a centralized AI-powered study companion that helps students move from scattered learning resources to structured, personalized, and measurable exam preparation.

**Upload. Understand. Plan. Practice. Improve.**
