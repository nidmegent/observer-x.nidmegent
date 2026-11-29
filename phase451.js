
/* ==========================================
   OBSERVER X
   PHASE 4.5.1 - SPONSOR ROTATION
========================================== */

import { getApps, initializeApp } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import { getAuth, onAuthStateChanged } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import { getDatabase, ref, onValue, update } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

import { firebaseConfig, MATCH_ID } from
  "./firebase-config.js";

const app = getApps()[0] || initializeApp(firebaseConfig);
const db = getDatabase(app);
const matchRef = ref(db, `matches/${MATCH_ID}`);

const MAX_LOGOS = 10;

const defaults = {
  visible: false,
  interval: 5,
  x: 1540,
  y: 4,
  width: 350,
  height: 65
};

const $ = id => document.getElementById(id);

let match = null;
let signedIn = false;
let busy = false;
let dirty = false;

/* ===== NORMALIZE DATA ===== */

function validUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function getSettings() {
  const branding = match?.branding || {};
  const legacy = branding.sponsor || {};
  const rotation = branding.sponsorRotation;

  const data = {
    ...defaults,
    ...legacy,
    ...(rotation || {})
  };

  data.logos = Array.from(
    { length: MAX_LOGOS },
    (_, i) => {
      const item = rotation
        ? rotation.logos?.[i]
        : i === 0 && legacy.logoUrl
          ? {
              name: "SPONSOR 01",
              url: legacy.logoUrl,
              enabled: true
            }
          : null;

      return {
        name: String(item?.name || ""),
        url: String(item?.url || ""),
        enabled: item?.enabled !== false
      };
    }
  );

  data.interval = Math.max(
    2, Math.min(120, Number(data.interval) || 5)
  );

  return data;
}

/* ==========================================
   ADMIN
========================================== */

function mountAdmin() {
  const parent = $("p37Panel");

  if (!parent || $("p451Panel")) return;

  const panel = document.createElement("section");

  panel.id = "p451Panel";
  panel.className = "p45-settings";

  panel.innerHTML = `
    <h3>SPONSOR ROTATION SYSTEM</h3>

    <p class="p45-description">
      PHASE 4.5.1 / 最大10枚
    </p>

    <div class="p451-admin-preview">
      <img id="p451PreviewImage" alt="" hidden>
      <span id="p451PreviewEmpty">
        NO SPONSOR LOGO
      </span>
    </div>

    <div class="p45-grid">

      <label>
        ROTATION INTERVAL (秒)
        <input id="p451Interval" type="number"
          min="2" max="120" value="5">
      </label>

      <label>
        POSITION X
        <input id="p451X" type="number"
          min="0" max="1920">
      </label>

      <label>
        POSITION Y
        <input id="p451Y" type="number"
          min="0" max="1080">
      </label>

      <label>
        WIDTH
        <input id="p451Width" type="number"
          min="1" max="1920">
      </label>

      <label>
        HEIGHT
        <input id="p451Height" type="number"
          min="1" max="1080">
      </label>

    </div>

    <div id="p451State" class="p45-state">
      HIDDEN
    </div>

    <h3>SPONSOR LIST</h3>

    <div id="p451List"></div>

    <div class="p45-buttons">
      <button type="button" id="p451Show">
        SHOW ROTATION
      </button>

      <button type="button" id="p451Hide">
        HIDE ROTATION
      </button>

      <button type="button" id="p451Save">
        SAVE SETTINGS
      </button>

      <button type="button" id="p451Reset">
        RESET LAYOUT
      </button>
    </div>

    <p id="p451Status" role="status"></p>
  `;

  parent.appendChild(panel);

  for (let i = 0; i < MAX_LOGOS; i++) {
    createLogoSlot(i);
  }

  panel.addEventListener("input", () => {
    dirty = true;
  });

  $("p451Show").onclick = () => saveSettings(true);
  $("p451Save").onclick = () => saveSettings();

  $("p451Hide").onclick = hideRotation;

  $("p451Reset").onclick = () => {
    $("p451X").value = defaults.x;
    $("p451Y").value = defaults.y;
    $("p451Width").value = defaults.width;
    $("p451Height").value = defaults.height;

    dirty = true;

    $("p451Status").textContent =
      "初期位置に戻しました。SAVE SETTINGSで保存してください。";
  };

  renderAdmin(true);
}

/* ===== LOGO SLOT ===== */

function createLogoSlot(index) {
  const slot = document.createElement("div");

  slot.className = "p451-slot";

  slot.innerHTML = `
    <div class="p451-slot-header">

      <strong>
        SPONSOR ${String(index + 1).padStart(2, "0")}
      </strong>

      <label class="p451-toggle">
        <input type="checkbox"
          id="p451Enabled${index}" checked>
        ON
      </label>

    </div>

    <label>
      SPONSOR NAME
      <input type="text"
        id="p451Name${index}"
        maxlength="80"
        placeholder="スポンサー名">
    </label>

    <label>
      IMAGE URL
      <input type="url"
        id="p451Url${index}"
        placeholder="https://example.com/logo.png">
    </label>

    <div class="p45-buttons">

      <button type="button"
        id="p451Preview${index}">
        PREVIEW
      </button>

      <button type="button"
        class="p451-delete"
        id="p451Delete${index}">
        CLEAR
      </button>

    </div>
  `;

  $("p451List").appendChild(slot);

  $(`p451Preview${index}`).onclick = () => {
    previewLogo($(`p451Url${index}`).value.trim());
  };

  $(`p451Delete${index}`).onclick = () => {
    $(`p451Name${index}`).value = "";
    $(`p451Url${index}`).value = "";
    $(`p451Enabled${index}`).checked = false;

    dirty = true;

    $("p451Status").textContent =
      "入力を削除しました。SAVE SETTINGSで保存してください。";

    previewLogo("");
  };
}

/* ===== PREVIEW ===== */

function previewLogo(url) {
  const img = $("p451PreviewImage");
  const empty = $("p451PreviewEmpty");

  img.hidden = true;
  empty.hidden = false;

  img.onload = null;
  img.onerror = null;

  if (!validUrl(url)) {
    img.removeAttribute("src");
    empty.textContent = "NO SPONSOR LOGO";
    return;
  }

  empty.textContent = "LOADING...";

  img.onload = () => {
    img.hidden = false;
    empty.hidden = true;
  };

  img.onerror = () => {
    img.hidden = true;
    empty.hidden = false;
    empty.textContent = "IMAGE LOAD FAILED";
  };

  img.src = url;
}

/* ===== RENDER ADMIN ===== */

function renderAdmin(force = false) {
  const panel = $("p451Panel");

  if (!panel) return;

  const data = getSettings();

  if (force || !dirty) {
    $("p451Interval").value = data.interval;
    $("p451X").value = data.x;
    $("p451Y").value = data.y;
    $("p451Width").value = data.width;
    $("p451Height").value = data.height;

    data.logos.forEach((logo, i) => {
      $(`p451Name${i}`).value = logo.name;
      $(`p451Url${i}`).value = logo.url;
      $(`p451Enabled${i}`).checked = logo.enabled;
    });
  }

  const count = data.logos.filter(
    logo => logo.enabled && validUrl(logo.url)
  ).length;

  const visible = data.visible === true && count > 0;

  $("p451State").textContent = visible
    ? `LIVE ON OBS / ${count} LOGOS`
    : "HIDDEN";

  $("p451State").classList.toggle(
    "is-visible", visible
  );

  panel.querySelectorAll("button, input")
    .forEach(element => {
      element.disabled = !signedIn || !match || busy;
    });
}

/* ===== SAVE SETTINGS ===== */

async function saveSettings(visible) {
  if (!signedIn || !match || busy) return;

  const status = $("p451Status");

  const fields = [
    $("p451Interval"),
    $("p451X"),
    $("p451Y"),
    $("p451Width"),
    $("p451Height")
  ];

  if (fields.some(input =>
    !input.value.trim() ||
    !input.checkValidity() ||
    !Number.isInteger(Number(input.value))
  )) {
    status.textContent = "数値設定を確認してください";
    return;
  }

  const [interval, x, y, width, height] =
    fields.map(input => Number(input.value));

  if (x + width > 1920 || y + height > 1080) {
    status.textContent =
      "表示領域が画面外にはみ出しています";
    return;
  }

  const logos = {};

  for (let i = 0; i < MAX_LOGOS; i++) {
    const url = $(`p451Url${i}`).value.trim();

    if (url && !validUrl(url)) {
      status.textContent =
        `SPONSOR ${i + 1} のURLを確認してください`;
      return;
    }

    logos[i] = {
      name: $(`p451Name${i}`).value.trim(),
      url,
      enabled: $(`p451Enabled${i}`).checked
    };
  }

  const count = Object.values(logos).filter(
    logo => logo.enabled && validUrl(logo.url)
  ).length;

  if (visible === true && count === 0) {
    status.textContent =
      "有効なスポンサーロゴを登録してください";
    return;
  }

  const next = {
    interval,
    x,
    y,
    width,
    height,
    logos,
    visible: count > 0 && (
      typeof visible === "boolean"
        ? visible
        : getSettings().visible === true
    )
  };

  busy = true;
  renderAdmin();

  try {
    await update(matchRef, {
      "branding/sponsorRotation": next
    });

    dirty = false;

    status.textContent =
      `設定を保存しました / 有効ロゴ ${count}枚`;

  } catch (error) {
    status.textContent =
      "保存エラー: " + error.message;

  } finally {
    busy = false;
    renderAdmin();
  }
}

/* ===== HIDE ROTATION ===== */

async function hideRotation() {
  if (!signedIn || !match || busy) return;

  busy = true;
  renderAdmin();

  try {
    const data = getSettings();

    // 旧設定しかない場合はロゴも引き継ぐ
    if (!match.branding?.sponsorRotation) {
      await update(matchRef, {
        "branding/sponsorRotation": {
          ...data,
          visible: false
        }
      });
    } else {
      await update(matchRef, {
        "branding/sponsorRotation/visible": false
      });
    }

    $("p451Status").textContent =
      "ロゴを非表示にしました";

  } catch (error) {
    $("p451Status").textContent =
      "更新エラー: " + error.message;

  } finally {
    busy = false;
    renderAdmin();
  }
}

/* ==========================================
   OVERLAY
========================================== */

let rotationTimer = null;
let rotationVersion = 0;
let rotationSignature = "";
let activeLayer = 0;

/* ===== CREATE HUD ===== */

function createHUD() {
  const stage = $("stage");

  if (!stage) return null;

  let hud = $("p451SponsorHUD");

  if (hud) return hud;

  hud = document.createElement("div");
  hud.id = "p451SponsorHUD";
  hud.hidden = true;

  hud.innerHTML = `
    <img class="p451-logo-layer" alt="">
    <img class="p451-logo-layer" alt="">
  `;

  stage.appendChild(hud);

  return hud;
}

/* ===== STOP ROTATION ===== */

function stopRotation() {
  clearTimeout(rotationTimer);
  rotationTimer = null;

  rotationVersion++;
}

/* ===== PRELOAD IMAGE ===== */

function preloadImage(url) {
  return new Promise(resolve => {
    const image = new Image();

    let finished = false;

    const finish = result => {
      if (finished) return;

      finished = true;
      clearTimeout(timeout);

      image.onload = null;
      image.onerror = null;

      resolve(result);
    };

    const timeout = setTimeout(
      () => finish(false), 8000
    );

    image.onload = () => finish(true);
    image.onerror = () => finish(false);

    image.src = url;
  });
}

/* ===== ROTATE LOGOS ===== */

async function showNextLogo(
  hud, logos, index, version, interval
) {
  if (version !== rotationVersion) return;

  let found = false;

  // 読み込み失敗した画像はスキップ
  for (let i = 0; i < logos.length; i++) {
    const current = (index + i) % logos.length;
    const logo = logos[current];

    const loaded = await preloadImage(logo.url);

    if (version !== rotationVersion) return;

    if (!loaded) continue;

    const layers = hud.querySelectorAll(
      ".p451-logo-layer"
    );

    const nextLayer = 1 - activeLayer;

    layers[nextLayer].src = logo.url;

    layers[nextLayer].classList.add("is-active");
    layers[activeLayer].classList.remove("is-active");

    activeLayer = nextLayer;

    hud.hidden = false;
    found = true;

    if (logos.length > 1) {
      rotationTimer = setTimeout(() => {
        showNextLogo(
          hud,
          logos,
          (current + 1) % logos.length,
          version,
          interval
        );
      }, interval * 1000);
    }

    break;
  }

  if (!found && version === rotationVersion) {
    hud.hidden = true;

    rotationTimer = setTimeout(() => {
      showNextLogo(
        hud, logos, 0, version, interval
      );
    }, interval * 1000);
  }
}

/* ===== UPDATE OVERLAY ===== */

function renderOverlay() {
  const hud = createHUD();

  if (!hud) return;

  const data = getSettings();

  hud.style.left = `${data.x}px`;
  hud.style.top = `${data.y}px`;
  hud.style.width = `${data.width}px`;
  hud.style.height = `${data.height}px`;

  const logos = data.logos.filter(
    logo => logo.enabled && validUrl(logo.url)
  );

  const signature = JSON.stringify({
    visible: data.visible,
    interval: data.interval,
    urls: logos.map(logo => logo.url)
  });

  // スコアやKDA更新では再スタートしない
  if (signature === rotationSignature) return;

  rotationSignature = signature;

  stopRotation();

  if (data.visible !== true || !logos.length) {
    hud.hidden = true;
    return;
  }

  showNextLogo(
    hud,
    logos,
    0,
    rotationVersion,
    data.interval
  );
}

/* ==========================================
   INITIALIZE
========================================== */

function init() {
  if ($("stage")) {
    createHUD();

    onValue(matchRef, snapshot => {
      match = snapshot.val();
      renderOverlay();
    }, error => {
      stopRotation();

      const hud = $("p451SponsorHUD");
      if (hud) hud.hidden = true;

      console.error("Phase 4.5.1:", error);
    });

    return;
  }

  const observer = new MutationObserver(mountAdmin);

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  mountAdmin();

  onAuthStateChanged(getAuth(app), user => {
    signedIn = !!user;
    renderAdmin();
  });

  onValue(matchRef, snapshot => {
    match = snapshot.val();
    renderAdmin();
  }, error => {
    match = null;
    renderAdmin();

    console.error("Phase 4.5.1:", error);
  });
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded", init, { once: true }
  );
} else {
  init();
}
