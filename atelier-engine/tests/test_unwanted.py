"""What a clip is told not to be.

The negative forbids photographic paint — *style, artwork, painting, picture* —
because left alone the model imitates brushwork it cannot do, and invented
impasto is worse than a clip that simply moves what it was given. It used to be
switched off when a painter's manner was asked for; the manner field is gone, so
the negative is now the same for every clip but for the one thing a particular
painting must not turn into.

These tests read the string the model is given. The look itself needs a render
to judge; what can be settled without one is what the clip is told.
"""

from __future__ import annotations

import unittest

from engine.video import NOT_A_PAINTING, unwanted

#: The four words, one by one, as the model reads them.
FORBIDS_PAINT = tuple(word.strip() for word in NOT_A_PAINTING.split(","))


class UnwantedTest(unittest.TestCase):
    """The negative prompt for a clip."""

    def test_forbids_paint(self) -> None:
        # Left alone the model imitates brushwork it cannot do, and invented
        # impasto is worse than a clip that simply moves what it was given.
        said = unwanted()

        for word in FORBIDS_PAINT:
            self.assertIn(word, said)

    def test_keeps_the_quality_and_motion_terms(self) -> None:
        said = unwanted()

        for word in (
            "overexposed",
            "blurred detail",
            "subtitles",
            "worst quality",
            "JPEG artefacts",
            "motionless",
            "walking backwards",
        ):
            self.assertIn(word, said)

    def test_still_refuses_an_illustration(self) -> None:
        # The house negative, which is about the models and not about him.
        self.assertTrue(unwanted().startswith("Cartoonish, Illustration, Comic"))

    def test_the_negative_is_the_one_every_clip_has(self) -> None:
        self.assertEqual(
            unwanted(),
            "Cartoonish, Illustration, Comic, bright colours, overexposed, static, "
            "blurred detail, subtitles, style, artwork, painting, picture, still, "
            "overall grey, worst quality, low quality, JPEG artefacts, ugly, "
            "deformed, extra fingers, poorly drawn hands, poorly drawn face, "
            "malformed, disfigured, fused fingers, motionless, cluttered background, "
            "three legs, walking backwards",
        )

    def test_leaves_no_doubled_comma(self) -> None:
        self.assertNotIn(",,", unwanted())
        self.assertNotIn(", ,", unwanted())

    def test_a_clip_can_say_what_this_painting_must_not_become(self) -> None:
        # Written for "Stolen pic II", a nude the clip model kept putting a
        # dress on. The standing negative is about what a clip should never
        # be and is the same for every painting; this is about one canvas.
        said = unwanted("a dress, clothed")

        self.assertTrue(said.endswith("a dress, clothed"))
        self.assertIn("Cartoonish", said)
        self.assertIn("walking backwards", said)

    def test_saying_nothing_leaves_the_negative_as_it_was(self) -> None:
        self.assertEqual(unwanted(), unwanted(""))
        self.assertEqual(unwanted(), unwanted("   "))

    def test_a_stray_comma_does_not_double_up(self) -> None:
        # Typed as a list, and a trailing comma is what a person leaves.
        self.assertEqual(unwanted("a dress,"), unwanted("a dress"))
        self.assertNotIn(",,", unwanted("a dress,"))


if __name__ == "__main__":
    unittest.main()
