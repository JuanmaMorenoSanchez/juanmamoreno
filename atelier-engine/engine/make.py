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


def available(style: str) -> bool:
    """Whether the LoRA for this hand is on disk. The page asks before offering it."""
    return style in HANDS and HANDS[style][1].exists()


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
def _base_pipeline(lora: str | None = None, scale: float = 1.0):
    """The text-to-image base, streamed like the edit model (`edit._offload`).

    The LoRA is loaded before the offloading for the same reason as in `edit.py`:
    its adapters must sit inside the blocks so they ride the stream. The text
    encoder, vae, tokenizer and scheduler come from the edit model's cache —
    they are the same Qwen2.5-VL and Qwen-Image vae — so only the 12 GiB base
    transformer is new on disk.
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

    if lora:
        pipeline.load_lora_weights(lora, adapter_name="hand")
        pipeline.set_adapters("hand", scale)

    edit._offload(pipeline)
    return pipeline


def _generate_base(
    prompt: str,
    lora: str,
    scale: float,
    steps: int,
    guidance: float,
    size: tuple[int, int],
    seed: int,
    watching: Callable[[int, int], None] | None,
    stopped: Callable[[], bool] | None,
) -> Image.Image:
    """A text-to-image generation on the base, with the step/stop callbacks."""
    import torch

    from .nodes import StoppedEarly

    pipeline = _base_pipeline(lora, scale)

    def each_step(pipe, index, timestep, kwargs):  # noqa: ANN001 - diffusers' shape
        if watching is not None:
            watching(index + 1, steps)
        if stopped is not None and stopped():
            raise StoppedEarly("stopped part way through a generation")
        return kwargs

    return pipeline(
        prompt=prompt,
        negative_prompt=house.never(),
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
    watching: Callable[[int, int], None] | None = None,
    stopped: Callable[[], bool] | None = None,
) -> Image.Image:
    """A new picture of `prompt`, painted in the chosen hand.

    `style` is "oil" or "watercolour"; the trigger token is prepended because
    that is the word the LoRA was trained to answer to. `engine` is "base" (the
    model the LoRA was trained on — the default, reads as his hand) or "edit"
    (the resident edit model, a flat-canvas repaint, kept for comparison).
    `strength` is the LoRA weight: 1.0 is as trained.
    """
    if not available(style):
        raise ValueError(f"no LoRA for {style!r}; have {sorted(HANDS)}")
    if engine not in ("base", "edit"):
        raise ValueError(f"engine must be 'base' or 'edit', not {engine!r}")
    trigger, path = HANDS[style]
    worded = f"{trigger}, {prompt}"

    if engine == "base":
        return _generate_base(
            worded, str(path), strength, steps, guidance, size, seed, watching, stopped
        )
    # edit: the model repaints a flat canvas it is handed, no mask.
    return edit.edit(
        Image.new("RGB", size, (128, 128, 128)),
        worded,
        size=size,
        steps=steps,
        guidance=guidance,
        seed=seed,
        lora=str(path),
        scale=strength,
        watching=watching,
        stopped=stopped,
    )


def _check() -> None:
    """Resolve the hands and refuse bad arguments — the cheap part, no model."""
    assert set(HANDS) == {"oil", "watercolour"}, HANDS
    assert all(trig.startswith("jms") for trig, _ in HANDS.values())
    for bad in (lambda: generate("x", "crayon"), lambda: generate("x", "oil", engine="xyz")):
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

    OUT.mkdir(exist_ok=True)
    tag = "" if a.strength == 1.0 else f"-s{a.strength:g}"
    for style in a.style or list(HANDS):
        def say(i: int, n: int, style: str = style) -> None:
            print(f"{style}: step {i}/{n}", flush=True)

        img = generate(
            a.prompt, style, engine=a.engine, steps=a.steps,
            size=(a.size, a.size), strength=a.strength, watching=say,
        )
        dest = OUT / f"gen-{a.engine}-{HANDS[style][0]}{tag}.png"
        img.save(dest)
        print(f"SAVED {dest}", flush=True)
    print("DONE", flush=True)
