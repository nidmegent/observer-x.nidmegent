
// ==========================================
// OBSERVER X
// PHASE 8.6.7
// MANUAL OVERRIDE SYSTEM
// ==========================================

export const MANUAL_OVERRIDE_VERSION = "8.6.7";


// ==========================================
// CONTROL REVISION
// ==========================================

export function createControlRevision() {

  return crypto.randomUUID();

}


// ==========================================
// SERVER TIMESTAMP
// ==========================================

function timestamp() {

  return {
    ".sv": "timestamp"
  };

}


// ==========================================
// ENGINE SAFETY RESET
// ==========================================

export function buildModeChanges(mode) {

  if (mode !== "manual" && mode !== "auto") {

    throw new Error("INVALID ENGINE MODE");

  }

  const revision = createControlRevision();

  const manual = mode === "manual";

  const safety = manual
    ? "MANUAL_PRIORITY"
    : "ARMING";

  return {

    "mode": mode,

    "controlRevision": revision,

    "status/activeMode": "manual",

    "status/safety": safety,

    "status/spikeSync": "STANDBY",

    "status/killFeedSync": "STANDBY",

    "status/killFeedQueue": 0,

    "recognition/timer": null,

    "recognition/spikeAction": null,

    "recognition/spikeEvent": null,

    "recognition/killFeed": null,

    "recognition/killEvent": null,

    "recognition/playerRegistry": null,

    "recognition/playerStats": null,

    "playerStatsSync": {

      version: MANUAL_OVERRIDE_VERSION,

      state: manual
        ? "STANDBY"
        : "ARMING",

      reason: manual
        ? "MANUAL PRIORITY"
        : "WAITING FOR FRESH RECOGNITION",

      mode: "DRY_RUN",

      autoWriteEnabled: false,

      eventCount: 0,

      plannedCount: 0,

      duplicateCount: 0,

      rejectedCount: 0,

      waitingCount: 0,

      updatedAt: timestamp()

    },

    "manualOverride/active": manual,

    "manualOverride/controlRevision": revision,

    "manualOverride/state": manual
      ? "MANUAL_PRIORITY"
      : "AUTO_RESUME_REQUESTED",

    "manualOverride/updatedAt": timestamp()

  };

}


// ==========================================
// VALIDATE PLAYER STATS CHANGES
// ==========================================

function validateStatsChanges(changes) {

  if (
    !changes ||
    typeof changes !== "object" ||
    Array.isArray(changes)
  ) {

    throw new Error("INVALID STATS CHANGES");

  }

  const entries = Object.entries(changes);

  if (entries.length === 0) {

    throw new Error("EMPTY STATS CHANGES");

  }

  for (const [path, value] of entries) {

    const match = path.match(
      /^playerStats\/(teamA|teamB)\/([0-4])\/(kills|deaths|assists|alive)$/
    );

    if (!match) {

      throw new Error("INVALID STATS PATH");

    }

    const field = match[3];

    if (field === "alive") {

      if (typeof value !== "boolean") {

        throw new Error("INVALID ALIVE VALUE");

      }

    } else {

      if (
        !Number.isInteger(value) ||
        value < 0 ||
        value > 999
      ) {

        throw new Error("INVALID KDA VALUE");

      }

    }

  }

}


// ==========================================
// CLASSIFY MANUAL OPERATION
// ==========================================

function classifyOperation(changes) {

  const paths = Object.keys(changes);

  const allAlive = (

    paths.length === 10 &&

    paths.every(path =>

      path.endsWith("/alive") &&

      changes[path] === true

    )

  );

  if (allAlive) {

    return "ROUND_RESET";

  }

  if (paths.every(path => path.endsWith("/alive"))) {

    return "LIFE_STATE_EDIT";

  }

  if (paths.every(path =>

    /\/(kills|deaths|assists)$/.test(path)

  )) {

    return "KDA_EDIT";

  }

  return "PLAYER_STATS_EDIT";

}


// ==========================================
// BUILD ATOMIC MANUAL OVERRIDE
// ==========================================

export function buildManualOverride(changes) {

  validateStatsChanges(changes);

  const modeChanges = buildModeChanges("manual");

  const operation = classifyOperation(changes);

  const payload = {
    ...changes
  };

  for (const [path, value] of Object.entries(modeChanges)) {

    payload[`autoEngine/${path}`] = value;

  }

  payload["autoEngine/manualOverride/version"] =
    MANUAL_OVERRIDE_VERSION;

  payload["autoEngine/manualOverride/operation"] =
    operation;

  payload["autoEngine/manualOverride/source"] =
    "PLAYER_STATS_ADMIN";

  payload["autoEngine/manualOverride/changedFields"] =
    Object.keys(changes).length;

  payload["autoEngine/manualOverride/lastOperationAt"] =
    timestamp();

  return payload;

}
