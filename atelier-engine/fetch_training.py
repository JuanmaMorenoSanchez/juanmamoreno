"""
His own paintings, as a LoRA training set (trained in the cloud on Qwen-Image —
see TRAINING.md; the captioned set is the same whatever trains on it).

**Why this exists, and how it differs from `fetch_references.py`.** The references
file downloads eight paintings per style to *show* an edit model his hand at
inference. This downloads *all* of them, as the set a LoRA is trained on — the
step style.py names as "the next step": a trained model holds the hand more
tightly than a reference can.

**Same source, same spelling.** The site's public MCP, by medium, exactly as the
references do it — so "oil" and "watercolor" (no u) mean here what they mean
there, and the helpers come straight from that file rather than a second copy.

**What a training set is, that a reference set is not: a caption per image.**
ai-toolkit reads `<image>.txt` beside each picture. For a *style* LoRA the
caption carries a trigger token and the painting's own name as content, so the
hand attaches to the token and not to any one subject. Let ai-toolkit's
Florence-2 auto-caption enrich these later if you want richer content tags; keep
the trigger word at the front.

    python fetch_training.py            # all of each style
    python fetch_training.py 40         # at most 40 of each
    python fetch_training.py --check    # offline self-check, no network

They land in `training/<style>/`, which is not in git — downloaded from his own
public catalogue, and the folder also holds the LoRAs, which are weights.

See TRAINING.md for what to do with the folders once they are built.
"""

from __future__ import annotations

import sys
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image

from fetch_references import LONGEST, ask, named

HERE = Path(__file__).resolve().parent
TRAINING = HERE / "training"

#: style -> (how the catalogue spells the medium, the LoRA's trigger token).
#:
#: The trigger is a short, rare string so it collides with nothing the base
#: model already knows: it is the word you put in a prompt to ask for his hand.
STYLES = {
    "oil": ("oil", "jmsoil"),
    "watercolour": ("watercolor", "jmswc"),
}

#: No real catalogue is larger than this; the default is "take all there are".
ALL = 500


def caption(trigger: str, name: str) -> str:
    """The text file beside an image: the trigger, then the painting's name.

    The name is content, not style — the style is what the trigger is being
    taught to mean, so it must not also be spelled out in words or the token
    learns nothing of its own.
    """
    return f"{trigger}, {name.strip().lower()}"


def fetch(style: str, medium: str, trigger: str, limit: int) -> int:
    into = TRAINING / style
    into.mkdir(parents=True, exist_ok=True)

    found = ask("search_paintings", {"medium": medium, "limit": limit})
    paintings = found.get("paintings", [])[:limit]
    kept = 0
    for painting in paintings:
        where = ask("get_painting", {"id": str(painting["id"])}).get("image", {}).get("url")
        if not where:
            print("  no image for", painting["id"], flush=True)
            continue

        with urllib.request.urlopen(where, timeout=120) as answer:
            image = Image.open(BytesIO(answer.read())).convert("RGB")
        image.thumbnail((LONGEST, LONGEST), Image.Resampling.LANCZOS)

        stem = f"{painting['id']}-{named(painting['name'])}"
        image.save(into / f"{stem}.jpg", quality=92)
        (into / f"{stem}.txt").write_text(caption(trigger, painting["name"]), encoding="utf-8")
        kept += 1
        print(f"  {stem}.jpg {image.width}x{image.height}", flush=True)
    return kept


def _check() -> None:
    """Offline: the one piece of logic worth pinning, the caption shape."""
    assert caption("jmsoil", "The Red Room") == "jmsoil, the red room"
    assert caption("jmswc", "  Study  ") == "jmswc, study"
    print("ok")


if __name__ == "__main__":
    if "--check" in sys.argv:
        _check()
        sys.exit(0)

    limit = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else ALL
    total = 0
    for style, (medium, trigger) in STYLES.items():
        print(f"{style} ({medium}, trigger '{trigger}')", flush=True)
        total += fetch(style, medium, trigger, limit)
    print(f"done -> {TRAINING}  ({total} images)", flush=True)
