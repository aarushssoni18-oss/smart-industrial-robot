// Smart Industrial Robot dashboard
// Circzy is the circuit simulator; this page reads telemetry through the existing Cloudflare Worker.
// Cloud telemetry is display-only. Virtual Factory navigation is independent.
// Remote motor commands are not enabled in this version.

const API_URL = "https://crimson-frog-06b6.aarushssoni18.workers.dev/api/telemetry";
const REFRESH_INTERVAL = 5000;
const MAX_TELEMETRY_AGE_MS = 30000;

const $ = id => document.getElementById(id);

const ui = {
  distance: $("distanceValue"),
  leftIR: $("leftIR"),
  rightIR: $("rightIR"),
  buzzer: $("buzzerStatus"),

  connection: $("connectionStatus"),
  connectionDot: $("connectionDot"),

  system: $("systemStatus"),
  systemDot: $("systemDot"),
  activity: $("activityStatus"),

  lastUpdated: $("lastUpdated"),
  canvas: $("factoryCanvas"),
  overlay: $("factoryOverlay"),

  badge: $("simulationBadge"),
  factoryDot: $("factoryDot"),
  factoryState: $("factoryState"),

  robotActivity: $("robotActivity"),
  routeProfile: $("routeProfile"),
  avoided: $("obstaclesAvoided"),

  pause: $("pauseSimulation"),
  resume: $("resumeSimulation"),
  newRoute: $("newRoute")
};

function text(node, value) {
  if (node) node.textContent = value;
}

function dot(node, state) {
  if (!node) return;

  node.classList.remove("online", "offline");

  if (state) {
    node.classList.add(state);
  }
}

function irStatus(v) {
  const s = String(v ?? "").trim().toLowerCase();

  if (["1", "clear", "false", "off"].includes(s)) {
    return "CLEAR";
  }

  if (["0", "detected", "true", "on"].includes(s)) {
    return "DETECTED";
  }

  return "--";
}

function buzzerStatus(v) {
  const s = String(v ?? "").trim().toLowerCase();

  if (["1", "on", "true", "active"].includes(s)) {
    return "ON";
  }

  if (["0", "off", "false", "inactive"].includes(s)) {
    return "OFF";
  }

  return "--";
}

// Real hardware/cloud values are only displayed here.
// They do not steer the animation.
function renderTelemetry(data) {
  const f = data.feeds;
  const distance = Number(f.distance);

  text(
    ui.distance,
    Number.isFinite(distance) ? distance.toFixed(1) : "--"
  );

  text(ui.leftIR, irStatus(f["left-ir"]));
  text(ui.rightIR, irStatus(f["right-ir"]));
  text(ui.buzzer, buzzerStatus(f.buzzer));

  text(
    ui.activity,
    String(f["robot-status"] ?? "UNKNOWN").toUpperCase()
  );

  const stamp = new Date(data.updatedAt);

  text(
    ui.lastUpdated,
    Number.isNaN(stamp.getTime())
      ? String(data.updatedAt ?? "--")
      : stamp.toLocaleString()
  );
}

function validPayload(data) {
  if (
    !data ||
    data.success !== true ||
    !data.feeds ||
    !data.updatedAt
  ) {
    return false;
  }

  const f = data.feeds;

  return [
    "distance",
    "left-ir",
    "right-ir",
    "robot-status",
    "buzzer"
  ].every(k => f[k] !== undefined && f[k] !== null);
}

// Independent animation state.
const sim = {
  started: false,
  paused: false,
  last: 0,

  x: 0.08,
  y: 0.5,
  angle: 0,

  speed: 0.16,
  state: "STANDBY",
  turnTimer: 0,

  width: 0,
  height: 0,
  dpr: 1,

  obstacles: [],
  waypoints: [],
  waypoint: 1,

  avoided: 0,
  avoidTimer: 0,
  routeName: ""
};

const canvas = ui.canvas;
const ctx = canvas ? canvas.getContext("2d") : null;

const random = (min, max) =>
  min + Math.random() * (max - min);

const clamp = (v, min, max) =>
  Math.max(min, Math.min(max, v));

function resize() {
  if (!canvas || !ctx) return;

  const r = canvas.getBoundingClientRect();

  sim.dpr = Math.min(devicePixelRatio || 1, 2);
  sim.width = Math.max(1, r.width);
  sim.height = Math.max(1, r.height);

  canvas.width = Math.round(sim.width * sim.dpr);
  canvas.height = Math.round(sim.height * sim.dpr);

  ctx.setTransform(
    sim.dpr,
    0,
    0,
    sim.dpr,
    0,
    0
  );

  draw();
}

function makeRoute() {
  const lanes = [0.20, 0.36, 0.52, 0.68, 0.82];
  const count = 6 + Math.floor(Math.random() * 4);

  sim.obstacles = [];

  for (let i = 0; i < count; i++) {
    sim.obstacles.push({
      x: random(0.22, 0.88),

      y:
        lanes[Math.floor(Math.random() * lanes.length)] +
        random(-0.035, 0.035),

      size: random(13, 21),

      kind: Math.random() < 0.5
        ? "crate"
        : "machine"
    });
  }

  const upperFirst = Math.random() < 0.5;

  const pattern = upperFirst
    ? [0.23, 0.73, 0.34, 0.79, 0.28, 0.66]
    : [0.77, 0.29, 0.68, 0.21, 0.74, 0.35];

  sim.waypoints = [
    { x: 0.08, y: 0.5 }
  ];

  pattern.forEach((base, i) => {
    let y = clamp(
      base + random(-0.055, 0.055),
      0.13,
      0.87
    );

    const x = 0.22 + i * 0.115;

    // Push waypoints away from generated obstacles
    // to create a varied detour route.
    sim.obstacles.forEach(o => {
      if (
        Math.abs(o.x - x) < 0.105 &&
        Math.abs(o.y - y) < 0.14
      ) {
        y = clamp(
          o.y + (o.y < 0.5 ? 0.19 : -0.19),
          0.12,
          0.88
        );
      }
    });

    sim.waypoints.push({ x, y });
  });

  sim.waypoints.push({
    x: 0.94,
    y: random(0.3, 0.7)
  });

  sim.waypoint = 1;

  sim.x = sim.waypoints[0].x;
  sim.y = sim.waypoints[0].y;
  sim.angle = 0;
  sim.avoided = 0;

  sim.routeName = upperFirst
    ? "NORTH / ZIG-ZAG"
    : "SOUTH / ZIG-ZAG";

  text(ui.routeProfile, sim.routeName);
  text(ui.avoided, "0");
}

function startSimulation() {
  if (sim.started) return;

  sim.started = true;
  sim.paused = false;

  makeRoute();

  sim.state = "FORWARD";

  ui.overlay?.classList.add("hidden");
  ui.badge?.classList.add("running");

  text(ui.badge, "RUNNING");
  text(
    ui.factoryState,
    "Independent autonomous route active"
  );

  text(ui.robotActivity, "MOVING FORWARD");

  dot(ui.factoryDot, "online");

  if (ui.pause) {
    ui.pause.disabled = false;
  }

  if (ui.newRoute) {
    ui.newRoute.disabled = false;
  }

  requestAnimationFrame(tick);
}

function pauseSimulation() {
  if (!sim.started || sim.paused) return;

  sim.paused = true;

  text(ui.robotActivity, "PAUSED");
  text(ui.factoryState, "Simulation paused");

  if (ui.pause) {
    ui.pause.disabled = true;
  }

  if (ui.resume) {
    ui.resume.disabled = false;
  }

  draw();
}

function resumeSimulation() {
  if (!sim.started || !sim.paused) return;

  sim.paused = false;
  sim.last = 0;

  text(
    ui.factoryState,
    "Independent autonomous route active"
  );

  if (ui.pause) {
    ui.pause.disabled = false;
  }

  if (ui.resume) {
    ui.resume.disabled = true;
  }

  requestAnimationFrame(tick);
}

function regenerateRoute() {
  if (!sim.started) return;

  makeRoute();

  sim.state = "FORWARD";
  sim.avoidTimer = 0;

  text(ui.robotActivity, "NEW ROUTE GENERATED");

  draw();
}

function tick(timestamp) {
  if (!sim.started || sim.paused) return;

  const dt = Math.min(
    50,
    sim.last ? timestamp - sim.last : 16
  );

  sim.last = timestamp;

  if (sim.avoidTimer > 0) {
    sim.avoidTimer -= dt;
    sim.state = "STOP";

    text(
      ui.robotActivity,
      "OBSTACLE DETECTED · STOPPING"
    );

    if (sim.avoidTimer <= 0) {
      sim.state = "TURNING";

      text(
        ui.robotActivity,
        "TURNING AROUND OBSTACLE"
      );
    }
  } else {
    const target = sim.waypoints[sim.waypoint];

    if (target) {
      const dx = target.x - sim.x;
      const dy = target.y - sim.y;

      const dist = Math.hypot(dx, dy);

      const targetAngle = Math.atan2(
        dy * sim.height,
        dx * sim.width
      );

      let diff = Math.atan2(
        Math.sin(targetAngle - sim.angle),
        Math.cos(targetAngle - sim.angle)
      );

      if (Math.abs(diff) > 0.16) {
        sim.state = "TURNING";

        sim.angle +=
          Math.sign(diff) *
          Math.min(Math.abs(diff), dt * 0.0024);

        text(ui.robotActivity, "TURNING");
      } else {
        sim.state = "FORWARD";
        sim.angle = targetAngle;

        const step = sim.speed * dt / 1000;

        if (dist < step + 0.008) {
          sim.x = target.x;
          sim.y = target.y;

          sim.waypoint++;

          if (sim.waypoint >= sim.waypoints.length) {
            makeRoute();

            text(
              ui.robotActivity,
              "NEW ROUTE GENERATED"
            );
          }
        } else {
          sim.x += (dx / dist) * step;
          sim.y += (dy / dist) * step;
        }

        text(ui.robotActivity, "MOVING FORWARD");
      }
    }

    // Independent virtual obstacle sensing.
    // It does not use circuit or cloud readings.
    const obstacle = sim.obstacles.find(o =>
      Math.hypot(
        (o.x - sim.x) * sim.width,
        (o.y - sim.y) * sim.height
      ) < o.size + 30
    );

    if (obstacle && sim.state !== "STOP") {
      sim.avoidTimer = 850;
      sim.state = "STOP";
      sim.avoided++;

      text(
        ui.robotActivity,
        "OBSTACLE DETECTED · STOPPING"
      );

      text(
        ui.avoided,
        String(sim.avoided)
      );

      // Slightly reroute the next waypoint
      // around this obstacle.
      const next = sim.waypoints[sim.waypoint];

      if (next) {
        next.y = clamp(
          obstacle.y + (obstacle.y < 0.5 ? 0.23 : -0.23),
          0.12,
          0.88
        );
      }
    }
  }

  draw();

  requestAnimationFrame(tick);
}

function draw() {
  if (!ctx || !sim.width || !sim.height) return;

  const w = sim.width;
  const h = sim.height;

  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = "#0a1420";
  ctx.fillRect(0, 0, w, h);

  // Factory grid.
  ctx.strokeStyle = "rgba(83,120,145,.16)";
  ctx.lineWidth = 1;

  for (let x = 0; x < w; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  for (let y = 0; y < h; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Factory navigation lanes.
  ctx.setLineDash([8, 9]);
  ctx.strokeStyle = "rgba(41,216,232,.12)";

  for (let y = h * 0.25; y < h; y += h * 0.25) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.setLineDash([]);

  // Planned route.
  if (sim.waypoints.length) {
    ctx.beginPath();

    sim.waypoints.forEach((p, i) => {
      if (i) {
        ctx.lineTo(p.x * w, p.y * h);
      } else {
        ctx.moveTo(p.x * w, p.y * h);
      }
    });

    ctx.strokeStyle = "rgba(41,216,232,.32)";
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Obstacles.
  sim.obstacles.forEach(o => {
    const x = o.x * w;
    const y = o.y * h;
    const s = o.size;

    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = o.kind === "crate"
      ? "#493322"
      : "#263c50";

    ctx.strokeStyle = o.kind === "crate"
      ? "#ffad55"
      : "#6489a8";

    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.roundRect(-s, -s, s * 2, s * 2, 5);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,.22)";

    ctx.beginPath();

    ctx.moveTo(-s * 0.5, -s * 0.5);
    ctx.lineTo(s * 0.5, s * 0.5);

    ctx.moveTo(s * 0.5, -s * 0.5);
    ctx.lineTo(-s * 0.5, s * 0.5);

    ctx.stroke();
    ctx.restore();
  });

  // Robot.
  const x = sim.x * w;
  const y = sim.y * h;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sim.angle);

  // Robot detection beam.
  ctx.fillStyle = "rgba(41,216,232,.10)";

  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(77, -25);
  ctx.lineTo(77, 25);
  ctx.closePath();
  ctx.fill();

  // Robot body.
  ctx.fillStyle = "#29d8e8";
  ctx.strokeStyle = "#b4f8ff";
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.roundRect(-17, -13, 34, 26, 7);
  ctx.fill();
  ctx.stroke();

  // Robot details.
  ctx.fillStyle = "#07121b";
  ctx.fillRect(-6, -7, 13, 14);

  ctx.fillStyle = "#38d996";
  ctx.beginPath();
  ctx.arc(14, 0, 3, 0, Math.PI * 2);
  ctx.fill();

  // Wheels.
  ctx.fillStyle = "#8297ae";
  ctx.fillRect(-13, -17, 8, 4);
  ctx.fillRect(-13, 13, 8, 4);

  ctx.restore();

  // Start and exit labels.
  ctx.font = "10px Arial";
  ctx.fillStyle = "#9bb0c5";
  ctx.fillText("START", w * 0.035, h * 0.94);

  ctx.fillStyle = "#29d8e8";
  ctx.fillText("EXIT", w * 0.93, h * 0.94);
}

async function pollTelemetry() {
  try {
    const response = await fetch(API_URL, {
      cache: "no-store",
      headers: {
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (!validPayload(data)) {
      throw new Error("Incomplete telemetry payload");
    }

    const timestamp = Date.parse(data.updatedAt);

    if (!Number.isFinite(timestamp)) {
      throw new Error("Invalid telemetry timestamp");
    }

    renderTelemetry(data);

    text(ui.connection, "CONNECTED");
    dot(ui.connectionDot, "online");

    text(ui.system, "CIRCUIT DATA RECEIVED");
    dot(ui.systemDot, "online");

    text(ui.activity, "Telemetry received");

    // The Worker must return the actual latest upstream feed timestamp
    // here, not the time of this API GET request.
    const fresh =
      Date.now() - timestamp >= -5000 &&
      Date.now() - timestamp <= MAX_TELEMETRY_AGE_MS;

    if (fresh && !sim.started) {
      startSimulation();
    }

    if (!fresh && !sim.started) {
      text(ui.system, "WAITING FOR FRESH DATA");

      text(
        ui.factoryState,
        "Cloud response found, waiting for fresh circuit update"
      );
    }

  } catch (err) {
    console.warn(
      "[SMART ROBOT] Telemetry check:",
      err.message
    );

    text(ui.connection, "DISCONNECTED");
    dot(ui.connectionDot, "offline");

    if (!sim.started) {
      text(ui.system, "WAITING FOR CIRCUIT");
      text(
        ui.factoryState,
        "Waiting for circuit telemetry"
      );
    }
  }
}

// Simulation controls.
ui.pause?.addEventListener(
  "click",
  pauseSimulation
);

ui.resume?.addEventListener(
  "click",
  resumeSimulation
);

ui.newRoute?.addEventListener(
  "click",
  regenerateRoute
);

// Responsive canvas.
window.addEventListener("resize", resize);

// Initial startup.
document.addEventListener("DOMContentLoaded", () => {
  resize();
  pollTelemetry();

  setInterval(
    pollTelemetry,
    REFRESH_INTERVAL
  );
});
