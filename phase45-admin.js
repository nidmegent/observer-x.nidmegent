
/* ==========================================
   OBSERVER X
   PHASE 4.5 - BRANDING ADMIN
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
const auth = getAuth(app);
const db = getDatabase(app);
const matchRef = ref(db, `matches/${MATCH_ID}`);

const defaults = {
  visible: false,
  logoUrl: "",
  x: 1540,
  y: 4,
  width: 350,
  height: 65
};

let signedIn = false;
let match = null;
let busy = false;

const $ = id => document.getElementById(id);

/* ===== SPONSOR SETTINGS ===== */

function createSponsorSettings() {
  const parent = $("p37Panel");

  if (!parent || $("p45SponsorSettings")) return;

  const section = document.createElement("div");

  section.id = "p45SponsorSettings";
  section.className = "p45-settings";

  section.innerHTML = `
    <h3>SPONSOR LOGO SETTINGS</h3>
    <p class="p45-description">
      スポンサーロゴ・OBS表示設定
    </p>

    <div class="p45-preview">
      <img id="p45LogoPreview" alt="" hidden>
      <span id="p45PreviewEmpty">NO SPONSOR LOGO</span>
    </div>

    <label>
      LOGO IMAGE URL
      <input type="url" id="p45LogoUrl"
        placeholder="https://example.com/logo.png">
    </label>

    <div class="p45-grid">

      <label>
        POSITION X
        <input type="number" id="p45X"
          min="0" max="1920" value="1540">
      </label>

      <label>
        POSITION Y
        <input type="number" id="p45Y"
          min="0" max="1080" value="4">
      </label>

      <label>
        WIDTH
        <input type="number" id="p45Width"
          min="1" max="1920" value="350">
      </label>

      <label>
        HEIGHT
        <input type="number" id="p45Height"
          min="1" max="1080" value="65">
      </label>

    </div>

    <div id="p45SponsorState" class="p45-state">
      HIDDEN
    </div>

    <div class="p45-buttons">
      <button type="button" id="p45Show">
        SHOW LOGO
      </button>

      <button type="button" id="p45Hide">
        HIDE LOGO
      </button>

      <button type="button" id="p45Save">
        SAVE SETTINGS
      </button>

      <button type="button" id="p45Reset">
        RESET LAYOUT
      </button>
    </div>

    <p id="p45SponsorStatus" role="status"></p>
  `;

  parent.appendChild(section);

  const fields = [
    "p45LogoUrl",
    "p45X",
    "p45Y",
    "p45Width",
    "p45Height"
  ];

  fields.forEach(id => {
    $(id).addEventListener("input", () => {
      $(id).dataset.dirty = "true";

      if (id === "p45LogoUrl") {
        updatePreview($(id).value);
      }
    });
  });

  $("p45Show").onclick = () => saveSponsor(true);

  $("p45Hide").onclick = () => writeChanges(
    { "branding/sponsor/visible": false },
    "ロゴを非表示にしました",
    "p45SponsorStatus"
  );

  $("p45Save").onclick = () => saveSponsor();

  $("p45Reset").onclick = async () => {
    const success = await writeChanges(
      {
        "branding/sponsor/x": defaults.x,
        "branding/sponsor/y": defaults.y,
        "branding/sponsor/width": defaults.width,
        "branding/sponsor/height": defaults.height
      },
      "初期レイアウトに戻しました",
      "p45SponsorStatus"
    );

    if (success) {
      fields.slice(1).forEach(id => {
        delete $(id).dataset.dirty;
      });

      render();
    }
  };

  render();
}

/* ===== SUBTITLE SETTINGS ===== */

function createSubtitleSettings() {
  const parent = $("p43Panel");

  if (!parent || $("p45SubtitleSettings")) return;

  const section = document.createElement("div");

  section.id = "p45SubtitleSettings";
  section.className = "p45-settings";

  section.innerHTML = `
    <h3>TOURNAMENT SUBTITLE</h3>

    <p class="p45-description">
      ROUND HISTORYの大会サブタイトル
    </p>

    <label>
      サブタイトル
      <input type="text" id="p45Subtitle"
        maxlength="100"
        placeholder="GRAND FINAL / BEST OF 3">
    </label>

    <div class="p45-buttons">
      <button type="button" id="p45SaveSubtitle">
        SAVE SUBTITLE
      </button>

      <button type="button" id="p45ClearSubtitle">
        CLEAR SUBTITLE
      </button>
    </div>

    <p id="p45SubtitleStatus" role="status"></p>
  `;

  parent.appendChild(section);

  $("p45Subtitle").addEventListener("input", () => {
    $("p45Subtitle").dataset.dirty = "true";
  });

  $("p45SaveSubtitle").onclick = () => {
    saveSubtitle($("p45Subtitle").value.trim());
  };

  $("p45ClearSubtitle").onclick = () => {
    saveSubtitle("");
  };

  render();
}

/* ===== IMAGE VALIDATION ===== */

function validImageUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function updatePreview(value) {
  const img = $("p45LogoPreview");
  const empty = $("p45PreviewEmpty");

  if (!img || !empty) return;

  const url = value.trim();

  if (!validImageUrl(url)) {
    img.hidden = true;
    img.removeAttribute("src");
    empty.hidden = false;
    empty.textContent = "NO SPONSOR LOGO";
    return;
  }

  if (img.getAttribute("src") === url) return;

  img.hidden = true;
  empty.hidden = false;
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

/* ===== FIREBASE UPDATE ===== */

async function writeChanges(changes, message, statusId) {
  if (!signedIn || !match || busy) return false;

  busy = true;
  render();

  try {
    await update(matchRef, changes);

    $(statusId).textContent = message;
    return true;

  } catch (error) {
    $(statusId).textContent =
      "更新エラー: " + error.message;

    console.error("Phase 4.5:", error);
    return false;

  } finally {
    busy = false;
    render();
  }
}

/* ===== SAVE SPONSOR ===== */

async function saveSponsor(visible) {
  const logoUrl = $("p45LogoUrl").value.trim();

  const inputs = [
    $("p45X"),
    $("p45Y"),
    $("p45Width"),
    $("p45Height")
  ];

  if (logoUrl && !validImageUrl(logoUrl)) {
    $("p45SponsorStatus").textContent =
      "HTTPSの画像URLを入力してください";
    return;
  }

  if (visible === true && !logoUrl) {
    $("p45SponsorStatus").textContent =
      "ロゴ画像URLを入力してください";
    return;
  }

  if (inputs.some(input =>
    !input.value.trim() ||
    !input.checkValidity() ||
    !Number.isInteger(Number(input.value))
  )) {
    $("p45SponsorStatus").textContent =
      "位置・サイズの数値を確認してください";
    return;
  }

  const [x, y, width, height] =
    inputs.map(input => Number(input.value));

  if (x + width > 1920 || y + height > 1080) {
    $("p45SponsorStatus").textContent =
      "ロゴが画面外にはみ出しています";
    return;
  }

  const changes = {
    "branding/sponsor/logoUrl": logoUrl,
    "branding/sponsor/x": x,
    "branding/sponsor/y": y,
    "branding/sponsor/width": width,
    "branding/sponsor/height": height
  };

  if (typeof visible === "boolean") {
    changes["branding/sponsor/visible"] = visible;
  }

  if (!logoUrl) {
    changes["branding/sponsor/visible"] = false;
  }

  const success = await writeChanges(
    changes,
    "スポンサーロゴ設定を保存しました",
    "p45SponsorStatus"
  );

  if (success) {
    [$("p45LogoUrl"), ...inputs].forEach(input => {
      delete input.dataset.dirty;
    });

    render();
  }
}

/* ===== SAVE SUBTITLE ===== */

async function saveSubtitle(value) {
  const success = await writeChanges(
    { "roundHistoryUI/subtitle": value },
    value
      ? "サブタイトルを保存しました"
      : "サブタイトルを削除しました",
    "p45SubtitleStatus"
  );

  if (success) {
    delete $("p45Subtitle").dataset.dirty;
    render();
  }
}

/* ===== RENDER ===== */

function render() {
  const sponsor = {
    ...defaults,
    ...(match?.branding?.sponsor || {})
  };

  if ($("p45SponsorSettings")) {
    const fields = {
      p45LogoUrl: sponsor.logoUrl,
      p45X: sponsor.x,
      p45Y: sponsor.y,
      p45Width: sponsor.width,
      p45Height: sponsor.height
    };

    Object.entries(fields).forEach(([id, value]) => {
      const input = $(id);

      if (input.dataset.dirty !== "true") {
        input.value = value;
      }
    });

    updatePreview($("p45LogoUrl").value);

    const visible =
      sponsor.visible === true && !!sponsor.logoUrl;

    $("p45SponsorState").textContent =
      visible ? "LIVE ON OBS" : "HIDDEN";

    $("p45SponsorState").classList.toggle(
      "is-visible", visible
    );
  }

  if ($("p45Subtitle")) {
    if ($("p45Subtitle").dataset.dirty !== "true") {
      $("p45Subtitle").value =
        match?.roundHistoryUI?.subtitle || "";
    }
  }

  document.querySelectorAll(
    ".p45-settings button, .p45-settings input"
  ).forEach(element => {
    element.disabled = !signedIn || !match || busy;
  });
}

/* ===== INITIALIZE ===== */

function mountSettings() {
  createSponsorSettings();
  createSubtitleSettings();
}

const observer = new MutationObserver(mountSettings);

observer.observe(document.body, {
  childList: true,
  subtree: true
});

mountSettings();

onAuthStateChanged(auth, user => {
  signedIn = !!user;
  render();
});

onValue(matchRef, snapshot => {
  match = snapshot.val();
  render();
}, error => {
  match = null;
  render();
  console.error("Phase 4.5:", error);
});
