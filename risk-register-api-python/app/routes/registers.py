from fastapi import APIRouter, Depends, HTTPException, status, Query, Header
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.models import Register, User, UserRole, RegisterStatus, Unit, ActivityLog
from app.schemas import RegisterCreate, RegisterUpdate, RegisterResponse
from app.auth import decode_access_token
from app.services.access import list_accessible_unit_ids
from datetime import datetime
import uuid

router = APIRouter(prefix="/registers", tags=["registers"])

ACTION_COLS = ['Actions Required', 'Actions Taken', 'Action Date', 'Actions']

def get_current_user(token: str, db: Session):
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
    
    return user

@router.get("", response_model=List[RegisterResponse])
def list_registers(
    unit_id: str = Query(..., alias="unitId"),
    status_filter: Optional[str] = Query(None, alias="status"),
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    # Backwards-compatible: allow unauthenticated demo usage
    user = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[len("Bearer "):]
        user = get_current_user(token, db)
        
        # Check access
        accessible_unit_ids = list_accessible_unit_ids(db, user.id, user.role)
        if unit_id not in accessible_unit_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="forbidden"
            )
    
    # Validate status
    if status_filter and status_filter not in ["draft", "finalized"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="invalid status"
        )
    
    query = db.query(Register).filter(Register.unit_id == unit_id)
    if status_filter:
        query = query.filter(Register.status == status_filter)
    
    registers = query.order_by(Register.updated_at.desc()).all()
    
    return [
        RegisterResponse(
            id=r.id,
            unit_id=r.unit_id,
            status=r.status,
            title=r.title,
            updated_at=r.updated_at,
            rows=r.rows
        )
        for r in registers
    ]

@router.get("/{register_id}", response_model=RegisterResponse)
def get_register(register_id: str, db: Session = Depends(get_db)):
    register = db.query(Register).filter(Register.id == register_id).first()
    if not register:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="not found"
        )
    
    return RegisterResponse(
        id=register.id,
        unit_id=register.unit_id,
        status=register.status,
        title=register.title,
        updated_at=register.updated_at,
        rows=register.rows
    )

@router.put("/{register_id}", response_model=RegisterResponse)
def upsert_register(
    register_id: str,
    register_data: RegisterUpdate,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    register_log_actor = None
    prior_register_for_log = None
    
    # Authentication and authorization
    user = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[len("Bearer "):]
        user = get_current_user(token, db)
        
        register_log_actor = user
        prior_register = db.query(Register).filter(Register.id == register_id).first()
        if prior_register:
            prior_register_for_log = {"status": prior_register.status}
        
        # Check access
        accessible_unit_ids = list_accessible_unit_ids(db, user.id, user.role)
        if register_data.unit_id not in accessible_unit_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="forbidden"
            )
        
        # Permission checks
        is_draft = register_data.status == RegisterStatus.draft
        is_finalized = register_data.status == RegisterStatus.finalized
        
        can_edit_draft = user.role in [UserRole.ADMIN, UserRole.ACCOUNTABLE_RISK_OWNER]
        can_finalize = user.role in [UserRole.ADMIN, UserRole.ACCOUNTABLE_RISK_OWNER]
        can_add_actions_on_finalized = user.role == UserRole.RESPONSIBLE_RISK_OWNER
        
        if is_draft and not can_edit_draft:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="read-only role"
            )
        
        if is_finalized and not can_finalize and not can_add_actions_on_finalized:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="cannot edit finalized"
            )
        
        # Responsible owners may only fill action execution fields on finalized registers
        if is_finalized and can_add_actions_on_finalized:
            existing = db.query(Register).filter(Register.id == register_id).first()
            if not existing:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="not found"
                )
            
            before_rows = existing.rows or []
            after_rows = register_data.rows or []
            
            if len(before_rows) != len(after_rows):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="row count mismatch"
                )
            
            for i in range(len(before_rows)):
                b = before_rows[i] if i < len(before_rows) else {}
                a = after_rows[i] if i < len(after_rows) else {}
                
                # Ensure only action columns are changed
                keys = set(list(b.keys()) + list(a.keys()))
                for k in keys:
                    bv = b.get(k, "")
                    av = a.get(k, "")
                    if bv == av:
                        continue
                    if k not in ACTION_COLS:
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail="only Actions fields can be edited"
                        )
                
                # Ensure action fields are only filled once (empty -> non-empty)
                for k in ACTION_COLS:
                    bv = b.get(k, "")
                    av = a.get(k, "")
                    if bv and av != bv:
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail=f"field locked: {k}"
                        )
    
    # Ensure unit exists
    unit = db.query(Unit).filter(Unit.id == register_data.unit_id).first()
    if not unit:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="unknown unitId"
        )
    
    # Upsert register
    existing = db.query(Register).filter(Register.id == register_id).first()
    
    if existing:
        existing.unit_id = register_data.unit_id
        existing.status = register_data.status
        existing.title = register_data.title
        existing.rows = register_data.rows
        existing.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(existing)
        saved = existing
    else:
        saved = Register(
            id=register_id,
            unit_id=register_data.unit_id,
            status=register_data.status,
            title=register_data.title,
            rows=register_data.rows
        )
        db.add(saved)
        db.commit()
        db.refresh(saved)
    
    response = RegisterResponse(
        id=saved.id,
        unit_id=saved.unit_id,
        status=saved.status,
        title=saved.title,
        updated_at=saved.updated_at,
        rows=saved.rows,
    )

    # Audit logging (non-blocking; must not break register save)
    if register_log_actor:
        finalized_now = prior_register_for_log and prior_register_for_log.get("status") == "draft" and saved.status == "finalized"
        row_count = len(register_data.rows) if isinstance(register_data.rows, list) else 0

        try:
            activity_log = ActivityLog(
                id=str(uuid.uuid4()),
                actor_user_id=register_log_actor.id,
                actor_email=register_log_actor.email,
                actor_name=register_log_actor.display_name,
                actor_sr_number=register_log_actor.sr_number,
                actor_role=register_log_actor.role,
                action="REGISTER_FINALIZED" if finalized_now else "REGISTER_SAVED",
                register_id=saved.id,
                unit_id=saved.unit_id,
                details={
                    "title": saved.title,
                    "status": saved.status,
                    "previousStatus": prior_register_for_log.get("status") if prior_register_for_log else None,
                    "rowCount": row_count,
                    "created": not prior_register_for_log,
                },
            )
            db.add(activity_log)
            db.commit()
        except Exception:
            db.rollback()

    return response
