
/* ==========================================
   OBSERVER X
   PHASE 5.0 - AGENT PICK OVERLAY
========================================== */

import { getApps, initializeApp } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import { getDatabase, ref, onValue } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

import { firebaseConfig, MATCH_ID } from
  "./firebase-config.js";

const app = getApps()[0] ||
  initializeApp(firebaseConfig);

const db = getDatabase(app);

const matchRef = ref(
  db,
  `matches/${MATCH_ID}`
);

const $ = id => document.getElementById(id);

let match = {};

/* ==========================================
   STAGE SCALING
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
   TEAM COLORS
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
    "--p50-panel-color",
    validColor(theme.panel, "#080e18")
  );

}

/* ==========================================
   TEAM NAMES
========================================== */

function updateTeams() {

  $("p50TeamAName").textContent =
    match.teamA?.name || "TEAM A";

  $("p50TeamBName").textContent =
    match.teamB?.name || "TEAM B";

}

/* ==========================================
   CREATE PLAYER ROWS
========================================== */

function createRoster(containerId, teamKey) {

  const container = $(containerId);

  if (!container) return;

  container.replaceChildren();

  for (let i = 0; i < 5; i++) {

    const row = document.createElement("div");

    row.className = "p50-player";

    row.dataset.team = teamKey;
    row.dataset.index = i;

    const icon = document.createElement("img");

    icon.className = "p50-player-icon";
    icon.alt = "";
    icon.hidden = true;

    icon.onerror = () => {
      icon.hidden = true;
    };

    icon.onload = () => {
      icon.hidden = false;
    };

    const name = document.createElement("span");

    name.className = "p50-player-name";

    name.textContent = `PLAYER ${i + 1}`;

    row.append(icon, name);

    container.appendChild(row);

  }

}

/* ==========================================
   UPDATE PLAYER ROWS
========================================== */

function updateRoster(containerId, teamKey) {

  const container = $(containerId);

  if (!container) return;

  const players = match[teamKey]?.players || {};

  container.querySelectorAll(".p50-player")
    .forEach((row, index) => {

      const player = players[index] || {};

      const name = row.querySelector(
        ".p50-player-name"
      );

      const icon = row.querySelector(
        ".p50-player-icon"
      );

      name.textContent =
        player.name || `PLAYER ${index + 1}`;

      const url = String(
        player.iconUrl || ""
      ).trim();

      let valid = false;

      try {
        valid = new URL(url).protocol === "https:";
      } catch {
        valid = false;
      }

      if (!valid) {

        icon.hidden = true;
        icon.removeAttribute("src");

      } else if (
        icon.getAttribute("src") !== url
      ) {

        icon.hidden = true;
        icon.src = url;

      }

    });

}

/* ==========================================
   TOURNAMENT / MAP INFORMATION
========================================== */

function updateMatchInfo() {

  const tournamentName =
    match.roundHistoryUI?.tournamentName ||
    match.tournamentName ||
    "NID CUSTOM";

  $("p50Tournament").textContent =
    tournamentName;

  const mapNumber =
    Number(match.mapNumber) || 1;

  const bestOf =
    String(match.bestOf || 3)
      .replace(/^BO/i, "");

  $("p50MapInfo").textContent =
    `MAP ${mapNumber} / BO${bestOf}`;

}

/* ==========================================
   TEAM DISPLAY ORDER
========================================== */

function updateDisplayOrder() {

  const params = new URLSearchParams(
    window.location.search
  );

  const swap = params.get("swap") === "1";

  const stage = $("stage");

  stage.classList.toggle(
    "p50-swapped",
    swap
  );

}

/* ==========================================
   RENDER
========================================== */

function render() {

  updateTheme();

  updateTeams();

  updateRoster(
    "p50RosterA",
    "teamA"
  );

  updateRoster(
    "p50RosterB",
    "teamB"
  );

  updateMatchInfo();

  updateDisplayOrder();

}

/* ==========================================
   INITIALIZE
========================================== */

function init() {

  resizeStage();

  window.addEventListener(
    "resize",
    resizeStage
  );

  createRoster(
    "p50RosterA",
    "teamA"
  );

  createRoster(
    "p50RosterB",
    "teamB"
  );

  render();

  onValue(matchRef, snapshot => {

    match = snapshot.val() || {};

    render();

  }, error => {

    console.error(
      "Phase 5.0 Firebase Error:",
      error
    );

  });

}

if (document.readyState === "loading") {

  document.addEventListener(
    "DOMContentLoaded",
    init,
    { once: true }
  );

} else {

  init();

}
