# Risk Register API (Python/FastAPI)

This is a Python alternative to the Node.js backend for the Risk Register application. It provides identical API endpoints and functionality, allowing you to choose between Node.js or Python based on your preference.

## Tech Stack

- **FastAPI** - Modern, fast web framework with automatic API documentation
- **SQLAlchemy** - ORM for database operations
- **PyJWT** - JWT authentication
- **Passlib** - Password hashing with bcrypt
- **Pydantic** - Data validation
- **MySQL** - Database (same as Node.js version)

## Project Structure

```
risk-register-api-python/
├── app/
│   ├── __init__.py
│   ├── database.py          # Database configuration
│   ├── models.py            # SQLAlchemy models
│   ├── schemas.py           # Pydantic schemas
│   ├── auth.py              # JWT and password hashing
│   ├── routes/              # API endpoints
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── users.py
│   │   ├── organization.py
│   │   ├── registers.py
│   │   └── activity_logs.py
│   └── services/            # Business logic
│       ├── __init__.py
│       └── access.py
├── main.py                  # Application entry point
├── seed.py                  # Database seeding script
├── requirements.txt         # Python dependencies
├── .env.example            # Environment variables template
├── Dockerfile              # Docker configuration
└── README.md               # This file
```

## Setup Instructions

### Local Development

1. **Install dependencies:**
```bash
cd risk-register-api-python
pip install -r requirements.txt
```

2. **Configure environment variables:**
```bash
cp .env.example .env
# Edit .env with your settings
```

3. **Start MySQL database:**
```bash
cd ..
docker-compose up mysql
```

4. **Seed the database:**
```bash
cd risk-register-api-python
python seed.py
```

5. **Run the server:**
```bash
python main.py
```

The API will be available at `http://localhost:4001`

### Docker Setup

1. **Build and run with docker-compose:**
```bash
docker-compose up api-python
```

This will start the Python backend on port 4001.

## API Endpoints

The Python backend provides identical endpoints to the Node.js version:

- `POST /auth/login` - User login
- `GET /auth/me` - Get current user info
- `GET /org/tree` - Get organization hierarchy
- `GET /org/unit-owners` - Get unit owners
- `GET /admin/users` - List all users (admin only)
- `POST /admin/users` - Create user (admin only)
- `PUT /admin/users/{id}` - Update user (admin only)
- `GET /registers` - List risk registers
- `GET /registers/{id}` - Get specific register
- `PUT /registers/{id}` - Create/update register
- `GET /admin/logs` - Get activity logs (admin only)
- `GET /health` - Health check
- `GET /health/db` - Database health check

## Switching Between Backends

The React frontend can work with either backend by changing the API URL:

### Using Node.js Backend (port 4000):
```bash
cd risk-register-web
VITE_API_URL=http://localhost:4000 npm run dev
```

### Using Python Backend (port 4001):
```bash
cd risk-register-web
VITE_API_URL=http://localhost:4001 npm run dev
```

## Default Users (after seeding)

- **Admin:** admin@risk.local / admin123
- **Ultimate Risk Champion:** ultimate@risk.local / ultimate123
- **Accountable Risk Owner:** accountable@risk.local / accountable123
- **Responsible Risk Owner:** responsible@risk.local / responsible123
- **Auditor:** auditor@risk.local / auditor123

## API Documentation

FastAPI provides automatic interactive API documentation at:
- Swagger UI: `http://localhost:4001/docs`
- ReDoc: `http://localhost:4001/redoc`

## Differences from Node.js Version

- **Framework:** FastAPI instead of Express
- **ORM:** SQLAlchemy instead of Prisma
- **Validation:** Pydantic instead of Zod
- **Type System:** Python type hints instead of TypeScript
- **Performance:** Generally comparable, FastAPI is very fast
- **API Docs:** Automatic with FastAPI (Swagger/ReDoc)

## Development

### Adding New Endpoints

1. Add schema in `app/schemas.py`
2. Add route in `app/routes/`
3. Include router in `main.py`

### Database Migrations

For production use, consider adding Alembic for database migrations:
```bash
pip install alembic
alembic init migrations
```

## Testing

Run tests (if added):
```bash
pytest
```

## License

Same as the main project.
