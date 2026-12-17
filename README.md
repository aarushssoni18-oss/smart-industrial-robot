# Smart Industrial Robot — Gyansify Project 02

**Project title:** IoT-Based Smart Industrial Surveillance & Autonomous Obstacle-Avoidance Robot  
**Controller:** ESP8266 NodeMCU ESP-12E  
**Circuit simulator:** [Circzy](https://creator.circzy.com/#/p/2vusBsDjj7)  
**Cloud platform:** Adafruit IO  
**Website hosting:** GitHub Pages

---

## 1. Project overview

This project is an educational Industrial IoT robotics prototype. An ESP8266 NodeMCU ESP-12E reads ultrasonic and IR proximity sensors, controls two DC gear motors through an L298N motor driver, and communicates over Wi-Fi.

The intended system demonstrates:

- Wi-Fi-enabled robot monitoring.
- Front obstacle detection using an HC-SR04 ultrasonic sensor.
- Left and right proximity detection using IR sensors.
- Motor control through an L298N driver.
- Automatic obstacle-avoidance logic.
- Emergency-stop logic in the robot firmware.
- Cloud telemetry using Adafruit IO.
- A GitHub Pages monitoring website.

The circuit is developed and tested in Circzy. The website is a separate dashboard and does not directly execute the Circzy simulation.

## 2. Official project links

| Resource | Link |
|---|---|
| GitHub repository | https://github.com/aarushssoni18-oss/smart-industrial-robot |
| Circzy circuit | https://creator.circzy.com/#/p/2vusBsDjj7 |
| Adafruit IO | https://io.adafruit.com/ |
| GitHub Pages | `https://aarushsoni18-oss.github.io/smart-industrial-robot/` |

## 3. Required components

- ESP8266 NodeMCU ESP-12E (mandatory; this project does not use ESP32).
- HC-SR04 ultrasonic distance sensor.
- Two IR proximity sensors.
- L298N dual H-bridge motor driver.
- Two DC gear motors.
- Robot chassis and suitable battery supply.
- Jumper wires and supporting circuit components.
- Buzzer/indicator components if included in the active circuit build.

## 4. System architecture

```text
HC-SR04 + LEFT IR + RIGHT IR
              |
              v
     ESP8266 NODEMCU ESP-12E
              |
       +------+------+
       |             |
       v             v
  L298N DRIVER    Wi-Fi NETWORK
       |             |
       v             v
  TWO DC MOTORS  ADAFRUIT IO
                     |
                     v
              CLOUDFLARE WORKER
                     |
                     v
              GITHUB PAGES WEBSITE
```

The ESP8266 handles local sensor reading, motor control and obstacle-avoidance decisions. Adafruit IO stores the cloud telemetry. The Cloudflare Worker is the server-side API layer used by the website so that private Adafruit IO credentials are not placed in public browser JavaScript.

## 5. Circzy circuit and tested simulator pin mapping

**Official Circzy circuit:**  
https://creator.circzy.com/#/p/2vusBsDjj7

The following mapping reflects the latest successful simulator tests discussed for this project:

| Component | Signal | NodeMCU pin |
|---|---|---|
| L298N | IN1 | D0 |
| L298N | IN2 | D1 |
| L298N | IN3 | D2 |
| L298N | IN4 | D8 |
| Left IR sensor | OUT | D7 |
| Right IR sensor | OUT | D6 |
| HC-SR04 | TRIG | D5 |
| HC-SR04 | ECHO | D3 |

### Important hardware safety notes

- This table documents the current **Circzy simulation mapping**. Do not assume it is ready for physical hardware without a separate pin and boot-state review.
- D3 maps to GPIO0 and D8 maps to GPIO15. Both are ESP8266 boot-strap pins; connected devices must not force them into the wrong logic state during boot.
- On a physical ESP8266, the HC-SR04 ECHO signal is typically 5V. Do not connect it directly to an ESP8266 GPIO. Use a suitable voltage divider or logic-level shifter.
- Connect grounds appropriately and use a motor supply suitable for the motors and driver.
- Do not power motors from the NodeMCU 3.3V output.
- Verify motor-driver enable-pin configuration and motor polarity against the actual circuit before physical use.

## 6. Robot operating logic

The intended control sequence is:

1. Read the HC-SR04 distance and both IR sensor outputs.
2. Evaluate whether an obstacle is present.
3. If the path is clear and automatic mode is active, move forward.
4. If an obstacle is detected, stop and execute the programmed avoidance sequence.
5. Allow manual movement commands when manual mode is selected.
6. Give emergency stop priority over all movement commands.

The current simulator firmware uses a nominal ultrasonic obstacle threshold of **20 cm**. The actual IR sensor active level must be confirmed against the simulator's sensor output and the active firmware. Sensor readings that are unavailable should not be interpreted as proof that the path is clear.

## 7. Adafruit IO cloud configuration

The Adafruit IO group used for this project is:

`smart-industrial-robot`

The five telemetry feeds are:

| Feed key | Purpose |
|---|---|
| `distance` | HC-SR04 distance reading in centimetres |
| `left-ir` | Left IR sensor output/status |
| `right-ir` | Right IR sensor output/status |
| `robot-status` | Robot operating state |
| `buzzer` | Buzzer state |

Example group data payload (illustrative):

```json
{
  "feeds": [
    {"key": "distance", "value": "18.4"},
    {"key": "left-ir", "value": "1"},
    {"key": "right-ir", "value": "1"},
    {"key": "robot-status", "value": "OBSTACLE_AVOIDANCE"},
    {"key": "buzzer", "value": "0"}
  ]
}
```

The actual values and IR polarity depend on the running firmware and sensor behavior.

**Credential security:** Never commit an Adafruit IO Active Key or other private credential to this public repository. Store private keys in Cloudflare Worker secrets or another server-side secret store. Do not put them in `script.js`, `index.html`, or any other public website file.

Adafruit IO rate limits apply. Publish at a measured interval and avoid sending unnecessary repeated values.

## 8. GitHub Pages website

The website files are:

- `index.html` — dashboard structure.
- `circuit.html` — project circuit information and Circzy link.
- `style.css` — responsive dark industrial dashboard styling.
- `script.js` — dashboard telemetry retrieval and independent virtual-factory animation.
- `README.md` — project documentation.

### Current dashboard behavior

The website currently:

- Requests telemetry from the configured Cloudflare Worker endpoint.
- Displays distance, left IR, right IR, buzzer and robot status.
- Shows the latest telemetry timestamp.
- Shows a browser-based virtual-factory animation.
- Provides pause, resume and new-route controls for that animation.
- Links to the Circzy circuit page.

**Important distinction:** The virtual-factory animation is an independent browser animation. It is not a live 3D rendering of the Circzy circuit or the physical robot. Its pause/resume/new-route buttons do not control the ESP8266 motors.

Direct website-to-robot movement commands are not enabled in this repository version. They require a separately implemented and tested command channel between the website, a secure backend and the ESP8266.

## 9. Cloudflare Worker API contract

The current `script.js` reads telemetry from this configured endpoint:

`https://crimson-frog-06b6.aarushssoni18.workers.dev/api/telemetry`

The dashboard expects a JSON response in this shape:

```json
{
  "success": true,
  "updatedAt": "2026-12-17T12:00:00.000Z",
  "feeds": {
    "distance": "18.4",
    "left-ir": "1",
    "right-ir": "1",
    "robot-status": "OBSTACLE_AVOIDANCE",
    "buzzer": "0"
  }
}
```

The Worker must return the actual latest upstream feed update time in `updatedAt`, not simply the time when the browser requested the API. The dashboard uses this timestamp to identify stale telemetry.

If your Worker URL changes, update the `API_URL` constant near the top of `script.js`. Do not put private Adafruit IO credentials in that file.

## 10. Publish the website with GitHub Pages

1. Open the repository on GitHub.
2. Select **Settings**.
3. Select **Pages** in the left sidebar.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch `main`.
6. Select folder `/ (root)`.
7. Click **Save**.
8. Wait for GitHub Pages to finish publishing.

Website address:

`https://aarushsoni18-oss.github.io/smart-industrial-robot/`

## 11. Current implementation status

| Feature | Status |
|---|---|
| ESP8266 NodeMCU ESP-12E selected | Confirmed project requirement |
| Circzy circuit link | Added to project documentation |
| HC-SR04 ultrasonic sensing | Tested in Circzy; ECHO on D3 produced readings |
| L298N motor-control logic | Tested in simulator |
| Wi-Fi connection | Previously observed connected in simulator |
| Local ESP8266 web server | Previously started in simulator |
| Manual movement status | Previously observed in Serial Monitor |
| Automatic obstacle response | Previously observed in simulator; sensor polarity needs final validation |
| IR sensor behavior | Requires final clear-path/obstacle polarity verification |
| Adafruit IO group and five telemetry feeds | Configured previously |
| ESP8266-to-Adafruit IO publishing | Must be revalidated with the current final firmware |
| Cloudflare telemetry endpoint | Configured in website JavaScript; live response must be verified |
| GitHub Pages deployment | Check repository Pages settings |
| Website telemetry display | Implemented; depends on a valid Worker response |
| Website-to-robot remote motor control | Not implemented in this version |
| MQTT command subscription | Not implemented/verified in this repository version |
| Physical robot validation | Pending |

## 12. Suggested next development steps

1. Freeze and back up the working Circzy firmware.
2. Confirm the IR sensor active levels with and without an obstacle.
3. Integrate and test ESP8266 telemetry publishing to the five Adafruit IO feeds.
4. Verify the Cloudflare Worker returns the expected JSON response and correct source timestamp.
5. Verify the GitHub Pages dashboard displays fresh feed values.
6. Add a dedicated command feed and secure command endpoint only after telemetry is stable.
7. Add ESP8266 command subscription and test STOP/emergency-stop priority before enabling remote movement.
8. Review the pin mapping and electrical protection before any physical hardware deployment.

## 13. Safety and scope

This is an educational prototype. It is not a certified industrial safety, surveillance or autonomous transport product. Do not operate real motors unattended. Emergency stop should be implemented locally in the robot firmware and, for physical deployment, supported by an appropriate hardware power-cut mechanism. Network or cloud failure must never disable local stop behavior.

---

**SMART INDUSTRIAL ROBOT**  
*Building smarter industrial systems through IoT, robotics and automation.*
