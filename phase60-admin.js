
/* ==========================================
   OBSERVER X
   PHASE 6.0 - MAP VETO ADMIN
========================================== */

import {

  app,

  matchRef,

  vetoRef,

  getState,

  getSteps,

  getResult,

  teamName,

  safeUrl

} from "./phase60-overlay.js?v=600";

import { onValue, runTransaction } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

import { getAuth, onAuthStateChanged } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


/* ==========================================
   VARIABLES
========================================== */

const auth = getAuth(app);

const $ = id => document.getElementById(id);

let match = {};

let signedIn = false;

let ready = false;

let busy = false;

let dirty = false;

let lastRender = "";


/* ==========================================
   ADMIN HELPERS
========================================== */

function status(message) {

  if ($("p60AdminStatus")) {

    $("p60AdminStatus").textContent =
      message;

  }

}

function state() {

  return getState(match.mapVeto);

}

function node(tag, className, text) {

  const el = document.createElement(tag);

  if (className) {
    el.className = className;
  }

  if (text !== undefined) {
    el.textContent = text;
  }

  return el;

}

function option(value, label) {

  const el = document.createElement("option");

  el.value = value;

  el.textContent = label;

  return el;

}


/* ==========================================
   CREATE ADMIN PANEL
========================================== */

function mountAdmin() {

  if ($("p60Panel")) return true;

  const parent = $("controlPanel");

  if (!parent) return false;

  const panel = document.createElement("section");

  panel.id = "p60Panel";

  panel.hidden = true;

  panel.innerHTML = `

    <h2>MAP VETO CONTROL</h2>

    <a href="./map-veto.html"
      target="_blank"
      rel="noopener noreferrer">

      OPEN MAP VETO OVERLAY

    </a>

    <h3>VETO SETTINGS</h3>

    <div class="p60-admin-grid">

      <div class="p60-admin-field">

        <label for="p60AdminFormat">
          MATCH FORMAT
        </label>

        <select id="p60AdminFormat">

          <option value="1">BO1</option>

          <option value="3">BO3</option>

        </select>

      </div>

      <div class="p60-admin-field">

        <label for="p60FirstTeam">
          FIRST TEAM
        </label>

        <select id="p60FirstTeam">

          <option value="A">TEAM A</option>

          <option value="B">TEAM B</option>

        </select>

      </div>

      <div class="p60-admin-field">

        <label for="p60Mode">
          CONTROL MODE
        </label>

        <select id="p60Mode">

          <option value="auto">AUTO</option>

          <option value="manual">MANUAL</option>

        </select>

      </div>

    </div>

    <h3>MAP POOL SETTINGS</h3>

    <div id="p60PoolSettings"></div>

    <div class="p60-admin-actions">

      <button type="button"
        id="p60SaveSettings">

        SAVE SETTINGS

      </button>

      <button type="button"
        id="p60Start">

        START VETO

      </button>

    </div>

    <h3>VETO / PICK CONTROL</h3>

    <div id="p60AdminTurn">
      WAITING
    </div>

    <div id="p60ManualControls"
      class="p60-admin-grid"
      hidden>

      <div class="p60-admin-field">

        <label for="p60ManualTeam">
          TEAM
        </label>

        <select id="p60ManualTeam">

          <option value="A">TEAM A</option>

          <option value="B">TEAM B</option>

        </select>

      </div>

      <div class="p60-admin-field">

        <label for="p60ManualAction">
          ACTION
        </label>

        <select id="p60ManualAction">

          <option value="BAN">VETO</option>

          <option value="PICK">PICK</option>

        </select>

      </div>

    </div>

    <div id="p60AdminMaps"></div>

    <div class="p60-admin-actions">

      <button type="button"
        id="p60Undo">

        UNDO

      </button>

      <button type="button"
        id="p60Reset">

        RESET VETO

      </button>

    </div>

    <h3>MAP ORDER / SIDE SELECT</h3>

    <div id="p60SideSettings"></div>

    <h3>VETO HISTORY</h3>

    <div id="p60AdminHistory"></div>

    <div id="p60AdminStatus"></div>

  `;

  parent.appendChild(panel);

  bindEvents();

  return true;

}


/* ==========================================
   MAP POOL SETTINGS
========================================== */

function createPoolInputs() {

  const container = $("p60PoolSettings");

  if (!container || container.children.length) {
    return;
  }

  for (let i = 0; i < 7; i++) {

    const row = node(
      "div",
      "p60-pool-row"
    );

    const name = document.createElement("input");

    name.id = `p60MapName${i}`;

    name.type = "text";

    name.maxLength = 24;

    name.placeholder = `MAP ${i + 1}`;

    name.setAttribute(
      "aria-label",
      `Map ${i + 1} name`
    );

    const image = document.createElement("input");

    image.id = `p60MapImage${i}`;

    image.type = "url";

    image.placeholder = "https://...";

    image.setAttribute(
      "aria-label",
      `Map ${i + 1} image URL`
    );

    name.addEventListener(
      "input",
      () => dirty = true
    );

    image.addEventListener(
      "input",
      () => dirty = true
    );

    row.append(name, image);

    container.append(row);

  }

}

function readSettings() {

  const pool = [];

  for (let i = 0; i < 7; i++) {

    const name = $(`p60MapName${i}`)
      .value.trim().toUpperCase();

    const image = $(`p60MapImage${i}`)
      .value.trim();

    if (!name) {

      throw new Error(
        `MAP ${i + 1}の名前を入力してください`
      );

    }

    if (/[.#$\[\]\/\u0000-\u001f\u007f]/.test(name)) {

      throw new Error(
        "マップ名に使用できない文字があります"
      );

    }

    if (image && !safeUrl(image)) {

      throw new Error(
        `${name}の画像URLはHTTPSで指定してください`
      );

    }

    pool.push({

      name,

      image: image ? safeUrl(image) : ""

    });

  }

  if (new Set(pool.map(m => m.name)).size !== 7) {

    throw new Error(
      "マップ名が重複しています"
    );

  }

  return {

    format:
      $("p60AdminFormat").value === "1"
        ? 1
        : 3,

    firstTeam:
      $("p60FirstTeam").value,

    mode:
      $("p60Mode").value,

    pool

  };

}

function syncSettings(current) {

  if (dirty) return;

  $("p60AdminFormat").value =
    String(current.format);

  $("p60FirstTeam").value =
    current.firstTeam;

  $("p60Mode").value =
    current.mode;

  current.pool.forEach((map, index) => {

    $(`p60MapName${index}`).value =
      map.name || "";

    $(`p60MapImage${index}`).value =
      map.image || "";

  });

}


/* ==========================================
   SAFE FIREBASE WRITE
========================================== */

async function changeState(
  updater,
  successMessage,
  clearDirty = false
) {

  if (!signedIn || !ready || busy) return;

  busy = true;

  render(true);

  try {

    const result = await runTransaction(

      vetoRef,

      raw => {

        const current = getState(raw);

        return updater(current);

      },

      { applyLocally: false }

    );

    if (!result.committed) {

      throw new Error(

        "操作条件が変更されています。再確認してください"

      );

    }

    match.mapVeto = result.snapshot.val();

    if (clearDirty) {

      dirty = false;

    }

    status(successMessage);

  } catch (error) {

    console.error("Phase 6.0:", error);

    status(`操作失敗: ${error.message}`);

  } finally {

    busy = false;

    render(true);

  }

}


/* ==========================================
   SAVE SETTINGS / START
========================================== */

async function saveSettings(start = false) {

  let settings;

  try {

    settings = readSettings();

  } catch (error) {

    status(error.message);

    return;

  }

  await changeState(

    current => {

      if (current.started) return;

      return {

        ...settings,

        started: start,

        history: [],

        attacks: {}

      };

    },

    start
      ? "MAP VETOを開始しました"
      : "設定を保存しました",

    true

  );

}


/* ==========================================
   BAN / PICK ACTION
========================================== */

async function selectMap(mapName) {

  const before = state();

  const expectedHistory =
    JSON.stringify(before.history);

  const expectedPool =
    JSON.stringify(before.pool);

  const manualTeam =
    $("p60ManualTeam").value;

  const manualAction =
    $("p60ManualAction").value;

  await changeState(

    current => {

      if (!current.started) return;

      if (

        JSON.stringify(current.history)
          !== expectedHistory ||

        JSON.stringify(current.pool)
          !== expectedPool

      ) return;

      const result = getResult(current);

      if (result.complete) return;

      if (current.history.length >= 6) return;

      if (!result.available.some(
        map => map.name === mapName
      )) return;

      let step;

      if (current.mode === "manual") {

        step = {

          team: manualTeam,

          action: manualAction

        };

      } else {

        step =
          getSteps(current)[current.history.length];

      }

      if (!step) return;

      if (!["A", "B"].includes(step.team)) return;

      if (!["BAN", "PICK"].includes(step.action)) {
        return;
      }

      const maxBans =
        current.format === 1 ? 6 : 4;

      const maxPicks =
        current.format === 1 ? 0 : 2;

      if (

        step.action === "BAN" &&

        result.bans.length >= maxBans

      ) return;

      if (

        step.action === "PICK" &&

        result.picks.length >= maxPicks

      ) return;

      return {

        ...current,

        history: [

          ...current.history,

          {

            map: mapName,

            team: step.team,

            action: step.action

          }

        ]

      };

    },

    `${mapName}を更新しました`

  );

}


/* ==========================================
   UNDO
========================================== */

async function undo() {

  const expected =
    JSON.stringify(state().history);

  await changeState(

    current => {

      if (

        JSON.stringify(current.history)
          !== expected ||

        !current.history.length

      ) return;

      const next = {

        ...current,

        history: current.history.slice(0, -1)

      };

      const selected = getResult(next).selected;

      next.attacks = Object.fromEntries(

        Object.entries(current.attacks)

          .filter(([name]) =>

            selected.some(
              item => item.map === name
            )

          )

      );

      return next;

    },

    "直前の操作を取り消しました"

  );

}


/* ==========================================
   RESET
========================================== */

async function reset() {

  if (!confirm(

    "MAP VETOの進行状況をリセットしますか？"

  )) return;

  await changeState(

    current => ({

      ...current,

      started: false,

      history: [],

      attacks: {}

    }),

    "MAP VETOをリセットしました",

    true

  );

}


/* ==========================================
   ATTACK SIDE
========================================== */

async function saveAttack(mapName, team) {

  if (!["", "A", "B"].includes(team)) return;

  await changeState(

    current => {

      const selected = getResult(current).selected;

      if (!selected.some(
        item => item.map === mapName
      )) return;

      const attacks = {

        ...current.attacks

      };

      if (team) {

        attacks[mapName] = team;

      } else {

        delete attacks[mapName];

      }

      return {

        ...current,

        attacks

      };

    },

    `${mapName}のATTACK SIDEを更新しました`

  );

}


/* ==========================================
   MAP BUTTONS
========================================== */

function renderMapButtons(current, result) {

  const container = $("p60AdminMaps");

  container.replaceChildren();

  current.pool.forEach(map => {

    const history = current.history.find(

      item => item.map === map.name

    );

    const selected = result.selected.find(

      item => item.map === map.name

    );

    const button = node(
      "button",
      "",
      map.name
    );

    button.type = "button";

    const url = safeUrl(map.image);

    if (url) {

      button.style.backgroundImage =

        `linear-gradient(
          rgba(8,14,24,.65),
          rgba(8,14,24,.85)
        ), url("${url.replace(/"/g, "%22")}")`;

    }

    if (history) {

      button.classList.add(

        history.action === "BAN"
          ? "is-ban"
          : "is-pick"

      );

      button.textContent =

        `${map.name}\n${history.action === "BAN" ? "VETO" : "PICK"}\n${teamName(match, history.team)}`;

    } else if (selected) {

      button.classList.add("is-final");

      button.textContent =

        `${map.name}\n${selected.type}`;

    }

    button.disabled =

      busy ||

      !signedIn ||

      !ready ||

      !current.started ||

      Boolean(history) ||

      result.complete;

    button.addEventListener(

      "click",

      () => selectMap(map.name)

    );

    container.append(button);

  });

}


/* ==========================================
   SIDE SETTINGS
========================================== */

function renderSides(current, result) {

  const container = $("p60SideSettings");

  container.replaceChildren();

  for (let i = 0; i < current.format; i++) {

    const item = result.selected[i];

    const row = node(
      "div",
      "p60-side-row"
    );

    const title = node(

      "strong",

      "",

      `MAP 0${i + 1} — ${item?.map || "TBD"}`

    );

    row.append(title);

    if (!item) {

      row.append(

        node(
          "div",
          "",
          "マップ確定待ち"
        )

      );

      container.append(row);

      continue;

    }

    row.append(

      node(

        "div",

        "",

        item.type === "PICK"

          ? `PICK: ${teamName(match, item.team)}`

          : item.type

      )

    );

    const label = node(
      "label",
      "",
      "ATTACK SIDE"
    );

    const select = document.createElement("select");

    select.id = `p60Attack${i}`;

    label.htmlFor = select.id;

    select.append(

      option("", "未選択"),

      option("A", teamName(match, "A")),

      option("B", teamName(match, "B"))

    );

    select.value =
      current.attacks[item.map] || "";

    select.disabled =
      busy || !signedIn || !ready;

    select.addEventListener(

      "change",

      () => saveAttack(
        item.map,
        select.value
      )

    );

    const attack = current.attacks[item.map];

    const defense = attack === "A"

      ? "B"

      : attack === "B"

        ? "A"

        : "";

    row.append(

      label,

      select,

      node(

        "div",

        "",

        `DEFENSE: ${teamName(match, defense)}`

      )

    );

    container.append(row);

  }

}


/* ==========================================
   HISTORY
========================================== */

function renderHistory(current) {

  const container = $("p60AdminHistory");

  container.replaceChildren();

  if (!current.history.length) {

    container.textContent =
      "操作履歴はありません";

    return;

  }

  current.history.forEach((item, index) => {

    container.append(

      node(

        "div",

        "p60-admin-history",

        `${String(index + 1).padStart(2, "0")} / ${teamName(match, item.team)} / ${item.action === "BAN" ? "VETO" : "PICK"} / ${item.map}`

      )

    );

  });

}


/* ==========================================
   MAIN RENDER
========================================== */

function render(force = false) {

  const panel = $("p60Panel");

  if (!panel) return;

  panel.hidden = !signedIn;

  if (!signedIn) return;

  const current = state();

  const result = getResult(current);

  const signature = JSON.stringify([

    current,

    teamName(match, "A"),

    teamName(match, "B"),

    busy,

    ready

  ]);

  if (!force && signature === lastRender) return;

  lastRender = signature;

  createPoolInputs();

  syncSettings(current);

  const locked =
    current.started || busy || !ready;

  [

    "p60AdminFormat",

    "p60FirstTeam",

    "p60Mode",

    "p60SaveSettings",

    "p60Start"

  ].forEach(id => {

    $(id).disabled = locked;

  });

  for (let i = 0; i < 7; i++) {

    $(`p60MapName${i}`).disabled = locked;

    $(`p60MapImage${i}`).disabled = locked;

  }

  ["p60FirstTeam", "p60ManualTeam"]
    .forEach(id => {

      const select = $(id);

      select.options[0].textContent =
        teamName(match, "A");

      select.options[1].textContent =
        teamName(match, "B");

    });

  $("p60ManualControls").hidden =

    current.mode !== "manual" ||

    !current.started ||

    result.complete;

  const banLimit =
    current.format === 1 ? 6 : 4;

  const pickLimit =
    current.format === 1 ? 0 : 2;

  const actionSelect = $("p60ManualAction");

  actionSelect.options[0].disabled =
    result.bans.length >= banLimit;

  actionSelect.options[1].disabled =
    result.picks.length >= pickLimit;

  if (

    actionSelect.value === "PICK" &&

    actionSelect.options[1].disabled

  ) {

    actionSelect.value = "BAN";

  }

  if (

    actionSelect.value === "BAN" &&

    actionSelect.options[0].disabled &&

    !actionSelect.options[1].disabled

  ) {

    actionSelect.value = "PICK";

  }

  $("p60ManualTeam").disabled =
    busy || !ready;

  actionSelect.disabled =
    busy || !ready;

  $("p60Undo").disabled =

    busy ||

    !ready ||

    !current.history.length;

  $("p60Reset").disabled =

    busy ||

    !ready ||

    !current.started;

  const turn = $("p60AdminTurn");

  if (!ready) {

    turn.textContent =
      "CONNECTING TO FIREBASE";

  } else if (result.complete) {

    turn.textContent =
      "VETO COMPLETE";

  } else if (!current.started) {

    turn.textContent =
      "WAITING FOR START";

  } else if (current.mode === "manual") {

    turn.textContent =

      `MANUAL MODE / ${current.history.length}/6`;

  } else {

    const step =
      getSteps(current)[current.history.length];

    turn.textContent = step

      ? `${teamName(match, step.team)} — ${step.action === "BAN" ? "VETO" : "PICK"}`

      : "WAITING";

  }

  renderMapButtons(current, result);

  renderSides(current, result);

  renderHistory(current);

}


/* ==========================================
   EVENTS
========================================== */

function bindEvents() {

  createPoolInputs();

  [

    "p60AdminFormat",

    "p60FirstTeam",

    "p60Mode"

  ].forEach(id => {

    $(id).addEventListener(

      "change",

      () => dirty = true

    );

  });

  $("p60SaveSettings").addEventListener(

    "click",

    () => saveSettings(false)

  );

  $("p60Start").addEventListener(

    "click",

    () => saveSettings(true)

  );

  $("p60Undo").addEventListener(

    "click",

    undo

  );

  $("p60Reset").addEventListener(

    "click",

    reset

  );

}


/* ==========================================
   INITIALIZE
========================================== */

function initAdmin() {

  if (!mountAdmin()) {

    const observer = new MutationObserver(() => {

      if (mountAdmin()) {

        observer.disconnect();

        render(true);

      }

    });

    observer.observe(

      document.body,

      {

        childList: true,

        subtree: true

      }

    );

  }

  onAuthStateChanged(auth, user => {

    signedIn = Boolean(user);

    render(true);

  });

  onValue(matchRef, snapshot => {

    match = snapshot.val() || {};

    ready = true;

    render();

  }, error => {

    ready = false;

    render(true);

    status(`Firebase接続エラー: ${error.message}`);

  });

}

if (document.readyState === "loading") {

  document.addEventListener(

    "DOMContentLoaded",

    initAdmin,

    { once: true }

  );

} else {

  initAdmin();

}

/* ==========================================
   PHASE 6.0.1 - BACKGROUND SETTINGS
========================================== */

import { child, update } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

const p601BackgroundRef = child(

  matchRef,

  "mapVetoBackground"

);

let p601BackgroundDirty = false;

let p601BackgroundBusy = false;

let p601BackgroundReady = false;

let p601BackgroundData = {};


/* ==========================================
   CREATE BACKGROUND SETTINGS
========================================== */

function p601MountBackgroundSettings() {

  if ($("p601BackgroundSettings")) {

    return true;

  }

  const parent = $("p60Panel");

  if (!parent) return false;

  const section = document.createElement("section");

  section.id = "p601BackgroundSettings";

  section.innerHTML = `

    <h3>MAP VETO BACKGROUND</h3>

    <div class="p60-admin-field">

      <label for="p601BackgroundURL">

        BACKGROUND IMAGE URL

      </label>

      <input

        type="url"

        id="p601BackgroundURL"

        placeholder="https://..."

      >

    </div>

    <div id="p601BackgroundPreview"></div>

    <div class="p60-admin-field">

      <label for="p601BackgroundDarkness">

        BACKGROUND DARKNESS

        <span id="p601DarknessValue">45%</span>

      </label>

      <input

        type="range"

        id="p601BackgroundDarkness"

        min="0"

        max="100"

        step="1"

        value="45"

      >

    </div>

    <div class="p60-admin-actions">

      <button

        type="button"

        id="p601SaveBackground"

      >

        SAVE BACKGROUND

      </button>

      <button

        type="button"

        id="p601ResetBackground"

      >

        RESET BACKGROUND

      </button>

    </div>

    <div id="p601BackgroundStatus"></div>

  `;

  parent.appendChild(section);

  $("p601BackgroundURL").addEventListener(

    "input",

    () => {

      p601BackgroundDirty = true;

      p601UpdatePreview();

    }

  );

  $("p601BackgroundDarkness").addEventListener(

    "input",

    () => {

      p601BackgroundDirty = true;

      p601UpdatePreview();

    }

  );

  $("p601SaveBackground").addEventListener(

    "click",

    () => p601SaveBackground(false)

  );

  $("p601ResetBackground").addEventListener(

    "click",

    () => p601SaveBackground(true)

  );

  return true;

}


/* ==========================================
   PREVIEW
========================================== */

function p601UpdatePreview() {

  const url = safeUrl(

    $("p601BackgroundURL").value.trim()

  );

  const darkness = Number(

    $("p601BackgroundDarkness").value

  );

  $("p601DarknessValue").textContent =

    `${darkness}%`;

  const preview = $("p601BackgroundPreview");

  const opacity = darkness / 100;

  preview.style.backgroundImage = url

    ? `linear-gradient(
        rgba(8,14,24,${opacity}),
        rgba(8,14,24,${opacity})
      ), url(${JSON.stringify(url)})`

    : `linear-gradient(
        115deg,
        #14252e,
        #080e18 50%,
        #281a25
      )`;

}


/* ==========================================
   SYNC SETTINGS
========================================== */

function p601SyncBackground() {

  if (!$("p601BackgroundSettings")) return;

  const disabled =

    !signedIn ||

    !p601BackgroundReady ||

    p601BackgroundBusy;

  [

    "p601BackgroundURL",

    "p601BackgroundDarkness",

    "p601SaveBackground",

    "p601ResetBackground"

  ].forEach(id => {

    $(id).disabled = disabled;

  });

  if (p601BackgroundDirty) return;

  $("p601BackgroundURL").value =

    p601BackgroundData.imageUrl || "";

  $("p601BackgroundDarkness").value =

    p601BackgroundData.darkness ?? 45;

  p601UpdatePreview();

}


/* ==========================================
   SAVE / RESET BACKGROUND
========================================== */

async function p601SaveBackground(reset = false) {

  if (

    !signedIn ||

    !p601BackgroundReady ||

    p601BackgroundBusy

  ) return;

  const rawUrl =

    $("p601BackgroundURL").value.trim();

  const url = reset ? "" : safeUrl(rawUrl);

  const status = $("p601BackgroundStatus");

  if (!reset && rawUrl && !url) {

    status.textContent =

      "HTTPSの画像URLを入力してください";

    return;

  }

  if (reset && !confirm(

    "背景画像を初期設定に戻しますか？"

  )) return;

  const settings = {

    imageUrl: url,

    darkness: reset

      ? 45

      : Number($("p601BackgroundDarkness").value)

  };

  p601BackgroundBusy = true;

  p601SyncBackground();

  try {

    await update(

      p601BackgroundRef,

      settings

    );

    p601BackgroundData = settings;

    p601BackgroundDirty = false;

    status.textContent = reset

      ? "背景を初期設定に戻しました"

      : "背景画像を保存しました";

  } catch (error) {

    status.textContent =

      `保存失敗: ${error.message}`;

  } finally {

    p601BackgroundBusy = false;

    p601SyncBackground();

  }

}


/* ==========================================
   INITIALIZE
========================================== */

function p601InitBackgroundSettings() {

  if (!p601MountBackgroundSettings()) {

    const observer = new MutationObserver(() => {

      if (p601MountBackgroundSettings()) {

        observer.disconnect();

        p601SyncBackground();

      }

    });

    observer.observe(document.body, {

      childList: true,

      subtree: true

    });

  }

  onAuthStateChanged(auth, () => {

    p601SyncBackground();

  });

  onValue(p601BackgroundRef, snapshot => {

    p601BackgroundData = snapshot.val() || {};

    p601BackgroundReady = true;

    p601SyncBackground();

  }, error => {

    p601BackgroundReady = false;

    p601SyncBackground();

    const status = $("p601BackgroundStatus");

    if (status) {

      status.textContent =

        `接続エラー: ${error.message}`;

    }

  });

  p601SyncBackground();

}

if (document.readyState === "loading") {

  document.addEventListener(

    "DOMContentLoaded",

    p601InitBackgroundSettings,

    { once: true }

  );

} else {

  p601InitBackgroundSettings();

}
