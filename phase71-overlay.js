/* ==========================================
   OBSERVER X
   PHASE 7.1 - PLAYER HUD OPTIMIZATION
========================================== */

const root = document.documentElement;

let scheduledFrame = null;


/* ==========================================
   CSS VARIABLE READER
========================================== */

function getCSSNumber(name, fallback) {

  const value = parseFloat(

    getComputedStyle(root)

      .getPropertyValue(name)

  );

  return Number.isFinite(value)

    ? value

    : fallback;

}


/* ==========================================
   AUTO TEXT FIT
========================================== */

function fitText(element, maxSize, minSize) {

  if (!element) return;

  if (element.clientWidth <= 0) return;

  const maximum = Math.max(1, maxSize);

  const minimum = Math.min(

    maximum,

    Math.max(1, minSize)

  );

  let size = maximum;

  element.style.fontSize = `${size}px`;


  /* カード内に収まるまで縮小 */

  while (

    element.scrollWidth > element.clientWidth &&

    size > minimum

  ) {

    size = Math.max(minimum, size - 0.5);

    element.style.fontSize = `${size}px`;

  }


  /* 最小サイズでも収まらない場合のみ省略 */

  element.style.textOverflow =

    element.scrollWidth > element.clientWidth

      ? "ellipsis"

      : "clip";

}


/* ==========================================
   FIT ALL PLAYER CARDS
========================================== */

function fitAllPlayers() {

  const nameMax = getCSSNumber(

    "--p71-name-max-size", 14

  );

  const nameMin = getCSSNumber(

    "--p71-name-min-size", 8

  );

  const kdaMax = getCSSNumber(

    "--p71-kda-max-size", 15

  );

  const kdaMin = getCSSNumber(

    "--p71-kda-min-size", 10

  );


  /* PLAYER NAME */

  document.querySelectorAll(

    "#stage .p70-player-name"

  ).forEach(element => {

    fitText(element, nameMax, nameMin);

  });


  /* KDA */

  document.querySelectorAll(

    "#stage .p70-player-kda"

  ).forEach(element => {

    fitText(element, kdaMax, kdaMin);

  });

}


/* ==========================================
   SCHEDULE UPDATE
========================================== */

function scheduleFit() {

  if (scheduledFrame !== null) return;

  scheduledFrame = requestAnimationFrame(() => {

    scheduledFrame = null;

    fitAllPlayers();

  });

}


/* ==========================================
   INITIALIZE
========================================== */

function initPhase71() {

  if (!document.body.classList.contains(

    "p70-overlay-page"

  )) return;


  const rosterLeft = document.getElementById(

    "p70RosterLeft"

  );

  const rosterRight = document.getElementById(

    "p70RosterRight"

  );


  /* FIREBASE再描画の監視 */

  const observer = new MutationObserver(() => {

    scheduleFit();

  });

  [rosterLeft, rosterRight].forEach(roster => {

    if (!roster) return;

    observer.observe(roster, {

      childList: true,

      subtree: true,

      characterData: true

    });

  });


  /* カード幅変更の監視 */

  if ("ResizeObserver" in window) {

    const resizeObserver = new ResizeObserver(() => {

      scheduleFit();

    });

    [rosterLeft, rosterRight].forEach(roster => {

      if (roster) {

        resizeObserver.observe(roster);

      }

    });

  }


  /* OBSウィンドウサイズ変更 */

  window.addEventListener(

    "resize",

    scheduleFit

  );


  /* フォント読み込み完了後に再計算 */

  if (document.fonts?.ready) {

    document.fonts.ready.then(scheduleFit);

  }


  /* INITIAL RENDER */

  scheduleFit();

}


/* ==========================================
   START
========================================== */

if (document.readyState === "loading") {

  document.addEventListener(

    "DOMContentLoaded",

    initPhase71,

    { once: true }

  );

} else {

  initPhase71();

}
