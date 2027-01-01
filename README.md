<div align="center">

<img src="docs/assets/icon-128.png" alt="Video Upscaler icon" width="96" height="96">

# Video Upscaler

**Real-time WebGPU video upscaling, sharpening and frame interpolation — right in your browser.**

[![Version](https://img.shields.io/badge/version-1.0.0-22d3ee?style=flat-square)](manifest.json)
[![License](https://img.shields.io/badge/license-Apache--2.0-3b82f6?style=flat-square)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-a3e635?style=flat-square)](manifest.json)
[![WebGPU](https://img.shields.io/badge/WebGPU-compute-8b5cf6?style=flat-square)](#how-it-works)
[![Themes](https://img.shields.io/badge/themes-10-f472b6?style=flat-square)](#themes)
[![Local only](https://img.shields.io/badge/telemetry-0-64748b?style=flat-square)](#privacy)

[Landing page](https://samy335.github.io/video-upscaler/) · [Install](#install) · [Engines](#engines) · [Themes](#themes) · [Validation](#validation) · [Credits](#credits--attribution)

<a href="https://samy335.github.io/video-upscaler/">
  <img src="docs/assets/og-card.jpg" alt="Video Upscaler — real-time WebGPU video upscaling in your browser. Illustrative preview of the popup and NERD STATS overlay." width="900">
</a>

</div>

---

**Video Upscaler** is a free, local-only Chrome extension (Manifest V3) that enhances readable HTML5 video on any page in real time. It finds the video you are watching, renders high-quality frames with WebGPU compute shaders, and draws them on an overlay canvas while the original player, audio and controls keep working underneath.

It is a refreshed continuation of [FSRCNNX-EXT](https://github.com/ajccarlson/fsrcnnx-ext) by Aaron Carlson — with a new identity, a rebuilt popup with **10 selectable themes**, a matching themed **NERD STATS** overlay, optimized runtime hot paths, and a dedicated documentation site.

> **No uploads. No telemetry. No accounts.** Models, shaders and ONNX Runtime are bundled with the extension, and everything is processed on your device.

## Highlights

- **Real-time WebGPU pipeline** — frames are imported with `importExternalTexture`, converted to validated BT.709 SDR, enhanced by WGSL compute shaders and presented on an overlay canvas aligned to the video.
- **Five rendering engines** — FSRCNNX standard, FSRCNNX high, ArtCNN (six variants), a single-pass Fast scaler, and a bundled Real-ESRGAN neural model via ONNX Runtime Web.
- **Post-processing built in** — SSimDownscaler sharpens downscaled output, and adaptive sharpen recovers fine detail with adjustable strength.
- **Optional motion smoothing** — RIFE 4.26 (FP32 or experimental FP16) or a lightweight non-AI blend, with configurable order, inference resolution and target frame rate.
- **10 handcrafted interface themes** — shared by the popup and the in-page NERD STATS overlay, stored globally in `chrome.storage.local`.
- **NERD STATS overlay** — a live in-page HUD for input/output resolution, measured FPS, dropped frames, interpolation skips and the active pipeline.
- **Privacy by architecture** — no analytics, no ads, no external services, no remotely hosted code. Settings are stored per origin; nothing else leaves the page.
- **Pinned and verifiable** — committed numerical reference fixtures, recorded SHA-256 provenance for every bundled model and shader, and full third-party notices.

## Screenshots

| NERD STATS overlay — Midnight Neon | NERD STATS overlay — Paper & Ink |
| --- | --- |
| <img src="docs/assets/overlay-midnight.jpg" alt="Illustrative preview of the NERD STATS overlay in the Midnight Neon theme" width="420"> | <img src="docs/assets/overlay-paper.jpg" alt="Illustrative preview of the NERD STATS overlay in the Paper and Ink theme" width="420"> |

*Illustrative overlay previews. Real captures of the popup in every theme are in the [theme gallery](#themes) and on the [landing page](https://samy335.github.io/video-upscaler/#themes).*

## Engines

Every engine shares the same frame pipeline, color validation, sharpening options, overlay and per-site settings.

| Engine | Bundled model / method | Scaling | Best for |
| --- | --- | --- | --- |
| **FSRCNNX standard** *(default)* | `FSRCNNX_x2_16-0-4-1` · ConvNet, 16 feature maps, 4 layers · WGSL compute | ×2 base, cascade to ×4 · policies: `display`, `auto`, `force2`, `force3`, `force4` | Balanced quality and GPU load for everyday video |
| **FSRCNNX high** | `FSRCNNX_x2_56-16-4-1` · ConvNet, 56 feature maps · WGSL compute | ×2 base, cascade to ×8 · policies: `display`, `auto`, `force2`, `force4`, `force8` | Maximum reconstruction detail when you have GPU headroom |
| **ArtCNN** | `C4F32` (quality) and `C4F16` (fast), each as neutral, `DS` (denoise + sharpen) or `DN` (denoise + soften) | ×2 base, cascade to ×8 · policies: `display`, `auto`, `force2`, `force4`, `force8` | Line art and anime, plus denoise/sharpen variants; `C4F16` halves the feature channels for lighter GPUs |
| **Fast scaler** | Single-pass clamped Catmull-Rom bicubic shader — renders RGB straight to display resolution, no CNN | Arbitrary ratio (e.g. 1080p → 1440p) · policies: `display`, `auto` | Integrated GPUs; still pairs with adaptive sharpen and interpolation |
| **Neural (ONNX)** | Bundled `Real-ESRGANv2-animevideo-xsx2` FP16 model via ONNX Runtime Web / WebGPU | ×2 neural model | Anime and illustration sources |

Add-ons that work alongside the upscalers:

- **SSimDownscaler** — sharp downscaling when the upscaled frame overshoots the display (enabled by default).
- **Adaptive sharpen** — optional detail enhancement with strength from `0.1` to `2.0`.
- **Frame interpolation** — RIFE 4.26 (FP32 or experimental FP16) or a non-AI blend, with inference resolution, blend target and before/after-upscaler order controls.

## Themes

Pick a theme from the **Theme** button in the popup header. The choice is saved globally under `fsrcnnx_ui_theme` and styles both the popup and the in-page NERD STATS overlay in every open tab.

<p align="center">
  <img src="docs/assets/popup-themes.png" alt="Theme picker open in the Video Upscaler popup, listing all ten themes" width="330">
</p>

| | |
| :---: | :---: |
| **A · Midnight Neon** — dark performance cockpit, cyan→lime glow<br><img src="docs/assets/popup-midnight.png" alt="Video Upscaler popup in the Midnight Neon theme" width="270"> | **B · Paper & Ink** — editorial light, serif masthead, vermilion ink<br><img src="docs/assets/popup-paper.png" alt="Video Upscaler popup in the Paper and Ink theme" width="270"> |
| **C · Soft Lavender** — pastel bento, violet→pink accents, rounded<br><img src="docs/assets/popup-lavender.png" alt="Video Upscaler popup in the Soft Lavender theme" width="270"> | **D · Phosphor Terminal** — green-on-black monospace HUD, amber accents<br><img src="docs/assets/popup-terminal.png" alt="Video Upscaler popup in the Phosphor Terminal theme" width="270"> |
| **E · Glass Aurora** — frosted glass cards, aurora gradient<br><img src="docs/assets/popup-glass.png" alt="Video Upscaler popup in the Glass Aurora theme" width="270"> | **F · Terracotta Retro** — warm neo-retro, chunky outlines, offset shadows<br><img src="docs/assets/popup-terracotta.png" alt="Video Upscaler popup in the Terracotta Retro theme" width="270"> |
| **G · Swiss Monochrome** — Helvetica grid, flat square controls, signal red<br><img src="docs/assets/popup-swiss.png" alt="Video Upscaler popup in the Swiss Monochrome theme" width="270"> | **H · Deep Ocean** — teal dashboard, aqua KPIs, sand accent<br><img src="docs/assets/popup-ocean.png" alt="Video Upscaler popup in the Deep Ocean theme" width="270"> |
| **I · Color-Block Pop** — playful outlined tiles, bright color blocks<br><img src="docs/assets/popup-colorblock.png" alt="Video Upscaler popup in the Color-Block Pop theme" width="270"> | **J · Studio Pro** — compact dark desktop panel, blue accent<br><img src="docs/assets/popup-studio.png" alt="Video Upscaler popup in the Studio Pro theme" width="270"> |

<sub>Popup screenshots show an illustrative active-upscale state. The [original 10-concept design board](docs/designs/ui-concepts.html) is preserved under `docs/designs/`.</sub>

## Install

Video Upscaler is installed unpacked from source — there is no build step because the source tree is the loadable extension.

1. **Get the project** — clone the repository or download and extract the ZIP:

   ```sh
   git clone https://github.com/Samy335/video-upscaler.git
   ```

2. **Open the extensions page** — go to `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. **Load unpacked** — click **Load unpacked** and select the project folder (the one containing `manifest.json`).
4. **Start upscaling** — open any HTTP(S) page with a readable video, open the toolbar popup and choose **Upscale**. FSRCNNX standard is the recommended default engine.

**Requirements**

- Chrome or Edge **113+** with **WebGPU**; hardware acceleration is recommended.
- Any WebGPU-capable GPU. The first activation may pause briefly while shaders compile — the largest ArtCNN C4F32 models can take tens of seconds on integrated GPUs (a one-time cost per page load).
- For local files, enable **Allow access to file URLs** on the extension's details page.

**Updating:** pull the latest changes (or replace the folder), press **Reload** on the extensions page, then refresh open video tabs so the updated content script attaches.

## Usage

- Choose **Off**, **Passthrough** or **Upscale** in the popup header; status tiles show WebGPU readiness, whether a video is present, the active model and frames rendered, with the live resolution line beneath.
- **Alt+Shift+U** toggles upscaling on the current site; **Alt+Shift+S** toggles the NERD STATS overlay. Both shortcuts can be remapped at `chrome://extensions/shortcuts`.
- **Performance stats overlay** lives under **Advanced** in the popup. The overlay reports input/output resolution and FPS, dropped frames (source + renderer), interpolation skips, and the active pipeline.
- Settings are saved automatically per origin. Advanced options include **Upscale every video**, **Hover reveal** (show the native player while pointing at it or holding Shift), **Idle power saving**, **Automatic quality fallback** and **Upscale images**.
- SSimDownscaler, adaptive sharpen and the **Frame interpolation tuning** controls (model, inference resolution, blend target, A/V sync fine trim, static-detail stabilization, blend ladder, interpolate-before-upscale order and automatic blend fallback) are available in the popup's **Upscaler**, **Motion** and **Advanced** sections.

## How it works

1. `src/content.js` runs as an isolated-world shim on the top-level page. It imports `src/core/fsrcnnx-main.js`, restores that origin's settings and handles document/BFCache lifecycle and popup commands.
2. `src/background.js` owns tab/document state, the toolbar badge and icon, neural capability grants, and keyboard commands.
3. When upscaling is requested, the main pipeline picks the best visible `<video>` (including players inside open shadow DOM), requests a WebGPU adapter/device, and loads the bundled model. Nothing is fetched remotely.
4. On each frame (`requestVideoFrameCallback`, with `requestAnimationFrame` as fallback), the frame is imported with `importExternalTexture`, converted to validated BT.709 SDR RGB, processed by the selected engine — CNN upscale, or direct bicubic scaling for the Fast scaler — optionally downscaled and sharpened, and presented on an overlay canvas aligned to the video.
5. The original video keeps playing underneath. The overlay hides for native-only presentations such as direct fullscreen on the video and Picture-in-Picture.
6. Frame interpolation, when enabled, can run before upscaling (recommended) or consume the upscaler's finished frames, depending on the selected order.
7. Runtime hot paths cache shader texture views, bind groups, preflight plans and per-pass dispatch steps so steady-state frames avoid redundant allocation while preserving the exact shader math and pinned references.

```text
manifest.json                  MV3 entry point: content script, commands, web-accessible resources
popup.html, src/popup.js       Toolbar UI, 10 themes, status rendering, per-site controls
src/background.js              Service worker: tab/document state, badge/icon, neural grants, commands
src/content.js                 Isolated-world shim: lifecycle, command dispatch, module import
src/core/
  fsrcnnx-main.js              Main pipeline: video selection, GPU setup, render loop, features
  fsrcnnx-runtime.js           Generic FSRCNNX-style WGSL model executor
  fsrcnnx-artcnn-runtime.js    ArtCNN runtime
  fsrcnnx-model-bundle.js      Model chain allocation and preflight budgeting
  fsrcnnx-model-catalog.js     Bundled model catalogue
  fsrcnnx-fast-scale.js        Direct-to-display bicubic scaler shader (Fast scaler)
  fsrcnnx-neural.js            ONNX neural-engine wrapper and manifest validation
  fsrcnnx-interpolate.js       Frame-interpolation pipeline
  fsrcnnx-rife.js, fsrcnnx-rife-gpu.js   RIFE 4.26 sessions
  fsrcnnx-ssimds*.js           SSimDownscaler runtime
  fsrcnnx-sharpen.js           Adaptive sharpen (WebGPU port)
  fsrcnnx-color*.js            BT.709 SDR extraction/recombination and color probing
  fsrcnnx-themes.js            Shared theme catalogue and overlay palettes
  fsrcnnx-nerd-stats.js        In-page NERD STATS HUD
  fsrcnnx-settings-store.js    Per-origin settings persistence
  fsrcnnx-performance.js       Sustained frame-drop/GPU-backlog detection
  fsrcnnx-video-controller.js  Per-video frame callbacks, layout, fullscreen/PiP, hover
  fsrcnnx-images.js, fsrcnnx-grab.js   Image enhancement and frame capture helpers
  fsrcnnx-neural-frame-bridge.js       Isolated-world bridge for the neural frame page
src/frame/                     Offscreen neural frame runtime (dynamic-URL web-accessible)
model/                         Generated WGSL shaders, pass manifests and ONNX models
shaders/upstream/              Pinned upstream GLSL references
validation/                    Numerical oracle fixtures and browser validation harness
tools/                         ArtCNN fixture generator and WGSL transpilers
vendor/ort/                    Pinned ONNX Runtime Web 1.27.0 build and licenses
docs/                          GitHub Pages landing site, compliance records, design board
icons/                         Toolbar and extension icons
LICENSES/, NOTICE, THIRD_PARTY_NOTICES.md   License and attribution records
```

## Compatibility & limitations

- **DRM/EME streams** (e.g. Netflix, Disney+) and cross-origin video without CORS cannot be read by the extension and stay on the native renderer.
- **Only validated SDR / BT.709 video** is enhanced; HDR and unverified wide-gamut sources stay on the native renderer.
- **Top-level documents only** — videos inside cross-origin iframes are not processed.
- **Not on the Chrome Web Store** — installation is unpacked from this repository.
- **First-frame delay** — models and pipelines compile on first use; ArtCNN C4F32 is the heaviest compile.
- **RIFE caveats** — like any motion interpolation, RIFE can show artifacts on fast or bright motion; FP16 is experimental.

## Validation

The repository ships pinned numerical reference fixtures and a browser harness for production shader paths.

- **[`validation/README.md`](validation/README.md)** documents the oracles, tolerances and fixture generation.
- Open **`validate.html`** (from the loaded extension or a local static server) and choose **Run validation**. The harness builds production color, filter and generated-model pipelines, then compares deterministic GPU output against pinned upstream and CPU references.
- Offline fixture check for the committed ArtCNN C4F16 references:

  ```sh
  node tools/generate-artcnn-fixtures.mjs --check
  ```

  [`validation/README.md`](validation/README.md) also describes the `npm run reference:check` / `reference:generate` workflow used in the full provenance checkout.
- Model and shader provenance, pinned SHA-256 hashes and release records live in **[`docs/compliance/MODEL_PROVENANCE.md`](docs/compliance/MODEL_PROVENANCE.md)** and **[`docs/compliance/LGPL_REBUILDING.md`](docs/compliance/LGPL_REBUILDING.md)**.

## Privacy

Video frames, image pixels, timings and page content stay on your device. There is no telemetry, advertising, account system or external service, and the extension executes no remotely hosted code. User settings are persisted in `chrome.storage.local` per page origin (with one shared scope for `file://` pages), and the theme is stored globally. See **[`PRIVACY.md`](PRIVACY.md)** for the full policy and permission explanations.

## Landing page & docs

The project site lives in [`docs/`](docs/) and is published at **<https://samy335.github.io/video-upscaler/>**:

- Interactive gallery of all ten themes with real popup captures.
- NERD STATS overlay previews, engine comparison, install walkthrough and FAQ.
- Self-contained HTML/CSS/JS with no external fonts, scripts or trackers.

## Credits & attribution

Video Upscaler is a continuation of **FSRCNNX-EXT** (Copyright 2026 Aaron Carlson), which is licensed under Apache-2.0 and remains the foundation of this project. The 1.0 release adds the Video Upscaler identity, the ten-theme popup and overlay, runtime optimizations, and this documentation and landing site.

Bundled or derived third-party material remains under its own terms:

| Component | Upstream | License / notice |
| --- | --- | --- |
| FSRCNNX standard & high shader sources | [igv/FSRCNN-TensorFlow](https://github.com/igv/FSRCNN-TensorFlow/releases/tag/1.1) | LGPL-3.0-or-later |
| ArtCNN C4F32 / C4F16 shaders | [Artoriuz/ArtCNN](https://github.com/Artoriuz/ArtCNN/tree/a20445ca420ed9f0c2a807e2d0c186a991115da0) | MIT |
| SSimDownscaler | [igv gist](https://gist.github.com/igv/36508af3ffc84410fe39761d6969be10/38992bce7f9ff844f800820df0908692b65bb74a) | LGPL-3.0-or-later |
| Adaptive sharpen | [bacondither gist](https://gist.github.com/igv/8a77e4eb8276753b54bb94c1c50c317e/572f59099cd0e3eb5e321a6da0a3d90a7382e2dc) | BSD-style notice |
| Practical-RIFE 4.26 | [hzwer/Practical-RIFE](https://github.com/hzwer/Practical-RIFE/tree/de9a989bb7b8a71d94f058297e603633aaa43ad6) | MIT |
| Real-ESRGAN AnimeVideo XS 2× | [xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN/releases/tag/v0.2.3.0) | BSD-3-Clause |
| ONNX Runtime Web 1.27.0 | [microsoft/onnxruntime](https://github.com/microsoft/onnxruntime/tree/8f0278c77bf44b0cc83c098c6c722b92a36ac4b5) | MIT |

See **[`NOTICE`](NOTICE)**, **[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)**, **[`LICENSES/`](LICENSES/)**, **[`docs/compliance/MODEL_PROVENANCE.md`](docs/compliance/MODEL_PROVENANCE.md)** and **[`docs/compliance/LGPL_REBUILDING.md`](docs/compliance/LGPL_REBUILDING.md)** for exact upstream revisions, hashes, license texts and rebuilding/source-substitution instructions.

## License

Project-authored code and documentation are licensed under the **[Apache License, Version 2.0](LICENSE)**. Bundled models, ported shaders and ONNX Runtime remain under their respective licenses as described above and in [`NOTICE`](NOTICE) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

<div align="center">
<sub>Made for sharper video, privately. If Video Upscaler is useful to you, consider <a href="https://github.com/Samy335/video-upscaler">starring the repository</a>.</sub>
</div>
