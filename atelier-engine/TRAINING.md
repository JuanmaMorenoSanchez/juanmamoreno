# Training the style LoRAs

Two LoRAs, one for the oil hand and one for the watercolour, trained **in the
cloud on a rented A100** and run **locally on the engine's own
Qwen-Image-Edit-2509** — the model already resident. Nothing here reaches a paid
API; the one paid thing is the rented GPU, asked for each time and torn down the
moment the files exist.

## Why cloud, and why Qwen (not Z-Image)

Z-Image was the *local* workaround: a 20B Qwen LoRA won't train in this card's
8 GB, Z-Image's 6B will. Renting a 40 GB A100 removes that wall, so the LoRAs
can be trained on the Qwen family the engine **already runs** — no second model,
no de-distill, no img2img/ControlNet restyle workaround.

**Train on Qwen-Image (the text-to-image base), run on Qwen-Image-Edit-2509.**
An edit model learns from input→output pairs; a *style* LoRA learns from loose
captioned images, which is a text-to-image job. Qwen-Image-Edit-2509 is built on
Qwen-Image and shares its DiT, so a LoRA trained on the base loads on the edit
model. Confirmed on first load (step 4) — if it ever refused, musubi-tuner also
trains Qwen-Image-Edit-2509 directly.

## 1 · Build the datasets  *(done by script, local)*

```
python fetch_training.py
```

Pulls every oil and every watercolour from the public catalogue into
`training/oil/` and `training/watercolour/`, resized to 1024, each image beside
a `.txt` caption holding its trigger token and the painting's name. Triggers:
**`jmsoil`** and **`jmswc`**. ~62 watercolours; oils as many as the catalogue
has. 30+ per style is plenty for a style LoRA.

Then push the two folders to the VM in step 3 (they're a few hundred MB).

## 2 · Rent the GPU  *(the spend step — asked for each time)*

Needs the A100 quota from the README's step 1 granted first. Spot A100, deleted
on preemption, 200 GB disk (Qwen-Image weights are large). The `cu129` image has
the 580 driver and CUDA pre-installed, so no driver metadata is needed:

```
gcloud compute instances create jm-lora \
  --project=juanmamoreno --zone=us-central1-a \
  --machine-type=a2-highgpu-1g \
  --provisioning-model=SPOT --instance-termination-action=DELETE \
  --image-family=common-cu129-ubuntu-2204-nvidia-580 \
  --image-project=deeplearning-platform-release \
  --boot-disk-size=200GB --boot-disk-type=pd-balanced
```

~$1.1–1.7/hr on spot. `gcloud compute ssh jm-lora --zone=us-central1-a` to get on.
Copy the datasets up — the remote user is `User`, and pscp won't expand `~`, so
spell the path out: `gcloud compute scp --recurse training jm-lora:/home/User/ --zone=us-central1-a`.

## 3 · Train  *(on the VM, twice — oil then watercolour)*

[musubi-tuner](https://github.com/kohya-ss/musubi-tuner) is the reference trainer
for the Qwen-Image family. Clone it, install its requirements, and follow its
**Qwen-Image LoRA** doc to fetch the base DiT, VAE and Qwen2.5-VL text encoder
(exact filenames move with the version — take them from the doc, don't hand-copy
from here). All three weights are in the public `Comfy-Org/Qwen-Image_ComfyUI`
repo — the VAE too, despite its name hinting at an Edit repo that 404s.

The image ships no venv/pip, so before the venv: `sudo apt-get install -y
python3-venv python3-pip`.

Dataset config (`oil.toml`, then a `watercolour.toml` with the other path):

```toml
[general]
resolution = [1024, 1024]
caption_extension = ".txt"
[[datasets]]
image_directory = "/home/USER/training/oil"
num_repeats = 1
```

Train (the shape; let musubi's Qwen-Image example supply the exact weight flags):

```
python qwen_image_train_network.py \
  --dataset_config oil.toml \
  --output_dir ~/out --output_name jmsoil \
  --network_module networks.lora_qwen_image \
  --network_dim 32 --network_alpha 16 \
  --learning_rate 1e-4 --optimizer_type adamw8bit \
  --max_train_steps 3000 --mixed_precision bf16 \
  --cache_text_encoder_outputs --cache_latents \
  --sdpa --gradient_checkpointing
```

A 40 GB A100 fits this with no block swap. **~1–1.5 h per LoRA**, so both plus
setup and the weight download is an afternoon. Each writes a `.safetensors` of
tens of MB.

- Rank 32/16 is a known-good style setting. If the hand is faint, more steps or
  a higher rank before anything else; if it overfits onto one subject, fewer.

## 4 · Download and check

Pull both files off the VM, then load **Qwen-Image-Edit-2509 + the LoRA** and
prompt with the trigger (`jmsoil, a still life of lemons on a dark table`). If it
reads as his hand, good. This is also where the base→edit compatibility is
confirmed.

```
gcloud compute scp "jm-lora:~/out/*.safetensors" ./ --zone=us-central1-a
```

## 5 · Tear down  *(what actually stops the bill)*

```
gcloud compute instances delete jm-lora --project=juanmamoreno --zone=us-central1-a
```

A deleted VM costs nothing — this is the step that matters, not the quota.
Zeroing the A100 quota afterward is optional belt-and-suspenders (a separate,
non-instant request to Google); the delete is the one that stops billing.

## 6 · Then tell me

Put the two `.safetensors` under `training/` (gitignored) and say where. I load
them onto the engine's existing Qwen pipeline — one node to **generate** in the
chosen hand, and the **restyle** path uses them natively, since Qwen-Image-Edit
is already an edit model. No new model to install.

---

Sources: [musubi-tuner](https://github.com/kohya-ss/musubi-tuner) ·
[Qwen-Image-Edit-2509](https://huggingface.co/Qwen/Qwen-Image-Edit-2509) ·
[GCP A100 (a2) machine types](https://cloud.google.com/compute/docs/gpus#a100-gpus) ·
[GCP GPU quotas](https://console.cloud.google.com/iam-admin/quotas)
