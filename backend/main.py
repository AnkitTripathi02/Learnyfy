from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from config import FRONTEND_ORIGINS

from database import Base, engine

# Models
from models.user_model import User
from models.auth_session_model import AuthSession
from models.course_model import Course
from models.module_model import Module
from models.lesson_model import Lesson
from models.enrollment_model import Enrollment
from models.lesson_progress_model import LessonProgress
from models.learning_engagement_model import StudentLearningGoal, UserBadge
from models.payment_model import Payment
from models.notification_model import UserNotification
from models.password_reset_model import PasswordResetToken
from models.course_review_model import CourseReview
from models.wishlist_model import Wishlist
from models.assessment_model import Quiz, QuizQuestion, QuizAttempt
from models.email_verification_model import EmailVerificationToken
from models.email_otp_model import EmailOtp
from models.pending_signup_model import PendingSignup
from models.coupon_model import (
    Coupon,
    CouponPaymentReservation,
    CouponPolicy,
    CouponReservation,
)
from models.lesson_learning_model import (
    LessonDiscussion,
    LessonDiscussionVote,
    LessonPersonalization,
)
from models.refund_model import RefundRequest
from routes.user_route import router as user_router

# Routes
from routes.auth_route import router as auth_router
from routes.profile_route import router as profile_router
from routes.dashboard_route import router as dashboard_router
from routes.course_route import router as course_router
from routes.module_route import router as module_router
from routes.lesson_route import router as lesson_router
from routes.enrollment_route import router as enrollment_router
from routes.lesson_progress_route import router as progress_router
from routes.admin_dashboard_route import router as admin_dashboard_router
from routes.certificate_route import router as certificate_router
from routes.payment_route import router as payment_router
from routes.analytics_route import router as analytics_router
from routes.notification_route import router as notification_router
from routes.phase_one_route import router as phase_one_router
from routes.contact_route import router as contact_router
from routes.coupon_route import router as coupon_router
from routes.lesson_learning_route import router as lesson_learning_router
from routes.refund_route import router as refund_router
from routes.admin_access_route import router as admin_access_router
from routes.site_stats_route import router as site_stats_router

from middlewares.logging import log_requests
from utils.exceptions import AppException


app = FastAPI(
    title="LearnyFy API",
    version="1.0.0",
)

#cors
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Middlewares
app.middleware("http")(log_requests)


# Global Exception Handler
@app.exception_handler(AppException)
async def app_exception_handler(
    request: Request,
    exc: AppException,
):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "message": exc.message,
            "data": None,
        },
    )


# Create Database Tables
Base.metadata.create_all(bind=engine)
with engine.begin() as connection:
    connection.execute(
        text(
            "CREATE TABLE IF NOT EXISTS app_schema_migrations "
            "(version VARCHAR(100) PRIMARY KEY)"
        )
    )
    connection.execute(
        text(
            "ALTER TABLE refund_requests "
            "ADD COLUMN IF NOT EXISTS access_was_active "
            "BOOLEAN NOT NULL DEFAULT FALSE"
        )
    )
    connection.execute(
        text(
            "ALTER TABLE mst_users "
            "ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ"
        )
    )
    first_login_backfill = connection.execute(
        text(
            "INSERT INTO app_schema_migrations (version) "
            "VALUES ('2026_12_first_login_tracking') "
            "ON CONFLICT (version) DO NOTHING "
            "RETURNING version"
        )
    ).scalar()
    if first_login_backfill:
        connection.execute(
            text(
                "UPDATE mst_users "
                "SET last_login_at = created_at "
                "WHERE last_login_at IS NULL"
            )
        )
    connection.execute(
        text(
            "ALTER TABLE mst_users "
            "ALTER COLUMN profile_image TYPE TEXT"
        )
    )


@app.get("/")
def home():
    return {
        "message": "Welcome to LearnyFy Backend 🚀"
    }


# Register Routes
app.include_router(
    auth_router,
    prefix="/api/auth",
    tags=["Authentication"],
)

app.include_router(
    profile_router,
    prefix="/api/profile",
    tags=["Profile"],
)

app.include_router(
    dashboard_router,
    prefix="/api/dashboard",
    tags=["Dashboard"],
)

app.include_router(
    course_router,
    prefix="/api/courses",
    tags=["Courses"],
)

app.include_router(
    module_router,
    prefix="/api",
    tags=["Modules"],
)

app.include_router(
    lesson_router,
    prefix="/api",
    tags=["Lessons"],
)

app.include_router(
    enrollment_router,
    prefix="/api",
    tags=["Enrollment"],
)

app.include_router(
    progress_router,
    prefix="/api",
    tags=["Progress"],
)

app.include_router(
    admin_dashboard_router,
    prefix="/api/admin",
    tags=["Admin Dashboard"],
)

app.include_router(
    certificate_router,
    prefix="/api",
    tags=["Certificate"],
)

app.include_router(
    payment_router,
    prefix="/api",
    tags=["Payments"],
)

app.include_router(
    user_router,
    prefix="/api"
)

app.include_router(
    site_stats_router,
    prefix="/api/site-stats",
    tags=["Site Statistics"],
)


app.include_router(
    analytics_router,
    prefix="/api/admin",
    tags=["Admin Analytics"]
)

app.include_router(
    notification_router,
    prefix="/api/notifications",
    tags=["Notifications"],
)

app.include_router(
    phase_one_router,
    prefix="/api",
)

app.include_router(
    contact_router,
    prefix="/api/contact",
    tags=["Contact"],
)

app.include_router(
    coupon_router,
    prefix="/api",
    tags=["Coupons"],
)

app.include_router(
    lesson_learning_router,
    prefix="/api",
    tags=["Lesson Learning"],
)

app.include_router(
    refund_router,
    prefix="/api",
    tags=["Refunds"],
)

app.include_router(
    admin_access_router,
    prefix="/api/admin",
    tags=["Admin Course Access"],
)