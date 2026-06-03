import re
import uuid
from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Programme, SubProgramme, Unit, User, UserRole, Register, UserAssignment
from app.schemas import (
    ProgrammeCreate,
    SubProgrammeCreate,
    UnitCreate,
    ProgrammeUpdate,
    SubProgrammeUpdate,
    UnitUpdate,
    ProgrammeResponse,
    SubProgrammeResponse,
    UnitResponse,
)
from app.auth import decode_access_token

router = APIRouter(prefix="/admin/org", tags=["admin-org"])


def _get_token_from_header(authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def require_admin(authorization: str | None, db: Session) -> User:
    token = _get_token_from_header(authorization)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="missing token")
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid token")
    user = db.query(User).filter(User.id == payload.get("sub")).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="unknown user")
    if user.role != UserRole.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="forbidden")
    return user


def _make_id(prefix: str, name: str, explicit: str | None = None) -> str:
    if explicit and explicit.strip():
        return explicit.strip()
    slug = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-")[:32]
    return f"{prefix}-{slug}-{uuid.uuid4().hex[:6]}"


@router.post("/programmes", response_model=ProgrammeResponse, status_code=status.HTTP_201_CREATED)
def create_programme(
    body: ProgrammeCreate,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    require_admin(authorization, db)
    prog_id = _make_id("prog", body.name, body.id)
    if db.query(Programme).filter(Programme.id == prog_id).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="programme id already exists")
    if db.query(Programme).filter(Programme.name == body.name.strip()).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="programme name already exists")
    prog = Programme(id=prog_id, name=body.name.strip())
    db.add(prog)
    db.commit()
    db.refresh(prog)
    return ProgrammeResponse(id=prog.id, name=prog.name)


@router.post("/sub-programmes", response_model=SubProgrammeResponse, status_code=status.HTTP_201_CREATED)
def create_sub_programme(
    body: SubProgrammeCreate,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    require_admin(authorization, db)
    programme = db.query(Programme).filter(Programme.id == body.programme_id).first()
    if not programme:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="unknown programmeId")
    sub_id = _make_id("sub", body.name, body.id)
    if db.query(SubProgramme).filter(SubProgramme.id == sub_id).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="sub-programme id already exists")
    sub = SubProgramme(id=sub_id, programmeId=body.programme_id, name=body.name.strip())
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return SubProgrammeResponse(id=sub.id, programme_id=sub.programme_id, name=sub.name)


@router.post("/units", response_model=UnitResponse, status_code=status.HTTP_201_CREATED)
def create_unit(
    body: UnitCreate,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    require_admin(authorization, db)
    sub = db.query(SubProgramme).filter(SubProgramme.id == body.sub_programme_id).first()
    if not sub:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="unknown subProgrammeId")
    unit_id = _make_id("unit", body.name, body.id)
    if db.query(Unit).filter(Unit.id == unit_id).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="unit id already exists")
    unit = Unit(id=unit_id, subProgrammeId=body.sub_programme_id, name=body.name.strip())
    db.add(unit)
    db.commit()
    db.refresh(unit)
    return UnitResponse(id=unit.id, sub_programme_id=unit.sub_programme_id, name=unit.name)


@router.put("/programmes/{programme_id}", response_model=ProgrammeResponse)
def update_programme(
    programme_id: str,
    body: ProgrammeUpdate,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    require_admin(authorization, db)
    prog = db.query(Programme).filter(Programme.id == programme_id).first()
    if not prog:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="programme not found")
    if body.name is not None:
        name = body.name.strip()
        if not name:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="name is required")
        other = db.query(Programme).filter(Programme.name == name, Programme.id != programme_id).first()
        if other:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="programme name already exists")
        prog.name = name
    db.commit()
    db.refresh(prog)
    return ProgrammeResponse(id=prog.id, name=prog.name)


@router.delete("/programmes/{programme_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_programme(
    programme_id: str,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    require_admin(authorization, db)
    prog = db.query(Programme).filter(Programme.id == programme_id).first()
    if not prog:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="programme not found")
    if db.query(SubProgramme).filter(SubProgramme.programme_id == programme_id).count():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="cannot delete programme: remove sub-programmes first",
        )
    if db.query(UserAssignment).filter(UserAssignment.programme_id == programme_id).count():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="cannot delete programme: user assignments still reference it",
        )
    db.delete(prog)
    db.commit()
    return None


@router.put("/sub-programmes/{sub_programme_id}", response_model=SubProgrammeResponse)
def update_sub_programme(
    sub_programme_id: str,
    body: SubProgrammeUpdate,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    require_admin(authorization, db)
    sub = db.query(SubProgramme).filter(SubProgramme.id == sub_programme_id).first()
    if not sub:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="sub-programme not found")
    if body.programme_id is not None:
        programme = db.query(Programme).filter(Programme.id == body.programme_id).first()
        if not programme:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="unknown programmeId")
        sub.programmeId = body.programme_id
    if body.name is not None:
        name = body.name.strip()
        if not name:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="name is required")
        sub.name = name
    db.commit()
    db.refresh(sub)
    return SubProgrammeResponse(id=sub.id, programme_id=sub.programme_id, name=sub.name)


@router.delete("/sub-programmes/{sub_programme_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_sub_programme(
    sub_programme_id: str,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    require_admin(authorization, db)
    sub = db.query(SubProgramme).filter(SubProgramme.id == sub_programme_id).first()
    if not sub:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="sub-programme not found")
    if db.query(Unit).filter(Unit.sub_programme_id == sub_programme_id).count():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="cannot delete sub-programme: remove units first",
        )
    db.delete(sub)
    db.commit()
    return None


@router.put("/units/{unit_id}", response_model=UnitResponse)
def update_unit(
    unit_id: str,
    body: UnitUpdate,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    require_admin(authorization, db)
    unit = db.query(Unit).filter(Unit.id == unit_id).first()
    if not unit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="unit not found")
    if body.sub_programme_id is not None:
        sub = db.query(SubProgramme).filter(SubProgramme.id == body.sub_programme_id).first()
        if not sub:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="unknown subProgrammeId")
        unit.subProgrammeId = body.sub_programme_id
    if body.name is not None:
        name = body.name.strip()
        if not name:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="name is required")
        unit.name = name
    db.commit()
    db.refresh(unit)
    return UnitResponse(id=unit.id, sub_programme_id=unit.sub_programme_id, name=unit.name)


@router.delete("/units/{unit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_unit(
    unit_id: str,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    require_admin(authorization, db)
    unit = db.query(Unit).filter(Unit.id == unit_id).first()
    if not unit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="unit not found")
    if db.query(Register).filter(Register.unit_id == unit_id).count():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="cannot delete unit: risk registers exist for this unit",
        )
    if db.query(UserAssignment).filter(UserAssignment.unit_id == unit_id).count():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="cannot delete unit: user assignments still reference it",
        )
    db.delete(unit)
    db.commit()
    return None
