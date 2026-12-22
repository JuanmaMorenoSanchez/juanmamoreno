"""The Generate node's seed: set it to repeat, leave it 0 to explore.

The seed is on Generate so a picture can be found and then kept: a good random
roll is written into the file name, read back off it, and typed in to repeat the
exact frame — which is then taken up in size by the Upscale node rather than
redrawn full-size on the same seed (a redraw at a new size is a different
picture, not a sharper one). Seed 0 rolls a fresh one each press; any other
number repeats.

No model here: `make.atelier` is mocked to a 4-pixel image, so this checks only
that the seed is resolved, passed on, and named.
"""

import unittest
from unittest import mock

from PIL import Image

from engine import catalogue, make


class GenerateSeedTest(unittest.TestCase):
    def _run(self, seed: int, fresh: int = 54321) -> tuple[dict, dict]:
        seen: dict = {}

        def atelier(prompt, hand, weird, seed=None, watching=None, stopped=None):  # noqa: ANN001
            seen["seed"] = seed
            return Image.new("RGB", (4, 4))

        with (
            mock.patch.object(make, "atelier", side_effect=atelier),
            mock.patch.object(make, "base_available", return_value=True),
            mock.patch.object(make, "available", return_value=True),
            mock.patch.object(catalogue, "_make_room"),
            mock.patch.object(catalogue, "_fresh_seed", return_value=fresh),
        ):
            out = catalogue._generate(
                inputs={},
                params={"prompt": "a horse", "hand": "Oil", "weird": True, "seed": seed},
                context={},
            )
        return out, seen

    def test_a_set_seed_is_passed_on_and_named(self) -> None:
        out, seen = self._run(77)
        self.assertEqual(seen["seed"], 77)
        self.assertIn("seed77", out["recipe"])

    def test_zero_rolls_a_fresh_seed_that_is_still_named(self) -> None:
        out, seen = self._run(0, fresh=54321)
        self.assertEqual(seen["seed"], 54321)  # the roll went to the model, not the 0
        self.assertIn("seed54321", out["recipe"])


if __name__ == "__main__":
    unittest.main()
