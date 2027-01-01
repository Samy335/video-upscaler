/* Video Upscaler — landing page interactions (no dependencies). */
(() => {
  "use strict";

  const THEMES = [
    { id: "a", letter: "A", name: "Midnight Neon", description: "Dark performance cockpit · cyan→lime glow", scheme: "dark", swatches: ["#070b14", "#0c1424", "#22d3ee", "#a3e635"], file: "popup-midnight.png" },
    { id: "b", letter: "B", name: "Paper & Ink", description: "Editorial light · serif masthead · vermilion ink", scheme: "light", swatches: ["#f4eee3", "#201b15", "#b23a26", "#d8cebf"], file: "popup-paper.png" },
    { id: "c", letter: "C", name: "Soft Lavender", description: "Pastel bento · violet→pink accents · rounded", scheme: "light", swatches: ["#f3efff", "#7c5cff", "#ec4899", "#e2fbf1"], file: "popup-lavender.png" },
    { id: "d", letter: "D", name: "Phosphor Terminal", description: "Green-on-black monospace HUD · amber accents", scheme: "dark", swatches: ["#050a06", "#4ade80", "#fbbf24", "#1c4628"], file: "popup-terminal.png" },
    { id: "e", letter: "E", name: "Glass Aurora", description: "Frosted glass cards · aurora gradient", scheme: "dark", swatches: ["#080c22", "#7dd3fc", "#c084fc", "#f0abfc"], file: "popup-glass.png" },
    { id: "f", letter: "F", name: "Terracotta Retro", description: "Warm neo-retro · chunky outlines · offset shadows", scheme: "light", swatches: ["#f6ead8", "#f4c95d", "#e86a33", "#0f766e"], file: "popup-terracotta.png" },
    { id: "g", letter: "G", name: "Swiss Monochrome", description: "Helvetica grid · flat square controls · signal red", scheme: "light", swatches: ["#fafafa", "#0a0a0a", "#e11d2e", "#d4d4d4"], file: "popup-swiss.png" },
    { id: "h", letter: "H", name: "Deep Ocean", description: "Teal dashboard · aqua KPIs · sand accent", scheme: "dark", swatches: ["#06222b", "#2dd4bf", "#fcd34d", "#0a2a32"], file: "popup-ocean.png" },
    { id: "i", letter: "I", name: "Color-Block Pop", description: "Playful outlined tiles · bright color blocks", scheme: "light", swatches: ["#fffdf7", "#4cc9f0", "#ff8787", "#ffd23f", "#2ec4b6"], file: "popup-colorblock.png" },
    { id: "j", letter: "J", name: "Studio Pro", description: "Compact dark desktop panel · blue accent", scheme: "dark", swatches: ["#18181b", "#202024", "#3b82f6", "#4ade80"], file: "popup-studio.png" },
  ];
  const ASSET_BASE = "assets/";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function hexToRgb(hex) {
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || "").trim());
    if (!match) return "34, 211, 238";
    let value = match[1];
    if (value.length === 3) value = value.split("").map((c) => c + c).join("");
    const n = parseInt(value, 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }

  /* ---- Header: scrolled state + mobile navigation ------------------------ */
  function initHeader() {
    const header = $(".site-header");
    if (header) {
      const update = () => header.classList.toggle("scrolled", window.scrollY > 8);
      update();
      window.addEventListener("scroll", update, { passive: true });
    }

    const toggle = $(".nav-toggle");
    const links = $("#nav-links");
    if (!toggle || !links) return;
    const setOpen = (open) => {
      links.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    };
    toggle.addEventListener("click", (event) => {
      event.stopPropagation();
      setOpen(!links.classList.contains("open"));
    });
    links.addEventListener("click", (event) => {
      if (event.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && links.classList.contains("open")) {
        setOpen(false);
        toggle.focus();
      }
    });
    document.addEventListener("click", (event) => {
      if (!links.classList.contains("open")) return;
      if (event.target.closest("#nav-links, .nav-toggle")) return;
      setOpen(false);
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 960) setOpen(false);
    });
  }

  /* ---- Scroll reveal ----------------------------------------------------- */
  function initReveal() {
    const items = $$(".reveal");
    if (!items.length) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || typeof IntersectionObserver !== "function") {
      items.forEach((item) => item.classList.add("in"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08, rootMargin: "0px 0px -36px 0px" });
    items.forEach((item) => {
      const rect = item.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.92) item.classList.add("in");
      else observer.observe(item);
    });
  }

  /* ---- Theme workbench --------------------------------------------------- */
  function initThemeWorkbench() {
    const list = $("#theme-list");
    const stage = $("#theme-stage");
    const shot = $("#theme-shot");
    if (!list || !stage || !shot) return;

    const els = {
      name: $("#theme-name"),
      desc: $("#theme-desc"),
      letter: $("#theme-letter"),
      swatches: $("#theme-swatches"),
      scheme: $("#theme-scheme"),
      caption: $("#theme-caption"),
      count: $("#theme-count"),
      prev: $("#theme-prev"),
      next: $("#theme-next"),
    };

    let current = 0;
    let want = 0;
    const loaded = new Map();
    const buttons = [];

    const imageUrl = (theme) => ASSET_BASE + theme.file;
    const pad = (n) => String(n).padStart(2, "0");

    function preload(index) {
      const theme = THEMES[index];
      if (!theme || loaded.has(theme.id)) return;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        loaded.set(theme.id, true);
        if (want === index && shot.dataset.pending === theme.id) applyImage(theme);
      };
      img.src = imageUrl(theme);
    }

    function applyImage(theme) {
      shot.dataset.pending = "";
      shot.classList.remove("is-loading");
      shot.src = imageUrl(theme);
      shot.alt = `Video Upscaler popup using the ${theme.name} interface theme`;
      shot.dataset.theme = theme.id;
    }

    function render(index, { focusList } = {}) {
      current = (index + THEMES.length) % THEMES.length;
      const theme = THEMES[current];
      want = current;

      buttons.forEach((button, i) => button.setAttribute("aria-pressed", i === current ? "true" : "false"));
      if (focusList && buttons[current]) buttons[current].focus({ preventScroll: true });

      els.letter.textContent = theme.letter;
      els.name.textContent = theme.name;
      els.desc.textContent = theme.description;
      els.scheme.textContent = theme.scheme;
      els.count.textContent = `${pad(current + 1)} / ${pad(THEMES.length)}`;
      if (els.caption) els.caption.textContent = `${theme.name} · live popup preview`;

      els.swatches.replaceChildren();
      for (const color of theme.swatches) {
        const chip = document.createElement("i");
        chip.style.background = color;
        chip.title = color;
        els.swatches.appendChild(chip);
      }

      stage.style.setProperty("--glow-a", hexToRgb(theme.swatches[2] || theme.swatches[0]));
      stage.style.setProperty("--glow-b", hexToRgb(theme.swatches[3] || theme.swatches[1] || theme.swatches[0]));

      if (loaded.has(theme.id)) {
        applyImage(theme);
      } else {
        shot.dataset.pending = theme.id;
        shot.classList.add("is-loading");
        preload(current);
      }
    }

    THEMES.forEach((theme, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "theme-btn";
      button.dataset.theme = theme.id;
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-label", `${theme.letter} — ${theme.name}: ${theme.description}`);
      button.title = theme.description;

      const letter = document.createElement("span");
      letter.className = "tb-letter";
      letter.textContent = theme.letter;
      letter.setAttribute("aria-hidden", "true");

      const info = document.createElement("span");
      info.className = "tb-info";
      const name = document.createElement("span");
      name.className = "tb-name";
      name.textContent = theme.name;
      const swatches = document.createElement("span");
      swatches.className = "tb-swatches";
      swatches.setAttribute("aria-hidden", "true");
      for (const color of theme.swatches) {
        const dot = document.createElement("i");
        dot.style.background = color;
        swatches.appendChild(dot);
      }
      info.append(name, swatches);
      button.append(letter, info);

      button.addEventListener("click", () => render(index));
      list.appendChild(button);
      buttons.push(button);
    });

    list.addEventListener("keydown", (event) => {
      const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      let next = current;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = current + 1;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = current - 1;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = THEMES.length - 1;
      render(next, { focusList: true });
    });

    if (els.prev) els.prev.addEventListener("click", () => render(current - 1));
    if (els.next) els.next.addEventListener("click", () => render(current + 1));

    render(0);

    // Warm the remaining screenshots after the initial page load so switching is instant.
    const warm = () => THEMES.forEach((_, i) => preload(i));
    if ("requestIdleCallback" in window) window.requestIdleCallback(warm, { timeout: 2500 });
    else window.setTimeout(warm, 1200);
  }

  /* ---- Copy-to-clipboard buttons ---------------------------------------- */
  function initCopyButtons() {
    const buttons = $$(".copy-btn[data-copy]");
    if (!buttons.length) return;

    const copyText = async (text) => {
      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch (_) { /* fall through to legacy path */ }
      }
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      area.style.pointerEvents = "none";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (_) { ok = false; }
      area.remove();
      return ok;
    };

    for (const button of buttons) {
      const initial = button.textContent;
      let timer = 0;
      button.addEventListener("click", async () => {
        const text = button.getAttribute("data-copy") || "";
        const ok = await copyText(text);
        window.clearTimeout(timer);
        button.textContent = ok ? "Copied" : "Select & copy";
        button.classList.toggle("copied", ok);
        timer = window.setTimeout(() => {
          button.textContent = initial;
          button.classList.remove("copied");
        }, 1700);
        if (!ok) {
          const code = button.closest(".code-line")?.querySelector("code");
          if (code && window.getSelection) {
            const range = document.createRange();
            range.selectNodeContents(code);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
          }
        }
      });
    }
  }

  /* ---- FAQ: close other entries when one opens (optional tidy accordion) - */
  function initFaq() {
    const entries = $$(".faq details");
    for (const entry of entries) {
      entry.addEventListener("toggle", () => {
        if (!entry.open) return;
        for (const other of entries) {
          if (other !== entry && other.open) other.open = false;
        }
      });
    }
  }

  /* ---- Footer year ------------------------------------------------------- */
  function initYear() {
    const el = $("#year");
    if (el) el.textContent = String(new Date().getFullYear());
  }

  function init() {
    initHeader();
    initReveal();
    initThemeWorkbench();
    initCopyButtons();
    initFaq();
    initYear();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
