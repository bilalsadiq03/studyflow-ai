import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATABASE_PATH = DATA_DIR / "studyflow.db"


def get_connection():
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")

    return connection


def init_db():
    with get_connection() as connection:

        # Documents table
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                filename TEXT NOT NULL,
                file_path TEXT NOT NULL,
                file_size INTEGER NOT NULL,
                page_count INTEGER NOT NULL,
                extracted_text TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )

        # Analysis migration
        cursor = connection.cursor()
        cursor.execute("PRAGMA table_info(documents)")
        columns = [row["name"] for row in cursor.fetchall()]

        if "analysis_json" not in columns:
            connection.execute(
                "ALTER TABLE documents ADD COLUMN analysis_json TEXT"
            )

        # Subjects and exams
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS subjects (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                exam_date TEXT NOT NULL,
                description TEXT,
                created_at TEXT NOT NULL
            )
            """
        )

        # Individual study tasks
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS study_tasks (
                id TEXT PRIMARY KEY,
                subject_id TEXT NOT NULL,
                topic_name TEXT NOT NULL,
                priority TEXT NOT NULL DEFAULT 'medium',
                difficulty TEXT NOT NULL DEFAULT 'medium',
                scheduled_date TEXT NOT NULL,
                duration_minutes INTEGER NOT NULL,
                is_completed INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (subject_id)
                    REFERENCES subjects(id)
                    ON DELETE CASCADE
            )
            """
        )

        # Daily study preferences
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS study_settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                daily_study_hours REAL NOT NULL DEFAULT 3,
                updated_at TEXT NOT NULL
            )
            """
        )

        # Enable foreign key enforcement
        connection.execute("PRAGMA foreign_keys = ON")

        connection.commit()

        # Connect documents to subjects
        cursor.execute("PRAGMA table_info(documents)")
        columns = [row["name"] for row in cursor.fetchall()]

        if "subject_id" not in columns:
            connection.execute(
                """
                ALTER TABLE documents
                ADD COLUMN subject_id TEXT REFERENCES subjects(id)
                """
            )

        
        # Quiz table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS quizzes (
                id TEXT PRIMARY KEY,
                subject_id TEXT NOT NULL,
                title TEXT NOT NULL,
                topic_name TEXT,
                question_count INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (subject_id)
                    REFERENCES subjects(id) ON DELETE CASCADE
            )
        """)

        # Quiz questions table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS quiz_questions (
                id TEXT PRIMARY KEY,
                quiz_id TEXT NOT NULL,
                question_text TEXT NOT NULL,
                options_json TEXT NOT NULL,
                correct_answer TEXT NOT NULL,
                explanation TEXT NOT NULL,
                difficulty TEXT NOT NULL DEFAULT 'medium',
                FOREIGN KEY (quiz_id)
                    REFERENCES quizzes(id) ON DELETE CASCADE
            )
        """)

        # Quiz attempts table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS quiz_attempts (
                id TEXT PRIMARY KEY,
                quiz_id TEXT NOT NULL,
                score INTEGER NOT NULL DEFAULT 0,
                total_questions INTEGER NOT NULL,
                started_at TEXT NOT NULL,
                completed_at TEXT,
                FOREIGN KEY (quiz_id)
                    REFERENCES quizzes(id) ON DELETE CASCADE
            )
        """)

        # Quiz responses table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS quiz_responses (
                id TEXT PRIMARY KEY,
                attempt_id TEXT NOT NULL,
                question_id TEXT NOT NULL,
                selected_answer TEXT,
                is_correct INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (attempt_id)
                    REFERENCES quiz_attempts(id) ON DELETE CASCADE,
                FOREIGN KEY (question_id)
                    REFERENCES quiz_questions(id) ON DELETE CASCADE,
                UNIQUE(attempt_id, question_id)
            )
        """)
