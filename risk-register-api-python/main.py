from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.routes import auth, users, organization, registers, activity_logs, admin_org

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Risk Register API", version="1.0.0")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Health check endpoints
@app.get("/health")
def health_check():
    return {"ok": True}

@app.get("/health/db")
def health_check_db():
    try:
        from sqlalchemy import text
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"ok": True, "db": "up"}
    except Exception as e:
        return {"ok": False, "db": "down", "error": str(e)}

# Include routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(organization.router)
app.include_router(registers.router)
app.include_router(activity_logs.router)
app.include_router(admin_org.router)

if __name__ == "__main__":
    import uvicorn
    import os
    port = int(os.getenv("PORT", 4001))
    uvicorn.run(app, host="0.0.0.0", port=port)
