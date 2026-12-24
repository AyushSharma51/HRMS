from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.config import settings
from app.database import engine

from app.routes.auth_routes import router as auth_router
from app.routes.company_routes import router as company_router
from app.routes.designation_routes import router as designation_router
from app.routes.employee_routes import router as employee_router
from app.routes.notice_routes import router as notice_router
from app.routes.payroll_routes import router as payroll_router
from app.routes.user_routes import router as user_router
from app.routes.attendance_routes import router as attendance_router
from app.routes.holiday_routes import router as holiday_router
from app.routes.leave_routes import router as leave_router
from app.routes.payslip_routes import router as payslip_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Application startup
    yield

    # Application shutdown
    await engine.dispose()


app = FastAPI(
    title=settings.APP_NAME,
    debug=settings.DEBUG,
    lifespan=lifespan,
)


origins = [
    "https://hrms-mocha-five.vercel.app",
    "http://localhost:5173",
]


app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# API routes
app.include_router(auth_router, prefix="/api")
app.include_router(company_router, prefix="/api")
app.include_router(designation_router, prefix="/api")
app.include_router(employee_router, prefix="/api")
app.include_router(notice_router, prefix="/api")
app.include_router(payroll_router, prefix="/api")
app.include_router(user_router, prefix="/api")
app.include_router(attendance_router, prefix="/api")
app.include_router(holiday_router, prefix="/api")
app.include_router(leave_router, prefix="/api")
app.include_router(payslip_router, prefix="/api")

@app.get("/health")
async def health_check():
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))

        return {
            "status": "ok",
            "database": "connected",
        }

    except Exception:
        return {
            "status": "error",
            "database": "disconnected",
        }


