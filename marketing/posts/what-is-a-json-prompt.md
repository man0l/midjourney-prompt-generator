---
title: "What Is a JSON Prompt? Templates for Veo 3, Sora 2 & Nano Banana (2026)"
slug: what-is-a-json-prompt
excerpt: "JSON prompting explained: what a JSON prompt is, why creators use it for Veo 3 and Sora 2 videos, copy-paste JSON prompt templates for video, images and ads, and when a normal prompt is better."
metaTitle: "What Is a JSON Prompt? Veo 3 JSON Prompt Templates & Examples"
metaDescription: "Learn what a JSON prompt is and how to use it with Veo 3, Sora 2, Nano Banana and Kling. Copy-paste JSON prompt templates for video, product ads and images, plus a free JSON prompt generator."
---

A **JSON prompt** is a prompt written as structured data instead of a paragraph. Each part of the request (subject, setting, camera, lighting, audio) goes in its own labelled field. It became popular with AI video creators, especially for **Veo 3 JSON prompts**, because it makes results more consistent and easier to tweak.

> **Skip the typing:** describe your scene in plain English and the free [JSON Prompt Generator](/json-prompt-generator) outputs a valid, ready-to-paste JSON prompt.

## JSON prompt vs normal prompt

**A normal prompt:**
> A barista makes latte art in a sunny café, slow push-in, warm morning light, ASMR steaming milk sound, 8 seconds, vertical.

**The same prompt as JSON:**
```json
{
  "subject": "a barista with rolled-up sleeves",
  "action": "pours a rosetta latte art pattern into a white ceramic cup",
  "setting": "small sunlit corner café with plants and wooden counters",
  "camera": { "shot": "close-up", "movement": "slow push-in", "lens": "50mm" },
  "lighting": "warm morning sunlight through the window, soft shadows",
  "audio": { "sfx": "steaming milk, gentle cup clink", "music": "none" },
  "duration": "8s",
  "aspect_ratio": "9:16"
}
```

Both describe the same scene. The JSON version makes every decision explicit and easy to find.

## Why use JSON prompts?

1. **Consistency.** Fields keep you from forgetting the camera, lighting or audio, so results vary less between generations.
2. **Easy iteration.** Change one field, like `"movement": "slow orbit"`, and keep everything else fixed. That is the main reason ad creators love it.
3. **Reusable templates.** Keep a JSON template per format (product ad, UGC clip, talking head) and swap in the subject.
4. **Automation.** JSON is easy to generate from spreadsheets or tools like n8n, which helps when producing many variations.

To be clear about one thing: models don't parse JSON as code. They read it as text. JSON helps because it is **organized, explicit text**, not because of a hidden JSON mode.

## Which AI models accept JSON prompts?

JSON prompts work anywhere you can paste text:
- **Veo 3 / 3.1** (Gemini app, Flow): the most popular use, including audio fields.
- **Sora 2:** works well for shot-by-shot structure.
- **Nano Banana:** handy for product and scene consistency.
- **Kling, Seedance, Runway:** use the video template below.
- **Midjourney and ChatGPT image:** usable, though short natural prompts often work just as well for still images.

## Copy-paste JSON prompt templates

### Veo 3 / Sora 2 video template
```json
{
  "subject": "",
  "action": "",
  "setting": "",
  "style": "cinematic live action",
  "camera": { "shot": "", "angle": "", "movement": "", "lens": "" },
  "lighting": "",
  "color_palette": "",
  "mood": "",
  "audio": { "dialogue": "", "sfx": "", "music": "" },
  "duration": "8s",
  "aspect_ratio": "16:9",
  "negative": "no text overlays, no watermarks"
}
```

### Product ad (vertical)
```json
{
  "subject": "a matte black reusable water bottle with condensation droplets",
  "action": "a hand places it on a wet rock as water splashes around it",
  "setting": "mountain stream at sunrise",
  "camera": { "shot": "close-up", "movement": "slow orbit", "lens": "macro 100mm" },
  "lighting": "warm low-angle sunrise backlight",
  "audio": { "sfx": "rushing water, a gentle splash", "music": "none" },
  "duration": "8s",
  "aspect_ratio": "9:16",
  "negative": "no text, no logos"
}
```

### UGC-style talking clip
```json
{
  "subject": "a friendly woman in her late 20s in a cozy hoodie",
  "action": "holds a skincare bottle up to the camera and talks excitedly",
  "setting": "bright bathroom, morning",
  "camera": { "shot": "medium close-up", "movement": "handheld selfie style" },
  "lighting": "soft natural window light",
  "audio": { "dialogue": "Okay, I did not expect this to work this fast.", "music": "none" },
  "duration": "8s",
  "aspect_ratio": "9:16"
}
```
Need the script first? Write it with the [AI UGC Script Generator](/ai-ugc-script-generator).

### Still image (Nano Banana / ChatGPT image)
```json
{
  "subject": "a ceramic coffee mug",
  "setting": "rough concrete surface",
  "style": "minimal commercial product photography",
  "lighting": "morning sunlight from the left, soft shadows",
  "camera": { "angle": "45-degree", "lens": "85mm", "depth_of_field": "shallow" },
  "composition": "negative space on the right for text",
  "color_palette": "warm neutrals"
}
```

## JSON prompt best practices

- **Be specific inside every field.** JSON doesn't fix vague values. `"lighting": "nice"` is still a weak prompt.
- **Keep one scene per prompt.** For multiple shots, generate separate clips or use a `"shots": [...]` array with short entries.
- **Use `negative` sparingly.** Describe what you want elsewhere, and keep negatives for real problems like text overlays.
- **Keep dialogue short.** One or two lines fit naturally into an 8-second video.
- **Validate the JSON.** A missing comma won't break the model, but valid JSON keeps your templates reusable.

## When a normal prompt is better

For quick creative exploration, or for single still images, a well-written sentence is faster and works just as well. Use JSON when you need **control, consistency or many variations**.

## Create a JSON prompt in seconds

Describe your idea and name your model. The free **[JSON Prompt Generator](/json-prompt-generator)** outputs a valid JSON prompt with the right fields. Starting from a reference clip? Run it through [Video to Prompt](/video-to-prompt) first, or refine the scene with the [Veo 3 Prompt Generator](/veo-3-prompt-generator).
