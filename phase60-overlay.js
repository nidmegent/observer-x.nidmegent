
/* ==========================================
   OBSERVER X
   PHASE 6.0 - MAP VETO OVERLAY
========================================== */

import { getApps, initializeApp } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import { getDatabase, ref, onValue } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

import { firebaseConfig, MATCH_ID } from
  "./firebase-config.js";


/* ==========================================
   FIREBASE
========================================== */

export const app =
  getApps()[0] || initializeApp(firebaseConfig);

export const db = getDatabase(app);

export const matchRef = ref(
  db,
  `matches/${MATCH_ID}`
);

export const vetoRef = ref(
  db,
  `matches/${MATCH_ID}/mapVeto`
);


/* ==========================================
   DEFAULT MAP POOL

   大会に合わせて管理画面から変更可能
========================================== */

export const DEFAULT_MAPS = [
  { name: "ASCENT", image: "" },
  { name: "BIND", image: "" },
  { name: "HAVEN", image: "" },
  { name: "SPLIT", image: "" },
  { name: "LOTUS", image: "" },
  { name: "SUNSET", image: "" },
  { name: "ABYSS", image: "" }
];


/* ==========================================
   SHARED FUNCTIONS
========================================== */

export function toArray(value) {

  if (!value || typeof value !== "object") {
    return [];
  }

  return Object.values(value).filter(Boolean);

}

export function safeUrl(value) {

  try {

    const url = new URL(String(value || ""));

    return url.protocol === "https:"
      ? url.href
      : "";

  } catch {

    return "";

  }

}

export function teamName(match, team) {

  if (team === "A") {
    return match.teamA?.name || "TEAM A";
  }

  if (team === "B") {
    return match.teamB?.name || "TEAM B";
  }

  return "TBD";

}

export function getState(raw = {}) {

  raw = raw || {};

  const pool = toArray(raw.pool);

  return {

    format: String(raw.format) === "1" ? 1 : 3,

    firstTeam: raw.firstTeam === "B" ? "B" : "A",

    mode: raw.mode === "manual"
      ? "manual"
      : "auto",

    started: raw.started === true,

    pool: pool.length === 7
      ? pool
      : DEFAULT_MAPS.map(map => ({ ...map })),

    history: toArray(raw.history),

    attacks: raw.attacks || {}

  };

}


/* ==========================================
   VETO RULES
========================================== */

export function getSteps(state) {

  const first = state.firstTeam;

  const second = first === "A" ? "B" : "A";

  const actions = state.format === 1

    ? ["BAN", "BAN", "BAN", "BAN", "BAN", "BAN"]

    : ["BAN", "BAN", "PICK", "PICK", "BAN", "BAN"];

  return actions.map((action, index) => ({

    action,

    team: index % 2 === 0
      ? first
      : second

  }));

}

export function getResult(state) {

  const bans = state.history.filter(
    item => item.action === "BAN"
  );

  const picks = state.history.filter(
    item => item.action === "PICK"
  );

  const available = state.pool.filter(map =>

    !state.history.some(
      item => item.map === map.name
    )

  );

  const maxBans = state.format === 1 ? 6 : 4;

  const maxPicks = state.format === 1 ? 0 : 2;

  const complete =

    state.history.length === 6 &&

    bans.length === maxBans &&

    picks.length === maxPicks &&

    available.length === 1;

  const selected = picks.map(item => ({

    map: item.map,

    team: item.team,

    type: "PICK"

  }));

  if (complete) {

    selected.push({

      map: available[0].name,

      team: null,

      type: state.format === 1
        ? "SELECTED"
        : "DECIDER"

    });

  }

  return {

    bans,
    picks,
    available,
    complete,
    selected

  };

}


/* ==========================================
   OVERLAY
========================================== */

const $ = id => document.getElementById(id);

let match = {};

let lastSignature = "";


/* ==========================================
   RESIZE STAGE
========================================== */

function resizeStage() {

  const stage = $("stage");

  if (!stage) return;

  const scale = Math.min(

    window.innerWidth / 1920,

    window.innerHeight / 1080

  );

  stage.style.transform =
    `translate(-50%, -50%) scale(${scale})`;

}


/* ==========================================
   ELEMENT HELPERS
========================================== */

function element(tag, className, text) {

  const node = document.createElement(tag);

  if (className) {
    node.className = className;
  }

  if (text !== undefined) {
    node.textContent = text;
  }

  return node;

}

function applyImage(node, map) {

  const url = safeUrl(map?.image);

  if (!url) return;

  const img = element("img", "p60-map-image");

  img.alt = "";

  img.onerror = () => img.remove();

  img.src = url;

  node.prepend(img);

}

function mapInfo(state, name) {

  return state.pool.find(
    map => map.name === name
  );

}


/* ==========================================
   BROADCAST THEME
========================================== */

function validColor(value, fallback) {

  return /^#[0-9a-f]{6}$/i.test(value || "")
    ? value
    : fallback;

}

function updateTheme() {

  const theme = match.broadcastTheme || {};

  const root = document.documentElement;

  root.style.setProperty(

    "--team-a",

    validColor(theme.teamA, "#35d3e3")

  );

  root.style.setProperty(

    "--team-b",

    validColor(theme.teamB, "#ff5369")

  );

  root.style.setProperty(

    "--p60-panel",

    validColor(theme.panel, "#080e18")

  );

}


/* ==========================================
   VETO CARD
========================================== */

function createVetoCard(item, state) {

  const card = element(
    "article",
    "p60-veto-card"
  );

  if (!item) {

    card.classList.add("p60-empty");

    card.append(

      element(
        "div",
        "p60-empty-label",
        "WAITING FOR VETO"
      )

    );

    return card;

  }

  card.dataset.team = item.team;

  const visual = element(
    "div",
    "p60-veto-visual"
  );

  applyImage(
    visual,
    mapInfo(state, item.map)
  );

  visual.append(

    element(
      "div",
      "p60-veto-shade"
    ),

    element(
      "div",
      "p60-veto-label",
      "VETO"
    )

  );

  const info = element(
    "div",
    "p60-veto-info"
  );

  const team = element(

    "div",

    "p60-veto-team",

    teamName(match, item.team)

  );

  const name = element(

    "div",

    "p60-veto-name",

    item.map

  );

  // マップ名の前に区切り線は追加しない

  info.append(team, name);

  card.append(visual, info);

  return card;

}


/* ==========================================
   PICK CARD
========================================== */

function createPickCard(item, index, state) {

  const card = element(
    "article",
    "p60-pick-card"
  );

  if (!item) {

    card.classList.add("p60-empty");

    card.append(

      element(
        "div",
        "p60-map-number",
        `MAP 0${index + 1}`
      ),

      element(
        "div",
        "p60-empty-label",
        "WAITING FOR MAP"
      )

    );

    return card;

  }

  card.dataset.team = item.team || "neutral";

  const visual = element(
    "div",
    "p60-pick-visual"
  );

  applyImage(

    visual,

    mapInfo(state, item.map)

  );

  visual.append(

    element(
      "div",
      "p60-pick-shade"
    ),

    element(
      "div",
      "p60-map-number",
      `MAP 0${index + 1}`
    ),

    element(
      "div",
      "p60-pick-map-name",
      item.map
    )

  );

  const info = element(
    "div",
    "p60-pick-info"
  );

  const pickText = item.type === "PICK"

    ? `PICK: ${teamName(match, item.team)}`

    : item.type === "DECIDER"

      ? "DECIDER"

      : "SELECTED MAP";

  const pick = element(

    "div",

    "p60-pick-owner",

    pickText

  );

  const attackTeam = state.attacks[item.map];

  const attack = element(

    "div",

    "p60-pick-attack",

    `ATTACK: ${teamName(match, attackTeam)}`

  );

  attack.dataset.team =
    attackTeam || "neutral";

  info.append(

    pick,

    element(
      "span",
      "p60-pick-divider",
      "｜"
    ),

    attack

  );

  card.append(visual, info);

  return card;

}


/* ==========================================
   RENDER OVERLAY
========================================== */

function render() {

  const state = getState(match.mapVeto);

  const result = getResult(state);

  const stage = $("stage");

  stage.dataset.format = state.format;

  updateTheme();

  $("p60Tournament").textContent =

    match.roundHistoryUI?.tournamentName ||

    match.tournamentName ||

    "NID CUSTOM";

  $("p60TeamA").textContent =
    teamName(match, "A");

  $("p60TeamB").textContent =
    teamName(match, "B");

  $("p60Format").textContent =
    `BEST OF ${state.format}`;

  const signature = JSON.stringify([

    state,

    teamName(match, "A"),

    teamName(match, "B")

  ]);

  if (signature === lastSignature) return;

  lastSignature = signature;

  const vetoList = $("p60VetoList");

  const pickList = $("p60PickList");

  vetoList.replaceChildren();

  pickList.replaceChildren();

  const vetoCount =
    state.format === 1 ? 6 : 4;

  for (let i = 0; i < vetoCount; i++) {

    vetoList.append(

      createVetoCard(
        result.bans[i],
        state
      )

    );

  }

  for (let i = 0; i < state.format; i++) {

    pickList.append(

      createPickCard(
        result.selected[i],
        i,
        state
      )

    );

  }

  const status = $("p60Status");

  status.dataset.team = "neutral";

  if (result.complete) {

    status.textContent = "VETO COMPLETE";

  } else if (!state.started) {

    status.textContent = "WAITING FOR MAP VETO";

  } else if (state.mode === "manual") {

    status.textContent = "MAP VETO IN PROGRESS";

  } else {

    const step =
      getSteps(state)[state.history.length];

    status.textContent = step

      ? `${teamName(match, step.team)} — ${step.action === "BAN" ? "MAP VETO" : "MAP PICK"}`

      : "WAITING";

    status.dataset.team =
      step?.team || "neutral";

  }

}


/* ==========================================
   INITIALIZE OVERLAY ONLY
========================================== */

function initOverlay() {

  if (!document.body.classList.contains(
    "p60-overlay-page"
  )) return;

  resizeStage();

  window.addEventListener(
    "resize",
    resizeStage
  );

  render();

  onValue(matchRef, snapshot => {

    match = snapshot.val() || {};

    render();

  }, error => {

    console.error("Phase 6.0:", error);

    $("p60Status").textContent =
      "CONNECTION ERROR";

  });

}

if (document.readyState === "loading") {

  document.addEventListener(
    "DOMContentLoaded",
    initOverlay,
    { once: true }
  );

} else {

  initOverlay();

}

/* ==========================================
   PHASE 6.0.1 - CUSTOM BACKGROUND
========================================== */

function p601RenderBackground(data) {

  const settings = data?.mapVetoBackground || {};

  const url = safeUrl(settings.imageUrl);

  const rawDarkness = Number(
    settings.darkness ?? 45
  );

  const darkness = Number.isFinite(rawDarkness)

    ? Math.max(0, Math.min(100, rawDarkness)) / 100

    : 0.45;

  const root = document.documentElement;

  root.style.setProperty(

    "--p601-background-image",

    url
      ? `url(${JSON.stringify(url)})`
      : "none"

  );

  root.style.setProperty(

    "--p601-background-darkness",

    url ? darkness : 0

  );

}

if (
  document.body.classList.contains("p60-overlay-page")
) {

  onValue(matchRef, snapshot => {

    p601RenderBackground(snapshot.val() || {});

  });

}
