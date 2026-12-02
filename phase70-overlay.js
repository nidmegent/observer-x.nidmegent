
/* ==========================================
   OBSERVER X
   PHASE 7.0 - STANDARD OBSERVER HUD
========================================== */

import {

  getApps,
  initializeApp

} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {

  getDatabase,
  ref,
  onValue

} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

import {

  firebaseConfig,
  MATCH_ID

} from "./firebase-config.js";


/* ==========================================
   FIREBASE
========================================== */

const app = getApps()[0]

  || initializeApp(firebaseConfig);

const db = getDatabase(app);

const matchRef = ref(

  db,

  `matches/${MATCH_ID}`

);


/* ==========================================
   VARIABLES
========================================== */

const $ = id => document.getElementById(id);

const params = new URLSearchParams(location.search);

const root = document.documentElement;

let currentMatch = null;


/* ==========================================
   STAGE SCALE
========================================== */

function scaleStage() {

  const stage = $("stage");

  if (!stage) return;

  stage.style.transform =

    `scale(${innerWidth / 1920}, ${innerHeight / 1080})`;

}

scaleStage();

window.addEventListener("resize", scaleStage);


/* ==========================================
   URL POSITION SETTINGS
========================================== */

function pixelParam(name, variable, min, max) {

  const raw = params.get(name);

  if (raw === null || raw.trim() === "") return;

  const value = Number(raw);

  if (!Number.isFinite(value)) return;

  root.style.setProperty(

    variable,

    `${Math.max(min, Math.min(max, value))}px`

  );

}


/* ===== TEAM NAME POSITION ===== */

pixelParam(

  "teamLeft",

  "--p70-team-left-x",

  0, 1920

);

pixelParam(

  "teamRight",

  "--p70-team-right-x",

  0, 1920

);

pixelParam(

  "teamY",

  "--p70-team-y",

  0, 1080

);


/* ===== PLAYER POSITION ===== */

pixelParam(

  "rosterLeft",

  "--p70-roster-left-x",

  0, 1920

);

pixelParam(

  "rosterRight",

  "--p70-roster-right-x",

  0, 1920

);

pixelParam(

  "rosterY",

  "--p70-roster-left-y",

  0, 1080

);

pixelParam(

  "rosterY",

  "--p70-roster-right-y",

  0, 1080

);

pixelParam(

  "rosterLeftY",

  "--p70-roster-left-y",

  0, 1080

);

pixelParam(

  "rosterRightY",

  "--p70-roster-right-y",

  0, 1080

);


/* ===== PLAYER SIZE ===== */

pixelParam(

  "cardWidth",

  "--p70-player-width",

  30, 200

);

pixelParam(

  "cardHeight",

  "--p70-player-height",

  20, 150

);

pixelParam(

  "cardGap",

  "--p70-player-gap",

  0, 50

);


/* ===== SPONSOR POSITION ===== */

pixelParam(

  "sponsorX",

  "--p70-sponsor-x",

  0, 1920

);

pixelParam(

  "sponsorY",

  "--p70-sponsor-y",

  0, 1080

);

pixelParam(

  "sponsorWidth",

  "--p70-sponsor-width",

  20, 1920

);

pixelParam(

  "sponsorHeight",

  "--p70-sponsor-height",

  20, 1080

);


/* ==========================================
   BROADCAST THEME
========================================== */

function validColor(value, fallback) {

  return /^#[0-9a-f]{6}$/i.test(value || "")

    ? value

    : fallback;

}

function applyTheme(match) {

  const theme = match.broadcastTheme || {};

  root.style.setProperty(

    "--team-a",

    validColor(theme.teamA, "#35d3e3")

  );

  root.style.setProperty(

    "--team-b",

    validColor(theme.teamB, "#ff5369")

  );

}


/* ==========================================
   TEAM DISPLAY ORDER
========================================== */

function getTeamOrder(match) {

  const mode = params.get("left") || "defense";


  /* TEAM A FIXED */

  if (mode === "A") {

    return ["teamA", "teamB"];

  }


  /* TEAM B FIXED */

  if (mode === "B") {

    return ["teamB", "teamA"];

  }


  /* AUTOMATIC DEFENSE / ATTACK */

  const sideA = String(

    match.teamA?.side || ""

  ).toUpperCase();

  const sideB = String(

    match.teamB?.side || ""

  ).toUpperCase();

  const isDefense = side =>

    ["DEFENSE", "DEFENCE", "DEFEND", "DEF"]

      .includes(side);

  const isAttack = side =>

    ["ATTACK", "ATTACKER", "ATK"]

      .includes(side);

  if (mode === "attack") {

    if (isAttack(sideB)) {

      return ["teamB", "teamA"];

    }

    if (isAttack(sideA)) {

      return ["teamA", "teamB"];

    }

  } else {

    if (isDefense(sideB)) {

      return ["teamB", "teamA"];

    }

    if (isDefense(sideA)) {

      return ["teamA", "teamB"];

    }

  }

  return ["teamA", "teamB"];

}


/* ==========================================
   PLAYER DISPLAY ORDER
========================================== */

function getPlayerOrder(teamKey) {

  const key = teamKey === "teamA"

    ? "orderA"

    : "orderB";

  const raw = params.get(key);

  if (!raw) {

    return [0, 1, 2, 3, 4];

  }

  const order = raw

    .split(",")

    .map(value => Number(value.trim()) - 1);

  const valid =

    order.length === 5 &&

    new Set(order).size === 5 &&

    order.every(index =>

      Number.isInteger(index) &&

      index >= 0 &&

      index <= 4

    );

  return valid

    ? order

    : [0, 1, 2, 3, 4];

}


/* ==========================================
   PLAYER STATS
========================================== */

function statNumber(value) {

  const number = Number(value);

  return Number.isFinite(number)

    ? Math.max(0, Math.floor(number))

    : 0;

}

function getPlayerStats(match, teamKey, index) {

  const data =

    match.playerStats?.[teamKey]?.[index] || {};

  return {

    kills: statNumber(data.kills),

    deaths: statNumber(data.deaths),

    assists: statNumber(data.assists)

  };

}


/* ==========================================
   CREATE PLAYER CARD

   NO IMAGE
   NO ALIVE / DEAD
========================================== */

function createPlayerCard(

  match,

  teamKey,

  index

) {

  const player =

    match[teamKey]?.players?.[index] || {};

  const stats = getPlayerStats(

    match,

    teamKey,

    index

  );

  const card = document.createElement("div");

  card.className = "p70-player";

  card.dataset.team = teamKey;

  card.dataset.index = String(index);


  /* PLAYER NAME */

  const name = document.createElement("div");

  name.className = "p70-player-name";

  name.textContent = player.name || "PLAYER";


  /* KDA */

  const kda = document.createElement("div");

  kda.className = "p70-player-kda";

  kda.textContent =

    `${stats.kills}/${stats.deaths}/${stats.assists}`;


  card.append(name, kda);

  return card;

}


/* ==========================================
   RENDER TEAM
========================================== */

function renderTeam(

  match,

  teamKey,

  side

) {

  const team = match[teamKey] || {};

  const suffix = side === "left"

    ? "Left"

    : "Right";

  const header = $(`p70Team${suffix}`);

  const name = $(`p70Team${suffix}Name`);

  const roster = $(`p70Roster${suffix}`);

  if (!header || !name || !roster) return;


  /* TEAM NAME */

  header.dataset.team = teamKey;

  name.textContent = team.name ||

    (teamKey === "teamA" ? "TEAM A" : "TEAM B");


  /* PLAYER CARDS */

  roster.dataset.team = teamKey;

  const fragment = document.createDocumentFragment();

  const order = getPlayerOrder(teamKey);

  order.forEach(index => {

    fragment.appendChild(

      createPlayerCard(

        match,

        teamKey,

        index

      )

    );

  });

  roster.replaceChildren(fragment);

}


/* ==========================================
   RENDER MATCH
========================================== */

function renderMatch(match) {

  if (!match?.teamA || !match?.teamB) {

    [

      "p70TeamLeft",
      "p70TeamRight",
      "p70RosterLeft",
      "p70RosterRight"

    ].forEach(id => {

      $(id).hidden = true;

    });

    return;

  }

  currentMatch = match;

  applyTheme(match);

  const [leftTeam, rightTeam] =

    getTeamOrder(match);

  renderTeam(

    match,

    leftTeam,

    "left"

  );

  renderTeam(

    match,

    rightTeam,

    "right"

  );


  /* VISIBILITY */

  $("p70TeamLeft").hidden =

    params.get("teams") === "0";

  $("p70TeamRight").hidden =

    params.get("teams") === "0";

  $("p70RosterLeft").hidden =

    params.get("players") === "0";

  $("p70RosterRight").hidden =

    params.get("players") === "0";

}


/* ==========================================
   FIREBASE REALTIME SYNC
========================================== */

onValue(

  matchRef,

  snapshot => {

    const match = snapshot.val();

    renderMatch(match);

  },

  error => {

    console.error(

      "Observer X Phase 7.0 Firebase:",

      error

    );

    renderMatch(null);

  }

);
