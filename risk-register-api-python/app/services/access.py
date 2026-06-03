from sqlalchemy.orm import Session
from app.models import User, UserRole, UserAssignment, Unit

def list_accessible_unit_ids(db: Session, user_id: str, role: UserRole) -> list[str]:
    """Return list of unit IDs the user can access based on their role and assignments."""
    
    if role in [UserRole.ADMIN, UserRole.AUDITOR]:
        # Admins and auditors can access all units
        units = db.query(Unit).all()
        return [u.id for u in units]
    
    if role in [UserRole.ULTIMATE_RISK_CHAMPION, UserRole.ACCOUNTABLE_RISK_OWNER]:
        # Programme-level access: get all units in assigned programmes
        assignments = db.query(UserAssignment).filter(
            UserAssignment.user_id == user_id,
            UserAssignment.unit_id.is_(None),
            UserAssignment.sub_programme_id.is_(None)
        ).all()
        
        programme_ids = [a.programme_id for a in assignments]
        
        # Get all units in these programmes
        units = db.query(Unit).join(
            Unit.sub_programme
        ).filter(
            Unit.sub_programme.has(programme_id=programme_ids[0]) if programme_ids else False
        ).all()
        
        return [u.id for u in units]
    
    if role == UserRole.RESPONSIBLE_RISK_OWNER:
        # Unit-level access: get directly assigned units
        assignments = db.query(UserAssignment).filter(
            UserAssignment.user_id == user_id,
            UserAssignment.unit_id.isnot(None)
        ).all()
        
        return [a.unit_id for a in assignments if a.unit_id]
    
    if role == UserRole.RISK_CHAMPION:
        # Read-only programme-level access
        assignments = db.query(UserAssignment).filter(
            UserAssignment.user_id == user_id
        ).all()
        
        programme_ids = [a.programme_id for a in assignments]
        
        units = db.query(Unit).join(
            Unit.sub_programme
        ).filter(
            Unit.sub_programme.has(programme_id=programme_ids[0]) if programme_ids else False
        ).all()
        
        return [u.id for u in units]
    
    return []
