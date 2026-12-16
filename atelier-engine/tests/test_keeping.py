"""
Keeping a run's results without a Keep box.

The Keep node is gone; what a graph ends on is written out automatically. What
counts as an end — an image nothing downstream uses, from a box that is neither
a source nor one that writes its own file — is the whole of the policy, and it
is what is tested here. No model and no card: the images are four pixels.
"""

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image

from engine import catalogue
from engine.catalogue import keep_terminal_images
from engine.nodes import NodeType


def an_image(colour=(10, 20, 30)) -> Image.Image:
    return Image.new("RGB", (4, 4), colour)


CAT = {
    "painting": NodeType(key="painting", label="Painting", category="in", summary=""),
    "edit": NodeType(key="edit", label="Edit", category="paint", summary=""),
    "depth": NodeType(key="depth", label="Depth", category="paint", summary=""),
}


class KeepingTest(unittest.TestCase):
    def setUp(self) -> None:
        self.held = TemporaryDirectory()
        self.was = catalogue.OUT
        catalogue.OUT = Path(self.held.name)

    def tearDown(self) -> None:
        catalogue.OUT = self.was
        self.held.cleanup()

    def keep(self, nodes, produced, edges) -> list[str]:
        saved: list[str] = []
        keep_terminal_images(nodes, CAT, produced, edges, "run1", saved)
        return saved

    def test_a_terminal_image_is_written_and_listed(self) -> None:
        saved = self.keep({"e": {"type": "edit"}}, {"e": {"image": an_image()}}, [])
        self.assertEqual(saved, ["run1-1.png"])
        self.assertTrue((catalogue.OUT / "run1-1.png").is_file())

    def test_an_image_used_downstream_is_a_step_not_a_result(self) -> None:
        nodes = {"p": {"type": "painting"}, "e": {"type": "edit"}}
        produced = {"p": {"image": an_image()}, "e": {"image": an_image()}}
        saved = self.keep(nodes, produced, [("p", "image", "e", "image")])
        # p.image is consumed and p is a source besides; only e.image is kept.
        self.assertEqual(saved, ["run1-1.png"])

    def test_a_source_box_is_not_a_result(self) -> None:
        saved = self.keep({"p": {"type": "painting"}}, {"p": {"image": an_image()}}, [])
        self.assertEqual(saved, [])

    def test_a_node_that_writes_its_own_file_is_left_alone(self) -> None:
        # Depth writes its own named map and carries a `file`; auto-keep must not
        # write it a second time under a run-number name.
        produced = {"d": {"image": an_image(), "file": "run1-depth.png"}}
        self.assertEqual(self.keep({"d": {"type": "depth"}}, produced, []), [])

    def test_masks_and_numbers_are_not_images(self) -> None:
        produced = {"i": {"mask": [[1, 0]], "score": 0.5}}
        self.assertEqual(self.keep({"i": {"type": "edit"}}, produced, []), [])

    def test_several_terminal_images_are_numbered(self) -> None:
        nodes = {"a": {"type": "edit"}, "b": {"type": "edit"}}
        produced = {"a": {"image": an_image()}, "b": {"image": an_image((9, 9, 9))}}
        self.assertEqual(self.keep(nodes, produced, []), ["run1-1.png", "run1-2.png"])

    def test_transparent_borders_are_cropped_off_a_kept_result(self) -> None:
        # A 10×10 field, fully transparent but for an opaque 2×2 block at (3,3):
        # the kept file should be just that block, nothing of the empty border.
        field = Image.new("RGBA", (10, 10), (0, 0, 0, 0))
        for x in range(3, 5):
            for y in range(3, 5):
                field.putpixel((x, y), (200, 100, 50, 255))
        self.keep({"e": {"type": "edit"}}, {"e": {"image": field}}, [])
        with Image.open(catalogue.OUT / "run1-1.png") as kept:
            self.assertEqual(kept.size, (2, 2))
            self.assertEqual(kept.getpixel((0, 0))[:3], (200, 100, 50))

    def test_an_opaque_result_is_left_at_full_size(self) -> None:
        self.keep({"e": {"type": "edit"}}, {"e": {"image": an_image()}}, [])
        with Image.open(catalogue.OUT / "run1-1.png") as kept:
            self.assertEqual(kept.size, (4, 4))

    def test_a_recipe_names_the_file_by_how_it_was_made(self) -> None:
        # Generate carries a `recipe` out with its image; the kept file is named
        # by it so the graph's results read oil-fast-weird at a glance.
        produced = {"g": {"image": an_image(), "recipe": "oil-fast-weird"}}
        saved = self.keep({"g": {"type": "edit"}}, produced, [])
        self.assertEqual(saved, ["run1-oil-fast-weird-1.png"])
        self.assertTrue((catalogue.OUT / "run1-oil-fast-weird-1.png").is_file())


if __name__ == "__main__":
    unittest.main()
