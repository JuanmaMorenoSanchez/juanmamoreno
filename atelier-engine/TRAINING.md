# Training the style LoRAs

Two LoRAs, one for the oil hand and one for the watercolour, on **Z-Image** —
the step [`engine/style.py`](engine/style.py) names as "the next step." They are
trained on this 8 GB card and run on it; nothing here reaches a paid API, and
Z-Image is Apache-2.0, so there is no licence to re-read before a painting is
sold beside the output.

Qwen-Image-Edit stays the editor. These LoRAs are a **second, smaller model**
(Z-Image, 6B) for generating and restyling in his own hand — a 20B Qwen LoRA
wants 24 GB to train and this card has 8, which is the whole reason for the
switch.

## The one thing to get right first

**Train on Z-Image _base_, not Turbo.** Turbo is distilled and cannot be
fine-tuned. ai-toolkit trains on base with a "de-distill" adapter loaded during
training and removed at inference, so the finished LoRA still runs on **Turbo**
at its fast 8-step speed. So: base to train, Turbo to run.

## 1 · Build the datasets  *(done by script)*

```
python fetch_training.py
```

Pulls every oil and every watercolour from the public catalogue into
`training/oil/` and `training/watercolour/`, resized to 1024, each image beside
a `.txt` caption holding its trigger token and the painting's name. Triggers:
**`jmsoil`** and **`jmswc`** — the words you put in a prompt to ask for the hand.

- ~62 watercolours exist; oils as many as the catalogue has. 30+ per style is
  plenty for a style LoRA.
- Want richer captions? Let ai-toolkit's Florence-2 auto-caption the folder, then
  keep the trigger word at the front of each line. Optional.

## 2 · Install ai-toolkit  *(yours to run)*

ai-toolkit (Ostris) is a standalone tool, like ComfyUI — it lives **outside**
both repos in its own venv and is **not** added to the engine's `requirements.txt`.
It pulls `diffusers` from source for Z-Image support; that stays in its venv, not
the engine's.

```
git clone https://github.com/ostris/ai-toolkit
cd ai-toolkit && python -m venv venv && venv\Scripts\pip install -r requirements.txt
```

It has a UI with a **Z-Image template** and per-GPU presets (8 / 12 / 24 GB).
Start from the 8 GB preset — don't hand-write the YAML, the exact keys move with
the version. Set the values below into it.

## 3 · The values, for an 8 GB card

Run it **twice**, once per style — same settings, different dataset, trigger and
output name.

| setting | value | why |
|---|---|---|
| base model | **Z-Image base** (`Tongyi-MAI/Z-Image`) | Turbo can't be trained |
| de-distill adapter | **on** | lets the LoRA run on Turbo afterwards |
| dataset path | `…/atelier-engine/training/oil` (then `/watercolour`) | from step 1 |
| trigger word | `jmsoil` (then `jmswc`) | matches the captions |
| resolution | 1024, bucketing on | the set is already 1024 |
| network rank | 32 linear / 16 conv | known-good for Z-Image style |
| learning rate | 1e-4, FlowMatch | — |
| steps | ~3000 | style converges well before a face would |
| **quantize** | **fp8 scaled (or uint4) + low-VRAM / layer offload on** | the whole point — what makes 8 GB fit |
| sampling (previews) | 8 steps, guidance 0 | Turbo's regime |
| sample prompts | `jmsoil, a seated woman by a window` etc. | so you can watch the hand appear |

Expect **hours per LoRA** on this card (a 24 GB 3090 does it in ~1.5 h; fp8 on
8 GB is slower). Run one overnight. It writes a `.safetensors` LoRA of tens of MB.

## 4 · Check it

In ai-toolkit (or ComfyUI) load **Z-Image Turbo + your new LoRA** and prompt with
the trigger: `jmsoil, a still life of lemons on a dark table`. If it reads as his
hand, the LoRA is good. If it's "close but not his," more/cleaner images and more
steps before anything else.

## 5 · Then tell me

Once both `.safetensors` exist, I wire Z-Image into the engine:

1. **Generate first** — a node that makes new work from a prompt in the chosen
   hand (Turbo + LoRA), one model resident at a time like the rest.
2. **Restyle after** — repaint an existing painting via img2img or a ControlNet
   (canny/depth to hold the composition) + the LoRA, since Z-Image has no edit
   model yet.

Put the finished LoRAs somewhere under `training/` (it's gitignored) and say
where.

---

Sources: [Z-Image (Tongyi-MAI)](https://github.com/Tongyi-MAI/Z-Image) ·
[ai-toolkit](https://github.com/ostris/ai-toolkit) ·
[Z-Image LoRA training guide](https://localaimaster.com/blog/ai-toolkit-lora-training-guide) ·
[diffusers ZImagePipeline](https://github.com/huggingface/diffusers)
