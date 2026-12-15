
const API_URL =
  "https://crimson-frog-06b6.aarushssoni18.workers.dev/api/telemetry";

// Refresh cloud telemetry every 5 seconds.
const REFRESH_INTERVAL = 5000;

// HTML elements from the existing index.html.
const elements = {
  distance: document.getElementById("distanceValue"),
  leftIR: document.getElementById("leftIR"),
  rightIR: document.getElementById("rightIR"),
  buzzer: document.getElementById("buzzerStatus"),

  connection: document.getElementById("connectionStatus"),
  system: document.getElementById("systemStatus"),

  robotActivity: document.getElementById("robotActivity"),
  activity: document.getElementById("activityStatus"),
  lastUpdated: document.getElementById("lastUpdated"),

  robot: document.getElementById("robot"),

  autoMode: document.getElementById("autoMode"),
  manualMode: document.getElementById("manualMode"),
  autoSection: document.getElementById("autoSection"),
  manualSection: document.getElementById("manualSection"),
  autoStatus: document.getElementById("autoStatus")
};

// Safely update text without errors if an element is missing.
function setText(element, value) {
  if (element) {
    element.textContent = value;
  }
}

// Convert sensor values into readable labels.
function getIRStatus(value) {
  const reading = String(value).trim().toLowerCase();

  if (["1", "clear", "false", "off"].includes(reading)) {
    return "CLEAR";
  }

  if (["0", "detected", "true", "on"].includes(reading)) {
    return "DETECTED";
  }

  return "--";
}

function getBuzzerStatus(value) {
  const reading = String(value).trim().toLowerCase();

  if (["1", "on", "true", "active"].includes(reading)) {
    return "ON";
  }

  if (["0", "off", "false", "inactive"].includes(reading)) {
    return "OFF";
  }

  return "--";
}

// Display the latest telemetry on the dashboard.
function updateDashboard(data) {
  if (!data || !data.feeds) {
    throw new Error("Telemetry response does not contain feeds.");
  }

  const feeds = data.feeds;

  // Ultrasonic distance.
  const distance = Number(feeds.distance);

  setText(
    elements.distance,
    Number.isFinite(distance)
      ? distance.toFixed(1)
      : "--"
  );

  // Infrared sensors.
  const leftStatus = getIRStatus(feeds["left-ir"]);
  const rightStatus = getIRStatus(feeds["right-ir"]);

  setText(elements.leftIR, leftStatus);
  setText(elements.rightIR, rightStatus);

  // Buzzer.
  const buzzer = getBuzzerStatus(feeds.buzzer);
  setText(elements.buzzer, buzzer);

  // Robot operating status.
  const robotStatus = String(
    feeds["robot-status"] ?? "UNKNOWN"
  ).trim().toUpperCase();

  setText(elements.activity, robotStatus);
  setText(elements.system, robotStatus);

  // Explain the current robot activity.
  let activityDescription = robotStatus;

  if (robotStatus.includes("REVERSE")) {
    activityDescription = "Reversing to avoid obstacle";
  } else if (robotStatus.includes("TURN")) {
    activityDescription = "Turning to avoid obstacle";
  } else if (robotStatus.includes("FORWARD")) {
    activityDescription = "Moving forward";
  } else if (robotStatus.includes("STOP")) {
    activityDescription = "Robot stopped";
  }

  setText(elements.robotActivity, activityDescription);
  setText(elements.autoStatus, "Live telemetry received");

  // Last update time.
  if (data.updatedAt) {
    const date = new Date(data.updatedAt);

    setText(
      elements.lastUpdated,
      Number.isNaN(date.getTime())
        ? data.updatedAt
        : date.toLocaleString()
    );
  }

  console.log("[SMART ROBOT] Dashboard updated:", feeds);
}

// Connection status.
function setConnectionStatus(connected) {
  setText(
    elements.connection,
    connected ? "CONNECTED" : "DISCONNECTED"
  );

  if (elements.connection) {
    elements.connection.style.color =
      connected ? "#29d8a0" : "#ff6262";
  }

  if (!connected) {
    setText(elements.system, "WAITING FOR DATA");
    setText(elements.autoStatus, "Waiting for live data");
  }
}

// Fetch live data from the Cloudflare Worker.
async function fetchTelemetry() {
  try {
    const response = await fetch(API_URL, {
      method: "GET",
      cache: "no-store",
      headers: {
        "Accept": "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    const data = await response.json();

    if (data.success !== true) {
      throw new Error("API did not confirm successful telemetry.");
    }

    updateDashboard(data);
    setConnectionStatus(true);

  } catch (error) {
    console.error("[SMART ROBOT] Telemetry error:", error);
    setConnectionStatus(false);
  }
}

// AUTO / MANUAL mode switching.
function showAutoMode() {
  if (elements.autoSection) {
    elements.autoSection.classList.remove("hidden");
  }

  if (elements.manualSection) {
    elements.manualSection.classList.add("hidden");
  }

  if (elements.autoMode) {
    elements.autoMode.classList.add("active");
  }

  if (elements.manualMode) {
    elements.manualMode.classList.remove("active");
  }
}

function showManualMode() {
  if (elements.autoSection) {
    elements.autoSection.classList.add("hidden");
  }

  if (elements.manualSection) {
    elements.manualSection.classList.remove("hidden");
  }

  if (elements.manualMode) {
    elements.manualMode.classList.add("active");
  }

  if (elements.autoMode) {
    elements.autoMode.classList.remove("active");
  }
}

if (elements.autoMode) {
  elements.autoMode.addEventListener("click", showAutoMode);
}

if (elements.manualMode) {
  elements.manualMode.addEventListener("click", showManualMode);
}

// Manual controls are only a website animation preview.
// They do NOT send commands to the physical ESP8266 robot.
function previewMovement(direction) {
  if (!elements.robot) return;

  const movements = {
    forward: "0px -22px",
    reverse: "0px 22px",
    left: "-22px 0px",
    right: "22px 0px",
    stop: "0px 0px"
  };

  elements.robot.style.translate =
    movements[direction] || "0px 0px";

  setText(
    elements.robotActivity,
    direction === "stop"
      ? "Manual preview stopped"
      : `Manual preview: ${direction.toUpperCase()}`
  );
}

// Match the actual data-direction attributes in index.html.
document.querySelectorAll("[data-direction]").forEach(button => {
  button.addEventListener("click", () => {
    const direction = button.dataset.direction;
    previewMovement(direction);
  });
});

// Start the dashboard.
document.addEventListener("DOMContentLoaded", () => {
  showAutoMode();
  fetchTelemetry();
  setInterval(fetchTelemetry, REFRESH_INTERVAL);
});
