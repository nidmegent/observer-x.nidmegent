
/* ==========================================
   OBSERVER X
   PHASE 6.1 - TACTICAL MAP TRANSFER
========================================== */

import {

  matchRef,

  getState,

  getResult,

  teamName,

  safeUrl

} from "./phase60-overlay.js?v=600";

import { onValue } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";


/* ==========================================
   VARIABLES
========================================== */

const $ = id => document.getElementById(id);

let initialized = false;

let previousState = null;

let latestState = null;

let queue = [];

let activeEvent = null;

let playing = false;

let generation = 0;

let animations = [];


/* ==========================================
   HELPERS
========================================== */

function wait(ms) {

  return new Promise(resolve => {

    setTimeout(resolve, ms);

  });

}

function same(a, b) {

  return JSON.stringify(a) === JSON.stringify(b);

}

function cssNumber(name, fallback) {

  const value = parseFloat(

    getComputedStyle(document.documentElement)

      .getPropertyValue(name)

  );

  return Number.isFinite(value)

    ? value

    : fallback;

}

function color(value, fallback) {

  return /^#[0-9a-f]{6}$/i.test(value || "")

    ? value

    : fallback;

}

function teamColor(match, team) {

  const theme = match.broadcastTheme || {};

  if (team === "A") {

    return color(theme.teamA, "#35d3e3");

  }

  if (team === "B") {

    return color(theme.teamB, "#ff5369");

  }

  return getComputedStyle(document.documentElement)

    .getPropertyValue("--p61-neutral-color")

    .trim() || "#e6c36b";

}


/* ==========================================
   CREATE ANIMATION LAYER
========================================== */

function createLayer() {

  if ($("p61Layer")) return;

  const stage = $("stage");

  if (!stage) return;

  const layer = document.createElement("div");

  layer.id = "p61Layer";

  layer.hidden = true;

  layer.innerHTML = `

    <div class="p61-backdrop"
      id="p61Backdrop"></div>

    <div class="p61-slash"
      id="p61Slash"></div>

    <div class="p61-slash p61-slash-secondary"
      id="p61SlashSecondary"></div>

    <div class="p61-card"
      id="p61Card">

      <img class="p61-image"
        id="p61Image"
        alt=""
        hidden>

      <div class="p61-shade"></div>

      <div class="p61-map-number"
        id="p61MapNumber"></div>

      <div class="p61-content"
        id="p61Content">

        <div class="p61-action"
          id="p61Action"></div>

        <div class="p61-map-name"
          id="p61MapName"></div>

        <div class="p61-divider"></div>

        <div class="p61-team-name"
          id="p61TeamName"></div>

      </div>

      <div class="p61-scan"
        id="p61Scan"></div>

    </div>

  `;

  stage.append(layer);

}


/* ==========================================
   EVENT GENERATOR
========================================== */

function createEvent(item, state, match) {

  const result = getResult(state);

  const action = item.action || item.type;

  const map = state.pool.find(

    entry => entry.name === item.map

  );

  const isBan = action === "BAN";

  const index = isBan

    ? result.bans.findIndex(

        entry => entry.map === item.map

      )

    : result.selected.findIndex(

        entry => entry.map === item.map

      );

  return {

    action,

    map: item.map,

    team: item.team || null,

    teamName: item.team

      ? teamName(match, item.team)

      : "",

    accent: teamColor(match, item.team),

    image: safeUrl(map?.image),

    index,

    list: isBan ? "veto" : "pick"

  };

}


/* ==========================================
   TARGET CARD
========================================== */

function getTarget(event) {

  if (!event || event.index < 0) {

    return null;

  }

  const list = $(

    event.list === "veto"

      ? "p60VetoList"

      : "p60PickList"

  );

  return list?.children[event.index] || null;

}

function getTargetRect(event) {

  const target = getTarget(event);

  const stage = $("stage");

  if (!target || !stage) return null;

  const stageRect = stage.getBoundingClientRect();

  const targetRect = target.getBoundingClientRect();

  const scaleX = stageRect.width / 1920;

  const scaleY = stageRect.height / 1080;

  if (!scaleX || !scaleY) return null;

  return {

    x: (targetRect.left - stageRect.left) / scaleX,

    y: (targetRect.top - stageRect.top) / scaleY,

    width: targetRect.width / scaleX,

    height: targetRect.height / scaleY

  };

}

function syncHiddenTargets() {

  document.querySelectorAll(

    "#stage .p61-target-hidden"

  ).forEach(card => {

    card.classList.remove("p61-target-hidden");

  });

  const pending = [

    ...(activeEvent ? [activeEvent] : []),

    ...queue

  ];

  pending.forEach(event => {

    getTarget(event)?.classList.add(

      "p61-target-hidden"

    );

  });

}


/* ==========================================
   ANIMATION HELPERS
========================================== */

function animate(node, frames, options) {

  const animation = node.animate(

    frames,

    {

      fill: "forwards",

      ...options

    }

  );

  animations.push(animation);

  return animation;

}

function clearAnimations() {

  animations.forEach(animation => {

    animation.cancel();

  });

  animations = [];

}

function stopAll() {

  generation++;

  queue = [];

  activeEvent = null;

  playing = false;

  clearAnimations();

  const layer = $("p61Layer");

  if (layer) {

    layer.hidden = true;

  }

  syncHiddenTargets();

}


/* ==========================================
   PLAY TACTICAL TRANSFER
========================================== */

async function playEvent(event, token) {

  const layer = $("p61Layer");

  const card = $("p61Card");

  const image = $("p61Image");

  const content = $("p61Content");

  const target = getTargetRect(event);

  if (!target) return;

  const duration = Math.max(

    1000,

    cssNumber("--p61-duration", 2500)

  );

  const ratio = duration / 2500;

  const time = ms => ms * ratio;

  const width = cssNumber(

    "--p61-card-width", 1080

  );

  const height = cssNumber(

    "--p61-card-height", 608

  );

  const x = (1920 - width) / 2;

  const y = (1080 - height) / 2;

  const valid = () => token === generation;

  clearAnimations();

  layer.dataset.action = event.action;

  layer.style.setProperty(

    "--p61-accent",

    event.accent

  );

  card.style.left = `${x}px`;

  card.style.top = `${y}px`;

  card.style.width = `${width}px`;

  card.style.height = `${height}px`;

  $("p61Action").textContent =

    event.action === "BAN"

      ? "VETO"

      : event.action === "SELECTED"

        ? "SELECTED MAP"

        : event.action;

  $("p61MapName").textContent = event.map;

  $("p61TeamName").textContent = event.teamName;

  $("p61MapNumber").textContent =

    event.list === "pick"

      ? `MAP ${String(event.index + 1).padStart(2, "0")}`

      : "";

  image.hidden = true;

  image.removeAttribute("src");

  if (event.image) {

    image.onload = () => {

      if (valid() && activeEvent === event) {

        image.hidden = false;

      }

    };

    image.onerror = () => {

      image.hidden = true;

    };

    image.src = event.image;

  }

  layer.hidden = false;


  /* ----------------------------------------
     01 - TACTICAL SLASH
  ---------------------------------------- */

  animate(

    $("p61Backdrop"),

    [

      { opacity: 0 },

      { opacity: 1 }

    ],

    {

      duration: time(350),

      easing: "ease-out"

    }

  );

  [

    $("p61Slash"),

    $("p61SlashSecondary")

  ].forEach((slash, index) => {

    animate(

      slash,

      [

        {

          transform:

            "translateX(-600px) skewX(-32deg)",

          opacity: 0

        },

        {

          opacity: .85,

          offset: .15

        },

        {

          opacity: .85,

          offset: .75

        },

        {

          transform:

            "translateX(2600px) skewX(-32deg)",

          opacity: 0

        }

      ],

      {

        duration: time(400),

        delay: time(index * 65),

        easing: "cubic-bezier(.2,.7,.3,1)"

      }

    );

  });

  await wait(time(400));

  if (!valid()) return;


  /* ----------------------------------------
     02 - MAP REVEAL
  ---------------------------------------- */

  animate(

    card,

    [

      {

        opacity: 0,

        transform: "scale(1.14)",

        clipPath:

          "polygon(0 0, 0 0, 0 100%, 0 100%)"

      },

      {

        opacity: 1,

        transform: "scale(1)",

        clipPath:

          "polygon(0 0, 100% 0, 100% 100%, 0 100%)"

      }

    ],

    {

      duration: time(400),

      easing: "cubic-bezier(.16,1,.3,1)"

    }

  );

  animate(

    content,

    [

      {

        opacity: 0,

        transform: "translateY(30px)"

      },

      {

        opacity: 1,

        transform: "translateY(0)"

      }

    ],

    {

      duration: time(400),

      easing: "ease-out"

    }

  );

  animate(

    $("p61Scan"),

    [

      { top: "0%", opacity: 0 },

      { opacity: 1, offset: .2 },

      { top: "100%", opacity: 0 }

    ],

    {

      duration: time(550),

      easing: "ease-in-out"

    }

  );


  /* ----------------------------------------
     03 - MAP HOLD
  ---------------------------------------- */

  await wait(time(1200));

  if (!valid()) return;


  /* ----------------------------------------
     04 - MAP TRANSFER
  ---------------------------------------- */

  const destination = getTargetRect(event);

  if (!destination) return;

  animate(

    content,

    [

      { opacity: 1 },

      { opacity: 0 }

    ],

    {

      duration: time(180),

      easing: "ease-out"

    }

  );

  animate(

    $("p61MapNumber"),

    [

      { opacity: 1 },

      { opacity: 0 }

    ],

    {

      duration: time(180)

    }

  );

  animate(

    card,

    [

      {

        left: `${x}px`,

        top: `${y}px`,

        width: `${width}px`,

        height: `${height}px`,

        transform: "scale(1)",

        opacity: 1

      },

      {

        left: `${destination.x}px`,

        top: `${destination.y}px`,

        width: `${destination.width}px`,

        height: `${destination.height}px`,

        transform: "scale(1)",

        opacity: 1

      }

    ],

    {

      duration: time(700),

      easing: "cubic-bezier(.65,0,.2,1)"

    }

  );

  animate(

    $("p61Backdrop"),

    [

      { opacity: 1 },

      { opacity: 0 }

    ],

    {

      duration: time(700),

      easing: "ease-in-out"

    }

  );

  await wait(time(700));

  if (!valid()) return;


  /* ----------------------------------------
     05 - CONFIRMED
  ---------------------------------------- */

  const finalTarget = getTarget(event);

  activeEvent = null;

  syncHiddenTargets();

  layer.hidden = true;

  clearAnimations();

  if (finalTarget) {

    finalTarget.classList.add("p61-confirmed");

    setTimeout(() => {

      finalTarget.classList.remove("p61-confirmed");

    }, time(200));

  }

  await wait(time(200));

}


/* ==========================================
   ANIMATION QUEUE
========================================== */

async function playQueue() {

  if (playing || !queue.length) return;

  playing = true;

  const token = generation;

  try {

    while (

      queue.length &&

      token === generation

    ) {

      activeEvent = queue.shift();

      syncHiddenTargets();

      await playEvent(activeEvent, token);

      if (token !== generation) return;

      activeEvent = null;

      syncHiddenTargets();

    }

  } catch (error) {

    console.error(

      "Phase 6.1 animation error:",

      error

    );

  } finally {

    if (token === generation) {

      activeEvent = null;

      playing = false;

      clearAnimations();

      $("p61Layer").hidden = true;

      syncHiddenTargets();

      if (queue.length) {

        playQueue();

      }

    }

  }

}


/* ==========================================
   FIREBASE STATE DETECTION
========================================== */

function handleUpdate(match) {

  const current = getState(match.mapVeto);

  latestState = current;


  /* 初回読み込みでは演出しない */

  if (!initialized) {

    initialized = true;

    previousState = current;

    return;

  }

  const before = previousState;

  previousState = current;


  /* RESET / UNDO / FORMAT CHANGE */

  if (

    !current.started ||

    before.format !== current.format ||

    !same(before.pool, current.pool) ||

    current.history.length < before.history.length

  ) {

    stopAll();

    return;

  }


  /* 過去履歴が書き換えられた場合 */

  const prefix = current.history.slice(

    0,

    before.history.length

  );

  if (!same(prefix, before.history)) {

    stopAll();

    return;

  }


  /* ATTACK SIDE / BACKGROUND変更では再生しない */

  if (

    current.history.length === before.history.length

  ) {

    syncHiddenTargets();

    return;

  }


  /* 新しいVETO / PICK操作を取得 */

  const added = current.history.slice(

    before.history.length

  );

  added.forEach(item => {

    queue.push(

      createEvent(item, current, match)

    );

  });


  /* BO1 SELECTED / BO3 DECIDER */

  const oldResult = getResult(before);

  const newResult = getResult(current);

  if (!oldResult.complete && newResult.complete) {

    const finalMap = newResult.selected.find(

      item =>

        item.type === "DECIDER" ||

        item.type === "SELECTED"

    );

    if (finalMap) {

      queue.push(

        createEvent(finalMap, current, match)

      );

    }

  }

  syncHiddenTargets();

  playQueue();

}


/* ==========================================
   INITIALIZE
========================================== */

function initPhase61() {

  if (!document.body.classList.contains(

    "p60-overlay-page"

  )) return;

  createLayer();


  /* Phase 6.0の再描画に対応 */

  const observer = new MutationObserver(() => {

    if (playing || queue.length) {

      syncHiddenTargets();

    }

  });

  [

    $("p60VetoList"),

    $("p60PickList")

  ].forEach(list => {

    if (list) {

      observer.observe(list, {

        childList: true

      });

    }

  });


  /* FIREBASE SYNC */

  onValue(

    matchRef,

    snapshot => {

      handleUpdate(snapshot.val() || {});

    },

    error => {

      console.error(

        "Phase 6.1 Firebase:",

        error

      );

      stopAll();

      initialized = false;

      previousState = null;

    }

  );

}

if (document.readyState === "loading") {

  document.addEventListener(

    "DOMContentLoaded",

    initPhase61,

    { once: true }

  );

} else {

  initPhase61();

}
