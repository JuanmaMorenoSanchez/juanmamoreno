"""The Upscale node and `make.upscale`, checked without building a model.

The forward pass needs the twelve-gigabyte base and the card; none of that is
exercised here. What is: the size arithmetic, the argument guard that runs
before any model is imported, and that the capability is registered as both a
node and a quick task so it reaches the page.
"""

from __future__ import annotations

import unittest

from PIL import Image

from engine import make
from engine.catalogue import CATALOGUE
from engine.flows import FLOWS


class UpscaleTest(unittest.TestCase):
    def test_size_snaps_to_eights(self):
        self.assertEqual(make._upscaled_size(1024, 1024, 1.5), (1536, 1536))
        self.assertEqual(make._upscaled_size(640, 640, 1.0), (640, 640))
        # Snapped down to the nearest multiple of eight the VAE needs.
        self.assertEqual(make._upscaled_size(1000, 1000, 1.0), (1000, 1000))
        self.assertEqual(make._upscaled_size(101, 101, 1.0), (96, 96))

    def test_rejects_an_unknown_hand(self):
        # The hand is checked before any model is imported, so this needs no card.
        with self.assertRaises(ValueError):
            make.upscale(Image.new("RGB", (8, 8)), hand="crayon")

    def test_is_a_node_and_a_quick_task(self):
        self.assertIn("upscale", CATALOGUE)
        node = CATALOGUE["upscale"]
        self.assertEqual([port.kind for port in node.inputs], ["image"])
        self.assertEqual(
            [p.name for p in node.params], ["scale", "detail", "hand", "prompt", "seed"]
        )
        self.assertIn("upscale", FLOWS)


if __name__ == "__main__":
    unittest.main()
