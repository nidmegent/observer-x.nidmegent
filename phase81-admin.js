
/* ==========================================
   OBSERVER X - PHASE 8.1
   AUTO ENGINE CONTROL
========================================== */

import {
  getApps,
  getApp,
  initializeApp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getDatabase,
  ref,
  onValue,
  update
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

import {
  getAuth,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  firebaseConfig,
  MATCH_ID
} from "./firebase-config.js";

import {
  buildModeChanges
} from "./manual_override.js?v=867";

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

const db = getDatabase(app);

const auth = getAuth(app);

const engineRef = ref(
  db,
  `matches/${MATCH_ID}/autoEngine`
);

const offsetRef = ref(
  db,
  ".info/serverTimeOffset"
);

const connectedRef = ref(
  db,
  ".info/connected"
);


const FEATURES = [

  ["timer", "ROUND / TIMER", "タイマー・ラウンド"],

  ["spike", "SPIKE STATUS", "スパイク状態"],

  ["killFeed", "KILL FEED", "キルログ"],

  ["playerStatus", "PLAYER STATUS", "選手状態・KDA"],

  ["spectator", "SPECTATOR INFO", "観戦選手情報"],

  ["abilities", "HP / ABILITIES", "HP・スキル"]

];


let engineData = {};

let serverOffset = 0;

let databaseConnected = false;

let dataReady = false;

let busy = false;

let signedIn = false;


const $ = id => document.getElementById(id);


/* ==========================================
   CREATE CONTROL PANEL
========================================== */

function mountPanel() {

  if ($("p81Panel")) return true;

  const parent = $("controlPanel");

  if (!parent) return false;

  const panel = document.createElement("section");

  panel.id = "p81Panel";

  panel.className = "panel";

  panel.innerHTML = `

    <div class="p81-heading">

      <span>OBSERVER X / PHASE 8.1</span>

      <h2>AUTO ENGINE CONTROL</h2>

      <p>自動認識エンジン管理</p>

    </div>

    <div class="p81-label">
      OPERATION MODE
    </div>

    <div class="p81-mode-grid">

      <button id="p81Manual"
              class="p81-mode"
              type="button">

        <span class="p81-mode-icon">◈</span>

        <strong>MANUAL MODE</strong>

        <small>手動操作</small>

      </button>

      <button id="p81Auto"
              class="p81-mode"
              type="button">

        <span class="p81-mode-icon">▣</span>

        <strong>AUTO MODE</strong>

        <small>自動認識</small>

      </button>

    </div>

    <div class="p81-status-grid">

      <div class="p81-status-card">

        <span>ENGINE STATUS</span>

        <strong id="p81Connection">
          OFFLINE
        </strong>

      </div>

      <div class="p81-status-card">

        <span>CAPTURE FPS</span>

        <strong id="p81FPS">--</strong>

      </div>

      <div class="p81-status-card">

        <span>ACTIVE MODE</span>

        <strong id="p81ActiveMode">
          MANUAL
        </strong>

      </div>

      <div class="p81-status-card">

        <span>ENGINE VERSION</span>

        <strong id="p81Version">--</strong>

      </div>

    </div>

    <div class="p81-source">

      <span>CAPTURE SOURCE</span>

      <strong id="p81Source">--</strong>

    </div>

    <div id="p81Warning"
         class="p81-warning"
         hidden>
    </div>

    <div class="p81-label">
      AUTO RECOGNITION SETTINGS
    </div>

    <div id="p81Features">

      ${FEATURES.map(([key, title, desc]) => `

        <label class="p81-feature">

          <div>

            <strong>${title}</strong>

            <small>${desc}</small>

          </div>

          <span id="p81State-${key}"
                class="p81-feature-state">
            MANUAL
          </span>

          <input type="checkbox"
                 id="p81Feature-${key}">

          <span class="p81-switch"></span>

        </label>

      `).join("")}

    </div>

    <p class="p81-note">

      Phase 8.1：接続・モード制御のみ。
      自動認識による試合データ更新は未実装です。

    </p>

    <div id="p81Message"
         role="status">
    </div>

  `;

  parent.appendChild(panel);

  $("p81Manual").addEventListener(
    "click",
    () => setMode("manual")
  );

  $("p81Auto").addEventListener(
    "click",
    () => setMode("auto")
  );

  for (const [key] of FEATURES) {

    $(`p81Feature-${key}`).addEventListener(
      "change",
      event => saveFeature(
        key,
        event.target.checked
      )
    );

  }

  render();

  return true;

}


/* ==========================================
   CONNECTION STATE
========================================== */

function isOnline() {

  const status = engineData.status || {};

  const now = Date.now() + serverOffset;

  const age = now - Number(
    status.lastHeartbeat || 0
  );

  return (
    databaseConnected &&
    dataReady &&
    status.online === true &&
    age >= -3000 &&
    age < 8000
  );

}


function requestedMode() {

  return engineData.mode === "auto"
    ? "auto"
    : "manual";

}


function activeMode() {

  return (
    isOnline() &&
    requestedMode() === "auto" &&
    engineData.status?.activeMode === "auto"
  )
    ? "auto"
    : "manual";

}


/* ==========================================
   RENDER
========================================== */

function render() {

  if (!$("p81Panel")) return;

  const status = engineData.status || {};

  const online = isOnline();

  const requested = requestedMode();

  const active = activeMode();

  const disabled = (
    !signedIn ||
    !databaseConnected ||
    !dataReady ||
    busy
  );

  $("p81Manual").classList.toggle(
    "is-active",
    requested === "manual"
  );

  $("p81Auto").classList.toggle(
    "is-active",
    requested === "auto"
  );

  $("p81Manual").disabled = disabled;

  $("p81Auto").disabled = (
    disabled || !online
  );

  $("p81Connection").textContent = online
    ? "● ONLINE"
    : "● OFFLINE";

  $("p81Connection").className = online
    ? "p81-online"
    : "p81-offline";

  $("p81FPS").textContent = online
    ? `${Number(status.fps || 0).toFixed(1)} FPS`
    : "--";

  $("p81ActiveMode").textContent =
    active.toUpperCase();

  $("p81ActiveMode").className =
    active === "auto"
      ? "p81-online"
      : "p81-manual";

  $("p81Version").textContent =
    status.version || "--";

  $("p81Source").textContent =
    online ? status.source || "--" : "--";

  const warning = $("p81Warning");

  warning.hidden = online;

  warning.textContent = requested === "auto"
    ? "ENGINE OFFLINE — MANUALへフォールバック"
    : "AUTO ENGINEが接続されていません";

  if (
    online &&
    requested === "auto" &&
    active !== "auto"
  ) {

    warning.hidden = false;

    warning.textContent =
      "AUTO ENGINEの応答を待っています";

  }

  for (const [key] of FEATURES) {

    const enabled =
      engineData.settings?.[key] !== false;

    const checkbox = $(`p81Feature-${key}`);

    checkbox.checked = enabled;

    checkbox.disabled = disabled;

    const state = $(`p81State-${key}`);

    const auto = active === "auto" && enabled;

    state.textContent = auto
      ? "AUTO READY"
      : "MANUAL";

    state.classList.toggle(
      "is-auto",
      auto
    );

  }

}


/* ==========================================
   FIREBASE WRITE
========================================== */

async function saveChanges(changes) {

  if (
    busy ||
    !signedIn ||
    !databaseConnected ||
    !dataReady
  ) return;

  busy = true;

  render();

  try {

    await update(engineRef, changes);

    $("p81Message").textContent =
      "設定を保存しました";

  } catch (error) {

    $("p81Message").textContent =
      `保存失敗: ${error.message}`;

  } finally {

    busy = false;

    render();

  }

}



// ==========================================
// PHASE 8.6.7
// SAFE ENGINE MODE SWITCH
// ==========================================

async function setMode(mode) {

  if (

    mode !== "manual" &&

    mode !== "auto"

  ) return;

  if (mode === "auto" && !isOnline()) {

    $("p81Message").textContent =

      "AUTO ENGINEを起動してください";

    return;

  }

  if (mode === "auto") {

    const confirmed = window.confirm(

      "AUTO MODEを再開しますか？\n\n" +

      "過去の認識情報を破棄し、" +

      "新しい認識情報から監視を再開します。\n\n" +

      "Phase 9まではKDA自動書き込みは無効です。"

    );

    if (!confirmed) return;

  }

  try {

    
    const changes = buildModeChanges(mode);

    changes["recognition/spectator"] = null;

    changes["spectatorSync"] = null;

    changes["status/spectatorSync"] =
      mode === "auto"
        ? "ARMING"
        : "STANDBY";

    changes["status/spectatorAutoWrite"] = false;

    await saveChanges(changes);

  } catch (error) {

    console.error(

      "Phase 8.6.7 MODE SWITCH:",

      error

    );

    $("p81Message").textContent =

      "モード切り替えエラー: " +

      error.message;

  }

}


async function saveFeature(key, enabled) {

  if (
    !FEATURES.some(
      ([featureKey]) => featureKey === key
    ) ||
    typeof enabled !== "boolean"
  ) return;

  const changes = {

    [`settings/${key}`]: enabled

  };

  if (key === "spectator") {

    changes["recognition/spectator"] = null;

    changes["spectatorSync"] = null;

    changes["status/spectatorSync"] =
      enabled ? "ARMING" : "STANDBY";

    changes["status/spectatorAutoWrite"] = false;

  }

  await saveChanges(changes);

}

/* ==========================================
   INITIALIZE
========================================== */

function initialize() {

  if (!mountPanel()) {

    const observer = new MutationObserver(() => {

      if (mountPanel()) {

        observer.disconnect();

      }

    });

    observer.observe(document.body, {

      childList: true,

      subtree: true

    });

  }

  onAuthStateChanged(auth, user => {

    signedIn = Boolean(user);

    render();

  });

  onValue(offsetRef, snapshot => {

    serverOffset = Number(
      snapshot.val() || 0
    );

    render();

  });

  onValue(connectedRef, snapshot => {

    databaseConnected =
      snapshot.val() === true;

    render();

  });

  onValue(engineRef, snapshot => {

    engineData = snapshot.val() || {};

    dataReady = true;

    render();

  }, error => {

    dataReady = false;

    render();

    if ($("p81Message")) {

      $("p81Message").textContent =
        `接続エラー: ${error.message}`;

    }

  });

  setInterval(render, 500);

}


if (document.readyState === "loading") {

  document.addEventListener(
    "DOMContentLoaded",
    initialize,
    { once: true }
  );

} else {

  initialize();

}
