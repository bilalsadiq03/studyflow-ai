from fastapi import APIRouter

from app.services.study_planner import generate_study_plan

router = APIRouter(
    prefix="/study-plans",
    tags=["Study Plans"],
)


@router.post("/generate/{subject_id}")
def create_study_plan(subject_id: str):
    return generate_study_plan(subject_id)
