
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi import Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db
from app.api.symptoms import router as symptoms_router
from app.api.chat import router as chat_router
from app.database import Base, engine
from app.api.auth import router as auth_router
from app import models

app = FastAPI(
    title="MedTrack API",
    description="Backend API for the MedTrack health assistant",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://127.0.0.1:5501",
        "http://localhost:5501",
        "https://med-track-frontend.vercel.app"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(symptoms_router)
app.include_router(chat_router)


@app.get("/")
def home():
    return {
        "message": "Welcome to MedTrack API",
        "status": "Running successfully"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.get("/database-check")
def database_check(db: Session = Depends(get_db)):

    try:
        db.execute(text("SELECT 1"))

        return {
            "success": True,
            "message": "MedTrack is successfully connected to MySQL!"
        }

    except Exception as error:
        print("DATABASE ERROR:", repr(error))

        raise HTTPException(
            status_code=500,
            detail="Database connection failed. Check the backend terminal."
        )


@app.get("/database-tables")
def database_tables():
    return {
        "tables": list(Base.metadata.tables.keys())
    }

Base.metadata.create_all(bind=engine)

app.include_router(auth_router)
