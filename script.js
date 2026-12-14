
const AIO_USERNAME = "Aarush18";

const GROUP = "smart-industrial-robot";

const FEEDS = {
    distance: `${GROUP}.distance`,
    leftIR: `${GROUP}.left-ir`,
    rightIR: `${GROUP}.right-ir`,
    robotStatus: `${GROUP}.robot-status`,
    buzzer: `${GROUP}.buzzer`
};

const SAFE_DISTANCE = 350;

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

async function getFeedValue(feedKey) {
    const url =
        `https://io.adafruit.com/api/v2/${AIO_USERNAME}` +
        `/feeds/${encodeURIComponent(feedKey)}/data/last`;

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(
            `Feed ${feedKey}: HTTP ${response.status}`
        );
    }

    const data = await response.json();
    return data.value;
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
            throw new Error("Invalid sensor data");
        }

        distanceValue.textContent = distance.toFixed(1);

        leftIR.textContent = left === 0 ? "DETECTED" : "CLEAR";
        rightIR.textContent = right === 0 ? "DETECTED" : "CLEAR";

        buzzerStatus.textContent =
            buzzer === 1 ? "ACTIVE" : "OFF";

        connectionStatus.textContent = "CONNECTED";
        connectionStatus.previousElementSibling.style.background =
            "#38d996";

        systemStatus.textContent = "DATA RECEIVED";
        systemStatus.previousElementSibling.style.background =
            "#38d996";

        activityStatus.textContent = status;
        lastUpdated.textContent = new Date().toLocaleTimeString();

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

        robotPosition = Math.min(robotPosition + 9, 78);
        robotHeight = robotHeight === 48 ? 34 : 48;

        robot.style.left = robotPosition + "%";
        robot.style.top = robotHeight + "%";
        robot.style.transform =
            "translateY(-50%) rotate(15deg)";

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

autoMode.addEventListener("click", () => {
    currentMode = "AUTO";

    autoMode.classList.add("active");
    manualMode.classList.remove("active");

    autoSection.classList.remove("hidden");
    manualSection.classList.add("hidden");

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

updateDashboard();
setInterval(updateDashboard, 15000);

