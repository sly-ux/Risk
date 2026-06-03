from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models import ActivityLog, User, UserRole
from app.schemas import ActivityLogResponse
from app.auth import decode_access_token

router = APIRouter(prefix="/admin/logs", tags=["activity-logs"])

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

@router.get("", response_model=List[ActivityLogResponse])
def list_activity_logs(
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
    
    from app.models import Unit
    
    logs = db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).all()
    
    # Get all units for lookup
    units = db.query(Unit).all()
    unit_by_id = {u.id: u for u in units}
    
    result = []
    for log in logs:
        unit = unit_by_id.get(log.unit_id)
        result.append(
            ActivityLogResponse(
                id=log.id,
                created_at=log.created_at,
                actor_user_id=log.actor_user_id,
                actor_email=log.actor_email,
                actor_name=log.actor_name,
                actor_sr_number=log.actor_sr_number,
                actor_role=log.actor_role,
                action=log.action,
                register_id=log.register_id,
                unit_id=log.unit_id,
                details=log.details,
                programme_id=unit.sub_programme.programme.id if unit and unit.sub_programme else None,
                programme_name=unit.sub_programme.programme.name if unit and unit.sub_programme else None,
                sub_programme_id=unit.sub_programme.id if unit else None,
                sub_programme_name=unit.sub_programme.name if unit else None,
                unit_name=unit.name if unit else None
            )
        )
    
    return result
