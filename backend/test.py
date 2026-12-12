
from app.schemas.analysis import DocumentAnalysis

sample_data = {
    "subject": "Machine Learning",
    "topics": [
        {
            "name": "Supervised Learning",
            "subtopics": ["Classification", "Regression"],
            "summary": "Learning from labelled datasets.",
            "key_points": [
                "Uses labelled training data",
                "Predicts outputs for new inputs"
            ],
            "importance": "high"
        }
    ]
}

analysis = DocumentAnalysis(**sample_data)

print(analysis.model_dump())
print("\nSchema validation successful!")
