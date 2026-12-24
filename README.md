# SOFSURE HRMS

A full-stack Human Resource Management System for managing employees, attendance, leave, payroll, notices, and user accounts, with role-based access for Admin, HR, and Employee.

## Stack

- **Backend:** Python 3.14, FastAPI, SQLAlchemy (async), PostgreSQL, Alembic, JWT auth
- **Frontend:** React 19, Vite, React Router, Axios
- **Storage:** Supabase (employee photos)

## Features

- Employee, company, and designation management
- Attendance (check-in/out, records, summaries)
- Leave and holiday management
- Payroll records
- Notices with search, filters, sorting, and pagination
- User account management
- Role-based access control (Admin / HR / Employee)
- Server-side caching for list endpoints

## Getting started

### Backend

```bash
cd Backend
python -m venv .venv
# activate venv, then:
pip install -r requirements.txt   # or: poetry install
cp .env.example .env              # fill in your values
alembic upgrade head
uvicorn app.main:app --reload
```

### Frontend

```bash
cd Frontend
npm install
cp .env.example .env
npm run dev
```

## Configuration

Copy the provided `.env.example` files and set your database URL, secret key, and API origin. Do not commit `.env` files.

## License

All rights reserved.