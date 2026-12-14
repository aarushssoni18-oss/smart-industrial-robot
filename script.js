
// ==========================================
// SMART INDUSTRIAL ROBOT - WEBSITE CONTROL
// ESP8266 NodeMCU + Adafruit IO
// ==========================================

// Adafruit IO configuration
const AIO_USERNAME = "Aarush18";

// Leave blank if your Adafruit feeds are public.
// Never put your private Active Key in a public GitHub repository.
const AIO_KEY = "";

const FEEDS = {
    distance: "distance",
    leftIR: "left-ir",
    rightIR: "right-ir",
    robotStatus: "robot-status",
    buzzer: "buzzer"
};

// Project configuration
const SAFE_DISTANCE = 350;

// Website elements
const distanceValue = document.getElementById("distanceValue");
const leftIR = document.getElementById("leftIR");
const rightIR = document.getElementById("rightIR");
const buzzerStatus = document.getElementById("buzzerStatus");

const robot = document.getElementById("robot");
const robotActivity = document.getElementById("robotActivity");
const systemStatus = document.getElementById("systemStatus");
const connectionStatus = document.getElementById("connectionStatus");
const activityStatus = document.getElementById("activityStatus");
const lastUpdated = document.getElementById("lastUpdated");
const autoStatus = document.getElementById("autoStatus");

const autoMode = document.getElementById("autoMode");
const manualMode = document.getElementById("manualMode");
const autoSection = document.getElementById("autoSection");
const manualSection = document.getElementById("manualSection");

let currentMode = "AUTO";
let robotPosition = 12;
let robotHeight = 48;

// ==========================================
// ADAFRUIT IO DATA FETCHING
// ==========================================

async function getFeedValue(feedName) {

    const url =
        `https://io.adafruit.com/api/v2/${AIO_USERNAME}` +
        `/feeds/${feedName}/data/last`;

    const headers = {};

    if (AIO_KEY) {
        headers["X-AIO-Key"] = AIO_KEY;
    }

    const response = await fetch(url, { headers });

    if (!response.ok) {
        throw new Error(`Feed ${feedName}: HTTP ${response.status}`);
    }

    const result = await response.json();

    return result.value;
}

async function updateDashboard() {

    try {

        const values = await Promise.all([
            getFeedValue(FEEDS.distance),
            getFeedValue(FEEDS.leftIR),
            getFeedValue(FEEDS.rightIR),
            getFeedValue(FEEDS.robotStatus),
            getFeedValue(FEEDS.buzzer)
        ]);

        const distance = Number(values[0]);
        const left = Number(values[1]);
        const right = Number(values[2]);
        const status = String(values[3]);
        const buzzer = Number(values[4]);

        if (
            !Number.isFinite(distance) ||
            !Number.isFinite(left) ||
            !Number.isFinite(right) ||
            !Number.isFinite(buzzer)
        ) {
            throw new Error("Invalid sensor data received");
        }

        // Update sensor cards
        distanceValue.textContent = distance.toFixed(1);

        leftIR.textContent = left === 0 ? "DETECTED" : "CLEAR";
        rightIR.textContent = right === 0 ? "DETECTED" : "CLEAR";

        buzzerStatus.textContent =
            buzzer === 1 ? "ACTIVE" : "OFF";

        // Update system connection
        connectionStatus.textContent = "CONNECTED";
        connectionStatus.previousElementSibling.style.background =
            "#38d996";

        systemStatus.textContent = "DATA RECEIVED";
        systemStatus.previousElementSibling.style.background =
            "#38d996";

        // Update activity
        activityStatus.textContent = status;
        robotActivity.textContent = status;
        lastUpdated.textContent = new Date().toLocaleTimeString();

        // Update robot based on actual ESP8266 status
        if (currentMode === "AUTO") {
            updateRobotMovement(distance, left, right, status);
        }

    } catch (error) {

        console.error("Adafruit IO Error:", error);

        connectionStatus.textContent = "CONNECTION ERROR";
        connectionStatus.previousElementSibling.style.background =
            "#ff626f";

        systemStatus.textContent = "DATA UNAVAILABLE";
        systemStatus.previousElementSibling.style.background =
            "#ff626f";

        autoStatus.textContent = "Check Adafruit IO connection";

    }
}

// ==========================================
// AUTONOMOUS ROBOT ANIMATION
// ==========================================

function updateRobotMovement(distance, left, right, status) {

    const detected =
        (distance > 0 && distance < SAFE_DISTANCE) ||
        left === 0 ||
        right === 0;

    const normalizedStatus = status.toLowerCase();

    if (
        normalizedStatus.includes("obstacle") ||
        detected
    ) {

        robotActivity.textContent = "Obstacle detected / avoidance";
        autoStatus.textContent = "Obstacle avoidance active";

        // Simulate turning movement in the virtual factory
        robotPosition = Math.min(robotPosition + 9, 78);
        robotHeight = robotHeight === 48 ? 34 : 48;

        robot.style.left = robotPosition + "%";
        robot.style.top = robotHeight + "%";
        robot.style.transform = "translateY(-50%) rotate(15deg)";

    } else {

        robotActivity.textContent = "Moving forward";
        autoStatus.textContent = "Path clear - moving forward";

        robotPosition = Math.min(robotPosition + 3, 78);

        if (robotPosition >= 78) {
            robotPosition = 12;
        }

        robot.style.left = robotPosition + "%";
        robot.style.top = "48%";
        robot.style.transform = "translateY(-50%)";
    }
}

// ==========================================
// AUTO / MANUAL MODE SWITCHING
// ==========================================

autoMode.addEventListener("click", () => {

    currentMode = "AUTO";

    autoMode.classList.add("active");
    manualMode.classList.remove("active");

    autoSection.classList.remove("hidden");
    manualSection.classList.add("hidden");

    robotActivity.textContent = "Automatic mode selected";

    // Refresh using actual cloud sensor data
    updateDashboard();
});

manualMode.addEventListener("click", () => {

    currentMode = "MANUAL";

    manualMode.classList.add("active");
    autoMode.classList.remove("active");

    manualSection.classList.remove("hidden");
    autoSection.classList.add("hidden");

    robotActivity.textContent = "Manual preview mode";
});

// ==========================================
// MANUAL MOVEMENT PREVIEW
// NOTE: WEBSITE ANIMATION ONLY
// ==========================================

document.querySelectorAll(".direction-button").forEach(button => {

    button.addEventListener("click", () => {

        if (currentMode !== "MANUAL") return;

        const direction = button.dataset.direction;

        switch (direction) {

            case "forward":
                robotPosition = Math.min(robotPosition + 5, 88);
                break;

            case "reverse":
                robotPosition = Math.max(robotPosition - 5, 5);
                break;

            case "left":
                robotHeight = Math.max(robotHeight - 5, 12);
                break;

            case "right":
                robotHeight = Math.min(robotHeight + 5, 82);
                break;

            case "stop":
                robotActivity.textContent = "Robot stopped";
                return;
        }

        robot.style.left = robotPosition + "%";
        robot.style.top = robotHeight + "%";
        robot.style.transform = "translateY(-50%)";

        robotActivity.textContent =
            "Manual preview: " + direction.toUpperCase();
    });
});

// ==========================================
// START DASHBOARD
// ==========================================

// Fetch once when the website opens.
updateDashboard();

// Refresh cloud readings every 15 seconds.
setInterval(updateDashboard, 15000);
