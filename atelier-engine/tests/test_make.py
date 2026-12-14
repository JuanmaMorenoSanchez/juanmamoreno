"""Which recipe the Generate node's one call picks for each of its three controls.

`atelier()` is pure dispatch: it reads `hand`, `weird` and `quality` and chooses
between the slow img2img `piece` and a single `generate` pass with the right
strength, guidance, size and steps. The models underneath are mocked, so these
tests never load a card — they check only the choice, which is the new logic.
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
            self.assertFalse(piece.called, "took the piece path, not a generate pass")
            self.assertTrue(generate.called)
            return generate.call_args.kwargs

    def test_a_weird_quality_piece_in_a_hand_is_the_refined_recipe(self) -> None:
        # The one combination that earns the slow img2img refine: his favourite.
        with patch.object(make, "generate") as generate, patch.object(make, "piece") as piece:
            make.atelier(prompt="a horse", hand="oil", weird=True, quality=True, seed=31)
            piece.assert_called_once()
            self.assertFalse(generate.called)
            self.assertEqual(piece.call_args.args, ("a horse", "oil"))
            self.assertEqual(piece.call_args.kwargs["seed"], 31)

    def test_no_lora_never_takes_the_piece_path(self) -> None:
        # `none` is not a trained hand, so even weird+quality is one generate pass.
        kwargs = self._generate_call(hand="none", weird=True, quality=True, seed=31)
        self.assertEqual(kwargs["strength"], 1.0)
        self.assertEqual(kwargs["guidance"], make.WEIRD["guidance"])
        self.assertEqual(kwargs["size"], (1024, 1024))
        self.assertEqual(kwargs["steps"], 30)

    def test_weird_fast_in_a_hand_is_the_aggressive_small_recipe(self) -> None:
        kwargs = self._generate_call(hand="oil", weird=True, quality=False, seed=31)
        self.assertEqual(kwargs["strength"], make.WEIRD["strength"])
        self.assertEqual(kwargs["guidance"], make.WEIRD["guidance"])
        self.assertEqual(kwargs["size"], make.WEIRD["size"])
        self.assertEqual(kwargs["steps"], make.WEIRD["steps"])

    def test_tame_quality_is_a_coherent_full_size_pass(self) -> None:
        kwargs = self._generate_call(hand="oil", weird=False, quality=True, seed=31)
        self.assertEqual(kwargs["strength"], 1.0)
        self.assertEqual(kwargs["guidance"], 4.0)
        self.assertEqual(kwargs["size"], (1024, 1024))
        self.assertEqual(kwargs["steps"], 30)

    def test_tame_fast_is_the_cheapest_pass(self) -> None:
        kwargs = self._generate_call(hand="watercolour", weird=False, quality=False, seed=31)
        self.assertEqual(kwargs["strength"], 1.0)
        self.assertEqual(kwargs["guidance"], 4.0)
        self.assertEqual(kwargs["size"], make.WEIRD["size"])
        self.assertEqual(kwargs["steps"], make.WEIRD["steps"])

    def test_a_hand_the_engine_does_not_have_is_refused(self) -> None:
        with patch.object(make, "generate"), patch.object(make, "piece"):
            with self.assertRaises(ValueError):
                make.atelier(prompt="a horse", hand="crayon", weird=True, quality=False)

    def test_a_given_seed_is_passed_through(self) -> None:
        kwargs = self._generate_call(hand="oil", weird=True, quality=False, seed=77)
        self.assertEqual(kwargs["seed"], 77)

    def test_a_missing_seed_is_made_fresh(self) -> None:
        # No seed control any more, so a Generate pressed twice explores.
        kwargs = self._generate_call(hand="oil", weird=True, quality=False)
        self.assertIsInstance(kwargs["seed"], int)
        self.assertTrue(0 <= kwargs["seed"] < 100000)


if __name__ == "__main__":
    unittest.main()
