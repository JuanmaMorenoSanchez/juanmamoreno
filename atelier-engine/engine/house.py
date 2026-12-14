"""What every picture and every clip is told, whoever asked for it.

**The negative** is committed, because it is a fact about the models rather
than about him: left alone they drift towards the flat, outlined, evenly lit
look of an illustration, and his painting is none of those things. Saying so
once, in one place, is cheaper than remembering it in every prompt.

There used to be a second thing here — a field of painters' names to lean the
work towards, switched on and off, with the model asked whether it had read
about each one. It was removed when the atelier's controls were cut back to the
three that matter; the negative is all that a picture is told from here now.
"""

from __future__ import annotations

#: What no picture here is meant to look like.
#:
#: Three words rather than a paragraph. A negative prompt is a direction, not
#: a wall, and a long one spends the model's attention on avoiding things
#: nobody was going to ask for.
NEVER = "Cartoonish, Illustration, Comic"


def never(also: str = "") -> str:
    """The negative prompt, with anything a particular model needs as well."""
    extra = (also or "").strip().strip(",")
    return f"{NEVER}, {extra}" if extra else NEVER
