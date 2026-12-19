import hashlib
import unittest
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi import Request
from models.auth_session_model import AuthSession
from routes.auth_route import _set_refresh_cookie
from schemas.auth_schema import UserLogin
from services.auth_service import (
    REFRESH_SESSION_DAYS,
    _create_refresh_session,
    login_user,
    refresh_login_session,
)
from utils.exceptions import AppException
from utils.response import success_response


class AuthSessionTests(unittest.TestCase):
    def test_persistent_session_cookie_is_http_only_secure_and_thirty_days(self):
        request = Request({
            "type": "http",
            "scheme": "https",
            "method": "POST",
            "path": "/api/auth/login",
            "query_string": b"",
            "headers": [],
            "server": ("learnyfy.example", 443),
        })
        response = success_response("Login successful.", data={})

        _set_refresh_cookie(response, request, "refresh-token")

        cookie = response.headers["set-cookie"].lower()
        self.assertIn("httponly", cookie)
        self.assertIn("secure", cookie)
        self.assertIn("samesite=none", cookie)
        self.assertIn("max-age=2592000", cookie)

    def test_remember_me_defaults_to_false(self):
        login = UserLogin(email="learner@example.com", password="secure-pass")

        self.assertFalse(login.remember_me)

    def test_only_the_first_login_is_marked_as_new_user(self):
        user = SimpleNamespace(
            id=uuid.uuid4(),
            email="learner@example.com",
            password="hashed-password",
            is_email_verified=True,
            last_login_at=None,
            full_name="Learner",
            role="student",
            profile_image=None,
            is_active=True,
        )
        query = Mock()
        query.filter.return_value = query
        query.first.return_value = user
        db = Mock()
        db.query.return_value = query

        with (
            patch("services.auth_service.verify_password", return_value=True),
            patch("services.auth_service.create_access_token", return_value="access-token"),
        ):
            first_login = login_user(db, user.email, "secure-pass")
            later_login = login_user(db, user.email, "secure-pass")

        self.assertTrue(first_login["is_new_user"])
        self.assertFalse(later_login["is_new_user"])

    def test_refresh_token_is_hashed_and_expires_after_thirty_days(self):
        db = Mock()
        now = datetime.now(timezone.utc)
        user_id = uuid.uuid4()

        with patch("services.auth_service.token_urlsafe", return_value="raw-refresh-token"):
            token = _create_refresh_session(db, user_id, now)

        session = db.add.call_args.args[0]
        self.assertEqual(token, "raw-refresh-token")
        self.assertEqual(
            session.refresh_token_hash,
            hashlib.sha256(token.encode()).hexdigest(),
        )
        self.assertEqual(
            session.expires_at,
            now + timedelta(days=REFRESH_SESSION_DAYS),
        )

    def test_refresh_rotates_session_and_returns_a_new_access_token(self):
        now = datetime.now(timezone.utc)
        old_session = SimpleNamespace(
            user_id=uuid.uuid4(),
            expires_at=now + timedelta(days=1),
        )
        user = SimpleNamespace(
            id=old_session.user_id,
            email="learner@example.com",
            role="student",
            is_active=True,
        )
        session_query = Mock()
        session_query.filter.return_value = session_query
        session_query.with_for_update.return_value = session_query
        session_query.first.return_value = old_session
        user_query = Mock()
        user_query.filter.return_value = user_query
        user_query.first.return_value = user
        db = Mock()
        db.query.side_effect = lambda model: (
            session_query if model is AuthSession else user_query
        )

        with (
            patch("services.auth_service.token_urlsafe", return_value="new-refresh-token"),
            patch("services.auth_service.create_access_token", return_value="new-access-token"),
        ):
            result = refresh_login_session(db, "old-refresh-token")

        db.delete.assert_called_once_with(old_session)
        db.commit.assert_called_once()
        self.assertEqual(result["access_token"], "new-access-token")
        self.assertEqual(result["refresh_token"], "new-refresh-token")
        new_session = db.add.call_args.args[0]
        self.assertEqual(
            new_session.refresh_token_hash,
            hashlib.sha256(b"new-refresh-token").hexdigest(),
        )

    def test_expired_refresh_session_is_deleted_and_rejected(self):
        old_session = SimpleNamespace(
            user_id=uuid.uuid4(),
            expires_at=datetime.now(timezone.utc) - timedelta(seconds=1),
        )
        session_query = Mock()
        session_query.filter.return_value = session_query
        session_query.with_for_update.return_value = session_query
        session_query.first.return_value = old_session
        db = Mock()
        db.query.return_value = session_query

        with self.assertRaises(AppException) as raised:
            refresh_login_session(db, "expired-refresh-token")

        self.assertEqual(raised.exception.status_code, 401)
        db.delete.assert_called_once_with(old_session)
        db.commit.assert_called_once()


if __name__ == "__main__":
    unittest.main()
