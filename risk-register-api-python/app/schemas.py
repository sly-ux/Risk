from pydantic import BaseModel, Field, ConfigDict, AliasChoices
from typing import Optional, List, Dict, Any
from datetime import datetime
from app.models import UserRole, RegisterStatus

# User Schemas
class UserBase(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    # Use plain `str` instead of `EmailStr` so test/local domains like `risk.local`
    # (special-use/reserved by email-validator) are accepted.
    email: str
    display_name: str = Field(validation_alias=AliasChoices("display_name", "displayName"))
    role: UserRole
    sr_number: Optional[str] = Field(default=None, validation_alias=AliasChoices("sr_number", "srNumber"))

class UserCreate(UserBase):
    password: str
    assignments: List[Dict[str, str]] = []

class UserUpdate(BaseModel):
    display_name: Optional[str] = None
    sr_number: Optional[str] = None
    role: Optional[UserRole] = None
    password: Optional[str] = None
    assignments: Optional[List[Dict[str, str]]] = None

class UserResponse(UserBase):
    id: str
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class Assignment(BaseModel):
    id: str
    programme_id: str
    sub_programme_id: Optional[str] = None
    unit_id: Optional[str] = None
    
    class Config:
        from_attributes = True

class MeResponse(BaseModel):
    user: UserResponse
    assignments: List[Assignment]
    accessible_unit_ids: List[str]

# Auth Schemas
class LoginRequest(BaseModel):
    email: str
    password: str

class LoginResponse(BaseModel):
    token: str
    user: UserResponse

# Organization Schemas
class ProgrammeResponse(BaseModel):
    id: str
    name: str
    
    class Config:
        from_attributes = True

class SubProgrammeResponse(BaseModel):
    id: str
    programme_id: str
    name: str
    
    class Config:
        from_attributes = True

class UnitResponse(BaseModel):
    id: str
    sub_programme_id: str
    name: str
    
    class Config:
        from_attributes = True

class ProgrammeWithChildren(BaseModel):
    id: str
    name: str
    sub_programmes: List['SubProgrammeWithUnits'] = []

class SubProgrammeWithUnits(BaseModel):
    id: str
    programme_id: str
    name: str
    units: List[UnitResponse] = []

class OwnerInfo(BaseModel):
    id: str
    display_name: str
    sr_number: Optional[str] = None

class UnitOwnersResponse(BaseModel):
    unit: UnitResponse
    programme: ProgrammeResponse
    sub_programme: SubProgrammeResponse
    owners: Dict[str, List[OwnerInfo]]

# Organization create (admin)
class ProgrammeCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    name: str
    id: Optional[str] = None

class SubProgrammeCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    name: str
    programme_id: str = Field(validation_alias=AliasChoices("programme_id", "programmeId"))
    id: Optional[str] = None

class UnitCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    name: str
    sub_programme_id: str = Field(validation_alias=AliasChoices("sub_programme_id", "subProgrammeId"))
    id: Optional[str] = None

class ProgrammeUpdate(BaseModel):
    name: Optional[str] = None

class SubProgrammeUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    name: Optional[str] = None
    programme_id: Optional[str] = Field(default=None, validation_alias=AliasChoices("programme_id", "programmeId"))

class UnitUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    name: Optional[str] = None
    sub_programme_id: Optional[str] = Field(default=None, validation_alias=AliasChoices("sub_programme_id", "subProgrammeId"))

# Register Schemas
class RegisterBase(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    unit_id: str = Field(validation_alias=AliasChoices("unit_id", "unitId"))
    status: RegisterStatus
    title: str
    rows: List[Dict[str, str]]

class RegisterCreate(RegisterBase):
    id: str

class RegisterUpdate(RegisterBase):
    id: str

class RegisterResponse(BaseModel):
    id: str
    unit_id: str
    status: RegisterStatus
    title: str
    updated_at: datetime
    rows: List[Dict[str, str]]
    
    class Config:
        from_attributes = True

# Activity Log Schemas
class ActivityLogResponse(BaseModel):
    id: str
    created_at: datetime
    actor_user_id: str
    actor_email: str
    actor_name: str
    actor_sr_number: Optional[str] = None
    actor_role: UserRole
    action: str
    register_id: str
    unit_id: str
    details: Optional[Dict[str, Any]] = None
    programme_id: Optional[str] = None
    programme_name: Optional[str] = None
    sub_programme_id: Optional[str] = None
    sub_programme_name: Optional[str] = None
    unit_name: Optional[str] = None
    
    class Config:
        from_attributes = True
