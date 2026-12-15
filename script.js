
// ============================================================
// SMART INDUSTRIAL ROBOT - PROJECT 02
// ESP8266 NodeMCU ESP-12E
// Dashboard connected through Cloudflare Worker
// Cloud data source: Adafruit IO
// ============================================================

const $ = id => document.getElementById(id);

const API_URL =
  "https://crimson-frog-06b6.aarushssoni18.workers.dev/api/telemetry";

const S = {
  mode: "auto",
  poll: 15000,
  timer: null,
  x: 50,
  y: 54,
  angle: 0,
  speed: 50,
  data: {}
};

// ---------------- CONNECTION STATUS ----------------

function connection(ok, msg) {
  $("connectionLabel").textContent = msg;
  $("connectionDot").style.color = ok ? "#a3e635" : "#ef4444";
  $("pollState").textContent = ok
    ? "Cloudflare connected · live polling"
    : msg;
}

// ---------------- OPERATING MODE ----------------

function setMode(mode) {
  S.mode = mode;

  $("autoMode").classList.toggle("selected", mode === "auto");
  $("manualMode").classList.toggle("selected", mode === "manual");

  $("modeReadout").textContent =
    mode === "auto" ? "AUTONOMOUS" : "MANUAL";

  $("manualCommand").textContent =
    mode === "manual"
      ? "Ready for local preview"
      : "Switch to Manual Mode";
}

$("autoMode").onclick = () => setMode("auto");
$("manualMode").onclick = () => setMode("manual");

// ---------------- ROBOT SIMULATOR ----------------

function draw() {
  const robot = $("robot");

  robot.style.left = S.x + "%";
  robot.style.top = S.y + "%";

  robot.style.transform =
    `translate(-50%, -50%) rotate(${S.angle}deg)`;

  $("position").textContent =
    `X ${Math.round(S.x)} · Y ${Math.round(S.y)}`;
}

function move(amount) {
  const angle = S.angle * Math.PI / 180;

  S.x += Math.sin(angle) * amount;
  S.y -= Math.cos(angle) * amount;

  if (
    S.x < 9 || S.x > 91 ||
    S.y < 20 || S.y > 88
  ) {
    S.angle = (S.angle + 150) % 360;

    S.x = Math.max(9, Math.min(91, S.x));
    S.y = Math.max(20, Math.min(88, S.y));
  }

  draw();
}

function autoAnimate(status) {
  if (S.mode !== "auto") return;

  const state = String(status || "").toLowerCase();

  if (state.includes("turn_left") || state.includes("turn left")) {
    S.angle = (S.angle + 325) % 360;
  } else if (
    state.includes("turn_right") ||
    state.includes("turn right")
  ) {
    S.angle = (S.angle + 35) % 360;
  } else if (
    state.includes("reverse") ||
    state.includes("revers")
  ) {
    move(-4);
  } else if (
    state === "forward" ||
    state.includes("moving forward")
  ) {
    move(4);
  }

  draw();
}

// ---------------- SENSOR DISPLAY ----------------

function ir(value) {
  if (value == null) return "—";

  return String(value) === "0"
    ? "OBSTACLE"
    : "CLEAR";
}

// ---------------- RENDER TELEMETRY ----------------

function render(feeds) {
  S.data = feeds;

  const distance = Number(feeds.distance);
  const status = feeds["robot-status"] || "Unknown";

  // Distance
  $("distance").textContent =
    Number.isFinite(distance)
      ? distance.toFixed(2)
      : "—";

  $("meter").style.width =
    Number.isFinite(distance)
      ? Math.max(0, Math.min(100, distance / 350 * 100)) + "%"
      : "0%";

  // IR sensors
  $("leftIR").textContent = ir(feeds["left-ir"]);
  $("rightIR").textContent = ir(feeds["right-ir"]);

  $("leftText").textContent =
    String(feeds["left-ir"]) === "0"
      ? "Obstacle detected"
      : "No obstacle signal";

  $("rightText").textContent =
    String(feeds["right-ir"]) === "0"
      ? "Obstacle detected"
      : "No obstacle signal";

  // Buzzer
  $("buzzer").textContent =
    feeds.buzzer == null
      ? "—"
      : String(feeds.buzzer) === "1"
        ? "ON"
        : "OFF";

  // Robot state
  $("robotStatus").textContent = status;

  $("statusPill").textContent =
    String(status).toUpperCase().slice(0, 20);

  $("lastUpdated").textContent =
    "Last feed values received " +
    new Date().toLocaleTimeString();

  // Feed monitor
  $("fDistance").textContent = feeds.distance ?? "—";
  $("fLeft").textContent = feeds["left-ir"] ?? "—";
  $("fRight").textContent = feeds["right-ir"] ?? "—";
  $("fStatus").textContent = status;
  $("fBuzzer").textContent = feeds.buzzer ?? "—";

  // Simulator status
  $("motion").textContent = status;

  autoAnimate(status);
}

// ---------------- CLOUDFLARE API CONNECTION ----------------

async function refresh() {
  try {
    const response = await fetch(API_URL, {
      method: "GET",
      headers: {
        "Accept": "application/json"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(
        "Cloudflare API HTTP " + response.status
      );
    }

    const result = await response.json();

    if (!result.success || !result.feeds) {
      throw new Error(
        result.error || "Telemetry data unavailable"
      );
    }

    render(result.feeds);

    connection(true, "Cloudflare API connected");

    $("pollState").textContent =
      "Updated " +
      new Date(result.updatedAt).toLocaleTimeString();

  } catch (error) {
    console.error("Telemetry connection error:", error);

    connection(false, error.message);
  }
}

// ---------------- AUTOMATIC DATA REFRESH ----------------

function start() {
  if (S.timer) {
    clearInterval(S.timer);
  }

  refresh();

  S.timer = setInterval(refresh, S.poll);
}

// ---------------- CLOUD SETTINGS BUTTON ----------------

// Adafruit credentials are no longer entered in the website.
// Cloudflare securely handles the Adafruit IO connection.

const settingsButton = $("settingsOpen");

if (settingsButton) {
  settingsButton.textContent = "CLOUD CONNECTED";
  settingsButton.disabled = true;
}

// Manual refresh button
$("refresh").onclick = refresh;

// ---------------- MANUAL SIMULATOR CONTROLS ----------------

function command(commandName) {
  if (S.mode !== "manual") {
    $("manualCommand").textContent =
      "Switch to Manual Mode first";
    return;
  }

  $("manualCommand").textContent =
    commandName.toUpperCase();

  $("motion").textContent =
    "Manual preview: " + commandName;

  const amount = S.speed / 20;

  if (commandName === "forward") {
    move(amount);
  }

  if (commandName === "backward") {
    move(-amount);
  }

  if (commandName === "left") {
    S.angle = (S.angle + 342) % 360;
  }

  if (commandName === "right") {
    S.angle = (S.angle + 18) % 360;
  }

  if (commandName === "stop") {
    $("manualCommand").textContent = "STOPPED";
  }

  draw();
}

document.querySelectorAll("[data-command]").forEach(button => {
  button.onclick = () => command(button.dataset.command);
});

// ---------------- EMERGENCY STOP PREVIEW ----------------

$("emergency").onclick = () => {
  setMode("manual");

  $("manualCommand").textContent =
    "STOPPED · LOCAL PREVIEW";

  $("motion").textContent = "Stopped";
};

// ---------------- SIMULATOR SPEED ----------------

$("speed").oninput = event => {
  S.speed = Number(event.target.value);

  $("speedValue").textContent =
    S.speed + "%";
};

// ---------------- INITIALIZATION ----------------

draw();

setMode("auto");

// Automatically connect to Cloudflare on page load.
start();

