/* ==========================================
   OBSERVER X - PHASE 8.4.5.2
   LIVE SPIKE MONITOR
========================================== */

import {
  getApps,
  getApp,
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


const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

const db = getDatabase(app);

const matchRef = ref(
  db,
  `matches/${MATCH_ID}`
);

const connectedRef = ref(
  db,
  ".info/connected"
);

const offsetRef = ref(
  db,
  ".info/serverTimeOffset"
);


/* ==========================================
   SETTINGS
========================================== */

const HEARTBEAT_TIMEOUT = 8000;

const RECOGNITION_TIMEOUT = 6000;

const RENDER_INTERVAL = 250;


let matchData = {};

let databaseConnected = false;

let dataReady = false;

let serverOffset = 0;


const $ = id => document.getElementById(id);


/* ==========================================
   STATE COLORS
========================================== */

const STATE_COLORS = {

  NONE: "green",

  STANDBY: "muted",

  UNKNOWN: "muted",

  OFFLINE: "red",

  STALE: "yellow",

  PLANTING: "yellow",

  PLANTED: "red",

  DEFUSING: "cyan",

  DEFUSE_PENDING: "yellow",

  PLANT_CANCELLED: "yellow",

  DEFUSE_CANCELLED: "yellow",

  DEFUSED: "green",

  DEFUSED_CANDIDATE: "yellow",

  EXPLODED_CANDIDATE: "red",

  ROUND_END_UNKNOWN: "muted"

};


/* ==========================================
   CREATE MONITOR
========================================== */

function mountPanel() {

  if ($("p8452Monitor")) return true;

  const parent = $("p81Panel");

  if (!parent) return false;

  const panel = document.createElement("div");

  panel.id = "p8452Monitor";

  panel.innerHTML = `

    <div class="p8452-heading">

      <div>

        <span class="p8452-kicker">
          OBSERVER X / PHASE 8.4.5.2
        </span>

        <h2>SPIKE AUTO MONITOR</h2>

        <p>リアルタイム自動認識モニター</p>

      </div>

      <span id="p8452Live"
            data-tone="muted">
        ● STANDBY
      </span>

    </div>


    <div class="p8452-grid">

      <div class="p8452-card">

        <span>SPIKE SYNC</span>

        <strong id="p8452Sync">
          STANDBY
        </strong>

      </div>

      <div class="p8452-card">

        <span>HUD STATUS</span>

        <strong id="p8452HUD">
          NONE
        </strong>

      </div>

    </div>


    <div class="p8452-card p8452-main">

      <span>SPIKE EVENT STATE</span>

      <strong id="p8452State">
        STANDBY
      </strong>


      <div class="p8452-divider"></div>


      <div class="p8452-row">

        <span>ACTION</span>

        <strong id="p8452Action">
          --
        </strong>

      </div>


      <div class="p8452-row">

        <span>RAW ACTION</span>

        <strong id="p8452RawAction">
          --
        </strong>

      </div>


      <div class="p8452-row">

        <span>MATCH CONFIDENCE</span>

        <strong id="p8452Confidence">
          --
        </strong>

      </div>


      <div class="p8452-progress-group">

        <div class="p8452-row">

          <span>ACTION PROGRESS</span>

          <strong id="p8452ActionValue">
            --
          </strong>

        </div>

        <div class="p8452-track">

          <div id="p8452ActionBar"
               class="p8452-fill">
          </div>

        </div>

      </div>


      <div class="p8452-progress-group">

        <div class="p8452-row">

          <span>PLANT MAX</span>

          <strong id="p8452PlantValue">
            --
          </strong>

        </div>

        <div class="p8452-track">

          <div id="p8452PlantBar"
               class="p8452-fill p8452-plant">
          </div>

        </div>

      </div>


      <div class="p8452-progress-group">

        <div class="p8452-row">

          <span>DEFUSE MAX</span>

          <strong id="p8452DefuseValue">
            --
          </strong>

        </div>

        <div class="p8452-track">

          <div id="p8452DefuseBar"
               class="p8452-fill p8452-defuse">
          </div>

        </div>

      </div>

    </div>


    <div class="p8452-grid">

      <div class="p8452-card">

        <span>SPIKE ELAPSED</span>

        <strong id="p8452Elapsed">
          --
        </strong>

      </div>

      <div class="p8452-card">

        <span>EVENT ID</span>

        <strong id="p8452EventID">
          --
        </strong>

      </div>

    </div>


    <div class="p8452-card">

      <span>LAST EVENT</span>

      <strong id="p8452Event">
        --
      </strong>

      <p id="p8452Reason">
        WAITING
      </p>

    </div>


    <div class="p8452-footer">

      <span>LAST SYNC</span>

      <strong id="p8452LastSync">
        --
      </strong>

    </div>


    <div id="p8452Warning"
         class="p8452-warning"
         hidden>
    </div>


    <p class="p8452-note">

      HUD STATUSはFirebase上の配信状態です。
      OBSブラウザソースの実際の描画状態を
      直接監視するものではありません。

    </p>

  `;


  // AUTO ENGINEパネル内に追加

  parent.appendChild(panel);


  // Phase 8.1の旧説明文を更新

  const oldNote = parent.querySelector(
    ".p81-note"
  );

  if (oldNote) {

    oldNote.textContent =
      "タイマー・SPIKE自動認識対応済み。"
      + "その他の認識機能は順次実装予定です。";

  }

  render();

  return true;

}


/* ==========================================
   COMMON HELPERS
========================================== */

function setText(id, value) {

  const element = $(id);

  if (!element) return;

  const text = String(value ?? "--");

  if (element.textContent !== text) {

    element.textContent = text;

  }

}


function setTone(id, tone) {

  const element = $(id);

  if (!element) return;

  element.dataset.tone = tone;

}


function setState(id, state) {

  setText(id, state);

  setTone(
    id,
    STATE_COLORS[state] || "muted"
  );

}


function validNumber(value) {

  return (

    typeof value === "number"

    && Number.isFinite(value)

  );

}


function percent(value) {

  if (!validNumber(value)) return null;

  return Math.max(
    0,
    Math.min(100, value)
  );

}


function setProgress(barId, valueId, value) {

  const safe = percent(value);

  const bar = $(barId);

  if (bar) {

    bar.style.width = `${safe ?? 0}%`;

  }

  setText(

    valueId,

    safe === null
      ? "--"
      : `${safe.toFixed(1)}%`

  );

}


/* ==========================================
   CONNECTION / DATA FRESHNESS
========================================== */

function getAge(timestamp) {

  if (!validNumber(timestamp)) {

    return Infinity;

  }

  return (

    Date.now()
    + serverOffset
    - timestamp

  );

}


function isFresh(timestamp, timeout) {

  const age = getAge(timestamp);

  return (

    age >= -3000

    && age < timeout

  );

}


function isOnline(engine) {

  const status = engine.status || {};

  return (

    databaseConnected

    && dataReady

    && status.online === true

    && isFresh(
      status.lastHeartbeat,
      HEARTBEAT_TIMEOUT
    )

  );

}


/* ==========================================
   HUD DATABASE STATUS
========================================== */

function renderHUD() {

  if (!databaseConnected || !dataReady) {

    setText("p8452HUD", "UNKNOWN");

    setTone("p8452HUD", "muted");

    return;

  }

  const spike = matchData.spikeStatus || {};

  const state = spike.status || "none";

  if (state === "planted") {

    setText("p8452HUD", "PLANTED");

    setTone("p8452HUD", "red");

  } else if (state === "carried") {

    setText("p8452HUD", "CARRIED");

    setTone("p8452HUD", "cyan");

  } else if (state === "none") {

    setText("p8452HUD", "HIDDEN");

    setTone("p8452HUD", "muted");

  } else {

    setText("p8452HUD", "UNKNOWN");

    setTone("p8452HUD", "muted");

  }

}


/* ==========================================
   CLEAR RECOGNITION DISPLAY
========================================== */

function clearRecognition(state) {

  setState("p8452State", state);

  setText("p8452Action", "--");

  setText("p8452RawAction", "--");

  setText("p8452Confidence", "--");

  setText("p8452Elapsed", "--");

  setText("p8452EventID", "--");

  setText("p8452Event", "--");

  setTone("p8452Event", "muted");

  setText("p8452Reason", "WAITING");

  setText("p8452LastSync", "--");


  setProgress(
    "p8452ActionBar",
    "p8452ActionValue",
    null
  );

  setProgress(
    "p8452PlantBar",
    "p8452PlantValue",
    null
  );

  setProgress(
    "p8452DefuseBar",
    "p8452DefuseValue",
    null
  );

}


/* ==========================================
   WARNING
========================================== */

function showWarning(message = "") {

  const warning = $("p8452Warning");

  if (!warning) return;

  warning.hidden = !message;

  warning.textContent = message;

}


/* ==========================================
   SYNC STATUS
========================================== */

function setSync(state, tone) {

  setText("p8452Sync", state);

  setTone("p8452Sync", tone);

  setText("p8452Live", `● ${state}`);

  setTone("p8452Live", tone);

}


/* ==========================================
   MAIN RENDER
========================================== */

function render() {

  if (!$("p8452Monitor")) return;

  const engine = matchData.autoEngine || {};

  const status = engine.status || {};

  const settings = engine.settings || {};

  const recognition = engine.recognition || {};

  const action = recognition.spikeAction || {};

  const event = recognition.spikeEvent || {};


  renderHUD();


  // ======================================
  // FIREBASE / ENGINE OFFLINE
  // ======================================

  if (!isOnline(engine)) {

    setSync("OFFLINE", "red");

    clearRecognition("OFFLINE");

    showWarning(
      "AUTO ENGINEの接続が確認できません。"
      + "SPIKE HUDが残っている場合は"
      + "手動でリセットしてください。"
    );

    return;

  }


  // ======================================
  // MANUAL MODE
  // ======================================

  if (engine.mode !== "auto") {

    setSync("STANDBY", "muted");

    clearRecognition("STANDBY");

    showWarning("");

    return;

  }


  // ======================================
  // RECOGNITION DISABLED
  // ======================================

  if (

    settings.timer === false

    || settings.spike === false

  ) {

    setSync("DISABLED", "yellow");

    clearRecognition("STANDBY");

    showWarning(
      "ROUND / TIMER または "
      + "SPIKE STATUS が無効になっています。"
    );

    return;

  }


  // ======================================
  // WAITING FOR AUTO ENGINE
  // ======================================

  if (

    status.activeMode !== "auto"

    || status.spikeSync !== "ACTIVE"

  ) {

    setSync("WAITING", "yellow");

    clearRecognition("STANDBY");

    showWarning(
      "SPIKE自動同期の開始を待っています。"
    );

    return;

  }


  // ======================================
  // STALE RECOGNITION
  // ======================================

  const fresh = (

    isFresh(
      action.updatedAt,
      RECOGNITION_TIMEOUT
    )

    && isFresh(
      event.updatedAt,
      RECOGNITION_TIMEOUT
    )

  );


  if (!fresh) {

    setSync("STALE", "yellow");

    clearRecognition("STALE");

    showWarning(
      "SPIKE認識データが更新されていません。"
      + "Auto Engineを確認してください。"
    );

    return;

  }


  // ======================================
  // ACTIVE RECOGNITION
  // ======================================

  setSync("ACTIVE", "green");

  showWarning("");


  const state = event.state || "UNKNOWN";

  const actionState = action.state || "UNKNOWN";


  setState("p8452State", state);

  setState("p8452Action", actionState);

  setState(
    "p8452RawAction",
    action.rawState || "UNKNOWN"
  );


  // ======================================
  // CONFIDENCE
  // ======================================

  const confidence = percent(
    action.confidence
  );

  setText(

    "p8452Confidence",

    confidence === null
      ? "--"
      : `${confidence.toFixed(1)}%`

  );

  setTone(

    "p8452Confidence",

    confidence === null
      ? "muted"
      : confidence >= 80
        ? "green"
        : "yellow"

  );


  // ======================================
  // PROGRESS BARS
  // ======================================

  setProgress(

    "p8452ActionBar",

    "p8452ActionValue",

    action.progress

  );


  setProgress(

    "p8452PlantBar",

    "p8452PlantValue",

    event.plantProgress

  );


  setProgress(

    "p8452DefuseBar",

    "p8452DefuseValue",

    event.defuseProgress

  );


  const actionBar = $("p8452ActionBar");

  actionBar.dataset.action = actionState;


  // ======================================
  // ELAPSED / EVENT ID
  // ======================================

  setText(

    "p8452Elapsed",

    validNumber(event.elapsed)

      ? `${event.elapsed.toFixed(1)}s`

      : "--"

  );


  setText(

    "p8452EventID",

    validNumber(event.eventId)

      ? String(event.eventId).padStart(2, "0")

      : "--"

  );


  // ======================================
  // EVENT INFORMATION
  // ======================================

  setText(
    "p8452Event",
    event.event || "NONE"
  );

  setTone(
    "p8452Event",
    STATE_COLORS[state] || "muted"
  );

  setText(
    "p8452Reason",
    event.reason || "WAITING"
  );


  // ======================================
  // LAST SYNC TIME
  // ======================================

  const timestamp = event.updatedAt;

  const age = Math.max(
    0,
    getAge(timestamp)
  );

  const time = new Date(timestamp)
    .toLocaleTimeString("ja-JP", {

      hour12: false,

      hour: "2-digit",

      minute: "2-digit",

      second: "2-digit"

    });


  setText(

    "p8452LastSync",

    `${time} / ${(age / 1000).toFixed(1)}s ago`

  );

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


  // Firebase接続状態

  onValue(connectedRef, snapshot => {

    databaseConnected = (
      snapshot.val() === true
    );

    render();

  });


  // Firebaseサーバー時刻補正

  onValue(offsetRef, snapshot => {

    serverOffset = Number(
      snapshot.val() || 0
    );

    render();

  });


  // 試合データ監視

  onValue(

    matchRef,

    snapshot => {

      matchData = snapshot.val() || {};

      dataReady = true;

      render();

    },

    error => {

      dataReady = false;

      console.error(
        "SPIKE MONITOR ERROR:",
        error
      );

      render();

    }

  );


  // データ鮮度・経過時間表示更新

  setInterval(
    render,
    RENDER_INTERVAL
  );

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
