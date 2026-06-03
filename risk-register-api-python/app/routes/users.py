from fastapi import APIRouter, Depends, HTTPException, status, Header
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models import User, UserAssignment, UserRole
from app.schemas import UserCreate, UserUpdate, UserResponse, Assignment
from app.auth import get_password_hash, verify_password, decode_access_token
from app.services.access import list_accessible_unit_ids
import re
import uuid

router = APIRouter(prefix="/admin/users", tags=["users"])

SR_NUMBER_PATTERN = re.compile(r"^SR\d{3,}$", re.IGNORECASE)

def normalize_sr_number(value: str | None) -> str | None:
    if not value:
        return None
    v = value.strip().upper()
    return v if v else None

def get_current_user(token: str, db: Session) -> User:
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid token"
        )
    
    user_id = payload.get("sub")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="unknown user"
        )
    
    if user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="forbidden"
        )
    
    return user


def _get_token_from_header(authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None

@router.get("", response_model=List[UserResponse])
def list_users(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    token = _get_token_from_header(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="missing token",
        )
    get_current_user(token, db)
    
    users = db.query(User).all()
    return [
        UserResponse(
            id=u.id,
            email=u.email,
            display_name=u.display_name,
            role=u.role,
            sr_number=u.sr_number,
            created_at=u.created_at,
            updated_at=u.updated_at
        )
        for u in users
    ]

@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    user_data: UserCreate,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    token = _get_token_from_header(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="missing token",
        )
    get_current_user(token, db)
    
    # Check if email already exists
    existing = db.query(User).filter(User.email == user_data.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That email or SR number is already in use."
        )
    
    # Normalize SR number
    sr_number = None if user_data.role == UserRole.ADMIN else normalize_sr_number(user_data.sr_number)
    
    # Validate SR number format if provided
    if sr_number and not SR_NUMBER_PATTERN.match(sr_number):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SR number must follow format SRxxxxx (SR + numbers)"
        )
    
    # Check if SR number already exists
    if sr_number:
        existing_sr = db.query(User).filter(User.sr_number == sr_number).first()
        if existing_sr:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="That email or SR number is already in use."
            )
    
    # Create user
    password_hash = get_password_hash(user_data.password)
    new_user = User(
        email=user_data.email,
        display_name=user_data.display_name,
        role=user_data.role,
        password_hash=password_hash,
        sr_number=sr_number
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    # Create assignments
    for assignment in user_data.assignments:
        new_assignment = UserAssignment(
            id=str(uuid.uuid4()),
            user_id=new_user.id,
            programme_id=assignment["programmeId"],
            sub_programme_id=assignment.get("subProgrammeId"),
            unit_id=assignment.get("unitId"),
        )
        db.add(new_assignment)
    
    db.commit()
    db.refresh(new_user)
    
    return UserResponse(
        id=new_user.id,
        email=new_user.email,
        display_name=new_user.display_name,
        role=new_user.role,
        sr_number=new_user.sr_number,
        created_at=new_user.created_at,
        updated_at=new_user.updated_at
    )

@router.put("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: str,
    user_data: UserUpdate,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    token = _get_token_from_header(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="missing token",
        )
    get_current_user(token, db)
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="not found"
        )
    
    # Update fields
    if user_data.display_name is not None:
        user.display_name = user_data.display_name
    
    if user_data.role is not None:
        user.role = user_data.role
        if user_data.role == UserRole.ADMIN:
            user.sr_number = None
    
    if user_data.password is not None:
        user.password_hash = get_password_hash(user_data.password)
    
    if user_data.sr_number is not None and user.role != UserRole.ADMIN:
        sr_number = normalize_sr_number(user_data.sr_number)
        if sr_number and not SR_NUMBER_PATTERN.match(sr_number):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="SR number must follow format SRxxxxx (SR + numbers)"
            )
        user.sr_number = sr_number
    
    db.commit()
    db.refresh(user)
    
    # Update assignments if provided
    if user_data.assignments is not None:
        # Delete existing assignments
        db.query(UserAssignment).filter(UserAssignment.user_id == user_id).delete()
        
        # Create new assignments
        for assignment in user_data.assignments:
            new_assignment = UserAssignment(
                id=str(uuid.uuid4()),
                user_id=user.id,
                programme_id=assignment["programmeId"],
                sub_programme_id=assignment.get("subProgrammeId"),
                unit_id=assignment.get("unitId"),
            )
            db.add(new_assignment)
        
        db.commit()
    
    return UserResponse(
        id=user.id,
        email=user.email,
        display_name=user.display_name,
        role=user.role,
        sr_number=user.sr_number,
        created_at=user.created_at,
        updated_at=user.updated_at
    )


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: str,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    token = _get_token_from_header(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="missing token",
        )
    get_current_user(token, db)

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="not found",
        )

    db.query(UserAssignment).filter(UserAssignment.user_id == user_id).delete()
    db.delete(user)
    db.commit()
    return None
