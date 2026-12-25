"""
Generating a new picture in one of the trained hands.

The two style LoRAs (`training/jmsoil.safetensors`, `jmswc.safetensors`, trained
in the cloud — see TRAINING.md) run on **Qwen-Image base**, the text-to-image
model they were trained on. That is `engine="base"`, the default and the one that
reads as his hand: on the weights the LoRA was trained against it expresses at its
trained strength. The base transformer is a separate 12 GiB GGUF
(`models/qwen-image/`, `download_base()`); the text encoder and vae are the same
Qwen2.5-VL and Qwen-Image vae the edit model already has, reused from its cache.

`engine="edit"` is the other path: the same LoRA on the resident
Qwen-Image-Edit-2509, handed a flat canvas (it repaints the whole frame anyway).
It needs no download but the edit model's own look fights the LoRA, so the hand
only half-shows and only at a high `strength`. Kept for comparison, not the
default. Both stream through `edit._offload`.
"""

from __future__ import annotations

import gc
from functools import lru_cache
from pathlib import Path
from typing import Callable

from PIL import Image

from . import edit, house

HERE = Path(__file__).resolve().parent.parent
OUT = HERE / "out"
MODELS = HERE / "models"

BASE_GGUF = MODELS / "qwen-image" / "Qwen_Image-Q4_K_M.gguf"
BASE_REPO = "Qwen/Qwen-Image"
#: Where the base transformer is quantised, same cut as the edit model's.
BASE_GGUF_SOURCE = ("QuantStack/Qwen-Image-GGUF", "Qwen_Image-Q4_K_M.gguf")

#: style -> (trigger token, LoRA file). The triggers are the ones trained in
#: (`fetch_training.STYLES`); kept here too so a generate needs nothing else.
HANDS = {
    "oil": ("jmsoil", HERE / "training" / "jmsoil.safetensors"),
    "watercolour": ("jmswc", HERE / "training" / "jmswc.safetensors"),
}

#: hand -> how hard to ride its LoRA in the house recipe, a multiplier on the
#: adapter scale. Both hands are ridden well above their trained 1.0 so the
#: painted look reads strongly; the weights are independent and tuned per hand by
#: eye. Applied only in the house calls (`atelier`, `piece`, `refine`), never in
#: the raw `generate` primitive, so a CLI eval still shows each LoRA at its
#: trained strength.
#: Tune by eye: push a hand up if its paint still does not read, down toward 1.0
#: if it turns muddy or blown out.
#: Oil rides harder than watercolour (2.0 to 1.6): the base model has a strong
#: "oil painting" prior and left near watercolour's weight the oil came out
#: smooth and glossy — generic AI oil — rather than in his paint, which is
#: neither. Watercolour has no such prior to fight and reads at 1.6. Paired
#: with the oil-only negative below.
STYLE_WEIGHT = {"oil": 2.0, "watercolour": 1.6}

#: The oil hand's own negative, on top of the house one: it pushes away the
#: smooth, glossy, airbrushed look the base drifts to for "oil painting", which
#: is the opposite of his surface. Oil only — watercolour reads as his hand
#: already and this would fight its wetness.
#: shortcut: a per-hand negative named for the one hand that needs it; generalise
#: to a dict if a third hand ever wants its own.
OIL_NEVER = "smooth, glossy, airbrushed, 3d render, digital art"


def _never(style: str) -> str:
    """The negative prompt for a hand: the house one, plus oil's own sheen push."""
    return house.never(OIL_NEVER if style == "oil" else "")

#: body -> premade anatomy LoRA, stacked on top of a hand to lend figure and
#: proportion knowledge the base is weak on. One per body, chosen per generate.
#: Premade, not trained here: the female from Civitai's 1GIRL-QWEN (model 1923241),
#: base Qwen-Image, dropped into `knowledge/` by hand (see knowledge/README.md).
#:
#: Female only for now. Every published male Qwen-Image anatomy LoRA is
#: genital-focused or bodybuilder-skewed, not the artistic figure work this is
#: for, so the male slot is left unwired — base + hand + a figure prompt instead.
#: The LoRA's own trigger words are deliberately NOT prepended; at a low scale it
#: lends anatomy without taking the picture toward its trained look. If a body
#: needs a word to activate, it goes in the prompt by hand.
KNOWLEDGE = {
    "female": HERE / "knowledge" / "anatomy-female.safetensors",
}

#: How hard the anatomy LoRA rides, under the hand's 1.0. Low on purpose: enough
#: to inform the figure, not enough to take the picture off his hand or toward
#: the photoreal/explicit look these were trained for.
ANATOMY_SCALE = 0.6


#: The house look, read off his ranking of the pink-horse refines: a polished
#: surface beats a "correct" creature, and correct usually means boring. So
#: every piece is made in two stages and the same way for both hands —
#:   1. WEIRD: the LoRA pushed past coherence (high adapter strength, low
#:      guidance, small and fast) so the creatures come out strange, not plausible;
#:   2. REFINE: an img2img pass that upscales and sharpens the paint surface at a
#:      low denoise, so the texture gains but the strangeness is not corrected away.
#: `strength`/`guidance` are the LoRA adapter scale and true-cfg; `denoise` is the
#: img2img amount (how far the refine is allowed to drift — 0.40 polishes, 0.55
#: starts turning the creatures back into ordinary animals, which he ranked lower).
#: `strength` is the dial between a literal creature and noise. At 3.5 the LoRA
#: blew past the evocative zone into mush; 1.6 destabilises realism enough for a
#: strange, suggestive form — a shadow of a fox, not a fox and not static. Nudge
#: it further down for calmer, up toward 2.5 for wilder. Low guidance and few
#: steps, not strength, are what keep it ambiguous rather than obvious — but too
#: low and too few turned the colour muddy-brown and the paint blurry, so both are
#: lifted a touch (guidance 3.5, steps 18): deeper, clearer colour and firmer
#: paint, only slightly less strange. Guidance stays under 4.0 (the coherent
#: value) so the picture is still destabilised.
WEIRD = {"strength": 1.6, "guidance": 3.5, "steps": 18, "size": (640, 640)}
REFINE = {"scale": 1.5, "denoise": 0.40, "steps": 30, "size": (1536, 1536)}

#: The push a tame (not-weird) generate gives a hand's LoRA: above the trained
#: 1.0 so it is not flat, under WEIRD so it stays a plausible picture. The gap
#: was wider — tame 1.0, weird 2.0 — and was pulled together: a tame generate
#: now carries a little of the strangeness and a weird one a little less of it.
#: No LoRA (hand "none") gets neither push; there is no adapter to scale.
TAME_STRENGTH = 1.2

#: Weird with no LoRA has no adapter to over-drive, so guidance is the only lever
#: left — and at the hand's weird guidance the base just makes a slightly soft but
#: otherwise ordinary picture, not a strange one (why weird-none looked like
#: not-weird). Dropped well below it, the base ignores the prompt enough to drift
#: into something genuinely odd. Tune by eye: lower for wilder, up toward
#: WEIRD["guidance"] for calmer.
WEIRD_NONE_GUIDANCE = 1.5


def available(style: str) -> bool:
    """Whether the LoRA for this hand is on disk. The page asks before offering it."""
    return style in HANDS and HANDS[style][1].exists()


def knows(body: str) -> bool:
    """Whether the anatomy LoRA for this body is on disk."""
    return body in KNOWLEDGE and KNOWLEDGE[body].exists()


def base_available() -> bool:
    """Whether the text-to-image base transformer is downloaded."""
    return BASE_GGUF.exists()


def download_base() -> Path:
    """Fetch the 12 GiB base transformer GGUF if it is not already here."""
    from huggingface_hub import hf_hub_download

    if BASE_GGUF.exists():
        return BASE_GGUF
    repo, name = BASE_GGUF_SOURCE
    hf_hub_download(repo, name, local_dir=str(BASE_GGUF.parent))
    return BASE_GGUF


@lru_cache(maxsize=1)
def _base_pipeline(
    lora: str | None = None,
    scale: float = 1.0,
    extra: str | None = None,
    extra_scale: float = 0.0,
):
    """The text-to-image base, streamed like the edit model (`edit._offload`).

    The LoRA is loaded before the offloading for the same reason as in `edit.py`:
    its adapters must sit inside the blocks so they ride the stream. The text
    encoder, vae, tokenizer and scheduler come from the edit model's cache —
    they are the same Qwen2.5-VL and Qwen-Image vae — so only the 12 GiB base
    transformer is new on disk.

    `extra` is an optional second adapter — an anatomy LoRA — stacked on the hand
    at `extra_scale`. It is small beside the 12 GiB transformer, so two adapters
    cost little more than one.
    """
    import torch
    from diffusers import (
        GGUFQuantizationConfig,
        QwenImagePipeline,
        QwenImageTransformer2DModel,
    )

    if not BASE_GGUF.exists():
        raise FileNotFoundError(f"base transformer not downloaded. Expected {BASE_GGUF}")

    transformer = QwenImageTransformer2DModel.from_single_file(
        str(BASE_GGUF),
        quantization_config=GGUFQuantizationConfig(compute_dtype=torch.bfloat16),
        torch_dtype=torch.bfloat16,
        config=BASE_REPO,
        subfolder="transformer",
    )
    # Built from the edit model's cached components (same text encoder and vae),
    # only the transformer swapped for the base one — no second 16 GiB download.
    pipeline = QwenImagePipeline.from_pretrained(
        edit.REPO, transformer=transformer, torch_dtype=torch.bfloat16, cache_dir=MODELS
    )

    adapters: list[str] = []
    scales: list[float] = []
    if lora:
        pipeline.load_lora_weights(lora, adapter_name="hand")
        adapters.append("hand")
        scales.append(scale)
    if extra:
        pipeline.load_lora_weights(extra, adapter_name="anatomy")
        adapters.append("anatomy")
        scales.append(extra_scale)
    if adapters:
        pipeline.set_adapters(adapters, scales)

    edit._offload(pipeline)
    # Decode the final image in tiles, not one allocation: the OOM is at the VAE
    # decode, which is the memory peak, and tiling cuts it sharply for the same
    # output. Quality-neutral bar a rare faint seam between tiles. On the VAE
    # itself — this diffusers' QwenImagePipeline has no enable_vae_tiling wrapper.
    pipeline.vae.enable_tiling()
    return pipeline


def _generate_base(
    prompt: str,
    lora: str | None,
    scale: float,
    steps: int,
    guidance: float,
    size: tuple[int, int],
    seed: int,
    watching: Callable[[int, int], None] | None,
    stopped: Callable[[], bool] | None,
    extra: str | None = None,
    extra_scale: float = 0.0,
    negative: str = house.never(),
) -> Image.Image:
    """A text-to-image generation on the base, with the step/stop callbacks."""
    import torch

    from .nodes import StoppedEarly

    pipeline = _base_pipeline(lora, scale, extra, extra_scale)

    def each_step(pipe, index, timestep, kwargs):  # noqa: ANN001 - diffusers' shape
        if watching is not None:
            watching(index + 1, steps)
        if stopped is not None and stopped():
            raise StoppedEarly("stopped part way through a generation")
        return kwargs

    return pipeline(
        prompt=prompt,
        negative_prompt=negative,
        num_inference_steps=steps,
        width=size[0],
        height=size[1],
        true_cfg_scale=guidance,
        generator=torch.Generator().manual_seed(seed),
        callback_on_step_end=each_step,
    ).images[0]


def generate(
    prompt: str,
    style: str,
    engine: str = "base",
    steps: int = 20,
    guidance: float = 4.0,
    size: tuple[int, int] = (1024, 1024),
    seed: int = 7,
    strength: float = 1.0,
    anatomy: str | None = None,
    anatomy_scale: float = ANATOMY_SCALE,
    watching: Callable[[int, int], None] | None = None,
    stopped: Callable[[], bool] | None = None,
) -> Image.Image:
    """A new picture of `prompt`, painted in the chosen hand.

    `style` is "oil", "watercolour", or "none" for the base with no LoRA at all.
    For a hand, the trigger token is prepended because that is the word the LoRA
    was trained to answer to. `engine` is "base" (the model the LoRA was trained
    on — the default, reads as his hand) or "edit" (the resident edit model, a
    flat-canvas repaint, kept for comparison). `strength` is the LoRA weight:
    1.0 is as trained, and it is ignored when there is no LoRA.

    `anatomy` is "female", "male" or None: a premade anatomy LoRA stacked on the
    hand at `anatomy_scale` to lend figure knowledge. Base engine only — the edit
    path takes one LoRA. Its trigger is not prepended (see `KNOWLEDGE`).
    """
    if engine not in ("base", "edit"):
        raise ValueError(f"engine must be 'base' or 'edit', not {engine!r}")
    if anatomy is not None and anatomy not in KNOWLEDGE:
        raise ValueError(f"anatomy must be one of {sorted(KNOWLEDGE)} or None, not {anatomy!r}")
    if anatomy and engine != "base":
        raise ValueError("anatomy stacking is only on engine='base'")
    extra = None
    if anatomy:
        if not knows(anatomy):
            raise FileNotFoundError(
                f"anatomy LoRA for {anatomy!r} not on disk. Expected {KNOWLEDGE[anatomy]}"
            )
        extra = str(KNOWLEDGE[anatomy])

    if style == "none":
        lora, worded = None, prompt
    elif available(style):
        trigger, path = HANDS[style]
        lora, worded = str(path), f"{trigger}, {prompt}"
    else:
        raise ValueError(f"no LoRA for {style!r}; have {sorted(HANDS)} or 'none'")

    if engine == "base":
        return _generate_base(
            worded, lora, strength, steps, guidance, size, seed, watching, stopped,
            extra, anatomy_scale, _never(style),
        )
    # edit: the model repaints a flat canvas it is handed, no mask.
    return edit.edit(
        Image.new("RGB", size, (128, 128, 128)),
        worded,
        size=size,
        steps=steps,
        guidance=guidance,
        seed=seed,
        lora=lora,
        scale=strength,
        watching=watching,
        stopped=stopped,
    )


def _release() -> None:
    """Hand the card back between the two stages.

    The 8 GB card holds one streamed pipeline at a time: the refine's img2img
    pipeline must not build while the stage-one base pipeline is still resident,
    or the host runs out of paging file at load. Clearing the cache drops the
    base pipeline; the collect and empty_cache return its blocks to the driver.
    """
    _base_pipeline.cache_clear()
    gc.collect()
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.empty_cache()
    except ImportError:  # pragma: no cover
        pass


def refine(
    image: Image.Image,
    style: str,
    prompt: str,
    seed: int = 31,
    watching: Callable[[int, int], None] | None = None,
    stopped: Callable[[], bool] | None = None,
) -> Image.Image:
    """Stage two: img2img over a weird frame — upscale and polish the surface.

    The low `REFINE["denoise"]` is the whole point: it sharpens the paint and
    enlarges the canvas while holding the composition, so the strange creature
    is refined rather than corrected into a plausible one. Guidance stays at the
    weird stage's low value so the refine does not snap back to realism.
    """
    if style not in HANDS:
        raise ValueError(f"no LoRA for {style!r}; have {sorted(HANDS)}")
    import torch
    from diffusers import (
        GGUFQuantizationConfig,
        QwenImageImg2ImgPipeline,
        QwenImageTransformer2DModel,
    )

    from .nodes import StoppedEarly

    trigger, path = HANDS[style]
    _release()  # stage one must be off the card before this pipeline builds

    transformer = QwenImageTransformer2DModel.from_single_file(
        str(BASE_GGUF),
        quantization_config=GGUFQuantizationConfig(compute_dtype=torch.bfloat16),
        torch_dtype=torch.bfloat16,
        config=BASE_REPO,
        subfolder="transformer",
    )
    pipe = QwenImageImg2ImgPipeline.from_pretrained(
        edit.REPO, transformer=transformer, torch_dtype=torch.bfloat16, cache_dir=MODELS
    )
    pipe.load_lora_weights(str(path), adapter_name="hand")
    pipe.set_adapters("hand", REFINE["scale"] * STYLE_WEIGHT[style])
    edit._offload(pipe)

    size = REFINE["size"]

    def each_step(p, index, timestep, kwargs):  # noqa: ANN001 - diffusers' shape
        if watching is not None:
            watching(index + 1, REFINE["steps"])
        if stopped is not None and stopped():
            raise StoppedEarly("stopped part way through a refine")
        return kwargs

    try:
        return pipe(
            prompt=f"{trigger}, {prompt}",
            negative_prompt=_never(style),
            image=image.convert("RGB"),
            width=size[0],
            height=size[1],
            strength=REFINE["denoise"],
            num_inference_steps=REFINE["steps"],
            true_cfg_scale=WEIRD["guidance"],
            generator=torch.Generator().manual_seed(seed),
            callback_on_step_end=each_step,
        ).images[0]
    finally:
        del pipe
        _release()  # and this one off the card before the next hand's stage one


def piece(
    prompt: str,
    style: str,
    seed: int = 31,
    watching: Callable[[int, int], None] | None = None,
    stopped: Callable[[], bool] | None = None,
) -> Image.Image:
    """The house look for one hand: generate weird (WEIRD), then refine (REFINE).

    This is where his preference is enforced, and it is the same two stages for
    oil and watercolour. The raw `generate` underneath is left as the primitive;
    `piece` is the thing to call for a finished picture.
    """
    frame = generate(
        prompt,
        style,
        engine="base",
        steps=WEIRD["steps"],
        guidance=WEIRD["guidance"],
        size=WEIRD["size"],
        seed=seed,
        strength=WEIRD["strength"] * STYLE_WEIGHT[style],
        watching=watching,
        stopped=stopped,
    )
    return refine(frame, style, prompt, seed=seed, watching=watching, stopped=stopped)


def atelier(
    prompt: str,
    hand: str,
    weird: bool,
    seed: int | None = None,
    watching: Callable[[int, int], None] | None = None,
    stopped: Callable[[], bool] | None = None,
) -> Image.Image:
    """The one call the atelier's Generate node makes: two controls to a picture.

    `hand` is "oil", "watercolour" or "none" (no LoRA); `weird` picks the
    aggressive recipe (WEIRD) over a coherent one. Always one fast 640² pass —
    resolution and detail are their own step now (`upscale`), run on the picture
    this makes rather than drawn fresh at a larger size. That keeps the quality
    version the same composition as the fast one, which a second full-size draw
    on the same seed never was: a seed fills a differently shaped latent at a
    different size, so it is a different picture, not a sharper one.

    A fresh seed each time unless one is given, because a Generate pressed twice
    should explore rather than repeat.
    """
    if hand not in (*HANDS, "none"):
        raise ValueError(f"hand must be one of {(*HANDS, 'none')}, not {hand!r}")
    if seed is None:
        import random

        seed = random.randrange(100000)

    # A hand's LoRA gets the weird push, the tame push, or (no LoRA) nothing.
    if weird and hand in HANDS:
        base = WEIRD["strength"]
    elif hand in HANDS:
        base = TAME_STRENGTH
    else:
        base = 1.0
    strength = base * STYLE_WEIGHT.get(hand, 1.0)
    # A hand's weirdness rides the over-driven LoRA; with no LoRA, only a far lower
    # guidance makes a weird pass actually read as weird.
    if not weird:
        guidance = 4.0
    elif hand in HANDS:
        guidance = WEIRD["guidance"]
    else:
        guidance = WEIRD_NONE_GUIDANCE
    return generate(
        prompt,
        hand,
        steps=WEIRD["steps"],
        guidance=guidance,
        size=WEIRD["size"],
        seed=seed,
        strength=strength,
        watching=watching,
        stopped=stopped,
    )


def _upscaled_size(width: int, height: int, scale: float) -> tuple[int, int]:
    """The target size for an upscale: the image times `scale`, snapped to the
    multiple of eight the VAE needs. Separated out so the arithmetic can be
    checked without building a twelve-gigabyte model."""
    return (max(8, round(width * scale) // 8 * 8), max(8, round(height * scale) // 8 * 8))


def upscale(
    image: Image.Image,
    scale: float = 1.5,
    denoise: float = 0.35,
    hand: str = "none",
    prompt: str = "",
    seed: int = 31,
    watching: Callable[[int, int], None] | None = None,
    stopped: Callable[[], bool] | None = None,
) -> Image.Image:
    """Enlarge a picture and add surface detail — the `refine` move, on any image.

    Stage two of `piece` is an img2img pass that upscales a frame and sharpens
    its paint; this is that same move on its own and on any picture, trained hand
    or none. A low `denoise` holds the composition while the model invents fine
    detail at the larger size; raise it to let the paint redraw more. `hand`
    optionally pulls the detail toward oil or watercolour — "none" adds it in the
    base model's own idiom, which is the plain upscaler.

    The size is the input times `scale`, snapped to the eights the VAE needs.
    There is no tiling here, so the card sets the ceiling: on eight gigabytes a
    1024 input at 1.5 is comfortable and 2.0 is the practical limit.
    """
    if hand not in (*HANDS, "none"):
        raise ValueError(f"hand must be one of {(*HANDS, 'none')}, not {hand!r}")

    import torch
    from diffusers import (
        GGUFQuantizationConfig,
        QwenImageImg2ImgPipeline,
        QwenImageTransformer2DModel,
    )

    from .nodes import StoppedEarly

    _release()  # whatever was on the card must be off it before this builds

    transformer = QwenImageTransformer2DModel.from_single_file(
        str(BASE_GGUF),
        quantization_config=GGUFQuantizationConfig(compute_dtype=torch.bfloat16),
        torch_dtype=torch.bfloat16,
        config=BASE_REPO,
        subfolder="transformer",
    )
    pipe = QwenImageImg2ImgPipeline.from_pretrained(
        edit.REPO, transformer=transformer, torch_dtype=torch.bfloat16, cache_dir=MODELS
    )

    trigger = ""
    if hand in HANDS:
        trigger, path = HANDS[hand]
        pipe.load_lora_weights(str(path), adapter_name="hand")
        pipe.set_adapters("hand", REFINE["scale"] * STYLE_WEIGHT[hand])
    edit._offload(pipe)

    width, height = _upscaled_size(image.width, image.height, scale)
    steps = REFINE["steps"]
    worded = ", ".join(part for part in (trigger, prompt.strip()) if part)

    def each_step(p, index, timestep, kwargs):  # noqa: ANN001 - diffusers' shape
        if watching is not None:
            watching(index + 1, steps)
        if stopped is not None and stopped():
            raise StoppedEarly("stopped part way through an upscale")
        return kwargs

    try:
        return pipe(
            prompt=worded or " ",
            negative_prompt=_never(hand),
            image=image.convert("RGB"),
            width=width,
            height=height,
            strength=denoise,
            num_inference_steps=steps,
            true_cfg_scale=WEIRD["guidance"],
            generator=torch.Generator().manual_seed(seed),
            callback_on_step_end=each_step,
        ).images[0]
    finally:
        del pipe
        _release()


def _check() -> None:
    """Resolve the hands and refuse bad arguments — the cheap part, no model."""
    assert set(HANDS) == {"oil", "watercolour"}, HANDS
    assert all(trig.startswith("jms") for trig, _ in HANDS.values())
    assert set(STYLE_WEIGHT) == set(HANDS), STYLE_WEIGHT
    assert STYLE_WEIGHT["watercolour"] >= 1.0, STYLE_WEIGHT
    # Oil rides at least as hard as watercolour now, to beat the base's oil prior.
    assert STYLE_WEIGHT["oil"] >= STYLE_WEIGHT["watercolour"], STYLE_WEIGHT
    assert OIL_NEVER and "glossy" in OIL_NEVER, OIL_NEVER
    assert _never("oil") != _never("watercolour"), "oil needs its own negative"
    assert _never("watercolour") == house.never(), "only oil adds to the negative"
    assert WEIRD["strength"] > 1.0 and WEIRD["guidance"] < 4.0, WEIRD
    assert WEIRD_NONE_GUIDANCE < WEIRD["guidance"], WEIRD_NONE_GUIDANCE
    assert 1.0 <= TAME_STRENGTH < WEIRD["strength"], TAME_STRENGTH
    assert 0.0 < REFINE["denoise"] < 1.0 and REFINE["size"][0] >= 1024, REFINE
    assert set(KNOWLEDGE) == {"female"}, KNOWLEDGE
    assert 0.0 < ANATOMY_SCALE < 1.0, ANATOMY_SCALE
    for bad in (
        lambda: generate("x", "crayon"),
        lambda: generate("x", "oil", engine="xyz"),
        lambda: generate("x", "oil", anatomy="alien"),
        lambda: generate("x", "oil", anatomy="female", engine="edit"),
        lambda: refine(Image.new("RGB", (8, 8)), "crayon", "x"),
        lambda: atelier("x", "crayon", weird=True),
    ):
        try:
            bad()
        except ValueError:
            pass
        else:  # pragma: no cover
            raise AssertionError("a bad argument must raise")
    print("make: checks pass", flush=True)


if __name__ == "__main__":
    import argparse
    import sys

    p = argparse.ArgumentParser(description="Generate a picture in a trained hand.")
    p.add_argument("prompt", nargs="?")
    p.add_argument("--style", action="append", choices=list(HANDS))
    p.add_argument("--engine", choices=("base", "edit"), default="base")
    p.add_argument("--steps", type=int, default=20)
    p.add_argument("--size", type=int, default=1024)
    p.add_argument("--strength", type=float, default=1.0)
    p.add_argument("--anatomy", choices=list(KNOWLEDGE),
                   help="stack an anatomy LoRA on the hand (base engine, with --raw)")
    p.add_argument("--anatomy-scale", type=float, default=ANATOMY_SCALE)
    p.add_argument("--seed", type=int, default=31)
    p.add_argument("--raw", action="store_true",
                   help="skip the house recipe: one raw generate at the given --strength/--steps/--size")
    p.add_argument("--download", action="store_true", help="fetch the base transformer and exit")
    p.add_argument("--check", action="store_true")
    a = p.parse_args()

    if a.check:
        _check()
        sys.exit(0)
    if a.download:
        print("fetching base transformer…", flush=True)
        print("DOWNLOADED", download_base(), flush=True)
        sys.exit(0)
    if not a.prompt:
        p.error("a prompt is required unless --check or --download")

    raw = a.raw or a.engine == "edit"  # the edit engine is a comparison path, no refine
    if a.anatomy and not raw:
        p.error("--anatomy needs --raw for now (the house recipe does not thread it yet)")

    OUT.mkdir(exist_ok=True)
    for style in a.style or list(HANDS):
        def say(i: int, n: int, style: str = style) -> None:
            print(f"{style}: step {i}/{n}", flush=True)

        if raw:
            img = generate(
                a.prompt, style, engine=a.engine, steps=a.steps,
                size=(a.size, a.size), seed=a.seed, strength=a.strength,
                anatomy=a.anatomy, anatomy_scale=a.anatomy_scale, watching=say,
            )
            tag = "" if a.strength == 1.0 else f"-s{a.strength:g}"
            tag += f"-{a.anatomy}" if a.anatomy else ""
            # The style word, not HANDS[style][0]: the trigger token (jmsoil /
            # jmswc) names the private LoRA, so a file that escapes would prove
            # which one was used. "oil"/"watercolour" tells runs apart without it.
            dest = OUT / f"gen-{a.engine}-{style}{tag}.png"
        else:
            img = piece(a.prompt, style, seed=a.seed, watching=say)
            dest = OUT / f"piece-{style}-seed{a.seed}.png"
        img.save(dest)
        print(f"SAVED {dest}", flush=True)
    print("DONE", flush=True)
