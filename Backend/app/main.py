
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routes.auth_routes import router as auth_router
from app.routes.company_routes import router as company_router
from app.routes.designation_routes import router as designation_router
from app.routes.employee_routes import router as employee_router
from app.routes.notice_routes import router as notice_router
from app.routes.payroll_routes import router as payroll_router
from app.routes.user_routes import router as user_router

app = FastAPI(
    title=settings.APP_NAME,
    debug=settings.DEBUG,
)

# Allowed frontend origins.
origins = [
    "https://hrms-mocha-five.vercel.app",
    "http://localhost:5173",
]

# Configure CORS before registering API routes.
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers.
app.include_router(auth_router, prefix="/api")
app.include_router(company_router, prefix="/api")
app.include_router(designation_router, prefix="/api")
app.include_router(employee_router, prefix="/api")
app.include_router(notice_router, prefix="/api")
app.include_router(payroll_router, prefix="/api")
app.include_router(user_router, prefix="/api")
