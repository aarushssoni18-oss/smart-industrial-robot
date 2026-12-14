
const AIO_USERNAME = "Aarush18";
const GROUP = "smart-industrial-robot";

const FEEDS = {
    distance: `${GROUP}.distance`,
    leftIR: `${GROUP}.left-ir`,
    rightIR: `${GROUP}.right-ir`,
    robotStatus: `${GROUP}.robot-status`,
    buzzer: `${GROUP}.buzzer`
};

// Keep the existing 15-second refresh interval.
const REFRESH_INTERVAL = 15000;

const $ = id => document.getElementById(id);

const distanceValue = $("distanceValue");
const leftIR = $("leftIR");
const rightIR = $("rightIR");
const buzzerStatus = $("buzzerStatus");

const robot = $("robot");
const robotActivity = $("robotActivity");

const systemStatus = $("systemStatus");
const connectionStatus = $("connectionStatus");
const activityStatus = $("activityStatus");
const lastUpdated = $("lastUpdated");
const autoStatus = $("autoStatus");

const autoMode = $("autoMode");
const manualMode = $("manualMode");
const autoSection = $("autoSection");
const manualSection = $("manualSection");

let currentMode = "AUTO";
let robotPosition = 12;
let robotHeight = 48;

let updateInProgress = false;

// ==================================================
// 1. CONNECTION INDICATORS
// ==================================================

function setConnectionStatus(connected) {

    const connectionDot =
        connectionStatus.previousElementSibling;

    const systemDot =
        systemStatus.previousElementSibling;

    if (connected) {

        connectionStatus.textContent = "CONNECTED";
        connectionDot.style.background = "#38d996";

        systemStatus.textContent = "DATA RECEIVED";
        systemDot.style.background = "#38d996";

    } else {

        connectionStatus.textContent = "CONNECTION ERROR";
        connectionDot.style.background = "#ff626f";

        systemStatus.textContent = "DATA UNAVAILABLE";
        systemDot.style.background = "#ff626f";
    }
}

// ==================================================
// 2. FETCH LATEST ADAFRUIT IO RECORD
// ==================================================

async function getFeedRecord(feedKey) {

    const url =
        `https://io.adafruit.com/api/v2/${AIO_USERNAME}` +
        `/feeds/${encodeURIComponent(feedKey)}/data/last`;

    const response = await fetch(url, {
        method: "GET",
        cache: "no-store",
        headers: {
            "Accept": "application/json"
        }
    });

    if (!response.ok) {
        throw new Error(
            `${feedKey}: HTTP ${response.status}`
        );
    }

    const record = await response.json();

    if (
        !record ||
        record.value === undefined ||
        record.value === null
    ) {
        throw new Error(`No data available for ${feedKey}`);
    }

    return record;
}

// ==================================================
// 3. FORMAT ADAFRUIT TIMESTAMP
// ==================================================

function formatTimestamp(records) {

    const timestamps = records
        .map(record => {
            if (record.created_epoch) {
                return Number(record.created_epoch) * 1000;
            }

            if (record.created_at) {
                return new Date(record.created_at).getTime();
            }

            return 0;
        })
        .filter(timestamp => Number.isFinite(timestamp) && timestamp > 0);

    if (timestamps.length === 0) {
        return "Timestamp unavailable";
    }

    const newestTimestamp = Math.max(...timestamps);

    return new Date(newestTimestamp).toLocaleString();
}

// ==================================================
// 4. DISPLAY SENSOR DATA
// ==================================================

function displaySensorData(records) {

    const distance = Number(records[0].value);
    const left = Number(records[1].value);
    const right = Number(records[2].value);

    const status = String(records[3].value).trim().toUpperCase();
    const buzzer = Number(records[4].value);

    if (
        !Number.isFinite(distance) ||
        !Number.isFinite(left) ||
        !Number.isFinite(right) ||
        !Number.isFinite(buzzer)
    ) {
        throw new Error("Invalid sensor data received");
    }

    // Ultrasonic distance
    if (distance === 999) {

        distanceValue.textContent = "NO ECHO";
        distanceValue.nextElementSibling.style.display = "none";

    } else if (distance >= 0) {

        distanceValue.textContent = distance.toFixed(1);
        distanceValue.nextElementSibling.style.display = "inline";
    }

    // IR sensors: active LOW
    leftIR.textContent = left === 0 ? "DETECTED" : "CLEAR";
    rightIR.textContent = right === 0 ? "DETECTED" : "CLEAR";

    // Buzzer
    buzzerStatus.textContent =
        buzzer === 1 ? "ACTIVE" : "OFF";

    // Actual uploaded robot status
    activityStatus.textContent = status;

    // Actual Adafruit IO record timestamp
    lastUpdated.textContent = formatTimestamp(records);

    // Update robot visualization
    if (currentMode === "AUTO") {
        updateRobotMovement(status);
    }

    console.log("Latest Adafruit IO records:", records);
}

// ==================================================
// 5. ROBOT VISUALIZATION
// ==================================================

function updateRobotMovement(status) {

    const normalizedStatus = status.toUpperCase();

    // Do not calculate obstacle detection independently.
    // Use the robot status actually uploaded to Adafruit IO.

    switch (normalizedStatus) {

        case "FORWARD":

            robotActivity.textContent = "Moving Forward";
            autoStatus.textContent = "Robot moving forward";

            robot.style.transform = "translateY(-50%)";
            break;

        case "STOP":

            robotActivity.textContent = "Robot Stopped";
            autoStatus.textContent = "Obstacle detected - stopping";

            robot.style.transform =
                "translateY(-50%) scale(0.92)";
            break;

        case "REVERSE":

            robotActivity.textContent = "Reversing";
            autoStatus.textContent = "Moving backward";

            robot.style.transform =
                "translateY(-50%) rotate(180deg)";
            break;

        case "TURN_LEFT":

            robotActivity.textContent = "Turning Left";
            autoStatus.textContent = "Turning left to avoid obstacle";

            robot.style.transform =
                "translateY(-50%) rotate(-25deg)";
            break;

        case "TURN_RIGHT":

            robotActivity.textContent = "Turning Right";
            autoStatus.textContent = "Turning right to avoid obstacle";

            robot.style.transform =
                "translateY(-50%) rotate(25deg)";
            break;

        case "FINAL_STOP":

            robotActivity.textContent = "Final Stop";
            autoStatus.textContent = "Avoidance sequence completed";

            robot.style.transform =
                "translateY(-50%) scale(0.92)";
            break;

        default:

            robotActivity.textContent = status;
            autoStatus.textContent = "Robot status received";

            robot.style.transform = "translateY(-50%)";
            break;
    }
}

// ==================================================
// 6. UPDATE DASHBOARD
// ==================================================

async function updateDashboard() {

    if (updateInProgress) return;

    updateInProgress = true;

    try {

        console.log("Fetching latest Adafruit IO data...");

        const records = await Promise.all([
            getFeedRecord(FEEDS.distance),
            getFeedRecord(FEEDS.leftIR),
            getFeedRecord(FEEDS.rightIR),
            getFeedRecord(FEEDS.robotStatus),
            getFeedRecord(FEEDS.buzzer)
        ]);

        displaySensorData(records);

        setConnectionStatus(true);

    } catch (error) {

        console.error("Adafruit IO Error:", error);

        setConnectionStatus(false);

        autoStatus.textContent =
            "Unable to retrieve latest cloud data";

    } finally {

        updateInProgress = false;
    }
}

// ==================================================
// 7. AUTO MODE
// ==================================================

autoMode.addEventListener("click", () => {

    currentMode = "AUTO";

    autoMode.classList.add("active");
    manualMode.classList.remove("active");

    autoSection.classList.remove("hidden");
    manualSection.classList.add("hidden");

    updateDashboard();
});

// ==================================================
// 8. MANUAL MODE
// ==================================================

manualMode.addEventListener("click", () => {

    currentMode = "MANUAL";

    manualMode.classList.add("active");
    autoMode.classList.remove("active");

    manualSection.classList.remove("hidden");
    autoSection.classList.add("hidden");

    robotActivity.textContent = "Manual preview mode";
});

// ==================================================
// 9. MANUAL MOVEMENT PREVIEW
// ==================================================

document.querySelectorAll(".direction-button").forEach(button => {

    button.addEventListener("click", () => {

        if (currentMode !== "MANUAL") return;

        const direction = button.dataset.direction;

        switch (direction) {

            case "forward":

                robotPosition = Math.min(robotPosition + 5, 88);
                robot.style.transform = "translateY(-50%)";
                break;

            case "reverse":

                robotPosition = Math.max(robotPosition - 5, 5);
                robot.style.transform =
                    "translateY(-50%) rotate(180deg)";
                break;

            case "left":

                robotHeight = Math.max(robotHeight - 5, 12);
                robot.style.transform =
                    "translateY(-50%) rotate(-25deg)";
                break;

            case "right":

                robotHeight = Math.min(robotHeight + 5, 82);
                robot.style.transform =
                    "translateY(-50%) rotate(25deg)";
                break;

            case "stop":

                robotActivity.textContent = "Robot stopped";
                return;
        }

        robot.style.left = robotPosition + "%";
        robot.style.top = robotHeight + "%";

        robotActivity.textContent =
            "Manual preview: " + direction.toUpperCase();
    });
});

// ==================================================
// 10. INITIALIZE DASHBOARD
// ==================================================

console.log("Smart Industrial Robot Dashboard Started");

updateDashboard();

// Refresh every 15 seconds
setInterval(updateDashboard, REFRESH_INTERVAL);

