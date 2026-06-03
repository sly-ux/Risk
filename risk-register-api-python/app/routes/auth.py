from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.schemas import LoginRequest, LoginResponse, UserResponse, MeResponse, Assignment
from app.auth import verify_password, create_access_token, decode_access_token
from app.services.access import list_accessible_unit_ids

router = APIRouter(prefix="/auth", tags=["auth"])

@router.post("/login", response_model=LoginResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == request.email).first()
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid credentials"
        )
    
    token = create_access_token(data={"sub": user.id})
    
    return LoginResponse(
        token=token,
        user=UserResponse(
            id=user.id,
            email=user.email,
            display_name=user.display_name,
            role=user.role,
            sr_number=user.sr_number,
            created_at=user.created_at,
            updated_at=user.updated_at
        )
    )

@router.get("/me", response_model=MeResponse)
def get_me(
    token: str | None = None,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    # Prefer Authorization header (Bearer token), keep query param for backward compatibility.
    raw_token = token
    if authorization and authorization.lower().startswith("bearer "):
        raw_token = authorization[7:].strip()

    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="missing token"
        )

    payload = decode_access_token(raw_token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid token"
        )
    
    user_id = payload.get("sub")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="not found"
        )
    
    assignments = [
        Assignment(
            id=a.id,
            programme_id=a.programme_id,
            sub_programme_id=a.sub_programme_id,
            unit_id=a.unit_id
        )
        for a in user.assignments
    ]
    
    accessible_unit_ids = list_accessible_unit_ids(db, user.id, user.role)
    
    return MeResponse(
        user=UserResponse(
            id=user.id,
            email=user.email,
            display_name=user.display_name,
            role=user.role,
            sr_number=user.sr_number,
            created_at=user.created_at,
            updated_at=user.updated_at
        ),
        assignments=assignments,
        accessible_unit_ids=accessible_unit_ids
    )
