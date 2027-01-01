// In-page performance "nerd stats" telemetry and DOM panel.
// The tracker is DOM-free so playback rates and drop accounting can be
// exercised without a browser; main owns positioning and lifecycle.

import { overlayTheme, normalizeThemeId } from "./fsrcnnx-themes.js";

function finiteNonNegative(value) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function counterDelta(current, previous) {
  if (current == null || previous == null || current < previous) return null;
  return current - previous;
}

export function formatFps(value) {
  if (!Number.isFinite(value) || value <= 0) return "0";
  if (value >= 100) return value.toFixed(0);
  if (value >= 10) return value.toFixed(1).replace(/\.0$/, "");
  return value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export class NerdStatsTracker {
  constructor({ staleMs = 5000 } = {}) {
    this.staleMs = Number.isFinite(staleMs) && staleMs > 0 ? staleMs : 5000;
    this.reset();
  }

  reset() {
    this.videoKey = undefined;
    this.started = false;
    this.lastAt = null;
    this.last = {
      input: null,
      dropped: null,
      main: null,
      interpPresented: null,
      interpSkipped: null,
      neuralSkipped: null,
    };
    this.outputKind = "native";
    this.lastOutput = null;
    this.sourceDropped = 0;
    this.interpSkipped = 0;
    this.rendererSkipped = 0;
    this.fpsReady = false;
    this.inputFps = 0;
    this.outputFps = 0;
    this.lastSnapshot = this._snapshot(0);
  }

  _counters(input) {
    const qualityInput = finiteNonNegative(input?.inputFrames);
    const fallbackInput = finiteNonNegative(input?.fallbackInputFrames);
    const interp = input?.interp && typeof input.interp === "object" ? input.interp : null;
    return {
      input: qualityInput ?? fallbackInput,
      dropped: finiteNonNegative(input?.droppedFrames),
      main: finiteNonNegative(input?.mainFrames),
      interpPresented: finiteNonNegative(interp?.framesPresented) ??
        finiteNonNegative(interp?.framesOut),
      interpSkipped: finiteNonNegative(interp?.skippedTweens),
      neuralSkipped: finiteNonNegative(input?.neuralSkips),
    };
  }

  _outputKind(input) {
    if (input?.interpolationTakeover === true) return "interp";
    if (input?.extensionPresenting === true) return "renderer";
    return "native";
  }

  _outputCounter(counters, kind) {
    if (kind === "interp") return counters.interpPresented;
    if (kind === "renderer") return counters.main;
    return null;
  }

  _accumulateDrops(counters) {
    const droppedDelta = counterDelta(counters.dropped, this.last.dropped);
    if (droppedDelta != null) this.sourceDropped += droppedDelta;
    const interpDelta = counterDelta(counters.interpSkipped, this.last.interpSkipped);
    if (interpDelta != null) this.interpSkipped += interpDelta;
    const neuralDelta = counterDelta(counters.neuralSkipped, this.last.neuralSkipped);
    if (neuralDelta != null) this.rendererSkipped += neuralDelta;
  }

  _baseline(now, counters, outputKind) {
    this.lastAt = now;
    this.last = { ...counters };
    this.outputKind = outputKind;
    this.lastOutput = this._outputCounter(counters, outputKind);
  }

  _snapshot(elapsedMs = 0) {
    return {
      fpsReady: this.fpsReady,
      inputFps: this.inputFps,
      outputFps: this.outputFps,
      outputKind: this.outputKind,
      sourceDropped: this.sourceDropped,
      interpSkipped: this.interpSkipped,
      rendererSkipped: this.rendererSkipped,
      skippedTotal: this.interpSkipped + this.rendererSkipped,
      elapsedMs,
    };
  }

  sample(input = {}) {
    const now = finiteNonNegative(input.now);
    if (now == null) return { ...this.lastSnapshot };
    const counters = this._counters(input);
    const outputKind = this._outputKind(input);
    const videoKey = input.videoKey;

    if (!this.started || videoKey !== this.videoKey) {
      this.reset();
      this.videoKey = videoKey;
      this.started = true;
      this._baseline(now, counters, outputKind);
      this.lastSnapshot = this._snapshot(0);
      return { ...this.lastSnapshot };
    }

    const dtMs = now - (this.lastAt ?? now);
    if (dtMs > this.staleMs) {
      // Counter baselines are stale after tab throttling/hidden ticks. Keep the
      // cumulative drop totals but restart rates from fresh baselines.
      this._accumulateDrops(counters);
      this._baseline(now, counters, outputKind);
      this.fpsReady = false;
      this.inputFps = 0;
      this.outputFps = 0;
      this.lastSnapshot = this._snapshot(dtMs);
      return { ...this.lastSnapshot };
    }

    this._accumulateDrops(counters);
    const dt = dtMs / 1000;
    const inputDelta = counterDelta(counters.input, this.last.input);
    const inputFps = inputDelta != null && dt > 0 ? inputDelta / dt : 0;

    const outputCounter = this._outputCounter(counters, outputKind);
    let outputFps = 0;
    if (outputKind !== this.outputKind) {
      // The displayed output source changed. Establish a fresh output baseline
      // while keeping the input-rate tracker continuous.
      this.outputKind = outputKind;
      this.lastOutput = outputCounter;
      if (outputKind === "native") outputFps = inputFps;
    } else if (outputKind === "native") {
      outputFps = inputFps;
    } else {
      const outputDelta = counterDelta(outputCounter, this.lastOutput);
      if (outputDelta != null && dt > 0) outputFps = outputDelta / dt;
    }

    if (dt > 0) this.fpsReady = true;
    this.inputFps = inputFps;
    this.outputFps = outputFps;
    this.lastOutput = outputCounter;
    this.lastAt = now;
    this.last = { ...counters };
    this.lastSnapshot = this._snapshot(dtMs);
    return { ...this.lastSnapshot };
  }
}

const TONES = Object.freeze({
  active: "#7ee2a8",
  waiting: "#9ecbff",
  warn: "#ffd166",
  blocked: "#ff9b9b",
  off: "#cbd5e1",
});

const ROWS = Object.freeze([
  ["input", "Input"],
  ["output", "Output"],
  ["dropped", "Dropped"],
  ["interp", "Interp"],
]);

function makeElement(documentRef, tag, cssText, text = "") {
  const element = documentRef.createElement(tag);
  element.style.cssText = cssText;
  if (text) element.textContent = text;
  return element;
}

// Small self-contained overlay body. The caller mounts `element` inside a
// positioned layer so the panel follows the active video element. The panel
// carries its own inline styling and can be re-themed live via setTheme().
function applyStyle(element, styles) {
  for (const [property, value] of Object.entries(styles)) {
    if (element.style[property] !== value) element.style[property] = value;
  }
}

export class NerdStatsPanel {
  constructor({ document: documentRef = globalThis.document, theme = "a" } = {}) {
    if (!documentRef) throw new TypeError("NerdStatsPanel requires a document");
    const root = makeElement(documentRef, "div", "");
    root.id = "fsrcnnx-nerd-stats-panel";
    root.setAttribute("data-fsrcnnx-nerd-stats", "");
    root.setAttribute("role", "status");
    root.setAttribute("aria-live", "off");
    root.setAttribute("aria-label", "Video Upscaler performance statistics");

    const header = makeElement(documentRef, "div", "");
    const pipelineTitle = makeElement(documentRef, "span", "", "—");
    header.appendChild(pipelineTitle);
    const headerState = makeElement(documentRef, "span", "");
    const live = makeElement(documentRef, "span", "", "LIVE");
    const activeState = makeElement(documentRef, "span", "", "OFF");
    activeState.dataset.statsState = "upscale";
    headerState.append(live, activeState);
    header.appendChild(headerState);

    const grid = makeElement(documentRef, "div", "");
    const labels = [];
    const values = {};
    for (const [key, label] of ROWS) {
      const labelElement = makeElement(documentRef, "span", "", label);
      const valueElement = makeElement(documentRef, "span", "", "—");
      valueElement.dataset.statsRow = key;
      grid.append(labelElement, valueElement);
      labels.push(labelElement);
      values[key] = valueElement;
    }

    root.append(header, grid);
    this.element = root;
    this.values = Object.freeze(values);
    this.live = live;
    this.pipeline = pipelineTitle;
    this.activeState = activeState;
    this.themeId = normalizeThemeId(theme);
    this._tones = overlayTheme(this.themeId);
    this._header = header;
    this._headerState = headerState;
    this._grid = grid;
    this._labels = labels;
    this._active = false;
    this._droppedWarn = false;
    this._applyTheme();
  }

  _applyTheme() {
    const tones = this._tones = overlayTheme(this.themeId);
    const root = this.element;
    applyStyle(root, {
      display: "block",
      position: "absolute",
      top: "10px",
      left: "10px",
      boxSizing: "border-box",
      width: "fit-content",
      maxWidth: "calc(100% - 20px)",
      padding: tones.padding,
      border: tones.border,
      borderRadius: tones.radius,
      background: tones.background,
      boxShadow: tones.shadow,
      color: tones.color,
      font: tones.font,
      fontVariantNumeric: "tabular-nums",
      letterSpacing: "0",
      textAlign: "left",
      whiteSpace: "normal",
      pointerEvents: "none",
      userSelect: "none",
      zIndex: "1",
    });
    root.style.setProperty("-webkit-backdrop-filter", tones.blur);
    root.style.setProperty("backdrop-filter", tones.blur);
    applyStyle(this._header, {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "12px",
      margin: "0 0 5px",
      padding: "0 0 4px",
      borderBottom: tones.headerBorder,
    });
    applyStyle(this.pipeline, {
      minWidth: "0",
      color: tones.title,
      fontWeight: tones.titleWeight,
      fontSize: "10px",
      letterSpacing: tones.titleLetterSpacing,
      textTransform: tones.titleTransform,
      background: tones.titleBg,
      border: tones.titleBorder,
      borderRadius: tones.titleRadius,
      padding: tones.titlePad,
      whiteSpace: "normal",
      overflowWrap: "anywhere",
    });
    applyStyle(this._headerState, {
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      flex: "none",
    });
    applyStyle(this.live, {
      color: tones.live,
      fontWeight: "600",
      letterSpacing: "0.06em",
      fontSize: "9px",
    });
    applyStyle(this.activeState, {
      color: this._active ? tones.on : tones.off,
      fontWeight: "700",
      letterSpacing: "0.06em",
      fontSize: "9px",
    });
    applyStyle(this._grid, {
      display: "grid",
      gridTemplateColumns: "max-content minmax(0, 1fr)",
      columnGap: tones.columnGap,
      rowGap: "1px",
      alignItems: "baseline",
    });
    for (const label of this._labels) {
      applyStyle(label, {
        color: tones.muted,
        fontSize: "10px",
        whiteSpace: "nowrap",
        textTransform: tones.labelTransform,
        letterSpacing: tones.labelLetterSpacing,
        fontWeight: tones.labelWeight,
      });
    }
    for (const value of Object.values(this.values)) {
      applyStyle(value, {
        minWidth: "0",
        color: tones.color,
        whiteSpace: "normal",
        overflowWrap: "anywhere",
      });
    }
    this.values.dropped.style.color = this._droppedWarn ? tones.warn : tones.color;
  }

  setTheme(theme) {
    const next = normalizeThemeId(theme);
    if (next === this.themeId) return;
    this.themeId = next;
    this._applyTheme();
  }

  update(view = {}) {
    const tones = this._tones;
    const setRow = (key, value) => {
      const next = typeof value === "string" && value ? value : "—";
      if (this.values[key].textContent !== next) this.values[key].textContent = next;
    };
    setRow("input", view.input);
    setRow("output", view.output);
    setRow("dropped", view.dropped);
    setRow("interp", view.interp);
    const pipeline = typeof view.pipeline === "string" && view.pipeline ? view.pipeline : "—";
    if (this.pipeline.textContent !== pipeline) this.pipeline.textContent = pipeline;
    this._droppedWarn = view.droppedTone === "warn";
    this.values.dropped.style.color = this._droppedWarn ? tones.warn : tones.color;
    const active = view.active === true;
    if (this._active !== active) {
      this._active = active;
      this.activeState.textContent = active ? "ON" : "OFF";
      this.activeState.style.color = active ? tones.on : tones.off;
    }
  }

  destroy() {
    try { this.element.remove(); } catch {}
  }
}
