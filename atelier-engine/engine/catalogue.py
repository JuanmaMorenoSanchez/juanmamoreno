"""
What the atelier can actually do, as nodes.

`nodes.py` is the mechanism — ports, ordering, running. This is the content, and
it is deliberately the only place to change: **adding a capability to the
editor is adding an entry here.** The page reads `GET /nodes` and draws
whatever it finds, so nothing in the Angular side knows the names of any of
these.

Coarse on purpose. "Isolate" is a model load, a prompt, a forward pass and a
mask, because that is one idea to the person using it even though it is four
things to the machine.
"""

from __future__ import annotations

from dataclasses import replace

import uuid
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from .coder import write_sketch
from .depth import as_image as depth_image, measure as measure_depth
from . import dials
from . import make
from .edit import (
    available as edit_available,
    edit as edit_painting,
    forget as forget_editor,
    ready as editor_ready,
)
from .style import (
    OFF as STYLE_OFF,
    STYLES,
    available as style_available,
    instruction as style_instruction,
    references as style_references,
)
from .help import HELP, PARAM_ADVICE, PARAM_HELP
from .images import coverage, grow as grow_mask, remainder, to_layer
from .inpaint import fill as fill_behind
from .video import (
    animate as animate_painting,
    forget as forget_clips,
    ready as clips_ready,
    scenes as scene_by_scene,
    shown as shown_size,
    write_video,
)
from .nodes import GraphError, NodeType, Param, Port
from .operations import find as find_things, isolate as isolate_thing

OUT = Path(__file__).resolve().parent.parent / "out"


def _painting(inputs, params, context) -> dict[str, Any]:
    """The picture everything starts from, as uploaded with the graph."""
    painting = context.get("painting")
    if painting is None:
        raise ValueError("no painting was sent with this graph")
    return {"image": painting}


#: How much of the card has to be free before a model is worth building, in MiB.
#:
#: The atelier wants the whole thing. The editor is twelve gigabytes streamed
#: through eight, and what is not streamed is held resident precisely because
#: there is nothing else to hold — so "a bit of the card" is not a state it can
#: work in.
#:
#: Four gigabytes rather than the seven that are actually free on an idle
#: machine, because the driver and the desktop take their share and this is
#: meant to catch something *large*, not to be a tripwire.
ENOUGH_CARD = 4096


def _alone_on_the_card(context: dict[str, Any], building: str) -> None:
    """Refuse before building a model if something else is using the card.

    **Forty-four minutes to find out otherwise.** A clip was started while a
    game was running: the card was at 7,865 of 8,188 MiB and a hundred per
    cent, the machine was at 98% of its commit limit, and the engine had forty
    gigabytes committed with seven hundred megabytes of it resident — paged
    almost entirely out. One step took three quarters of an hour; the clip
    would have finished some time the next day.

    Nothing about it was wrong except the company. By token count that clip was
    0.98 of the measured point — the same work as one that runs at twenty
    seconds a step. `afford` had no view on it, because `afford` is arithmetic
    about the clip and this is a fact about the machine.

    Only checked when the model is about to be **built**. Once it is up the
    engine holds the card itself and free memory is legitimately small — on a
    second edit it is about a gigabyte and a half, which is working as
    intended and must not read as somebody else's.
    """
    registry = context.get("registry")
    if registry is None:
        return
    reading = registry.vram()
    if reading is None:
        return

    free, total = reading
    if free >= ENOUGH_CARD:
        return

    raise GraphError(
        f"the card has {free} MiB free of {total}, and {building} needs most of it. "
        "Something else on this machine is using it — a game, another model, a browser "
        "doing something clever. The atelier streams a twelve-gigabyte model through "
        "eight gigabytes of card and cannot share it: a run started like this does not "
        "fail, it pages, and a step takes an hour instead of twenty seconds.\n\n"
        "Close whatever it is and start again."
    )


def _make_room(context: dict[str, Any], keeping: str) -> None:
    """Hand the card to the box that is about to use it, and to nothing else.

    There are two twelve-gigabyte pipelines here and one eight-gigabyte card.
    Every box that needs the card already dropped whatever the registry was
    holding; none of them dropped the *other* pipeline, because each is kept by
    a cache of its own that the registry knows nothing about.

    So a clip followed by an edit found six and a half gigabytes of the card
    already gone, with `/health` reporting nothing resident, and died of
    "CUDA error: out of memory" after two hundred and eighteen seconds of
    preparing — which is the worst shape a failure can have: long, silent, and
    at the end.

    `keeping` is the one pipeline this box is about to use, by name, so that two
    edits in a row do not rebuild the editor between them. The driver is asked
    for the memory back last, because until the thing holding it has been
    dropped there is nothing to hand over.

    **Asked every time, which was briefly not the case.** Emptying the
    allocator's cache also returns every warm block in it, so it was made
    conditional on something actually having been dropped — and measured, on a
    single run, that cost nothing either way.

    Across runs it is ruinous. An edit keeps the editor, so nothing is dropped,
    so the cache was never emptied, and what each run leaves behind accumulates
    until the card has no free memory at all. Then Windows does what it does:
    it oversubscribes into system memory rather than failing. Measured on five
    edits in a row — the first took 361 seconds and the second **4,179**, with
    `/health` reporting nought free and the card at a hundred per cent.

    It is the same cliff `LEAVE` is about, reached from the other direction.
    """
    registry = context.get("registry")
    if registry is not None:
        registry.evict()
    if keeping != "edit":
        forget_editor()
    if keeping != "video":
        forget_clips()
    # Generate keeps a 12 GiB base pipeline in a cache of its own, invisible to
    # the registry — the same trap the editor and clips were, reached from the
    # third direction. Dropped unless this is the box that is about to use it.
    if keeping != "generate":
        make._release()
    if registry is not None:
        registry.release()


def _fresh_seed() -> int:
    """A new seed each run.

    The seed field is gone from every box, so a run pressed twice should explore
    rather than repeat — which is what a random seed gives, and what rolling the
    seed by hand used to be for.
    """
    import random

    return random.randrange(100000)


def _find(inputs, params, context) -> dict[str, Any]:
    hits = find_things(
        context["registry"], inputs["image"], params["phrase"], threshold=params["threshold"]
    )
    if not hits:
        raise ValueError(f'nothing came back for "{params["phrase"]}"')
    best = hits[0]
    return {"box": list(best.box), "score": round(best.score, 4)}


def _marks(inputs, params, context) -> dict[str, Any]:
    """Points drawn by hand, as they come off the overlay.

    Stored on the node as json rather than carried in some side channel, so a
    graph is still one object that can be saved, reloaded and reasoned about.
    """
    import json

    raw = params["points"]
    try:
        drawn = json.loads(raw) if isinstance(raw, str) else (raw or {})
    except json.JSONDecodeError as exc:
        raise ValueError("the marks on that brush are not readable") from exc

    keep = [(int(p["x"]), int(p["y"])) for p in drawn.get("keep", [])]
    drop = [(int(p["x"]), int(p["y"])) for p in drawn.get("drop", [])]
    if not keep and not drop:
        raise ValueError("nothing has been drawn on the brush yet")
    return {"points": {"keep": keep, "drop": drop}}


def _composition(inputs, params, context) -> dict[str, Any]:
    """Pieces from several paintings, arranged by hand, as one picture.

    **The arranging happens on the page and the pixels arrive with the graph**,
    exactly as the painting's do. The page already holds every kept cut and
    already draws them on a canvas to be dragged, so compositing them a second
    time here would be a second implementation of the same thing — and a worse
    one, because the engine cannot see the shelf. What this node is for is the
    other half: making that arrangement something the rest of the graph can
    work on, so a composition can be edited, filled behind or set moving like
    any other picture.

    The arrangement itself rides on the node as json, like the brush's marks,
    so a graph is still one object that can be saved and reloaded.

    shortcut: one composition per graph, because the context holds one picture
    under one name. Upgrade to a mapping keyed by node id the day a graph wants
    two of these.
    """
    made = context.get("composition")
    if made is None:
        raise ValueError(
            "nothing has been arranged yet — open the box and place some pieces"
        )
    return {"image": made}


def _isolate(inputs, params, context) -> dict[str, Any]:
    box = inputs.get("box")
    marks = inputs.get("points") or {}
    if box is None and not marks.get("keep") and not marks.get("drop"):
        raise ValueError("Isolate needs a box from Find, or marks from a Brush")

    mask, iou = isolate_thing(
        context["registry"],
        inputs["image"],
        box=tuple(box) if box is not None else None,
        points=marks.get("keep") or None,
        negative=marks.get("drop") or None,
    )
    return {"mask": mask, "confidence": round(iou, 4)}


def _grow(inputs, params, context) -> dict[str, Any]:
    return {"mask": grow_mask(inputs["mask"], int(params["pixels"]))}


def _invert(inputs, params, context) -> dict[str, Any]:
    return {"mask": remainder([inputs["mask"]])}


def _cut(inputs, params, context) -> dict[str, Any]:
    layer = to_layer(inputs["image"], inputs["mask"], feather=float(params["feather"]))
    return {"image": layer, "covers": round(coverage(inputs["mask"]), 4)}


def _fill(inputs, params, context) -> dict[str, Any]:
    return {"image": fill_behind(inputs["image"], np.asarray(inputs["mask"], dtype=bool))}


#: How many steps an edit takes on Quality.
#:
#: Held rather than offered. It was a field from four to fifty, and "enough" is
#: the only answer anybody needs.
EDIT_STEPS = 20

#: The same, on Fast — and with the two speed trades Fast is: the model runs in
#: a single pass (guidance 1.0, no negative prompt, so one forward per step
#: rather than two) and a step that changes little is skipped and reused.
#:
#: Fewer steps, half the passes, and the skip together turn an eighteen-minute
#: edit into a few minutes — a preview for deciding the instruction, not the
#: keeper. Quality is every step, forced, with nothing reused.
FAST_EDIT_STEPS = 12
FAST_EDIT_GUIDANCE = 1.0
#: How alike two steps must be for Fast to skip the second. Conservative: enough
#: to drop the quiet tail of a run, not so much that the change asked for is lost.
FAST_EDIT_REUSE = 0.08

#: The same, for a clip.
CLIP_STEPS = 30

#: How big a clip is generated, on the long side.
#:
#: Also held. 832 is the size the card has been measured to hold for three
#: seconds; the field offered 448 to 1280 and anything past 832 runs out of
#: memory at the length he actually asks for.
CLIP_LONGEST = 832

#: How much of the frame a staged painting takes.
#:
#: Held at the middle of what used to be a field. Its own note said that under
#: twenty-five the painting loses its detail and over sixty there is no scene
#: left to stand it in — a dial whose both ends are wrong is a default wearing
#: a disguise.
CLIP_ROOM = 45


def _edit(inputs, params, context) -> dict[str, Any]:
    """Change part of a painting by asking for it, in his hand or in anyone's.

    **One box, with a switch.** My style was a second box for a week and it was
    this one with two reference images and a sentence in front: same model,
    same minutes, same mask, same settings. Two boxes for one operation is a
    choice to make before knowing which you want, and the switch is the same
    choice made at the moment it matters.

    The segmenter is dropped first. This model is streamed block by block
    through the card, and anything else resident is memory it has to work
    around — the registry holds one model at a time and this is the moment
    that rule earns itself.
    """
    hand = str(params.get("style") or STYLE_OFF)
    if hand != STYLE_OFF and not style_available(hand):
        raise GraphError(
            f"there are no {hand} paintings to work from. "
            "Run `python fetch_references.py` in atelier-engine."
        )

    _make_room(context, keeping="edit")

    if not editor_ready():
        _alone_on_the_card(context, "the editor")

    saying = context.get("saying")
    if saying is not None and not editor_ready():
        # Measured at about two and a half minutes the first time in a process:
        # the spill is cleared and the text encoder written back out. Said only
        # when it is about to happen — a run whose prompt is already known
        # reaches its first step in 1.2 seconds.
        saying("preparing the model — the first edit of a session takes a few minutes before it starts")

    mask = inputs.get("mask")
    seed = _fresh_seed()
    far, guidance = dials.fun(dials.FUN_USUALLY)
    painting = inputs["image"]

    # Fast trades fidelity for minutes three ways: fewer steps, a single pass
    # (guidance 1.0 drops the negative prompt, so one forward per step not two),
    # and skipping steps that change little. Quality keeps every one.
    fast = str(params.get("mode", "Quality")) == "Fast"
    steps = FAST_EDIT_STEPS if fast else EDIT_STEPS
    if fast:
        guidance = FAST_EDIT_GUIDANCE
    reuse = FAST_EDIT_REUSE if fast else 0.0

    return {
        "image": edit_painting(
            painting,
            style_instruction(hand, str(params["instruction"])),
            mask=np.asarray(mask, dtype=bool) if mask is not None else None,
            # Which pair of his paintings, from the seed — which changes each
            # run now the seed field is gone, so a restyle explores the pairs.
            references=(
                style_references(hand, seed % 4) if hand != STYLE_OFF else None
            ),
            steps=steps,
            size=painting.size,
            guidance=guidance,
            far=far,
            reuse=reuse,
            seed=seed,
            saying=saying,
            # Passed down rather than reported by the node, because the node
            # finishes once and the steps are what take the eighteen minutes.
            watching=context.get("watching_steps"),
            stopped=context.get("stopped"),
        )
    }


#: The three hands the Generate node offers, as shown to as `make` knows them.
#:
#: The labels are the choice values themselves, because a choice has no separate
#: label; "none" is spelled out as the trained-hand it is the absence of.
GENERATE_HANDS = {"Oil": "oil", "Watercolour": "watercolour", "Default (no LoRA)": "none"}


def _generate(inputs, params, context) -> dict[str, Any]:
    """A new picture in a trained hand, from a sentence — his LoRAs on the base.

    Three controls: which hand, whether to push it weird, and the seed. Seed 0
    means a fresh random one each press (so a Generate explores by default); any
    other number repeats exactly. The resolved seed is written into the file name,
    so a good random one can be read back off it and typed in again. Always one
    fast 640² pass now — resolution and detail are the Upscale node's job, run on
    the picture this makes, so the quality version is the same composition rather
    than a fresh full-size draw. Its pipeline is a twelve-gigabyte base model with
    a cache of its own, so the card is cleared of the editor and the clip model
    first, exactly as the other heavy boxes do.
    """
    hand = GENERATE_HANDS[str(params["hand"])]
    weird = bool(params["weird"])
    # 0 is "surprise me": a fresh seed, resolved here rather than inside atelier
    # so the number that was actually used can go into the file name.
    seed = int(params["seed"]) or _fresh_seed()

    if hand in make.HANDS and not make.available(hand):
        raise GraphError(f"there is no {hand} LoRA on this machine — see atelier-engine/TRAINING.md.")
    if not make.base_available():
        raise GraphError(
            "the base model is not downloaded. Run "
            r"`.venv\Scripts\python -m engine.make --download` in atelier-engine."
        )

    _make_room(context, keeping="generate")

    saying = context.get("saying")
    if saying is not None:
        saying("generating a fast 640 frame — a few minutes")

    # The recipe, carried out so the auto-keep can name the file by how it was
    # made (oil-fast-weird-seed1234). Always "fast": an upscaled file is named
    # "quality" by the Upscale node, which is the only way to a quality render now.
    recipe = (
        f"{'nostyle' if hand == 'none' else hand}"
        f"-fast"
        f"-{'weird' if weird else 'notweird'}"
        f"-seed{seed}"
    )
    return {
        "image": make.atelier(
            str(params["prompt"]),
            hand,
            weird,
            seed=seed,
            watching=context.get("watching_steps"),
            stopped=context.get("stopped"),
        ),
        "recipe": recipe,
    }


def _upscale(inputs, params, context) -> dict[str, Any]:
    """Enlarge an image and add surface detail — `refine`, on any picture.

    The slow img2img refine that stage two of a Quality piece runs, exposed on
    its own so any image on the shelf can be taken up in resolution and detail.
    A low Detail holds the composition; a higher one lets the paint redraw. The
    optional hand pulls the new detail toward oil or watercolour. Its pipeline is
    the twelve-gigabyte base model, so the card is cleared first like the other
    heavy boxes.
    """
    hand = GENERATE_HANDS[str(params["hand"])]
    if hand in make.HANDS and not make.available(hand):
        raise GraphError(f"there is no {hand} LoRA on this machine — see atelier-engine/TRAINING.md.")
    if not make.base_available():
        raise GraphError(
            "the base model is not downloaded. Run "
            r"`.venv\Scripts\python -m engine.make --download` in atelier-engine."
        )

    _make_room(context, keeping="generate")

    saying = context.get("saying")
    if saying is not None:
        saying("upscaling and adding detail — minutes, longer the larger it is")

    seed = int(params["seed"]) or _fresh_seed()
    out = make.upscale(
        inputs["image"],
        scale=float(params["scale"]),
        denoise=float(params["detail"]),
        hand=hand,
        prompt=str(params["prompt"]),
        seed=seed,
        watching=context.get("watching_steps"),
        stopped=context.get("stopped"),
    )
    # Named "quality": an upscaled file is the quality counterpart of the fast
    # frame it was made from, the way the mode used to name it.
    recipe = (
        f"{'nostyle' if hand == 'none' else hand}-quality-x{params['scale']}-seed{seed}"
    )
    return {"image": out, "recipe": recipe}


def _depth(inputs, params, context) -> dict[str, Any]:
    """How far away each part of the painting is.

    Writes the map out under its own name, which the generic auto-keep does
    not do. It is a hundred kilobytes, and the page needs it *by name* to show
    the painting moving — a result called `<run>-1.png` is not something the
    page can ask for, so this node still names its own.
    """
    depth = measure_depth(context["registry"], inputs["image"])
    picture = depth_image(depth)

    OUT.mkdir(exist_ok=True)
    name = f"{context.get('batch', uuid.uuid4().hex[:8])}-depth.png"
    picture.save(OUT / name)
    context.setdefault("saved", []).append(name)

    return {"image": picture, "depth": depth, "file": name}


def _sketch(inputs, params, context) -> dict[str, Any]:
    """A generative piece, written from a sentence.

    The segmenter is dropped first: even the small coder wants three gigabytes,
    and the big one is split across the card, memory and disk.
    """
    _make_room(context, keeping="nothing")

    saying = context.get("saying")
    if saying is not None:
        saying("writing the piece — the big model is split across disk and takes minutes")

    code = write_sketch(
        registry,
        params["asking"],
        small=bool(params["small"]),
        most_tokens=int(params["most_tokens"]),
    )

    OUT.mkdir(exist_ok=True)
    batch = context.get("batch") or uuid.uuid4().hex[:8]
    name = f"{batch}-{uuid.uuid4().hex[:4]}-piece.js"
    (OUT / name).write_text(code, encoding="utf-8")
    return {"code": code, "file": name}


def _video(inputs, params, context) -> dict[str, Any]:
    """A painting and a sentence, into a few seconds of video.

    The opposite trade to Depth. Parallax can only move pixels he painted,
    which is why it stays faithful; this invents every frame after the first.
    Both are wanted, for different jobs.

    Everything else is dropped first: the transformer is streamed off the disk
    a block at a time and the text encoder is eleven gigabytes on its own, so
    anything else resident is memory this has to work around.
    """
    _make_room(context, keeping="video")

    if not clips_ready():
        _alone_on_the_card(context, "the clip model")

    saying = context.get("saying")
    if saying is not None and not clips_ready():
        saying("preparing the model — the first clip of a session spends minutes before a step runs")

    painting = inputs["image"]
    _, guidance = dials.fun(dials.FUN_USUALLY)

    frames = animate_painting(
        painting,
        params["prompt"],
        seconds=float(params["seconds"]),
        steps=CLIP_STEPS,
        guidance=guidance,
        seed=_fresh_seed(),
        longest=CLIP_LONGEST,
        in_a_scene=bool(params["in_a_scene"]),
        room=CLIP_ROOM,
        from_the_painting=bool(params.get("from_the_painting", True)),
        avoid=str(params.get("avoid") or ""),
        watching=context.get("watching_steps"),
        stopped=context.get("stopped"),
        # So the note above can be taken down by whoever knows the wait is
        # over, which is the first step and not this line.
        saying=saying,
    )

    if saying is not None:
        saying("encoding the clip")

    OUT.mkdir(exist_ok=True)
    name = f"{context.get('batch') or uuid.uuid4().hex[:8]}-clip.mp4"

    # The shape he painted, not the multiple of sixteen the model needed. The
    # frames are generated at the model's size and written at the painting's, so
    # the file comes out at the proportions it was painted in.
    size = shown_size(
        painting,
        frames[0].shape[1::-1],
        width=0,
        height=0,
        in_a_scene=bool(params["in_a_scene"]),
    )
    write_video(frames, OUT / name, size=size)
    wide, high = size
    # Not added to `saved`: that list is pictures the page shows and offers to
    # keep, and an mp4 in it rendered as a broken image.
    #
    # The size is reported because nothing else can tell it cheaply: a video
    # cannot be measured by loading it into an Image, and decoding one to ask
    # would cost megabytes for two numbers.
    return {"file": name, "frames": len(frames), "width": wide, "height": high}


def _scenes(inputs, params, context) -> dict[str, Any]:
    """One clip in several scenes, each carrying on from the last frame before.

    The same model and the same cost per scene as Video; what it buys is
    length the card could not hold in one pass, and what it costs is the paint
    softening with every hop.
    """
    _make_room(context, keeping="video")

    if not clips_ready():
        _alone_on_the_card(context, "the clip model")

    saying = context.get("saying")
    if saying is not None and not clips_ready():
        saying("preparing the model — the first clip of a session spends minutes before a step runs")

    painting = inputs["image"]
    _, guidance = dials.fun(dials.FUN_USUALLY)

    frames = scene_by_scene(
        painting,
        str(params["asking"]).splitlines(),
        seconds=float(params["seconds"]),
        steps=CLIP_STEPS,
        guidance=guidance,
        seed=_fresh_seed(),
        longest=CLIP_LONGEST,
        in_a_scene=bool(params["in_a_scene"]),
        room=CLIP_ROOM,
        from_the_painting=bool(params.get("from_the_painting", True)),
        avoid=str(params.get("avoid") or ""),
        watching=context.get("watching_steps"),
        stopped=context.get("stopped"),
        saying=saying,
    )

    if saying is not None:
        saying("encoding the clip")

    OUT.mkdir(exist_ok=True)
    name = f"{context.get('batch') or uuid.uuid4().hex[:8]}-scenes.mp4"
    size = shown_size(
        painting,
        frames[0].shape[1::-1],
        width=0,
        height=0,
        in_a_scene=bool(params["in_a_scene"]),
    )
    write_video(frames, OUT / name, size=size)
    wide, high = size
    return {
        "file": name,
        "frames": len(frames),
        "width": wide,
        "height": high,
        # The one number that is not obvious from the others: a scene is not a
        # fixed length, because the frame count is rounded to what the latent
        # divides by.
        "scenes": len([said for said in str(params["asking"]).splitlines() if said.strip()]),
    }


def _trimmed(image: Image.Image) -> Image.Image:
    """Crop fully-transparent borders off a result before it is written.

    A cut figure sits on a full-canvas transparent field, most of it empty, and
    the empty pixels are still bytes on disk. The alpha channel's bounding box
    is the smallest rectangle holding every pixel that is not fully see-through,
    so cropping to it drops only pixels that carry nothing — a semi-transparent
    pixel has non-zero alpha and is kept. A result with no alpha, or one that is
    transparent edge to edge, is left exactly as it is.

    Only terminal results are trimmed. A layer that feeds a parallax downstream
    is drawn at an absolute offset on the full canvas, so trimming it there
    would move its content; those are not kept here.
    """
    if "A" not in image.getbands():
        return image
    box = image.getchannel("A").getbbox()
    if box and box != (0, 0, image.width, image.height):
        return image.crop(box)
    return image


def keep_terminal_images(
    nodes: dict[str, dict[str, Any]],
    catalogue: dict[str, NodeType],
    produced: dict[str, dict[str, Any]],
    edges: list[tuple[str, str, str, str]],
    batch: str,
    saved: list[str],
) -> None:
    """Write every finished image nothing downstream uses, so a run's results
    appear without a Keep box on the graph.

    **This is what the Keep node was, made automatic.** A graph's results are
    whatever it ends on: an image that feeds another box is a step on the way
    and is left where it is; one that nothing consumes is what the run was for,
    so it is written out and listed. Named by the run and a number, because the
    only name a result needs is which run it came from.

    Skipped: a node that writes its own output already (it carries a `file` —
    Depth, Video, Scenes, the sketch), and a source box (category `in`), whose
    image is the painting that went in rather than a result that came out.
    Masks, boxes and numbers are not images and are passed over by type.
    """
    consumed = {(source, from_port) for source, from_port, _, _ in edges}
    OUT.mkdir(exist_ok=True)
    kept = 0
    for node_id, outputs in produced.items():
        kind = catalogue.get((nodes.get(node_id) or {}).get("type", ""))
        if "file" in outputs or (kind is not None and kind.category == "in"):
            continue
        for port, value in outputs.items():
            if (node_id, port) in consumed or not isinstance(value, Image.Image):
                continue
            kept += 1
            # A node may carry a `recipe` (Generate does) so its result is named
            # by how it was made; the counter stays to keep names unique.
            recipe = outputs.get("recipe")
            name = f"{batch}-{recipe}-{kept}.png" if isinstance(recipe, str) else f"{batch}-{kept}.png"
            _trimmed(value).save(OUT / name)
            if name not in saved:
                saved.append(name)


CATALOGUE: dict[str, NodeType] = {
    node.key: node
    for node in [
        NodeType(
            key="painting",
            label="Painting",
            category="in",
            summary="The picture to work on.",
            outputs=[Port("image", "image")],
            run=_painting,
        ),
        NodeType(
            key="brush",
            label="Brush",
            category="in",
            summary="Marks drawn on the painting by hand: this, and not that.",
            inputs=[],
            outputs=[Port("points", "points")],
            params=[
                Param(
                    "points",
                    "points",
                    '{"keep":[],"drop":[]}',
                    label="Marks",
                )
            ],
            run=_marks,
        ),
        NodeType(
            key="compose",
            label="Compose",
            category="in",
            summary="Pieces from several paintings, arranged by hand on one ground.",
            inputs=[],
            outputs=[Port("image", "image")],
            params=[
                Param(
                    "arrangement",
                    "arrangement",
                    '{"ground":"3:2","paper":"none","pieces":[]}',
                    label="Arrangement",
                )
            ],
            run=_composition,
        ),
        NodeType(
            key="find",
            label="Find",
            category="cut",
            summary="Where something named might be. The score ranks candidates; it does not say the thing is there.",
            inputs=[Port("image", "image")],
            outputs=[Port("box", "box"), Port("score", "number")],
            params=[
                Param("phrase", "text", "a girl", label="What to look for"),
                Param("threshold", "number", 0.25, label="How sure", minimum=0.05, maximum=0.9, step=0.05),
            ],
            run=_find,
        ),
        NodeType(
            key="isolate",
            label="Isolate",
            category="cut",
            summary="A box in, the exact shape out.",
            inputs=[
                Port("image", "image"),
                # Either will do, and both together is better than either: a
                # box says roughly where, a mark says definitely this and
                # definitely not that.
                Port("box", "box", optional=True),
                Port("points", "points", optional=True),
            ],
            outputs=[Port("mask", "mask"), Port("confidence", "number")],
            run=_isolate,
        ),
        NodeType(
            key="grow",
            label="Grow",
            category="mask",
            summary="Widen a shape. Needed before filling in behind it, or the fill traces its outline.",
            inputs=[Port("mask", "mask")],
            outputs=[Port("mask", "mask")],
            params=[Param("pixels", "number", 12, label="By how much", minimum=0, maximum=200, step=1)],
            run=_grow,
        ),
        NodeType(
            key="invert",
            label="Invert",
            category="mask",
            summary="Everything the shape is not — which is how a background is made, rather than by asking for one.",
            inputs=[Port("mask", "mask")],
            outputs=[Port("mask", "mask")],
            run=_invert,
        ),
        NodeType(
            key="cut",
            label="Cut",
            category="cut",
            summary="The picture showing through the shape, as a layer with a softened edge.",
            inputs=[Port("image", "image"), Port("mask", "mask")],
            outputs=[Port("image", "image"), Port("covers", "number")],
            params=[Param("feather", "number", 1.8, label="Soften the edge", minimum=0, maximum=12, step=0.2)],
            run=_cut,
        ),
        NodeType(
            key="fill",
            label="Fill behind",
            category="paint",
            summary="Paint over a shape with what might have been behind it. Plausible rather than painted.",
            inputs=[Port("image", "image"), Port("mask", "mask")],
            outputs=[Port("image", "image")],
            run=_fill,
        ),
        NodeType(
            key="depth",
            label="Depth",
            category="mask",
            summary="How far away each part of the painting is. White is near, black is far.",
            inputs=[Port("image", "image")],
            outputs=[Port("image", "image"), Port("depth", "depth"), Port("file", "text")],
            run=_depth,
        ),
        NodeType(
            key="edit",
            label="Edit",
            category="paint",
            summary=(
                "Change part of a painting by asking for it, in any hand or in his. "
                "Minutes, not seconds — the model is larger than the card and is "
                "streamed through it. Join a mask to change only that part; without "
                "one the whole canvas is repainted and the brushwork drifts."
            ),
            inputs=[Port("image", "image"), Port("mask", "mask", optional=True)],
            outputs=[Port("image", "image")],
            params=[
                Param("instruction", "text", "make the jumper deep red", label="What to change"),
                # The switch that used to be a second box. `none` leaves the
                # model to its own hand, which is what an edit always did.
                Param(
                    "style",
                    "choice",
                    STYLE_OFF,
                    label="In my style",
                    choices=(STYLE_OFF, *STYLES),
                ),
                # Default Quality: an edit is more often a keeper than generation
                # is, and after the black-image scare the safe, known-good run is
                # the one a new box arrives on. Fast is the opt-in for iterating.
                Param("mode", "choice", "Quality", label="Fast or quality", choices=("Fast", "Quality")),
            ],
            run=_edit,
        ),
        NodeType(
            key="generate",
            label="Generate",
            category="paint",
            summary=(
                "A new picture from a sentence, in a trained hand. Oil or watercolour "
                "from his own LoRAs, or neither. Weird pushes it past coherence. "
                "A fast 640 frame — join an Upscale box for resolution and detail."
            ),
            inputs=[],
            outputs=[Port("image", "image")],
            params=[
                Param("prompt", "text", "a girl holding a branch, goats, sunset", label="What to paint"),
                Param(
                    "hand",
                    "choice",
                    "Oil",
                    label="Hand",
                    choices=("Oil", "Watercolour", "Default (no LoRA)"),
                ),
                Param("weird", "toggle", True, label="Weird"),
                Param("seed", "number", 0, label="Seed (0 = random)", minimum=0, step=1),
            ],
            run=_generate,
        ),
        NodeType(
            key="upscale",
            label="Upscale",
            category="paint",
            summary=(
                "Takes an image up in resolution and adds surface detail — the "
                "img2img refine a Quality piece runs, on any picture. Minutes, and "
                "no tiling, so the card sets the ceiling: a 1024 image at 1.5 is "
                "comfortable, 2.0 is the practical limit."
            ),
            inputs=[Port("image", "image")],
            outputs=[Port("image", "image")],
            params=[
                Param("scale", "number", 1.5, label="Bigger by", minimum=1.0, maximum=2.0, step=0.1),
                Param("detail", "number", 0.35, label="Added detail", minimum=0.1, maximum=0.6, step=0.05),
                Param(
                    "hand",
                    "choice",
                    "Default (no LoRA)",
                    label="Hand",
                    choices=("Oil", "Watercolour", "Default (no LoRA)"),
                ),
                Param("prompt", "text", "", label="What it is (optional)"),
                Param("seed", "number", 0, label="Seed (0 = random)", minimum=0, step=1),
            ],
            run=_upscale,
        ),
        NodeType(
            key="video",
            label="Video",
            category="paint",
            summary=(
                "A painting and a sentence into a few seconds of video. The slowest "
                "thing here by a distance, and the only one that invents motion "
                "rather than moving what you painted."
            ),
            inputs=[Port("image", "image")],
            outputs=[
                Port("file", "text"),
                Port("frames", "number"),
                Port("width", "number"),
                Port("height", "number"),
            ],
            params=[
                Param("prompt", "text", "the dust drifts slowly, the light shifts", label="What happens"),
                # What this one canvas must not turn into. The standing
                # negative says what a clip should never be — grey, static,
                # six-fingered — and that is the same for every painting. This
                # is not: a nude that comes back in a dress is about that
                # canvas, and the next clip wants nothing to do with it.
                Param("avoid", "text", "", label="Not this"),
                Param("seconds", "number", 3.0, label="How long", minimum=3.0, maximum=5.0, step=0.5),
                Param(
                    "in_a_scene",
                    "toggle",
                    False,
                    label="The painting in a scene",
                ),
                Param(
                    "from_the_painting",
                    "toggle",
                    True,
                    label="Start on the painting",
                ),
            ],
            run=_video,
        ),
        NodeType(
            key="scenes",
            label="Scenes",
            category="paint",
            summary=(
                "Several scenes in one clip, each carrying on from the last frame of "
                "the one before. One sentence per scene, one to a line. Longer than "
                "the card can hold in a single pass, at the cost of the paint "
                "softening with every scene."
            ),
            inputs=[Port("image", "image")],
            outputs=[
                Port("file", "text"),
                Port("frames", "number"),
                Port("width", "number"),
                Port("height", "number"),
                Port("scenes", "number"),
            ],
            params=[
                Param(
                    "asking",
                    "text",
                    # Two lines, because one would read as a single prompt and
                    # the whole of this box is that each line is a scene.
                    "\n".join(
                        (
                            "she turns her head towards the window",
                            "the light fails and the room goes blue",
                        )
                    ),
                    label="The scenes",
                ),
                # As on a single clip: what this canvas must not turn into.
                Param("avoid", "text", "", label="Not this"),
                Param("seconds", "number", 3.0, label="Each scene", minimum=3.0, maximum=5.0, step=0.5),
                Param(
                    "in_a_scene",
                    "toggle",
                    False,
                    label="The painting in a scene",
                ),
                Param(
                    "from_the_painting",
                    "toggle",
                    True,
                    label="Start on the painting",
                ),
            ],
            run=_scenes,
        ),
        NodeType(
            key="sketch",
            label="Sketch",
            category="paint",
            summary="Writes a small generative piece from a sentence, in Canvas 2D.",
            inputs=[],
            outputs=[Port("code", "text"), Port("file", "text")],
            params=[
                Param("asking", "text", "dust drifting across a dark field", label="What it should do"),
                Param("small", "toggle", False, label="Use the small model"),
                Param("most_tokens", "number", 900, label="At most", minimum=200, maximum=2000, step=50),
            ],
            run=_sketch,
        ),
    ]
}


# The explanations live in `help.py` and are fastened on here, so a node is
# defined in one place and described in another without either forgetting the
# other. A node with no entry still works; its ? is simply quiet.
CATALOGUE = {
    key: replace(
        node,
        help=HELP.get(key, ""),
        params=[
            replace(
                p,
                help=PARAM_HELP.get((key, p.name), ""),
                advice=PARAM_ADVICE.get((key, p.name)),
            )
            for p in node.params
        ],
    )
    for key, node in CATALOGUE.items()
}
