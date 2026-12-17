import unittest
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from inspect import signature

from fastapi.routing import APIRoute
from sqlalchemy import UniqueConstraint

from models.learning_engagement_model import UserBadge
from models.lesson_progress_model import LessonProgress
from routes.dashboard_route import router as dashboard_router
from schemas.learning_engagement_schema import WeeklyLearningGoalUpdate
from services.learning_engagement_service import (
    calculate_streaks,
    count_weekly_completions,
    eligible_badge_codes,
)
from services.recommendation_service import rank_course_recommendations
from utils.auth import get_current_user


class LearningEngagementTests(unittest.TestCase):
    def test_streak_uses_consecutive_days_and_resets_after_a_missed_day(self):
        today = date(2026, 6, 22)
        activity_dates = {
            today - timedelta(days=3),
            today - timedelta(days=2),
            today,
        }

        self.assertEqual(calculate_streaks(activity_dates, today), (1, 2))
        self.assertEqual(
            calculate_streaks({today - timedelta(days=1)}, today),
            (1, 1),
        )
        self.assertEqual(
            calculate_streaks({today - timedelta(days=2)}, today),
            (0, 1),
        )

    def test_weekly_completions_reset_on_monday(self):
        monday = date(2026, 6, 22)
        self.assertEqual(
            count_weekly_completions(
                [
                    monday - timedelta(days=1),
                    monday,
                    monday + timedelta(days=1),
                ],
                monday + timedelta(days=1),
            ),
            2,
        )

    def test_badges_unlock_only_at_their_activity_thresholds(self):
        self.assertEqual(
            eligible_badge_codes(
                total_completed=10,
                best_streak=7,
                weekly_completed=5,
                weekly_target=5,
                active_course_count=3,
            ),
            {
                "first-lesson",
                "consistent-learner",
                "weekly-champion",
                "course-explorer",
                "knowledge-seeker",
            },
        )
        self.assertEqual(
            eligible_badge_codes(0, 0, 0, 5, 0),
            set(),
        )

    def test_recommendations_exclude_completed_and_unstarted_enrollments(self):
        recommendations = rank_course_recommendations(
            courses=[
                {"id": "completed", "title": "Finished", "enrollment_count": 10},
                {"id": "enrolled", "title": "Not started", "enrollment_count": 8},
                {"id": "started", "title": "Continue", "enrollment_count": 1},
                {"id": "new", "title": "New topic", "enrollment_count": 4},
            ],
            history_categories=Counter(),
            history_topics=Counter(),
            reference_level=None,
            active_enrolled_ids={"enrolled", "started"},
            started_course_ids={"started"},
            completed_course_ids={"completed"},
            today=date(2026, 6, 22),
        )

        self.assertEqual(
            [course["id"] for course in recommendations],
            ["started", "new"],
        )
        self.assertEqual(
            recommendations[0]["reason"],
            "Continue where you left off",
        )

    def test_new_user_recommendations_favor_popular_courses(self):
        recommendations = rank_course_recommendations(
            courses=[
                {
                    "id": "popular",
                    "title": "Popular",
                    "enrollment_count": 20,
                    "updated_at": datetime(2026, 6, 20, tzinfo=timezone.utc),
                },
                {
                    "id": "other",
                    "title": "Other",
                    "enrollment_count": 2,
                    "updated_at": datetime(2026, 6, 19, tzinfo=timezone.utc),
                },
            ],
            history_categories=Counter(),
            history_topics=Counter(),
            reference_level=None,
            active_enrolled_ids=set(),
            started_course_ids=set(),
            completed_course_ids=set(),
            today=date(2026, 6, 22),
        )

        self.assertEqual(recommendations[0]["id"], "popular")
        self.assertEqual(
            recommendations[0]["reason"],
            "Popular with other learners",
        )

    def test_recommendations_match_topics_and_recent_courses(self):
        recommendations = rank_course_recommendations(
            courses=[
                {
                    "id": "related",
                    "title": "Python automation",
                    "short_description": "Build useful developer tools",
                    "enrollment_count": 1,
                    "created_at": datetime(2026, 6, 21, tzinfo=timezone.utc),
                },
                {
                    "id": "unrelated",
                    "title": "Art history",
                    "enrollment_count": 20,
                    "created_at": datetime(2020, 1, 1, tzinfo=timezone.utc),
                },
            ],
            history_categories=Counter(),
            history_topics=Counter({"python": 1, "automation": 1}),
            reference_level=None,
            active_enrolled_ids=set(),
            started_course_ids=set(),
            completed_course_ids=set(),
            today=date(2026, 6, 22),
        )

        self.assertEqual(recommendations[0]["id"], "related")
        self.assertEqual(
            recommendations[0]["reason"],
            "Related to topics you've studied",
        )

    def test_dashboard_engagement_routes_require_the_current_user(self):
        protected_paths = {"/engagement", "/learning-goal"}
        routes = [
            route
            for route in dashboard_router.routes
            if isinstance(route, APIRoute) and route.path in protected_paths
        ]

        self.assertEqual({route.path for route in routes}, protected_paths)
        for route in routes:
            self.assertIn(
                get_current_user,
                {dependency.call for dependency in route.dependant.dependencies},
            )
            self.assertNotIn("user_id", signature(route.endpoint).parameters)

    def test_badge_awards_have_a_database_uniqueness_constraint(self):
        self.assertTrue(
            any(
                isinstance(constraint, UniqueConstraint)
                and {column.name for column in constraint.columns}
                == {"user_id", "badge_code"}
                for constraint in UserBadge.__table__.constraints
            )
        )

    def test_lesson_progress_is_unique_per_user_and_lesson(self):
        self.assertTrue(
            any(
                isinstance(constraint, UniqueConstraint)
                and {column.name for column in constraint.columns}
                == {"user_id", "lesson_id"}
                for constraint in LessonProgress.__table__.constraints
            )
        )

    def test_weekly_goal_rejects_non_positive_targets(self):
        with self.assertRaises(ValueError):
            WeeklyLearningGoalUpdate(weekly_target=0)


if __name__ == "__main__":
    unittest.main()
