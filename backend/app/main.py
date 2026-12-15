from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.routes.documents import router as documents_router
from app.routes.subjects import router as subjects_router
from app.routes.study_tasks import router as study_tasks_router
from app.routes.study_settings import router as study_settings_router
from app.routes.study_plans import router as study_plans_router
from app.routes.quizzes import router as quizzes_router
from app.routes.quiz_attempts import router as quiz_attempts_router
from app.routes import dashboard


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="StudyFlow AI API",
    description="AI-powered personalized exam preparation assistant",
    version="0.2.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "https://studyflow-ai-smoky-chi.vercel.app/"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    return {
        "message": "Welcome to StudyFlow AI API",
        "status": "running"
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "StudyFlow AI Backend"
    }


app.include_router(documents_router, prefix="/api")
app.include_router(subjects_router, prefix="/api")
app.include_router(study_tasks_router, prefix="/api")
app.include_router(study_settings_router, prefix="/api")
app.include_router(study_plans_router, prefix="/api")
app.include_router(quizzes_router, prefix="/api")
app.include_router(quiz_attempts_router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")