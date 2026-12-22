# Anatomy knowledge LoRAs

Premade LoRAs stacked on a hand (`jmsoil`/`jmswc`) at a low weight to lend the
base figure and proportion knowledge it is weak on. Not trained here, and not in
git — downloaded by hand and dropped in this folder under the name `make.py`
expects.

| File | Body | Source | Base |
|------|------|--------|------|
| `anatomy-female.safetensors` | female | Civitai **1GIRL QWEN-IMAGE** — <https://civitai.com/models/1923241> | Qwen-Image |

Female only for now. Every published male Qwen-Image anatomy LoRA is either
genital-focused or bodybuilder-skewed — not the artistic figure work this is
for — so the male slot is unwired. For a male figure, use base + a hand + a
plain prompt (`nude male figure, standing contrapposto, academic figure study,
anatomically correct proportions`) with no `--anatomy`.

## Caveats, on purpose

- **1GIRL leans photoreal** — not the flat graphic hand. It is stacked *under*
  the hand and at a **low scale (`ANATOMY_SCALE = 0.6`)** so the hand still
  leads. If the generated people come out too photographic and not in his
  style, that scale is the knob — drop it toward 0.4. The LoRA's own trigger
  words are not prepended; add one to the prompt only if a figure needs it.
- **Order does not matter.** Both LoRAs are summed onto the base as weighted
  deltas (`W + 1.0·Δhand + 0.6·Δfemale`); there is no "on top". The *scale*,
  not the load order, decides whose look dominates.
- **License is unstated** on the model page — this is for his own non-profit
  artistic generations, not for redistribution. Confirm before any reuse.
- **Version match:** built for `Qwen-Image` base. If a later file was trained
  against `Qwen-Image-2.1`/`2512` it will usually still load but express weaker.

## Try one

```
# base engine, single coherent pass (better for judging anatomy than the
# weird+refine house recipe, which distorts the figure on purpose):
python -m engine.make "a standing figure, three-quarter turn" \
  --style oil --raw --anatomy female --anatomy-scale 0.6

# dial the scale to taste; 0.4 keeps more of his hand, 0.8 pulls toward the
# LoRA's own photoreal look.
```

The house recipe (`piece`/`atelier`, the Generate node) does not thread
`--anatomy` yet — that is the next step once a scale is chosen here.
