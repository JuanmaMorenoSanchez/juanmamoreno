"""
Graphs already wired up, for the things he does over and over.

A node graph is honest about what it is doing and tedious to build. The same
few boxes are wired most times the page is opened — a painting, a depth map —
before anything interesting starts, and getting one wire wrong produces an
error that reads like a model failing rather than a missing join. So the common
ones arrive ready. What a flow ends on is kept automatically; none of them
carries a box whose only job is to say "and save this".

**They live here rather than in the page**, for the same reason the catalogue
does: the page is not allowed to know the name of a node. A flow added to this
file appears as a button on a deployed site with nothing rebuilt and nothing
released, which is the whole point of publishing the catalogue in the first
place.

**Position is a column and a row, not pixels.** Where a box sits on screen
depends on how wide the page draws one, which is the page's business. This
says only what follows what.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class Placed:
    """One box in a flow: what it is, what it is set to, and where it goes."""

    at: str
    """The id within the flow. Made unique by the page when it drops it in."""
    type: str
    params: dict[str, Any] = field(default_factory=dict)
    column: int = 0
    row: int = 0


@dataclass(frozen=True)
class Flow:
    key: str
    label: str
    blurb: str
    """One line, on the button. What it does, not how."""
    about: str
    """What it is for and what to change, shown when he asks."""
    nodes: tuple[Placed, ...]
    edges: tuple[tuple[str, str, str, str], ...]
    """`(from id, from port, to id, to port)`, as the graph endpoint takes them."""


MOVE = Flow(
    key="move",
    label="Make it move",
    blurb="Reads depth, then the painting moves under the pointer.",
    about=(
        "The shortest useful thing the atelier does, and the one with no model "
        "larger than a hundred megabytes in it. Depth Anything measures how far "
        "away each part of the painting is; the page cuts the painting into "
        "slices by that and shifts each by how near it is.\n\n"
        "Every pixel that moves is a pixel you painted. That is not a style "
        "choice — it is the only thing this can do, because it has nothing to "
        "invent with. An image-to-video model would resolve your brushwork into "
        "something photographic, and takes eighteen minutes to do it.\n\n"
        "**It also paints in behind the nearest thing**, the same way *Take a "
        "figure out* does. When a near slice shifts it leaves a gap, and with "
        "nothing behind it the gap is a smear of the edge it dragged along. "
        "Filled, there is real paint back there for the slice to move across. "
        "Name whatever is nearest in **what to look for** — it is the thing "
        "that moves furthest and so the thing whose gap shows.\n\n"
        "The fill is why this is no longer the fastest flow here: the depth "
        "map is a hundred megabytes of model and a few seconds, and LaMa is "
        "another pass. Still seconds rather than the minutes an edit costs.\n\n"
        "Run it, then press See it move."
    ),
    nodes=(
        Placed(at="painting", type="painting", column=0, row=0),
        Placed(at="depth", type="depth", column=1, row=0),
        Placed(at="find", type="find", params={"phrase": "a girl"}, column=1, row=1),
        Placed(at="isolate", type="isolate", column=2, row=1),
        # Grown before the fill, as in Take a figure out: the ring of pixels
        # just outside a figure carries the colour the brush left going past,
        # and the inpainter reads it as context and paints a faint outline of
        # the very thing that was removed.
        Placed(at="grow", type="grow", params={"pixels": 12}, column=3, row=1),
        Placed(at="behind", type="fill", column=4, row=1),
    ),
    edges=(
        ("painting", "image", "depth", "image"),
        ("painting", "image", "find", "image"),
        ("painting", "image", "isolate", "image"),
        ("find", "box", "isolate", "box"),
        ("isolate", "mask", "grow", "mask"),
        ("painting", "image", "behind", "image"),
        ("grow", "mask", "behind", "mask"),
    ),
)

CHANGE_A_PART = Flow(
    key="change-a-part",
    label="Change one part",
    blurb="Finds a thing by name, then changes only that, by instruction.",
    about=(
        "The whole reason to bother with a mask. Qwen-Image-Edit will follow an "
        "instruction without one, and it repaints the entire canvas doing it — "
        "the field, the other figures and the surface of the paint all come back "
        "subtly different and a little glossier. With a mask, everything outside "
        "it is your original, untouched.\n\n"
        "Two things to set: the **phrase** on Find, which is what to change, and "
        "the **instruction** on Change, which is what to do to it. The mask is "
        "grown slightly first, because an edit that stops exactly at an edge "
        "leaves a visible line where it met the paint.\n\n"
        "When the phrase keeps finding the wrong thing — a fold, a shadow, one "
        "of two similar figures — delete Find and join a **Brush** to Isolate "
        "instead, and point at it. Naming only works for things that have names."
    ),
    nodes=(
        Placed(at="painting", type="painting", column=0, row=0),
        Placed(at="find", type="find", params={"phrase": "a girl"}, column=1, row=0),
        Placed(at="isolate", type="isolate", column=2, row=0),
        Placed(at="grow", type="grow", params={"pixels": 8}, column=3, row=0),
        Placed(
            at="change",
            type="edit",
            params={"instruction": "make the jumper deep red"},
            column=4,
            row=0,
        ),
    ),
    edges=(
        ("painting", "image", "find", "image"),
        ("painting", "image", "isolate", "image"),
        ("find", "box", "isolate", "box"),
        ("isolate", "mask", "grow", "mask"),
        ("painting", "image", "change", "image"),
        ("grow", "mask", "change", "mask"),
    ),
)

TAKE_A_FIGURE_OUT = Flow(
    key="take-a-figure-out",
    label="Take a figure out",
    blurb="Cuts a figure to its own layer and paints the gap behind it.",
    about=(
        "Two layers out of one painting: the figure on transparency, and the "
        "painting with the figure gone and the hole filled in.\n\n"
        "The background is **derived, not asked for**. Asking a model to find "
        "the background does not work — it looks for objects and a field is not "
        "one; asked for a green field it returned confetti scattered over the "
        "foliage. So the figure is cut, what was taken is inverted, and what is "
        "left is a better background than anything it would have drawn, for "
        "nothing.\n\n"
        "The mask is grown before the fill, which is not optional: the ring of "
        "pixels just outside a figure still carries the colour the brush left "
        "going past, and the inpainter reads that ring as context and paints a "
        "faint outline of the very thing you removed."
    ),
    nodes=(
        Placed(at="painting", type="painting", column=0, row=0),
        Placed(at="find", type="find", params={"phrase": "a girl"}, column=1, row=0),
        Placed(at="isolate", type="isolate", column=2, row=0),
        Placed(at="cut", type="cut", column=3, row=0),
        Placed(at="grow", type="grow", params={"pixels": 12}, column=3, row=1),
        Placed(at="behind", type="fill", column=4, row=1),
    ),
    edges=(
        ("painting", "image", "find", "image"),
        ("painting", "image", "isolate", "image"),
        ("find", "box", "isolate", "box"),
        ("painting", "image", "cut", "image"),
        ("isolate", "mask", "cut", "mask"),
        ("isolate", "mask", "grow", "mask"),
        ("painting", "image", "behind", "image"),
        ("grow", "mask", "behind", "mask"),
    ),
)

FILM_IT = Flow(
    key="film-it",
    label="Film it",
    blurb="A painting and a sentence into a few seconds of actual video.",
    about=(
        "The other kind of motion, and the opposite trade to *Make it move*. "
        "Parallax can only shift pixels you painted, which is why it stays "
        "faithful and why it can never do anything you did not paint. This "
        "invents every frame after the first.\n\n"
        "That is the cost as well as the point. It will resolve a brushstroke "
        "into something photographic if the sentence invites it, and a clip "
        "that looks like a film of a painting is a different object from a "
        "painting that moves. Use whichever one the piece wants.\n\n"
        "Say what *happens*, not what it looks like — the painting already "
        "supplies the look. Three seconds at 832 is the place to start; seconds "
        "and size are what cost the time and they multiply, so find the "
        "motion small and raise it once.\n\n"
        "It writes an mp4 into the engine's folder, and the page finds it and "
        "offers to keep it, the same as any other result."
    ),
    nodes=(
        Placed(at="painting", type="painting", column=0, row=0),
        Placed(
            at="film",
            type="video",
            params={"prompt": "the light shifts slowly across her face, dust drifting"},
            column=1,
            row=0,
        ),
    ),
    edges=(("painting", "image", "film", "image"),),
)

REPAINT_IT = Flow(
    key="repaint-it",
    label="Repaint the whole thing",
    blurb="A painting and a sentence into a new image.",
    about=(
        "The plainest thing the editor does, and the one that was missing from "
        "this row: a painting in, a sentence, a new image out. No mask, no "
        "finding anything by name.\n\n"
        "No mask means the whole canvas is repainted, so expect the brushwork "
        "to drift — the model repaints what it sees in its own hand, and a "
        "passage you never asked it to touch comes back changed. When only one "
        "part should move, *Change one part* holds the rest still and is the "
        "better flow by a distance.\n\n"
        "Say what should be different, not what the painting is. It takes "
        "minutes rather than seconds, because the model is larger than the card "
        "and is streamed through it."
    ),
    nodes=(
        Placed(at="painting", type="painting", column=0, row=0),
        Placed(
            at="edit",
            type="edit",
            params={"instruction": "the sky turns to late evening, the light goes orange"},
            column=1,
            row=0,
        ),
    ),
    edges=(("painting", "image", "edit", "image"),),
)

IN_MY_STYLE = Flow(
    key="in-my-style",
    label="In my style",
    blurb="Repaints the image in his own hand, oil or watercolour.",
    about=(
        "The editor, shown two of his own paintings beside the one being "
        "changed. No training and nothing downloaded: Qwen-Image-Edit takes "
        "three images, and an instruction that says the other two are the "
        "manner rather than the subject is most of what makes this a restyle "
        "and not a collage.\n\n"
        "**In my style** is oil or watercolour, and they are not "
        "interchangeable: a watercolour reference thins an oil painting out. "
        "Which pair of his paintings it is shown changes each run now there is "
        "no seed to hold it, so the cheapest thing to try when the hand comes "
        "out wrong is simply pressing Run again.\n\n"
        "Leave **and also change** empty for a straight restyle. Anything "
        "typed there happens in the same pass.\n\n"
        "A figure walking in from one of the references is the failure to "
        "watch for. As slow as any edit: minutes, not seconds."
    ),
    nodes=(
        Placed(at="painting", type="painting", column=0, row=0),
        Placed(
            at="style",
            type="edit",
            params={"style": "oil", "instruction": ""},
            column=1,
            row=0,
        ),
    ),
    edges=(("painting", "image", "style", "image"),),
)

FILM_SEVERAL_SCENES = Flow(
    key="film-it-in-scenes",
    label="Film it in scenes",
    blurb="A sequence: each scene carries on from the last frame of the one before.",
    about=(
        "The way to a clip longer than five seconds. The model holds every "
        "frame of a clip at once and this card has eight gigabytes, so a single "
        "pass stops at five seconds — that is the card talking. Each scene here "
        "is its own pass at the cost of one clip, and the frames are joined at "
        "the end.\n\n"
        "**One sentence per scene, one to a line.** They read as a sequence: "
        "what happens first, then what happens next. Each starts from the last "
        "frame of the one before, so write motion rather than appearance — the "
        "frame it starts from already supplies what the thing looks like.\n\n"
        "**The paint softens with every hop.** Scene one starts from your "
        "painting; scene two from a frame the model drew of it; scene three "
        "from a frame drawn of that. Six is the most it will chain and three is "
        "usually where it stops looking like yours.\n\n"
        "Minutes per scene. Two scenes at three seconds tells you whether the "
        "sequence works, and costs a fraction of six."
    ),
    nodes=(
        Placed(at="painting", type="painting", column=0, row=0),
        Placed(at="film", type="scenes", column=1, row=0),
    ),
    edges=(("painting", "image", "film", "image"),),
)

GENERATE = Flow(
    key="generate",
    label="Generate in a hand",
    blurb="A new picture from a sentence, in a trained hand.",
    about=(
        "Not an edit of a painting but a picture made from nothing: his own oil "
        "or watercolour LoRA on the Qwen-Image base it was trained against, or "
        "the base alone with no hand. The base is a separate twelve-gigabyte "
        "model — download it once with `python -m engine.make --download`.\n\n"
        "**Weird is on because it is the point.** Pushed hard the hand breaks the "
        "model's realism into something strange, which is what these LoRAs are "
        "for; turn it off for a plain coherent picture in the hand.\n\n"
        "**Always a fast 640 frame.** Resolution and detail are their own step: "
        "find a picture here, then run **Upscale and add detail** on it to take it "
        "up in size and sharpness. That keeps the same composition, which a "
        "full-size redraw on the same seed never did.\n\n"
        "Pressed twice it explores. What it makes is kept automatically."
    ),
    nodes=(Placed(at="generate", type="generate", column=0, row=0),),
    edges=(),
)

UPSCALE = Flow(
    key="upscale",
    label="Upscale and add detail",
    blurb="Takes a painting up in resolution and sharpens its detail.",
    about=(
        "The img2img refine that stage two of a Quality piece runs, on any "
        "picture rather than only a fresh weird frame. It enlarges the canvas "
        "and invents fine detail at the larger size while a low **Added detail** "
        "holds the composition — raise it to let the paint redraw more.\n\n"
        "**No tiling, so the card is the ceiling.** On eight gigabytes a 1024 "
        "image at 1.5 is comfortable and 2.0 is the practical limit; past that it "
        "will not fit. Minutes, not the hour a full weird-and-quality piece "
        "costs, because there is no first stage.\n\n"
        "This is also how to carry a Fast try up to a keeper **without the "
        "composition changing**: a Quality generate on the same seed is a fresh "
        "draw at a new size, but upscaling the Fast picture keeps exactly what "
        "you liked and only adds to it. Leave the hand on none for a plain "
        "upscale, or pick one to pull the detail toward oil or watercolour."
    ),
    nodes=(
        Placed(at="painting", type="painting", column=0, row=0),
        Placed(at="upscale", type="upscale", column=1, row=0),
    ),
    edges=(("painting", "image", "upscale", "image"),),
)

WRITE_A_PIECE = Flow(
    key="write-a-piece",
    label="Write a piece",
    blurb="Writes a small moving artwork from a sentence, as code.",
    about=(
        "The only flow here that needs no painting. A coder model writes a "
        "Canvas 2D class from a sentence, and the page runs it in a frame with "
        "no network and no reach into the site, so code nobody has read costs "
        "nothing to try.\n\n"
        "Set **asking** to what should happen — concrete and visual works best. "
        "Leave the small model off for anything you might keep: the big one "
        "takes about eight minutes and writes code that works, and the small "
        "one takes twenty seconds and writes code that runs.\n\n"
        "Expect two or three goes. A sentence is a loose brief."
    ),
    nodes=(
        Placed(
            at="sketch",
            type="sketch",
            params={"asking": "slow drifting dust motes that gather towards the pointer"},
            column=0,
            row=0,
        ),
    ),
    edges=(),
)

FLOWS: dict[str, Flow] = {
    flow.key: flow
    for flow in (
        MOVE,
        CHANGE_A_PART,
        REPAINT_IT,
        IN_MY_STYLE,
        GENERATE,
        UPSCALE,
        TAKE_A_FIGURE_OUT,
        FILM_IT,
        FILM_SEVERAL_SCENES,
        WRITE_A_PIECE,
    )
}
"""Order matters: it is the order of the buttons, cheapest and shortest first."""


def as_json() -> list[dict[str, Any]]:
    """The flows, for `GET /flows`."""
    return [
        {
            "key": flow.key,
            "label": flow.label,
            "blurb": flow.blurb,
            "about": flow.about,
            "nodes": [
                {
                    "at": node.at,
                    "type": node.type,
                    "params": node.params,
                    "column": node.column,
                    "row": node.row,
                }
                for node in flow.nodes
            ],
            "edges": [list(edge) for edge in flow.edges],
        }
        for flow in FLOWS.values()
    ]
