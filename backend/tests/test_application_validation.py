
import unittest
from pydantic import ValidationError

from app.schemas.application import ApplicationCreate


class TestApplicationValidation(unittest.TestCase):

    def setUp(self):
        self.valid_data = {
            "full_name": "Test Student",
            "usn": "BMS123",
            "college_email": "test@example.com",
            "phone": "9876543210",
            "college": "BMS Institute of Technology",
            "program": "Computer Science",
            "study_year": "3rd year",
            "github_url": "https://github.com/test",
            "research_interest": "Artificial Intelligence",
            "experience": "Beginner Python experience",
            "motivation": "I want to learn and contribute to research projects.",
            "weekly_hours": "8–10 hours",
            "evaluation_acknowledged": True,
        }

    def test_valid_application(self):
        application = ApplicationCreate(**self.valid_data)
        self.assertEqual(application.full_name, "Test Student")

    def test_usn_is_normalized(self):
        data = self.valid_data.copy()
        data["usn"] = " bms123 "

        application = ApplicationCreate(**data)
        self.assertEqual(application.usn, "BMS123")

    def test_email_is_normalized(self):
        data = self.valid_data.copy()
        data["college_email"] = " TEST@EXAMPLE.COM "

        application = ApplicationCreate(**data)
        self.assertEqual(
            application.college_email,
            "test@example.com"
        )

    def test_invalid_email_is_rejected(self):
        data = self.valid_data.copy()
        data["college_email"] = "not-an-email"

        with self.assertRaises(ValidationError):
            ApplicationCreate(**data)

    def test_invalid_github_url(self):
        data = self.valid_data.copy()
        data["github_url"] = "invalid-url"

        with self.assertRaises(ValidationError):
            ApplicationCreate(**data)

    def test_short_motivation_is_rejected(self):
        data = self.valid_data.copy()
        data["motivation"] = "Too short"

        with self.assertRaises(ValidationError):
            ApplicationCreate(**data)

    def test_extra_field_is_rejected(self):
        data = self.valid_data.copy()
        data["is_admin"] = True

        with self.assertRaises(ValidationError):
            ApplicationCreate(**data)


if __name__ == "__main__":
    unittest.main()
