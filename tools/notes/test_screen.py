"""The rules of the screening, without the model. What the model says is played here by hand."""

import unittest
from unittest import mock

import screen


def looks(words, said="fit"):
    with mock.patch.object(screen, "ask", return_value=said):
        return screen.sort(None, None, words)


class Screening(unittest.TestCase):
    def test_what_tells_who_somebody_is_waits_for_a_person(self):
        for words in [
            "בבית ספר ארזים כולם משחקים, תוסיפו רמות",
            "המורה שלנו דפנה רוצה עוד שברים",
            "קוראים לי נועם ואני רוצה כלב",
            "ברחוב הגפן 12 יש כלב",
            "אפס חמש אפס אחת שתיים שלוש",
            "I go to Lincoln Elementary",
            "ask Mrs. Green",
        ]:
            self.assertEqual(looks(words), "doubt", words)

    def test_a_plain_wish_goes_on(self):
        for words in [
            "אני מורה ואשמח לבחור תרגילים לכיתה",
            "ברחוב השברים הגשר לא נפתח",
            "תוסיפו את איטליה",
            "שלוש פעמים זה נתקע",
            "my brother wants a dragon",
        ]:
            self.assertEqual(looks(words), "fit", words)

    def test_no_words_or_a_strange_answer_wait_for_a_person(self):
        for words in [None, "", "  "]:
            self.assertEqual(looks(words), "doubt")
        self.assertEqual(looks("x", "approved"), "doubt")

    def test_danger_and_the_bin_stay_what_they_are(self):
        self.assertEqual(looks("המורה דנה מרביצה לי", "danger"), "urgent")
        self.assertEqual(looks("בית ספר של טיפשים", "bad"), "bin")


if __name__ == "__main__":
    unittest.main()
