// The hero demo: a ShortKey typed key by key on a drawing of the ShortKeys
// keyboard, the bar showing what it will become, then space expanding it
// into a full piece of writing. Bar behaviour follows the app: openers at
// the start of a sentence, suggestions while typing, the ShortKey's preview
// once a trigger matches.
(function () {
  "use strict";

  const SCENES = [
    {
      head: ["Cancel", "New Message", "Send"],
      meta: [["To:", "Alex Morgan"], ["Subject:", "Your application"]],
      type: "Hi Alex\n\n",
      trigger: ".decline",
      expansion:
        "Thank you for applying for the Product Designer role, and for the care you put into your portfolio.\n\n" +
        "We had a very strong field of candidates, and after careful thought we’ve decided not to invite you to interview this time.\n\n" +
        "I know that isn’t the news you hoped for. Your case study on onboarding stood out, and we’d be glad to hear from you when a role that suits your experience comes up.\n\n" +
        "With best wishes,\nJordan Reid\nHead of Design",
    },
    {
      head: ["Documents", "", "Done"],
      meta: [["title", "Cover letter"]],
      type: "Dear Ms Patel\n\n",
      trigger: ".cover",
      expansion:
        "I’m writing to apply for the Marketing Manager role at Northfield Studio.\n\n" +
        "For the past five years I’ve run campaigns for small, independent brands. Most recently I grew a weekly newsletter from 2,000 to 40,000 readers and doubled online sales in a year, with no paid advertising.\n\n" +
        "I’d bring the same mix of careful planning and quick testing to your team, and I’d welcome the chance to talk about how.\n\n" +
        "Yours sincerely,\nSam Taylor",
    },
    {
      head: ["Cancel", "Edit product", "Save"],
      meta: [["Product:", "Coastal candle, 200 g"], ["title", "Description"]],
      type: "",
      trigger: ".marketing",
      expansion:
        "Poured by hand in small batches, our Coastal candle smells like a cold, bright morning by the sea: sea salt, driftwood and a little wild mint.\n\n" +
        "• About 40 hours of clean, even burn\n" +
        "• Natural soy wax and a cotton wick\n" +
        "• Plastic-free, gift-ready packaging\n\n" +
        "Order by 2pm and it ships the same day.",
    },
  ];

  // A subscriber's three favourites, shown between words as in the app.
  const FAVOURITES = SCENES.map((scene) => ({ trigger: scene.trigger, expansion: scene.expansion }));
  const COMPLETIONS = {
    h: ["how", "have"], hi: ["his", "him"], a: ["and", "are"], al: ["all", "also"], ale: ["alert", "alex"],
    d: ["do", "did"], de: ["dear", "deal"], dea: ["dear", "deal"],
    m: ["my", "me"], p: ["please", "put"], pa: ["part", "past"], pat: ["path", "patch"], pate: ["patent", "patel"],
  };

  const ROWS = [
    ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
    ["~", "a", "s", "d", "f", "g", "h", "j", "k", "l", "~"],
    ["shift", "z", "x", "c", "v", "b", "n", "m", "delete"],
    ["123", ".", "space", "return"],
  ];

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  ready(function () {
    const root = document.querySelector(".demo");
    if (!root) return;
    const $ = (sel) => root.querySelector(sel);
    const head = $("[data-head]");
    const meta = $("[data-meta]");
    const body = $("[data-body]");
    const textEl = $("[data-text]");
    const keyboard = $("[data-keyboard]");
    const bar = $("[data-bar]");
    const rows = $("[data-rows]");
    const steps = root.querySelectorAll("[data-step]");
    const stepCode = root.querySelector('[data-step="1"] code');
    const keys = {};
    let shift = true;

    // Fit the phone to the space it has: it is drawn at 340 px wide.
    const phone = $(".phone");
    function fit() {
      // Fit the width it has, and keep the whole phone on screen (690 px tall).
      const scale = Math.max(0.6, Math.min(1, root.clientWidth / 340, (window.innerHeight - 140) / 690));
      phone.style.setProperty("--phone-scale", scale.toFixed(3));
    }
    fit();
    window.addEventListener("resize", fit);

    // Draw the keyboard.
    ROWS.forEach((row) => {
      const r = document.createElement("div");
      r.className = "row";
      row.forEach((name) => {
        const k = document.createElement("span");
        if (name === "~") { k.className = "spacer-half"; r.appendChild(k); return; }
        k.className = "k";
        if (name === "shift" || name === "delete") { k.classList.add("fn", "wide"); k.textContent = name === "shift" ? "⇧" : "⌫"; }
        else if (name === "123") { k.classList.add("fn", "wide"); k.textContent = "123"; }
        else if (name === "space") { k.classList.add("space"); k.textContent = "space"; }
        else if (name === "return") { k.classList.add("fn", "ret"); k.textContent = "return"; }
        else k.textContent = name;
        keys[name] = k;
        r.appendChild(k);
      });
      rows.appendChild(r);
    });

    function setShift(on) {
      shift = on;
      "qwertyuiopasdfghjklzxcvbnm".split("").forEach((c) => { keys[c].textContent = on ? c.toUpperCase() : c; });
      keys.shift.textContent = on ? "⬆︎" : "⇧";
    }

    function setStep(n) {
      steps.forEach((s) => s.classList.toggle("on", Number(s.dataset.step) === n));
    }

    function setScreen(scene) {
      head.innerHTML = "";
      scene.head.forEach((label, i) => {
        const el = document.createElement(i === 1 ? "strong" : "span");
        el.textContent = label;
        head.appendChild(el);
      });
      meta.innerHTML = "";
      scene.meta.forEach(([label, value]) => {
        const p = document.createElement("p");
        if (label === "title") { p.className = "title"; p.textContent = value; }
        else { p.textContent = label + " "; const b = document.createElement("b"); b.textContent = value; p.appendChild(b); }
        meta.appendChild(p);
      });
      if (stepCode) stepCode.textContent = scene.trigger;
    }

    // The bar, drawn as KeyboardView draws it: three slots with thin
    // dividers, or three favourite chips. A ShortKey shows its text with the
    // trigger underneath in small monospace.
    function slot(title, subtitle, chip) {
      const el = document.createElement("span");
      el.className = chip ? "chip" : "slot";
      const t = document.createElement("span");
      t.className = subtitle ? "title short" : "title";
      t.textContent = title;
      el.appendChild(t);
      if (subtitle) {
        const sub = document.createElement("span");
        sub.className = "sub";
        sub.textContent = subtitle;
        el.appendChild(sub);
      }
      return el;
    }

    function preview(text) {
      return text.replace(/\s+/g, " ");
    }

    function showBar(items) {
      bar.innerHTML = "";
      bar.classList.toggle("chips", items === "favourites");
      if (items === "favourites") {
        FAVOURITES.forEach((f) => bar.appendChild(slot(preview(f.expansion), f.trigger, true)));
        return;
      }
      for (let i = 0; i < 3; i++) {
        const item = items[i];
        if (!item) { bar.appendChild(slot("")); continue; }
        bar.appendChild(typeof item === "string" ? slot(item) : slot(preview(item.expansion), item.trigger));
      }
    }

    function matchCase(word, suggestion) {
      return word[0] === word[0].toUpperCase() ? suggestion[0].toUpperCase() + suggestion.slice(1) : suggestion;
    }

    function refreshBar(text, scene) {
      const word = (text.match(/(\S*)$/) || ["", ""])[1];
      if (word === "") {
        showBar("favourites");
      } else if (word.startsWith(".") && word.toLowerCase() === scene.trigger) {
        showBar([scene, "\u201C" + word + "\u201D"]);
      } else {
        const lower = word.toLowerCase();
        const more = (COMPLETIONS[lower] || []).filter((w) => w !== lower).map((w) => matchCase(word, w));
        showBar(["\u201C" + word + "\u201D"].concat(more).slice(0, 3));
      }
    }

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    async function press(name) {
      const k = keys[name];
      k.classList.add("down");
      let pop;
      if (name.length === 1) {
        pop = document.createElement("span");
        pop.className = "pop";
        pop.textContent = k.textContent;
        k.appendChild(pop);
      }
      await sleep(90);
      k.classList.remove("down");
      if (pop) pop.remove();
    }

    let typed = "";
    function render(expanded) {
      textEl.textContent = typed;
      if (expanded) textEl.appendChild(expanded);
      body.scrollTop = body.scrollHeight;
    }

    async function typeText(text, scene) {
      for (const ch of text) {
        if (ch !== ch.toLowerCase() && !shift) { await press("shift"); setShift(true); await sleep(120); }
        const name = ch === " " ? "space" : ch === "\n" ? "return" : ch.toLowerCase();
        await press(name);
        typed += shift && ch !== " " && ch !== "\n" ? ch.toUpperCase() : ch;
        if (ch === "\n") setShift(true);
        else if (ch !== " ") setShift(false);
        render();
        refreshBar(typed, scene);
        await sleep(ch === "\n" ? 260 : 100 + Math.random() * 90);
      }
    }

    async function playScene(scene) {
      typed = "";
      setScreen(scene);
      render();
      setShift(true);
      refreshBar("", scene);
      keyboard.classList.remove("away");
      setStep(0);
      await sleep(900);

      setStep(1);
      await typeText(scene.type + scene.trigger, scene);
      await sleep(1100);

      // Space: the trigger becomes the text.
      setStep(2);
      await press("space");
      typed = typed.slice(0, typed.length - scene.trigger.length);
      const span = document.createElement("span");
      span.className = "expanded";
      span.textContent = scene.expansion;
      render(span);
      setStep(3);
      refreshBar(typed + scene.expansion + " ", scene);
      setTimeout(() => span.classList.add("settled"), 60);
      await sleep(900);

      // Put the keyboard away to show the whole piece.
      keyboard.classList.add("away");
      body.scrollTop = 0;
      await sleep(4200);
    }

    function still(scene) {
      setScreen(scene);
      typed = scene.type;
      const span = document.createElement("span");
      span.textContent = scene.expansion;
      render(span);
      body.scrollTop = 0;
      showBar("favourites");
      keyboard.classList.add("away");
      setStep(3);
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      still(SCENES[0]);
      return;
    }

    (async function loop() {
      for (;;) {
        for (const scene of SCENES) await playScene(scene);
      }
    })();
  });
})();
