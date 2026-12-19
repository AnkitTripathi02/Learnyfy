import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch
from uuid import uuid4

from fastapi import HTTPException

from models.course_model import Course
from routes.phase_one_route import add_wishlist


class AddWishlistTests(unittest.TestCase):
    def test_adds_existing_course_to_wishlist(self):
        course_id = uuid4()
        user = SimpleNamespace(id=uuid4(), full_name="Learner")
        course = SimpleNamespace(id=course_id, title="Example course")
        course_query = Mock()
        course_query.filter.return_value.first.return_value = course
        wishlist_query = Mock()
        wishlist_query.filter.return_value.first.return_value = None
        db = Mock()
        db.query.side_effect = [course_query, wishlist_query]

        with patch("routes.phase_one_route.notify_admins") as notify_admins:
            result = add_wishlist(course_id, db, user)

        self.assertTrue(result["wishlisted"])
        db.add.assert_called_once()
        db.commit.assert_called_once()
        notify_admins.assert_called_once_with(
            db,
            "Course added to wishlist",
            "Learner saved Example course to their wishlist.",
        )

    def test_rejects_missing_course(self):
        course_id = uuid4()
        course_query = Mock()
        course_query.filter.return_value.first.return_value = None
        db = Mock()
        db.query.return_value = course_query

        with self.assertRaises(HTTPException) as error:
            add_wishlist(course_id, db, SimpleNamespace(id=uuid4()))

        self.assertEqual(error.exception.status_code, 404)
        db.query.assert_called_once_with(Course)
