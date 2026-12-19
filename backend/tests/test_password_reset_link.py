import unittest
from unittest.mock import patch

from services.auth_service import _build_password_reset_link


class PasswordResetLinkTests(unittest.TestCase):
    def test_uses_the_allowed_frontend_origin(self):
        with patch(
            "services.auth_service.FRONTEND_ORIGINS",
            ["https://learnyfy.example"],
        ):
            link = _build_password_reset_link(
                "safe_token",
                "https://learnyfy.example",
            )

        self.assertEqual(
            link,
            "https://learnyfy.example/reset-password?token=safe_token",
        )

    def test_untrusted_origin_falls_back_to_configured_reset_url(self):
        with (
            patch("services.auth_service.FRONTEND_ORIGINS", ["https://learnyfy.example"]),
            patch(
                "services.auth_service.FRONTEND_RESET_URL",
                "http://localhost:5173/reset-password",
            ),
        ):
            link = _build_password_reset_link(
                "safe_token",
                "https://attacker.example",
            )

        self.assertEqual(
            link,
            "http://localhost:5173/reset-password?token=safe_token",
        )
