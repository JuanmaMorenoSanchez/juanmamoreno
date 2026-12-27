"""The Enlarge node and `make.enlarge`, checked without a model or a card.

The 4x super-resolution pass itself needs the ESRGAN model and the GPU; none of
that runs here. What does: the tiling arithmetic (cover the axis exactly, no gap
and no overlap, which is what makes the seam-free join), the guard that refuses
before any model loads, and that the capability reaches the page as a node and a
flow.
"""

from __future__ import annotations

import unittest

from PIL import Image

from engine import make
from engine.catalogue import CATALOGUE
from engine.flows import FLOWS


class EnlargeTest(unittest.TestCase):
    def test_tiles_cover_the_axis_exactly(self):
        # Smaller than a tile: one span, the whole thing.
        self.assertEqual(make._tiles(300, 384), [(0, 300)])
        # Exactly a tile: still one span.
        self.assertEqual(make._tiles(384, 384), [(0, 384)])
        # Longer: spans abut, start at 0, end at the length, last one short.
        self.assertEqual(make._tiles(900, 384), [(0, 384), (384, 768), (768, 900)])

    def test_tiles_have_no_gap_and_no_overlap(self):
        spans = make._tiles(1000, 384)
        self.assertEqual(spans[0][0], 0)
        self.assertEqual(spans[-1][1], 1000)
        self.assertTrue(all(b[0] == a[1] for a, b in zip(spans, spans[1:])))

    def test_refuses_before_loading_when_model_absent(self):
        # The guard runs before spandrel is touched, so this needs no model.
        if make.esrgan_available():
            self.skipTest("the ESRGAN model is present, so the guard does not fire")
        with self.assertRaises(FileNotFoundError):
            make.enlarge(Image.new("RGB", (8, 8)))

    def test_is_a_node_and_a_flow(self):
        self.assertIn("enlarge", CATALOGUE)
        node = CATALOGUE["enlarge"]
        self.assertEqual([port.kind for port in node.inputs], ["image"])
        self.assertEqual([p.name for p in node.params], ["scale"])
        self.assertIn("enlarge", FLOWS)


if __name__ == "__main__":
    unittest.main()
