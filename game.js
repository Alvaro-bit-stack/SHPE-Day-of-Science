(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const elDialogueText = $("dialogueText");
  const elSpeaker = $("speakerName");
  const elCodeInput = $("codeInput");
  const elBtnRun = $("btnRun");
  const elStdout = $("stdoutPre");
  const elError = $("errorLine");
  const elHero = $("hero");
  const elVillager = $("villager");
  const elBallScene = $("ballScene");
  const elBallRed = $("ballRed");
  const elBallGreen = $("ballGreen");
  const elHintLead = $("hintLead");
  const elHintSteps = $("hintSteps");
  const elHintExample = $("hintExample");
  const elHintExampleLabel = $("hintExampleLabel");
  const elBtnFillExample = $("btnFillExample");
  const elBtnContinue = $("btnContinue");
  const elWorkPanel = $("workPanel");
  const elSceneBlock = $("sceneBlock");
  const elChapterPill = $("chapterPill");
  const elHelpDrawer = $("helpDrawer");
  const elNarrativeCard = $("narrativeCard");
  const elWinLine = $("winLine");

  const heroCanvas = /** @type {HTMLCanvasElement} */ ($("heroCanvas"));
  const villagerCanvas = /** @type {HTMLCanvasElement} */ ($("villagerCanvas"));

  const PHRASES = [
    "BREAD_AND_MAPLE",
    "SUNSET_OVER_GLEN",
    "THE_ROAD_IS_LONG",
  ];

  const PHASE = {
    OPENING: "opening",
    C1_CODE: "c1_code",
    C1_AFTER: "c1_after",
    C2_ARRIVAL: "c2_arrival",
    C2_CODE: "c2_code",
    ENDING: "ending",
  };

  const SPRITE_PRINCE = [
    "....................",
    "....................",
    "........tttt........",
    ".......ttTTtt.......",
    "......ttsssstt......",
    "......tseeeeest.....",
    ".....ttsssssstt.....",
    "....ssssssssssss....",
    "...ssssssssssssss...",
    "...wwbbBBBBbbwwww...",
    "...wwbbBBBBbbwwww...",
    "...wwwwwwwwwwwwww...",
    "...wwssssssssww.....",
    "...wwssssssssww.....",
    "...dddddddddddddd...",
    "....dd........dd....",
    "....dd........dd....",
    "....dd........dd....",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
  ];

  const SPRITE_VILLAGER = [
    "....................",
    "....................",
    ".......uuuuuu.......",
    "......ssssssss......",
    ".....ssssssssss.....",
    "....sseeeeeeeess....",
    "...suuuuuuuuuuuus...",
    "...ssssssssssssss...",
    "...snnNNNNNNnnns....",
    "...snnnnnnnnnnns....",
    "...ssssssssssssss...",
    "..rrrrrrrrrrrrrrrr..",
    "..rwwwwwwwwwwwwwwr..",
    "..rwwWWWWWWWWwwwwr..",
    "..rrrrrrrrrrrrrrrr..",
    "....rrrrrrrrrrrr....",
    ".....rr......rr.....",
    ".....rr......rr.....",
    ".....rr......rr.....",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
    "....................",
  ];

  const PALETTE_PRINCE = {
    ".": null,
    t: "#d64b4b",
    T: "#8f2e2e",
    s: "#e8b896",
    S: "#c98b5c",
    e: "#fdf8f2",
    E: "#2a1810",
    w: "#f5f2ea",
    b: "#3d78d8",
    B: "#214a96",
    d: "#3d3028",
  };

  const PALETTE_VILLAGER = {
    ".": null,
    u: "#3d2817",
    s: "#d4a574",
    e: "#1a120c",
    n: "#c4956e",
    N: "#7a4d32",
    r: "#5c3a1e",
    R: "#3d240f",
    w: "#e8e4dc",
    W: "#9a958c",
  };

  /** @type {any} */
  let pyodide = null;

  const state = {
    phase: PHASE.OPENING,
    step: 0,
    phrase: "",
    leftHand: /** @type {"red" | "green"} */ ("red"),
    pyReady: false,
    fillTemplate: "",
    loadFailed: false,
  };

  function rnd(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function drawSprite(canvas, rows, palette) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const scale = 4;
    const h = rows.length;
    const w = rows[0].length;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#e8e6e1";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < w; x++) {
        const key = row[x];
        const color = palette[key];
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(x * scale, y * scale, scale, scale);
        }
      }
    }
  }

  function paintActors() {
    drawSprite(heroCanvas, SPRITE_PRINCE, PALETTE_PRINCE);
    drawSprite(villagerCanvas, SPRITE_VILLAGER, PALETTE_VILLAGER);
  }

  function setTalk(hero, villager) {
    elHero.classList.toggle("talk", !!hero);
    elVillager.classList.toggle("talk", !!villager);
  }

  function setWorkOpen(open) {
    elWorkPanel.classList.toggle("is-open", open);
    elWorkPanel.setAttribute("aria-hidden", open ? "false" : "true");
  }

  function setBallScene(open) {
    if (open) {
      elBallScene.removeAttribute("hidden");
      requestAnimationFrame(() => elBallScene.classList.add("is-visible"));
    } else {
      elBallScene.classList.remove("is-visible");
      setTimeout(() => {
        if (state.phase !== PHASE.C2_ARRIVAL && state.phase !== PHASE.C2_CODE) {
          elBallScene.setAttribute("hidden", "");
        }
      }, 400);
    }
  }

  function pulseScene() {
    elSceneBlock.classList.remove("is-beat");
    void elSceneBlock.offsetWidth;
    elSceneBlock.classList.add("is-beat");
    setTimeout(() => elSceneBlock.classList.remove("is-beat"), 700);
  }

  function setChapterPill(text) {
    elChapterPill.classList.add("is-updating");
    setTimeout(() => {
      elChapterPill.textContent = text;
      elChapterPill.classList.remove("is-updating");
    }, 180);
  }

  function flashNarrative() {
    elNarrativeCard.classList.add("is-fading");
    setTimeout(() => elNarrativeCard.classList.remove("is-fading"), 320);
  }

  function typeLine(text, onDone) {
    elBtnContinue.hidden = true;
    elDialogueText.textContent = "";
    let i = 0;
    const tick = () => {
      if (i <= text.length) {
        elDialogueText.textContent = text.slice(0, i);
        i += 1;
        window.requestAnimationFrame(() => setTimeout(tick, 14));
      } else if (onDone) onDone();
    };
    tick();
  }

  function showContinue(playAgain) {
    elBtnContinue.hidden = false;
    elBtnContinue.textContent = playAgain ? "Play again" : "Continue";
  }

  function looksUnsafe(code) {
    const bad = [
      "import os",
      "import subprocess",
      "__import__",
      "subprocess",
      "open(",
      "fileinput",
      "compile(",
      "exec(",
      "eval(",
      "exit(",
      "quit(",
    ];
    const lower = code.toLowerCase();
    return bad.some((b) => lower.includes(b.toLowerCase()));
  }

  async function ensurePyodide() {
    if (pyodide) return pyodide;
    // @ts-ignore
    pyodide = await loadPyodide({ indexURL: "https://cdn.jsdelivr.net/pyodide/v0.24.1/full/" });
    return pyodide;
  }

  function pyInjectAssignments(extraGlobals) {
    const g = extraGlobals || {};
    return Object.entries(g)
      .map(([k, v]) => `_ns[${JSON.stringify(k)}] = ${JSON.stringify(v)}`)
      .join("\n");
  }

  async function runUserPython(userCode, extraGlobals) {
    const py = await ensurePyodide();
    const escaped = JSON.stringify(userCode + "\n");
    const inject = pyInjectAssignments(extraGlobals);
    const script = `
import sys
from io import StringIO
_user = ${escaped}
_stdout = StringIO()
_old = sys.stdout
sys.stdout = _stdout
_ns = {"__name__": "__main__"}
${inject ? inject + "\n" : ""}
try:
    code = compile(_user, "<your_code>", "exec")
    exec(code, _ns)
finally:
    sys.stdout = _old
_stdout.getvalue()
`;
    const out = await py.runPythonAsync(script);
    return String(out);
  }

  function setHintsQuest0() {
    const p = state.phrase;
    elHintLead.textContent =
      "Bo needs one printed line: the password he said. Copy capitals exactly.";
    elHintSteps.innerHTML = "";
    [
      "Use print(\"text\") with the password inside the quotes.",
      "Run your code and check the Printed line.",
    ].forEach((t) => {
      const li = document.createElement("li");
      li.textContent = t;
      elHintSteps.appendChild(li);
    });
    elHintExampleLabel.textContent = "Example";
    elHintExample.textContent =
      `print("MYSTERY_WORD")\n\n# Bo's password this time:\n# ${p}`;
    state.fillTemplate = `print("${p}")`;
  }

  function setHintsQuest1() {
    const lh = state.leftHand;
    elHintLead.textContent =
      "Variable left_hand is \"red\" or \"green\". Print the matching word.";
    elHintSteps.innerHTML = "";
    [
      "Use if and else.",
      "Compare with left_hand == \"red\" (two equals signs).",
    ].forEach((t) => {
      const li = document.createElement("li");
      li.textContent = t;
      elHintSteps.appendChild(li);
    });
    elHintExampleLabel.textContent = "Example for this run";
    const linePrint = lh === "red" ? 'print("red")' : 'print("green")';
    elHintExample.textContent =
      `if left_hand == "red":\n    print("red")\nelse:\n    print("green")\n\n# This run: ${linePrint}`;
    state.fillTemplate =
      `left_hand = "${lh}"\n\n` +
      `if left_hand == "red":\n` +
      `    print("red")\n` +
      `else:\n` +
      `    print("green")`;
  }

  function resetWorkUI() {
    elHelpDrawer.open = false;
    elCodeInput.value = "";
    elError.textContent = "";
    elStdout.textContent = "";
    elWinLine.hidden = true;
    elWinLine.textContent = "";
  }

  function prepareQuest0() {
    state.step = 0;
    state.phrase = rnd(PHRASES);
    elBtnFillExample.disabled = false;
    setHintsQuest0();
    elBallScene.classList.remove("is-visible");
    elBallScene.setAttribute("hidden", "");
  }

  function enterCh1Code() {
    state.phase = PHASE.C1_CODE;
    resetWorkUI();
    elCodeInput.placeholder = `print("${state.phrase}")`;
    elCodeInput.disabled = false;
    elBtnRun.disabled = !state.pyReady;
    setWorkOpen(true);
    elSpeaker.textContent = "Bo";
    setTalk(false, true);
    typeLine(
      `I'm Bo. I only listen to Python. Make your program print this exact password: ${state.phrase}`,
      () => setTalk(true, true)
    );
  }

  function prepareQuest1() {
    state.step = 1;
    state.leftHand = Math.random() < 0.5 ? "red" : "green";
    setHintsQuest1();
    const isRed = state.leftHand === "red";
    elBallRed.classList.toggle("selected", isRed);
    elBallRed.classList.toggle("muted", !isRed);
    elBallGreen.classList.toggle("selected", !isRed);
    elBallGreen.classList.toggle("muted", isRed);
  }

  function enterCh2Arrival() {
    state.phase = PHASE.C2_ARRIVAL;
    elSceneBlock.classList.add("is-dimming");
    pulseScene();
    setChapterPill("Chapter 2 · Two orbs");
    setBallScene(true);
    elSpeaker.textContent = "Story";
    setTalk(false, false);
    typeLine(
      "Past the gate, a villager in a long robe catches your eye. She nods toward her friend — look at the left hand, and remember which color sits there.",
      () => showContinue(false)
    );
  }

  function enterCh2Code() {
    state.phase = PHASE.C2_CODE;
    resetWorkUI();
    elSceneBlock.classList.remove("is-dimming");
    elCodeInput.placeholder = "if / else";
    elCodeInput.disabled = false;
    elBtnRun.disabled = !state.pyReady;
    setWorkOpen(true);
    elSpeaker.textContent = "Mira";
    setTalk(false, true);
    typeLine(
      `I'm Mira. If the left hand holds red, print red. Otherwise print green. ` +
        `You already have left_hand = "${state.leftHand}" in Python — use it.`,
      () => setTalk(true, true)
    );
  }

  function showEnding() {
    state.phase = PHASE.ENDING;
    setWorkOpen(false);
    setBallScene(false);
    setChapterPill("The end");
    elSpeaker.textContent = "Story";
    setTalk(false, false);
    elWinLine.textContent = "You crossed the gate and read the orbs. Well done.";
    elWinLine.hidden = false;
    typeLine(
      "The village feels a little less strange. When you are ready, you can begin the road again from the start.",
      () => showContinue(true)
    );
    elHintLead.textContent = "";
    elHintSteps.innerHTML = "";
    elHintExampleLabel.textContent = "";
    elHintExample.textContent = "";
    state.fillTemplate = "";
    elBtnFillExample.disabled = true;
  }

  function advanceStory() {
    if (state.loadFailed) {
      location.reload();
      return;
    }
    if (state.phase === PHASE.ENDING) {
      location.reload();
      return;
    }
    flashNarrative();
    if (state.phase === PHASE.OPENING) {
      enterCh1Code();
      return;
    }
    if (state.phase === PHASE.C1_AFTER) {
      prepareQuest1();
      setTimeout(enterCh2Arrival, 280);
      return;
    }
    if (state.phase === PHASE.C2_ARRIVAL) {
      enterCh2Code();
    }
  }

  async function onRun() {
    elError.textContent = "";
    const code = elCodeInput.value;
    if (!code.trim()) {
      elError.textContent = "Add some code, then run.";
      return;
    }
    if (looksUnsafe(code)) {
      elError.textContent = "Keep it simple — no tricky imports.";
      return;
    }

    elBtnRun.disabled = true;
    try {
      let out;
      if (state.step === 0) {
        out = await runUserPython(code, {});
      } else {
        out = await runUserPython(code, { left_hand: state.leftHand });
      }
      const trimmed = out.replace(/\r\n/g, "\n").trimEnd();
      elStdout.textContent = trimmed.length ? trimmed : "(nothing)";

      if (state.step === 0) {
        const lines = trimmed
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        const ok = lines.length === 1 && lines[0] === state.phrase;
        if (ok) {
          state.phase = PHASE.C1_AFTER;
          elBtnRun.disabled = true;
          setWorkOpen(false);
          elHelpDrawer.open = false;
          setTimeout(() => {
            elSpeaker.textContent = "Story";
            setTalk(false, false);
            typeLine(
              "The gate drags open. Cool air slips past you as you step off the road and into the lane.",
              () => showContinue(false)
            );
          }, 420);
        } else {
          elError.textContent = `One line only, exactly: ${state.phrase}`;
        }
      } else {
        const expected = state.leftHand;
        const got = trimmed
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        const ok = got.length === 1 && got[0].toLowerCase() === expected;
        if (ok) {
          state.phase = PHASE.ENDING;
          elBtnRun.disabled = true;
          setWorkOpen(false);
          elHelpDrawer.open = false;
          setTimeout(showEnding, 420);
        } else {
          elError.textContent = `Print one word: ${expected}`;
        }
      }
    } catch (e) {
      const msg = e && e.message ? e.message : String(e);
      elError.textContent = msg;
      elStdout.textContent = "";
    } finally {
      if (
        state.pyReady &&
        (state.phase === PHASE.C1_CODE || state.phase === PHASE.C2_CODE)
      ) {
        elBtnRun.disabled = false;
      }
    }
  }

  async function boot() {
    paintActors();
    elChapterPill.textContent = "Chapter 1 · The gate";
    state.phase = PHASE.OPENING;
    prepareQuest0();
    setWorkOpen(false);
    elSpeaker.textContent = "Story";
    setTalk(false, false);
    typeLine(
      "You are a prince, far from home. The path ends at a wooden gate — and someone is already watching you.",
      () => showContinue(false)
    );

    try {
      await ensurePyodide();
      state.pyReady = true;
      if (state.phase === PHASE.C1_CODE || state.phase === PHASE.C2_CODE) {
        elBtnRun.disabled = false;
      }
    } catch (e) {
      state.loadFailed = true;
      elSpeaker.textContent = "Note";
      elDialogueText.textContent =
        "Python could not load (needs internet). Tap below to try again." +
        (e && e.message ? " " + e.message : "");
      elBtnContinue.hidden = false;
      elBtnContinue.textContent = "Try again";
      elBtnRun.disabled = true;
    }
  }

  $("btnRestart").addEventListener("click", () => location.reload());
  elBtnContinue.addEventListener("click", () => advanceStory());
  elBtnRun.addEventListener("click", () => onRun());
  elCodeInput.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      if (!elBtnRun.disabled) onRun();
    }
  });
  elBtnFillExample.addEventListener("click", () => {
    if (!state.fillTemplate || state.phase === PHASE.ENDING) return;
    elCodeInput.value = state.fillTemplate;
    elCodeInput.focus();
    elError.textContent = "";
  });

  boot();
})();
