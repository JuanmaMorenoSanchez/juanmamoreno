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
import time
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


def caption(trigger: str) -> str:
    """The text file beside an image: the trigger, and nothing else.

    A style LoRA learns the trigger to *mean* the hand. The first run also wrote
    the painting's title, which is neither style nor a description of the
    content — just noise tokens that spend capacity. Trigger-only concentrates
    everything the set has in common, which is the hand, onto the one token; the
    base model supplies the content from the prompt at generation.
    """
    return trigger


def _retry(fn, tries: int = 3, backoff: float = 2.0):
    """Run fn, retrying on any network error — the catalogue's image host drops
    a connection now and then, and one blip must not lose the whole set."""
    for i in range(tries):
        try:
            return fn()
        except Exception as error:
            if i == tries - 1:
                raise
            print(f"    retry ({error})", flush=True)
            time.sleep(backoff * (i + 1))


def _all_paintings(medium: str, limit: int) -> list:
    """Every painting of a medium. The search caps a page at 25 and has no
    offset, so page by year instead (no year holds more than 25); dedupe by id."""
    seen = {}
    for year in range(2000, time.gmtime().tm_year + 1):
        found = _retry(lambda: ask("search_paintings", {"medium": medium, "year": year, "limit": 25}))
        if found.get("total", 0) > 25:
            print(f"  warning: {year} has {found['total']} {medium}, over the 25-per-page cap", flush=True)
        for painting in found.get("paintings", []):
            seen[painting["id"]] = painting
        if len(seen) >= limit:
            break
    return list(seen.values())[:limit]


def fetch(style: str, medium: str, trigger: str, limit: int) -> int:
    into = TRAINING / style
    into.mkdir(parents=True, exist_ok=True)

    paintings = _all_paintings(medium, limit)
    kept = 0
    for painting in paintings:
        try:
            where = _retry(lambda: ask("get_painting", {"id": str(painting["id"])})).get("image", {}).get("url")
            if not where:
                print("  no image for", painting["id"], flush=True)
                continue

            raw = _retry(lambda: urllib.request.urlopen(where, timeout=120).read())
            image = Image.open(BytesIO(raw)).convert("RGB")
            image.thumbnail((LONGEST, LONGEST), Image.Resampling.LANCZOS)

            stem = f"{painting['id']}-{named(painting['name'])}"
            image.save(into / f"{stem}.jpg", quality=92)
            (into / f"{stem}.txt").write_text(caption(trigger), encoding="utf-8")
            kept += 1
            print(f"  {stem}.jpg {image.width}x{image.height}", flush=True)
        except Exception as error:
            # One painting lost to the network is a skip, not a dead run.
            print(f"  skip {painting.get('id')} ({error})", flush=True)
    return kept


def _check() -> None:
    """Offline: the one piece of logic worth pinning, the caption shape."""
    assert caption("jmsoil") == "jmsoil"
    assert caption("jmswc") == "jmswc"

    calls = []

    def flaky():
        calls.append(1)
        if len(calls) < 2:
            raise OSError("dropped")
        return "ok"

    assert _retry(flaky, tries=3, backoff=0) == "ok" and len(calls) == 2

    global ask
    saved = ask
    pages = {2009: [{"id": "1"}, {"id": "2"}], 2010: [{"id": "2"}, {"id": "3"}]}
    ask = lambda name, args: {"paintings": pages.get(args.get("year"), []),  # noqa: E731
                              "total": len(pages.get(args.get("year"), []))}
    try:
        assert {p["id"] for p in _all_paintings("oil", 500)} == {"1", "2", "3"}  # dedupes id 2
        assert len(_all_paintings("oil", 2)) == 2  # respects the limit
    finally:
        ask = saved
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
