
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from groq import APIError

from app.database import get_db
from app.models.user import User
from app.models.conversation import Conversation
from app.models.message import Message

from app.schemas.chat import ChatRequest

from app.services.assistant import generate_response
from app.services.security import get_current_user


router = APIRouter(
    prefix="/api/chat",
    tags=["AI Health Assistant"]
)


# =====================================
# CREATE OR CONTINUE CONVERSATION
# =====================================

@router.post("/")
def chat_with_medtrack(
    data: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    try:
        if data.conversation_id:
            conversation = db.query(Conversation).filter(
                Conversation.id == data.conversation_id,
                Conversation.user_id == current_user.id
            ).first()

            if not conversation:
                raise HTTPException(
                    status_code=404,
                    detail="Conversation not found."
                )

        else:
            conversation = Conversation(
                user_id=current_user.id,
                title=data.message[:50]
            )

            db.add(conversation)
            db.commit()
            db.refresh(conversation)

        previous_messages = db.query(Message).filter(
            Message.conversation_id == conversation.id
        ).order_by(
            Message.created_at.asc(),
            Message.id.asc()
        ).all()

        history = [
            {
                "role": message.role,
                "content": message.content
            }
            for message in previous_messages
        ]

        user_message = Message(
            conversation_id=conversation.id,
            role="user",
            content=data.message
        )

        db.add(user_message)
        db.commit()

        answer = generate_response(
            data.message,
            history=history
        )

        assistant_message = Message(
            conversation_id=conversation.id,
            role="assistant",
            content=answer
        )

        db.add(assistant_message)
        db.commit()

        return {
            "success": True,
            "conversation_id": conversation.id,
            "reply": answer
        }

    except HTTPException:
        raise

    except APIError as error:
        db.rollback()

        print("GROQ ERROR:", repr(error), flush=True)

        raise HTTPException(
            status_code=502,
            detail="MedTrack AI is temporarily unavailable."
        )

    except Exception as error:
        db.rollback()

        print("CHAT ERROR:", repr(error), flush=True)

        raise HTTPException(
            status_code=500,
            detail="Something went wrong while processing your message."
        )


# =====================================
# GET ALL USER CONVERSATIONS
# =====================================

@router.get("/conversations")
def get_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    conversations = db.query(Conversation).filter(
        Conversation.user_id == current_user.id
    ).order_by(
        Conversation.created_at.desc(),
        Conversation.id.desc()
    ).all()

    return {
        "success": True,
        "conversations": [
            {
                "id": conversation.id,
                "title": conversation.title,
                "created_at": conversation.created_at
            }
            for conversation in conversations
        ]
    }


# =====================================
# GET MESSAGES IN ONE CONVERSATION
# =====================================

@router.get("/conversations/{conversation_id}")
def get_conversation_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    conversation = db.query(Conversation).filter(
        Conversation.id == conversation_id,
        Conversation.user_id == current_user.id
    ).first()

    if not conversation:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found."
        )

    messages = db.query(Message).filter(
        Message.conversation_id == conversation.id
    ).order_by(
        Message.created_at.asc(),
        Message.id.asc()
    ).all()

    return {
        "success": True,
        "conversation": {
            "id": conversation.id,
            "title": conversation.title,
            "created_at": conversation.created_at
        },
        "messages": [
            {
                "id": message.id,
                "role": message.role,
                "content": message.content,
                "created_at": message.created_at
            }
            for message in messages
        ]
    }
