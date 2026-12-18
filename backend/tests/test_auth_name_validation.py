import unittest

from pydantic import ValidationError

from schemas.auth_schema import UserSignup
from schemas.profile_schema import ProfileUpdate
from schemas.user_schema import UserProfileUpdate


class FullNameValidationTests(unittest.TestCase):
    def test_signup_normalizes_valid_unicode_names(self):
        user = UserSignup(
            full_name="  José   O'Connor-Smith  ",
            email="jose@example.com",
            password="secure-pass",
        )

        self.assertEqual(user.full_name, "José O'Connor-Smith")

    def test_signup_accepts_unicode_letter_marks(self):
        user = UserSignup(
            full_name="हिन्दी नाम",
            email="learner@example.com",
            password="secure-pass",
        )

        self.assertEqual(user.full_name, "हिन्दी नाम")

    def test_signup_rejects_digits_and_names_over_50_characters(self):
        for full_name in ("Ada123 Lovelace", "A" * 51):
            with self.subTest(full_name=full_name):
                with self.assertRaises(ValidationError):
                    UserSignup(
                        full_name=full_name,
                        email="ada@example.com",
                        password="secure-pass",
                    )

    def test_profile_update_schemas_enforce_the_same_name_rules(self):
        for schema in (ProfileUpdate, UserProfileUpdate):
            with self.subTest(schema=schema.__name__):
                with self.assertRaises(ValidationError):
                    schema(
                        full_name="Grace Hopper 2",
                        email="grace@example.com",
                    )

    def test_profile_update_accepts_avatar_data_and_keeps_it_optional(self):
        profile = ProfileUpdate(
            full_name="Ada Lovelace",
            email="ada@example.com",
            profile_image="data:image/webp;base64,Zm9v",
        )
        profile_without_image = ProfileUpdate(
            full_name="Ada Lovelace",
            email="ada@example.com",
        )

        self.assertEqual(
            profile.profile_image,
            "data:image/webp;base64,Zm9v",
        )
        self.assertIsNone(profile_without_image.profile_image)

    def test_profile_update_rejects_non_image_data_uri(self):
        with self.assertRaises(ValidationError):
            ProfileUpdate(
                full_name="Ada Lovelace",
                email="ada@example.com",
                profile_image="data:text/html;base64,PGgxPk5vPC9oMT4=",
            )
