"""Which recipe the Generate node's one call picks for each of its controls.

`atelier()` is pure dispatch: it reads `hand` and `weird` and runs a single
`generate` pass with the right strength and guidance. It is always a fast 640²
pass now — resolution and detail are the Upscale node's job — so there is no
`quality` control and no `piece` path here any more; `piece` lives on only for
the command-line render. The model underneath is mocked, so these tests never
load a card — they check only the choice, which is the logic.
"""

from __future__ import annotations

import unittest
from unittest.mock import patch

from engine import make


class AtelierTest(unittest.TestCase):
    def _generate_call(self, **kwargs):
        """Run atelier with `generate`/`piece` mocked; return the generate kwargs."""
        with patch.object(make, "generate") as generate, patch.object(make, "piece") as piece:
            make.atelier(prompt="a horse", **kwargs)
            self.assertFalse(piece.called, "atelier must not take the piece path any more")
            self.assertTrue(generate.called)
            return generate.call_args.kwargs

    def test_every_generate_is_a_fast_640_pass(self) -> None:
        # No quality control: size and steps are always WEIRD's, whatever the hand.
        for hand in ("oil", "watercolour", "none"):
            for weird in (True, False):
                kwargs = self._generate_call(hand=hand, weird=weird, seed=31)
                self.assertEqual(kwargs["size"], make.WEIRD["size"])
                self.assertEqual(kwargs["steps"], make.WEIRD["steps"])

    def test_no_lora_rides_at_one_with_the_low_weird_guidance(self) -> None:
        # `none` has no LoRA to over-drive, so weirdness comes from a lower guidance.
        kwargs = self._generate_call(hand="none", weird=True, seed=31)
        self.assertEqual(kwargs["strength"], 1.0)
        self.assertEqual(kwargs["guidance"], make.WEIRD_NONE_GUIDANCE)
        self.assertLess(make.WEIRD_NONE_GUIDANCE, make.WEIRD["guidance"])

    def test_weird_in_a_hand_is_the_aggressive_recipe(self) -> None:
        kwargs = self._generate_call(hand="oil", weird=True, seed=31)
        self.assertEqual(kwargs["strength"], make.WEIRD["strength"] * make.STYLE_WEIGHT["oil"])
        self.assertEqual(kwargs["guidance"], make.WEIRD["guidance"])

    def test_tame_in_a_hand_is_the_coherent_recipe(self) -> None:
        kwargs = self._generate_call(hand="oil", weird=False, seed=31)
        self.assertEqual(kwargs["strength"], make.TAME_STRENGTH * make.STYLE_WEIGHT["oil"])
        self.assertEqual(kwargs["guidance"], 4.0)

    def test_each_hand_rides_its_lora_above_trained_strength(self) -> None:
        # A tame hand rides at TAME_STRENGTH × its style weight — above trained
        # 1.0 — and a weird one harder still, by WEIRD's strength.
        oil = self._generate_call(hand="oil", weird=False, seed=31)
        wc = self._generate_call(hand="watercolour", weird=False, seed=31)
        self.assertEqual(oil["strength"], make.TAME_STRENGTH * make.STYLE_WEIGHT["oil"])
        self.assertEqual(wc["strength"], make.TAME_STRENGTH * make.STYLE_WEIGHT["watercolour"])
        self.assertGreater(oil["strength"], 1.0)
        self.assertGreater(wc["strength"], 1.0)
        weird_wc = self._generate_call(hand="watercolour", weird=True, seed=31)
        self.assertEqual(weird_wc["strength"], make.WEIRD["strength"] * make.STYLE_WEIGHT["watercolour"])
        # Weird still pushes harder than tame.
        self.assertGreater(weird_wc["strength"], wc["strength"])

    def test_a_hand_the_engine_does_not_have_is_refused(self) -> None:
        with patch.object(make, "generate"), patch.object(make, "piece"):
            with self.assertRaises(ValueError):
                make.atelier(prompt="a horse", hand="crayon", weird=True)

    def test_a_given_seed_is_passed_through(self) -> None:
        kwargs = self._generate_call(hand="oil", weird=True, seed=77)
        self.assertEqual(kwargs["seed"], 77)

    def test_a_missing_seed_is_made_fresh(self) -> None:
        kwargs = self._generate_call(hand="oil", weird=True)
        self.assertIsInstance(kwargs["seed"], int)
        self.assertTrue(0 <= kwargs["seed"] < 100000)


class OilSheenTest(unittest.TestCase):
    """Oil fights the base model's smooth, glossy "generic oil" prior; these are
    the two levers that push it back toward his paint."""

    def test_oil_rides_harder_than_watercolour(self) -> None:
        # Oil needs more push: the base has a strong oil prior, watercolour none.
        self.assertGreater(make.STYLE_WEIGHT["oil"], make.STYLE_WEIGHT["watercolour"])

    def test_only_oil_adds_to_the_house_negative(self) -> None:
        from engine import house

        self.assertEqual(make._never("watercolour"), house.never())
        self.assertEqual(make._never("none"), house.never())
        oil = make._never("oil")
        self.assertTrue(oil.startswith(house.never()))
        for word in ("smooth", "glossy", "airbrushed"):
            self.assertIn(word, oil)


if __name__ == "__main__":
    unittest.main()
