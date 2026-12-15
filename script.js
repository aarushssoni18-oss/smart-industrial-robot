
/* ==========================================================
   SMART INDUSTRIAL ROBOT - PROJECT 02
   ESP8266 NodeMCU ESP-12E
   Cloudflare Worker + Adafruit IO
   Defensive version for different website HTML layouts
   ========================================================== */

(() => {
  "use strict";

  // ---------------- CONFIGURATION ----------------

  const API_URL =
    "https://crimson-frog-06b6.aarushssoni18.workers.dev/api/telemetry";

  const POLL_INTERVAL = 15000;

  const S = {
    mode: "auto",
    poll: POLL_INTERVAL,
    timer: null,
    x: 50,
    y: 54,
    angle: 0,
    speed: 50,
    data: {}
  };

  // ---------------- SAFE HTML HELPERS ----------------

  const $ = id => document.getElementById(id);

  function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
  }

  function setStyle(id, property, value) {
    const element = $(id);
    if (element) element.style[property] = value;
  }

  function setDisabled(id, value) {
    const element = $(id);
    if (element) element.disabled = value;
  }

  function setClass(id, className, enabled) {
    const element = $(id);
    if (element) element.classList.toggle(className, enabled);
  }

  function bindClick(id, callback) {
    const element = $(id);
    if (element) element.addEventListener("click", callback);
  }

  // ---------------- CONNECTION STATUS ----------------

  function connection(ok, message) {
    setText("connectionLabel", message);

    setStyle(
      "connectionDot",
      "color",
      ok ? "#a3e635" : "#ef4444"
    );

    setText("pollState", message);

    setText(
      "statusPill",
      ok ? "DATA RECEIVED" : "WAITING FOR DATA"
    );

    setText(
      "motion",
      ok ? (S.data["robot-status"] || "Connected") : "Waiting for data"
    );
  }

  // ---------------- OPERATING MODE ----------------

  function setMode(mode) {
    S.mode = mode;

    setClass("autoMode", "selected", mode === "auto");
    setClass("manualMode", "selected", mode === "manual");

    setText(
      "modeReadout",
      mode === "auto" ? "AUTONOMOUS" : "MANUAL"
    );

    setText(
      "manualCommand",
      mode === "manual"
        ? "Ready for local preview"
        : "Switch to Manual Mode"
    );
  }

  bindClick("autoMode", () => setMode("auto"));
  bindClick("manualMode", () => setMode("manual"));

  // ---------------- ROBOT ANIMATION ----------------

  function draw() {
    const robot = $("robot");

    if (robot) {
      robot.style.left = S.x + "%";
      robot.style.top = S.y + "%";

      robot.style.transform =
        `translate(-50%, -50%) rotate(${S.angle}deg)`;
    }

    setText(
      "position",
      `X ${Math.round(S.x)} · Y ${Math.round(S.y)}`
    );
  }

  function move(amount) {
    const radians = S.angle * Math.PI / 180;

    S.x += Math.sin(radians) * amount;
    S.y -= Math.cos(radians) * amount;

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

    if (
      state.includes("turn_left") ||
      state.includes("turn left")
    ) {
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

  // ---------------- IR SENSOR DISPLAY ----------------

  function ir(value) {
    if (value === null || value === undefined) {
      return "—";
    }

    return String(value) === "0"
      ? "OBSTACLE"
      : "CLEAR";
  }

  // ---------------- TELEMETRY DISPLAY ----------------

  function render(feeds) {
    S.data = feeds || {};

    const rawDistance = feeds.distance;
    const distance =
      rawDistance === null || rawDistance === undefined
        ? NaN
        : Number(rawDistance);

    const status = feeds["robot-status"] || "Unknown";

    // Distance
    setText(
      "distance",
      Number.isFinite(distance)
        ? distance.toFixed(2)
        : "—"
    );

    setStyle(
      "meter",
      "width",
      Number.isFinite(distance)
        ? Math.max(0, Math.min(100, distance / 350 * 100)) + "%"
        : "0%"
    );

    // Left and right IR
    setText("leftIR", ir(feeds["left-ir"]));
    setText("rightIR", ir(feeds["right-ir"]));

    setText(
      "leftText",
      String(feeds["left-ir"]) === "0"
        ? "Obstacle detected"
        : "No obstacle signal"
    );

    setText(
      "rightText",
      String(feeds["right-ir"]) === "0"
        ? "Obstacle detected"
        : "No obstacle signal"
    );

    // Buzzer
    let buzzerText = "—";

    if (feeds.buzzer !== null && feeds.buzzer !== undefined) {
      buzzerText =
        String(feeds.buzzer) === "1" ? "ON" : "OFF";
    }

    setText("buzzer", buzzerText);

    // Robot status
    setText("robotStatus", status);
    setText("statusPill", String(status).toUpperCase().slice(0, 20));

    setText(
      "lastUpdated",
      "Last feed values received " +
      new Date().toLocaleTimeString()
    );

    // Feed monitor
    setText("fDistance", rawDistance ?? "—");
    setText("fLeft", feeds["left-ir"] ?? "—");
    setText("fRight", feeds["right-ir"] ?? "—");
    setText("fStatus", status);
    setText("fBuzzer", feeds.buzzer ?? "—");

    // Simulator state
    setText("motion", status);

    autoAnimate(status);
  }

  // ---------------- CLOUDFLARE API ----------------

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

      setText(
        "pollState",
        "Updated " +
        new Date(result.updatedAt).toLocaleTimeString()
      );

      console.log(
        "[SMART ROBOT] Telemetry received:",
        result.feeds
      );

    } catch (error) {
      console.error(
        "[SMART ROBOT] Telemetry error:",
        error
      );

      connection(false, error.message);
    }
  }

  // ---------------- AUTOMATIC REFRESH ----------------

  function start() {
    if (S.timer) {
      clearInterval(S.timer);
    }

    refresh();

    S.timer = setInterval(
      refresh,
      S.poll
    );
  }

  // ---------------- CLOUD SETTINGS BUTTON ----------------

  const settingsButton = $("settingsOpen");

  if (settingsButton) {
    settingsButton.textContent = "CLOUD CONNECTED";
    settingsButton.disabled = true;
    settingsButton.title = "Telemetry is connected through Cloudflare";
  }

  // ---------------- MANUAL REFRESH BUTTON ----------------

  bindClick("refresh", refresh);

  // ---------------- MANUAL PREVIEW CONTROLS ----------------

  function command(commandName) {
    if (S.mode !== "manual") {
      setText(
        "manualCommand",
        "Switch to Manual Mode first"
      );
      return;
    }

    setText(
      "manualCommand",
      commandName.toUpperCase()
    );

    setText(
      "motion",
      "Manual preview: " + commandName
    );

    const amount = S.speed / 20;

    if (commandName === "forward") {
      move(amount);
    } else if (commandName === "backward") {
      move(-amount);
    } else if (commandName === "left") {
      S.angle = (S.angle + 342) % 360;
      draw();
    } else if (commandName === "right") {
      S.angle = (S.angle + 18) % 360;
      draw();
    } else if (commandName === "stop") {
      setText("manualCommand", "STOPPED");
    }
  }

  document.querySelectorAll("[data-command]").forEach(button => {
    button.addEventListener("click", () => {
      command(button.dataset.command);
    });
  });

  // ---------------- EMERGENCY STOP PREVIEW ----------------

  bindClick("emergency", () => {
    setMode("manual");

    setText(
      "manualCommand",
      "STOPPED · LOCAL PREVIEW"
    );

    setText("motion", "Stopped");
  });

  // ---------------- SIMULATOR SPEED ----------------

  const speedControl = $("speed");

  if (speedControl) {
    speedControl.addEventListener("input", event => {
      S.speed = Number(event.target.value);

      setText(
        "speedValue",
        S.speed + "%"
      );
    });
  }

  // ---------------- INITIALIZATION ----------------

  draw();
  setMode("auto");
  start();

  console.log(
    "[SMART ROBOT] Dashboard initialized. Cloudflare API polling started."
  );

})();

