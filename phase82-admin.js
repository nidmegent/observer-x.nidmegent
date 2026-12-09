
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

const engineRef = ref(
  db,
  `matches/${MATCH_ID}/autoEngine`
);

let engineData = {};

let offset = 0;

let connected = false;

const $ = id => document.getElementById(id);


function mount() {

  if ($("p82Panel")) return true;

  const parent = $("p81Panel");

  if (!parent) return false;

  const panel = document.createElement("section");

  panel.id = "p82Panel";

  panel.innerHTML = `

    <header class="p82-header">

      <span>OBSERVER X / PHASE 8.2</span>

      <h2>LIVE RECOGNITION</h2>

      <p>リアルタイム映像認識</p>

    </header>

    <div class="p82-grid">

      <div class="p82-card">
        <span>DETECTED TIMER</span>
        <strong id="p82Timer">--:--</strong>
      </div>

      <div class="p82-card">
        <span>ROUND STATE</span>
        <strong id="p82State">UNKNOWN</strong>
      </div>

      <div class="p82-card">
        <span>TIMER FORMAT</span>
        <strong id="p82Format">--</strong>
      </div>

      <div class="p82-card">
        <span>MATCH SCORE</span>
        <strong id="p82Confidence">--</strong>
      </div>

    </div>

    <div id="p82Status">
      WAITING FOR AUTO ENGINE
    </div>

    <p class="p82-note">
      現在は認識テストモードです。
      試合スコアやラウンド履歴は変更されません。
    </p>

  `;

  parent.appendChild(panel);

  render();

  return true;

}


function render() {

  if (!$("p82Panel")) return;

  const status = engineData.status || {};

  const timer = engineData.recognition?.timer;

  const now = Date.now() + offset;

  const online = (
    connected &&
    status.online === true &&
    now - Number(status.lastHeartbeat || 0) < 8000
  );

  const active = (
    online &&
    engineData.mode === "auto" &&
    status.activeMode === "auto" &&
    engineData.settings?.timer !== false
  );

  const fresh = (
    active &&
    timer &&
    now - Number(timer.updatedAt || 0) < 8000
  );

  $("p82Timer").textContent = fresh
    ? timer.text || "--:--"
    : "--:--";

  $("p82State").textContent = fresh
    ? timer.state || "UNKNOWN"
    : "STANDBY";

  $("p82Format").textContent = fresh
    ? timer.format || "UNKNOWN"
    : "--";

  $("p82Confidence").textContent = fresh
    ? `${Number(timer.confidence || 0).toFixed(1)}%`
    : "--";

  $("p82Timer").classList.toggle(
    "is-urgent",
    Boolean(fresh && timer.format === "URGENT")
  );

  $("p82Status").textContent = !online
    ? "ENGINE OFFLINE"
    : !active
      ? "MANUAL / RECOGNITION DISABLED"
      : !fresh
        ? "WAITING FOR RECOGNITION"
        : "AUTO RECOGNITION ACTIVE";

  $("p82Status").classList.toggle(
    "is-active",
    Boolean(fresh)
  );

}


function initialize() {

  if (!mount()) {

    const observer = new MutationObserver(() => {

      if (mount()) observer.disconnect();

    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

  }

  onValue(engineRef, snapshot => {

    engineData = snapshot.val() || {};

    render();

  }, () => {

    engineData = {};

    render();

  });

  onValue(
    ref(db, ".info/serverTimeOffset"),
    snapshot => {

      offset = Number(snapshot.val() || 0);

      render();

    }
  );

  onValue(
    ref(db, ".info/connected"),
    snapshot => {

      connected = snapshot.val() === true;

      render();

    }
  );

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
