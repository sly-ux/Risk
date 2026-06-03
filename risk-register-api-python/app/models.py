from sqlalchemy import Column, String, DateTime, Enum, ForeignKey, JSON, Index
from sqlalchemy.orm import relationship, synonym
from datetime import datetime
import enum
from app.database import Base

class UserRole(str, enum.Enum):
    ADMIN = "ADMIN"
    ULTIMATE_RISK_CHAMPION = "ULTIMATE_RISK_CHAMPION"
    RISK_CHAMPION = "RISK_CHAMPION"
    ACCOUNTABLE_RISK_OWNER = "ACCOUNTABLE_RISK_OWNER"
    RESPONSIBLE_RISK_OWNER = "RESPONSIBLE_RISK_OWNER"
    AUDITOR = "AUDITOR"

class RegisterStatus(str, enum.Enum):
    draft = "draft"
    finalized = "finalized"

class Programme(Base):
    __tablename__ = "Programme"
    
    id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    
    sub_programmes = relationship("SubProgramme", back_populates="programme")
    assignments = relationship("UserAssignment", back_populates="programme")

class SubProgramme(Base):
    __tablename__ = "SubProgramme"
    
    id = Column(String, primary_key=True)
    programmeId = Column(String, ForeignKey("Programme.id"), nullable=False)
    name = Column(String, nullable=False)

    # Route/schemas expect snake_case attribute names.
    programme_id = synonym("programmeId")
    
    programme = relationship("Programme", back_populates="sub_programmes")
    units = relationship("Unit", back_populates="sub_programme")
    
    __table_args__ = (Index("idx_sub_programme_programme_id", "programmeId"),)

class Unit(Base):
    __tablename__ = "Unit"
    
    id = Column(String, primary_key=True)
    subProgrammeId = Column(String, ForeignKey("SubProgramme.id"), nullable=False)
    name = Column(String, nullable=False)

    # Route/schemas expect snake_case attribute names.
    sub_programme_id = synonym("subProgrammeId")
    
    sub_programme = relationship("SubProgramme", back_populates="units")
    registers = relationship("Register", back_populates="unit")
    
    __table_args__ = (Index("idx_unit_sub_programme_id", "subProgrammeId"),)

class User(Base):
    __tablename__ = "User"
    
    id = Column(String, primary_key=True)
    email = Column(String, unique=True, nullable=False)
    passwordHash = Column(String, nullable=False)
    displayName = Column(String, nullable=False)
    srNumber = Column(String, unique=True, nullable=True)
    role = Column(Enum(UserRole), default=UserRole.ULTIMATE_RISK_CHAMPION, nullable=False)
    createdAt = Column(DateTime, default=datetime.utcnow)
    updatedAt = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Route/schemas expect snake_case attribute names.
    password_hash = synonym("passwordHash")
    display_name = synonym("displayName")
    sr_number = synonym("srNumber")
    created_at = synonym("createdAt")
    updated_at = synonym("updatedAt")
    
    assignments = relationship("UserAssignment", back_populates="user")

class UserAssignment(Base):
    __tablename__ = "UserAssignment"
    
    id = Column(String, primary_key=True)
    userId = Column(String, ForeignKey("User.id"), nullable=False)
    programmeId = Column(String, ForeignKey("Programme.id"), nullable=False)
    subProgrammeId = Column(String, nullable=True)
    unitId = Column(String, nullable=True)

    # Route/schemas expect snake_case attribute names.
    user_id = synonym("userId")
    programme_id = synonym("programmeId")
    sub_programme_id = synonym("subProgrammeId")
    unit_id = synonym("unitId")
    
    user = relationship("User", back_populates="assignments")
    programme = relationship("Programme", back_populates="assignments")
    
    __table_args__ = (
        Index("idx_user_assignment_user_id", "userId"),
        Index("idx_user_assignment_programme_id", "programmeId"),
    )

class Register(Base):
    __tablename__ = "Register"
    
    id = Column(String, primary_key=True)
    unitId = Column(String, ForeignKey("Unit.id"), nullable=False)
    status = Column(Enum(RegisterStatus), nullable=False)
    title = Column(String, nullable=False)
    rows = Column(JSON, nullable=False)
    createdAt = Column(DateTime, default=datetime.utcnow)
    updatedAt = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Route/schemas expect snake_case attribute names.
    unit_id = synonym("unitId")
    created_at = synonym("createdAt")
    updated_at = synonym("updatedAt")
    
    unit = relationship("Unit", back_populates="registers")
    
    __table_args__ = (Index("idx_register_unit_status_updated", "unitId", "status", "updatedAt"),)

class ActivityLog(Base):
    __tablename__ = "ActivityLog"
    
    id = Column(String, primary_key=True)
    createdAt = Column(DateTime, default=datetime.utcnow)
    actorUserId = Column(String, nullable=False)
    actorEmail = Column(String, nullable=False)
    actorName = Column(String, nullable=False)
    actorSrNumber = Column(String, nullable=True)
    actorRole = Column(Enum(UserRole), nullable=False)
    action = Column(String, nullable=False)
    registerId = Column(String, nullable=False)
    unitId = Column(String, nullable=False)
    details = Column(JSON, nullable=True)

    # Route/schemas expect snake_case attribute names.
    created_at = synonym("createdAt")
    actor_user_id = synonym("actorUserId")
    actor_email = synonym("actorEmail")
    actor_name = synonym("actorName")
    actor_sr_number = synonym("actorSrNumber")
    actor_role = synonym("actorRole")
    register_id = synonym("registerId")
    unit_id = synonym("unitId")
    
    __table_args__ = (
        Index("idx_activity_log_created_at", "createdAt"),
        Index("idx_activity_log_register_id", "registerId"),
        Index("idx_activity_log_actor_user_id", "actorUserId"),
    )
