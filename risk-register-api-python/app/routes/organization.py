from fastapi import APIRouter, Depends, HTTPException, status, Query, Header
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models import Programme, SubProgramme, Unit, User, UserRole
from app.schemas import ProgrammeWithChildren, SubProgrammeWithUnits, UnitResponse, OwnerInfo, UnitOwnersResponse
from app.auth import decode_access_token
from app.services.access import list_accessible_unit_ids

router = APIRouter(prefix="/org", tags=["organization"])

def get_current_user_from_token(token: str, db: Session):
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

def _get_token_from_header(authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None

@router.get("/tree", response_model=List[ProgrammeWithChildren])
def get_org_tree(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    token = _get_token_from_header(authorization)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="missing token",
        )
    get_current_user_from_token(token, db)
    
    programmes = db.query(Programme).order_by(Programme.name.asc()).all()
    
    result = []
    for prog in programmes:
        sub_programmes = db.query(SubProgramme).filter(
            SubProgramme.programme_id == prog.id
        ).order_by(SubProgramme.name.asc()).all()
        
        sub_programmes_with_units = []
        for sub_prog in sub_programmes:
            units = db.query(Unit).filter(
                Unit.sub_programme_id == sub_prog.id
            ).order_by(Unit.name.asc()).all()
            
            unit_responses = [
                UnitResponse(id=u.id, sub_programme_id=u.sub_programme_id, name=u.name)
                for u in units
            ]
            
            sub_programmes_with_units.append(
                SubProgrammeWithUnits(
                    id=sub_prog.id,
                    programme_id=sub_prog.programme_id,
                    name=sub_prog.name,
                    units=unit_responses
                )
            )
        
        result.append(
            ProgrammeWithChildren(
                id=prog.id,
                name=prog.name,
                sub_programmes=sub_programmes_with_units
            )
        )
    
    return result

@router.get("/unit-owners", response_model=UnitOwnersResponse)
def get_unit_owners(
    unit_id: str = Query(..., alias="unitId"),
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    token = _get_token_from_header(authorization)
    if token:
        get_current_user_from_token(token, db)
    
    if not unit_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="unitId is required"
        )
    
    unit = db.query(Unit).filter(Unit.id == unit_id).first()
    if not unit:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="unit not found"
        )
    
    programme_id = unit.sub_programme.programme_id
    
    # Get responsible users (unit-scoped)
    responsible_users = db.query(User).join(
        User.assignments
    ).filter(
        User.role == UserRole.RESPONSIBLE_RISK_OWNER,
        User.assignments.any(unit_id=unit_id)
    ).order_by(User.display_name.asc()).all()
    
    # Get accountable users (programme-scoped)
    accountable_users = db.query(User).join(
        User.assignments
    ).filter(
        User.role == UserRole.ACCOUNTABLE_RISK_OWNER,
        User.assignments.any(
            programme_id=programme_id,
            unit_id=None,
            sub_programme_id=None
        )
    ).order_by(User.display_name.asc()).all()
    
    # Get ultimate users (programme-scoped)
    ultimate_users = db.query(User).join(
        User.assignments
    ).filter(
        User.role == UserRole.ULTIMATE_RISK_CHAMPION,
        User.assignments.any(
            programme_id=programme_id,
            unit_id=None,
            sub_programme_id=None
        )
    ).order_by(User.display_name.asc()).all()
    
    return UnitOwnersResponse(
        unit=UnitResponse(id=unit.id, sub_programme_id=unit.sub_programme_id, name=unit.name),
        programme=ProgrammeWithChildren(
            id=unit.sub_programme.programme.id,
            name=unit.sub_programme.programme.name,
            sub_programmes=[]
        ),
        sub_programme=SubProgrammeWithUnits(
            id=unit.sub_programme.id,
            programme_id=unit.sub_programme.programme_id,
            name=unit.sub_programme.name,
            units=[]
        ),
        owners={
            "responsible": [
                OwnerInfo(id=u.id, display_name=u.display_name, sr_number=u.sr_number)
                for u in responsible_users
            ],
            "accountable": [
                OwnerInfo(id=u.id, display_name=u.display_name, sr_number=u.sr_number)
                for u in accountable_users
            ],
            "ultimate": [
                OwnerInfo(id=u.id, display_name=u.display_name, sr_number=u.sr_number)
                for u in ultimate_users
            ]
        }
    )
