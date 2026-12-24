
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.symptom_record import SymptomRecord

from app.schemas.symptoms import SymptomRequest
from app.services.security import get_current_user


router = APIRouter(
    prefix="/api/symptoms",
    tags=["Symptom Checker"]
)


@router.post("/check")
def check_symptoms(
    data: SymptomRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    record = SymptomRecord(
        user_id=current_user.id,
        symptoms=data.symptoms,
        duration=data.duration,
        severity=data.severity
    )

    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "success": True,
        "message": "Your symptoms have been saved successfully.",
        "record_id": record.id,
        "data": {
            "symptoms": record.symptoms,
            "duration": record.duration,
            "severity": record.severity
        }
    }
