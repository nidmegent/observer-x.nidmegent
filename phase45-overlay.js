
/* ==========================================
   OBSERVER X
   PHASE 4.5 - BRANDING OVERLAY
========================================== */

import { getApps, initializeApp } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import { getDatabase, ref, onValue } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

import { firebaseConfig, MATCH_ID } from
  "./firebase-config.js";

const app = getApps()[0] || initializeApp(firebaseConfig);
const db = getDatabase(app);
const matchRef = ref(db, `matches/${MATCH_ID}`);

let match = {};

const defaults = {
  visible: false,
  logoUrl: "",
  x: 1540,
  y: 4,
  width: 350,
  height: 65
};

/* ===== CREATE SPONSOR HUD ===== */

function createSponsorHUD() {
  const stage = document.getElementById("stage");

  if (!stage) return null;

  let hud = document.getElementById("p45SponsorHUD");

  if (hud) return hud;

  hud = document.createElement("div");

  hud.id = "p45SponsorHUD";
  hud.hidden = true;

  const image = document.createElement("img");

  image.id = "p45SponsorImage";
  image.alt = "";
  image.draggable = false;

  hud.appendChild(image);
  stage.appendChild(hud);

  return hud;
}

/* ===== UPDATE SPONSOR ===== */

function updateSponsorHUD() {
  const hud = createSponsorHUD();

  if (!hud) return;

  const sponsor = {
    ...defaults,
    ...(match.branding?.sponsor || {})
  };

  const image = hud.querySelector("img");
  const url = String(sponsor.logoUrl || "").trim();

  hud.style.setProperty("--p45-x", `${sponsor.x}px`);
  hud.style.setProperty("--p45-y", `${sponsor.y}px`);

  hud.style.setProperty(
    "--p45-width", `${sponsor.width}px`
  );

  hud.style.setProperty(
    "--p45-height", `${sponsor.height}px`
  );

  let valid = false;

  try {
    valid = new URL(url).protocol === "https:";
  } catch {
    valid = false;
  }

  if (sponsor.visible !== true || !valid) {
    hud.hidden = true;
    return;
  }

  if (image.getAttribute("src") !== url) {
    hud.hidden = true;

    image.onload = () => {
      const current = match.branding?.sponsor || {};

      if (
        current.visible === true &&
        current.logoUrl === url
      ) {
        hud.hidden = false;
      }
    };

    image.onerror = () => {
      hud.hidden = true;
      console.warn("Sponsor image load failed");
    };

    image.src = url;

  } else {
    hud.hidden = !(
      image.complete && image.naturalWidth > 0
    );
  }
}

/* ===== ROUND HISTORY SUBTITLE ===== */

function updateSubtitle() {
  const header = document.querySelector(
    "#p43HistoryHUD .p43-hud-header"
  );

  if (!header) return;

  let subtitle = document.getElementById(
    "p45HistorySubtitle"
  );

  if (!subtitle) {
    subtitle = document.createElement("div");

    subtitle.id = "p45HistorySubtitle";
    subtitle.hidden = true;

    header.appendChild(subtitle);
  }

  const value = String(
    match.roundHistoryUI?.subtitle || ""
  ).trim();

  if (subtitle.textContent !== value) {
    subtitle.textContent = value;
  }

  subtitle.hidden = !value;
}

/* ===== INITIALIZE ===== */

function init() {
  createSponsorHUD();
  updateSubtitle();

  // Phase 4.3のHUD生成を検出
  const stage = document.getElementById("stage");

  if (stage) {
    const observer = new MutationObserver(() => {
      updateSubtitle();
    });

    observer.observe(stage, {
      childList: true,
      subtree: true
    });
  }

  onValue(matchRef, snapshot => {
    match = snapshot.val() || {};

    updateSponsorHUD();
    updateSubtitle();

  }, error => {
    console.error("Phase 4.5:", error);
  });
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded", init, { once: true }
  );
} else {
  init();
}
