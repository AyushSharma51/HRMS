from fastapi import FastAPI

from app.core.config import settings
from app.routes.company_routes import router as company_router
from app.routes.designation_routes import router as designation_router
from app.routes.employee_routes import router as employee_router
from app.routes.payroll_routes import router as payroll_router


app = FastAPI(
    title=settings.APP_NAME,
    debug=settings.DEBUG,
)

# Register API routers.
app.include_router(company_router, prefix="/api")
app.include_router(designation_router, prefix="/api")
app.include_router(employee_router, prefix="/api")
app.include_router(payroll_router, prefix="/api")


@app.get("/")
def root():
    return {"message": "HRMS API is running"}