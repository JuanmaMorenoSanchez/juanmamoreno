"""The one thing left in `house`: the committed negative.

The painters'-names machinery that used to live here — the field, the switch,
the per-name judging — went when the atelier's controls were cut back. What
remains is the negative every picture is told, which is a fact about the models
rather than about him.
"""

from __future__ import annotations

import unittest

from engine.house import NEVER, never


class NeverTest(unittest.TestCase):
    def test_is_the_committed_negative_on_its_own(self) -> None:
        self.assertEqual(never(), NEVER)

    def test_adds_what_a_model_needs_as_well(self) -> None:
        self.assertEqual(never("blurry"), f"{NEVER}, blurry")

    def test_a_trailing_comma_does_not_double_up(self) -> None:
        self.assertEqual(never("blurry,"), never("blurry"))
        self.assertNotIn(",,", never("blurry,"))

    def test_nothing_extra_leaves_it_as_it_was(self) -> None:
        self.assertEqual(never(), never(""))
        self.assertEqual(never(), never("   "))


if __name__ == "__main__":
    unittest.main()
