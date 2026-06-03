from app.database import SessionLocal, engine, Base
from app.models import Programme, SubProgramme, Unit, User, UserAssignment, UserRole
from app.auth import get_password_hash
import uuid

def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    
    try:
        # Create programmes
        programmes = [
            Programme(id="prog-fin", name="FINANCE"),
            Programme(id="prog-it", name="IT"),
            Programme(id="prog-hr", name="HUMAN RESOURCES"),
        ]
        
        for prog in programmes:
            existing = db.query(Programme).filter(Programme.id == prog.id).first()
            if not existing:
                db.add(prog)
        
        db.commit()
        
        # Create sub-programmes
        sub_programmes = [
            SubProgramme(id="sub-fin-acc", programmeId="prog-fin", name="Accounting"),
            SubProgramme(id="sub-fin-bud", programmeId="prog-fin", name="Budgeting"),
            SubProgramme(id="sub-it-net", programmeId="prog-it", name="Network Services"),
            SubProgramme(id="sub-it-dev", programmeId="prog-it", name="Software Development"),
            SubProgramme(id="sub-hr-rec", programmeId="prog-hr", name="Recruitment"),
            SubProgramme(id="sub-hr-pay", programmeId="prog-hr", name="Payroll"),
        ]
        
        for sub_prog in sub_programmes:
            existing = db.query(SubProgramme).filter(SubProgramme.id == sub_prog.id).first()
            if not existing:
                db.add(sub_prog)
        
        db.commit()
        
        # Create units
        units = [
            Unit(id="unit-fin-acc-1", subProgrammeId="sub-fin-acc", name="Accounts Payable"),
            Unit(id="unit-fin-acc-2", subProgrammeId="sub-fin-acc", name="Accounts Receivable"),
            Unit(id="unit-it-net-1", subProgrammeId="sub-it-net", name="Network Infrastructure"),
            Unit(id="unit-it-dev-1", subProgrammeId="sub-it-dev", name="Application Development"),
            Unit(id="unit-hr-rec-1", subProgrammeId="sub-hr-rec", name="Talent Acquisition"),
        ]
        
        for unit in units:
            existing = db.query(Unit).filter(Unit.id == unit.id).first()
            if not existing:
                db.add(unit)
        
        db.commit()
        
        # Create users
        users_data = [
            {
                "email": "admin@risk.local",
                "display_name": "System Administrator",
                "role": UserRole.ADMIN,
                "password": "admin123",
                "sr_number": None,
                "assignments": []
            },
            {
                "email": "ultimate@risk.local",
                "display_name": "Jane Smith",
                "role": UserRole.ULTIMATE_RISK_CHAMPION,
                "password": "ultimate123",
                "sr_number": "SR001",
                "assignments": [{"programmeId": "prog-fin"}]
            },
            {
                "email": "accountable@risk.local",
                "display_name": "John Doe",
                "role": UserRole.ACCOUNTABLE_RISK_OWNER,
                "password": "accountable123",
                "sr_number": "SR002",
                "assignments": [{"programmeId": "prog-fin"}]
            },
            {
                "email": "responsible@risk.local",
                "display_name": "Alice Johnson",
                "role": UserRole.RESPONSIBLE_RISK_OWNER,
                "password": "responsible123",
                "sr_number": "SR003",
                "assignments": [{"programmeId": "prog-fin", "subProgrammeId": "sub-fin-acc", "unitId": "unit-fin-acc-1"}]
            },
            {
                "email": "auditor@risk.local",
                "display_name": "Bob Wilson",
                "role": UserRole.AUDITOR,
                "password": "auditor123",
                "sr_number": "SR004",
                "assignments": []
            },
        ]
        
        for user_data in users_data:
            existing = db.query(User).filter(User.email == user_data["email"]).first()
            if not existing:
                user = User(
                    id=str(uuid.uuid4()),
                    email=user_data["email"],
                    displayName=user_data["display_name"],
                    role=user_data["role"],
                    passwordHash=get_password_hash(user_data["password"]),
                    srNumber=user_data["sr_number"]
                )
                db.add(user)
                db.commit()
                db.refresh(user)
                
                # Create assignments
                for assignment in user_data["assignments"]:
                    user_assignment = UserAssignment(
                        id=str(uuid.uuid4()),
                        userId=user.id,
                        programmeId=assignment["programmeId"],
                        subProgrammeId=assignment.get("subProgrammeId"),
                        unitId=assignment.get("unitId")
                    )
                    db.add(user_assignment)
                
                db.commit()
        
        print("Database seeded successfully!")
        
    except Exception as e:
        print(f"Error seeding database: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
