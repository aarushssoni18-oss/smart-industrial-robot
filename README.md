# 🤖 IoT-Based Smart Industrial Surveillance & Autonomous Obstacle-Avoidance Robot

---

## 📌 1. Project Overview

The **IoT-Based Smart Industrial Surveillance & Autonomous Obstacle-Avoidance Robot** is an intelligent robotic prototype designed to demonstrate how Internet of Things (IoT) technology and autonomous robotics can be applied in industrial environments.

The system uses an **ESP8266 NodeMCU (ESP-12E)** as its central controller. It collects information from ultrasonic and infrared sensors, detects nearby obstacles, and controls two DC motors through an L298N motor driver.

The robot is designed to operate autonomously by detecting obstacles and changing its movement accordingly. Its sensor readings and operating status are transmitted over Wi-Fi to **Adafruit IO**, where the data can be monitored through cloud feeds and a dedicated dashboard.

A separate web-based control center is being developed using HTML, CSS, and JavaScript. It provides a virtual factory interface, sensor monitoring, robot activity information, and AUTO/MANUAL operating modes.

The project demonstrates the integration of:

- Embedded systems and microcontrollers
- Autonomous obstacle detection
- DC motor control
- Wireless communication
- Cloud-based IoT monitoring
- Web-based visualization

## 🎯 2. Problem Statement

Industrial environments such as factories, warehouses, and workshops require continuous monitoring and efficient movement of equipment.

Manual inspection and monitoring can be time-consuming, particularly in environments where machines, materials, and other objects may obstruct movement.

This project addresses these challenges by developing a prototype robotic system that can:

1. Detect nearby obstacles using ultrasonic and infrared sensors.
2. Navigate around detected obstacles through programmed motor control.
3. Monitor its sensor readings and operating status.
4. Transmit collected information through Wi-Fi.
5. Display information through an online IoT dashboard.
6. Provide a web interface for monitoring and future remote-control integration.

## 🎯 3. Project Objectives

- Build an autonomous mobile robot using ESP8266 NodeMCU.
- Detect obstacles using an HC-SR04 ultrasonic sensor.
- Use two IR proximity sensors for left-side and right-side detection.
- Control two DC motors using an L298N motor driver.
- Implement obstacle avoidance through programmed navigation logic.
- Connect the robot to Wi-Fi.
- Send sensor readings and robot status to Adafruit IO.
- Develop a separate web-based industrial robot dashboard.
- Provide AUTO and MANUAL operating interfaces.

## 🧰 4. Hardware Components

| Component                 |    Quantity | Purpose                                         |
| ------------------------- | ----------: | ----------------------------------------------- |
| ESP8266 NodeMCU ESP-12E   |           1 | Main microcontroller                            |
| HC-SR04 Ultrasonic Sensor |           1 | Measures distance to obstacles                  |
| IR Proximity Sensors      |           2 | Detects nearby objects on either side           |
| L298N Motor Driver        |           1 | Controls DC motor direction                     |
| DC Gear Motors            |           2 | Drives the robot                                |
| Robot Chassis             |           1 | Mechanical structure                            |
| Battery                   |           1 | Motor power supply                              |
| Buzzer                    |           1 | Audible obstacle alert                          |
| LED                       |           1 | Visual status indication                        |
| Resistor                  | As required | LED current limiting and sensor voltage divider |
| Jumper Wires              | As required | Electrical connections                          |

## ⚙️ 5. Hardware Architecture

The ESP8266 NodeMCU acts as the central processing unit.

It receives sensor signals, processes the information, and generates control signals for the motor driver.

**System architecture:**

```text
             HC-SR04 SENSOR
                   |
                   |
          LEFT IR + RIGHT IR
                   |
                   v
          +------------------+
          |                  |
          |  ESP8266 NODEMCU |
          |     ESP-12E      |
          |                  |
          +------------------+
             |      |      |
             |      |      |
             v      v      v
          L298N   BUZZER   LED
          DRIVER
             |
          +--+--+
          |     |
        MOTOR  MOTOR
          A      B

             ESP8266
                |
              Wi-Fi
                |
                v
          ADAFRUIT IO
                |
                v
       CLOUD MONITORING
                |
                v
        WEB DASHBOARD
```

## 🔌 6. Pin Configuration

The following table documents the current simulator wiring and firmware configuration.

| Component       | Signal           | ESP8266 Pin |
| --------------- | ---------------- | ----------- |
| HC-SR04         | TRIG             | D5          |
| HC-SR04         | ECHO             | D6          |
| Left IR Sensor  | OUT              | D1          |
| Right IR Sensor | OUT              | D2          |
| L298N           | IN1              | D0          |
| L298N           | IN2              | D7          |
| L298N           | IN3              | D8          |
| L298N           | IN4              | RX / GPIO3  |
| Buzzer          | Positive control | D3          |
| LED             | Control          | D4          |

### Power and wiring notes

- Sensor and controller grounds must share a common reference.
- The L298N motor supply is connected to the external battery supply.
- The motor driver outputs connect to the two DC motors.
- The HC-SR04 echo signal uses a voltage divider before reaching the ESP8266 input.
- The LED uses a current-limiting resistor.
- The L298N motor supply and ESP8266 logic supply must be handled appropriately.

**Important:** This pin configuration is the current simulator configuration, not a verified physical-hardware deployment. ESP8266 boot-sensitive pins and RX usage require additional checks before building the physical circuit. Never apply a 5V echo signal directly to an ESP8266 GPIO.

## 🧠 7. Working Principle

The robot follows a continuous sensing and decision-making process.

### Step 1 — Sensor Reading

The HC-SR04 ultrasonic sensor measures the distance between the robot and an object.

The two IR sensors monitor the left and right sides.

### Step 2 — Obstacle Detection

The ESP8266 evaluates the sensor readings.

The current firmware uses:

- Ultrasonic distance threshold: 350 cm
- Left IR sensor: D1
- Right IR sensor: D2
- IR detection assumption: LOW indicates detection

### Step 3 — Decision Making

The controller determines whether the path is clear or an obstacle has been detected.

### Step 4 — Motor Control

When the path is clear, the robot moves forward.

When an obstacle is detected, the programmed sequence is:

1. Stop the motors.
2. Activate the buzzer and LED.
3. Reverse the robot.
4. Stop briefly.
5. Select a turning direction based on IR sensor readings.
6. Turn the robot.
7. Resume navigation.

### Step 5 — IoT Communication

The ESP8266 connects to Wi-Fi and transmits sensor readings and robot status to Adafruit IO.

### Step 6 — Dashboard Monitoring

The cloud data is used to display sensor readings and operating status on the monitoring dashboards.

## ☁️ 8. IoT Cloud Integration — Adafruit IO

The project uses **Adafruit IO** as its cloud-based IoT monitoring platform.

The ESP8266 sends data using an HTTPS request to the Adafruit IO API.

### Cloud group

`smart-industrial-robot`

### Configured feeds

| Feed           | Description                   |
| -------------- | ----------------------------- |
| `distance`     | Ultrasonic distance reading   |
| `left-ir`      | Left IR sensor reading        |
| `right-ir`     | Right IR sensor reading       |
| `robot-status` | Current robot activity/status |
| `buzzer`       | Buzzer state                  |

### Data transmission

The ESP8266 sends the five feed values together in a single group data request.

Example data:

```json
{
  "feeds": [
    {"key": "distance", "value": "94.46"},
    {"key": "left-ir", "value": "1"},
    {"key": "right-ir", "value": "1"},
    {"key": "robot-status", "value": "Obstacle Avoided"},
    {"key": "buzzer", "value": "0"}
  ]
}
```

*Example payload for illustration.*

### Cloud monitoring features

- Live distance monitoring
- Left and right IR sensor status
- Robot activity monitoring
- Buzzer state
- Historical feed data

The Adafruit IO dashboard is maintained separately from the custom GitHub website dashboard.

## 🌐 9. Web-Based Robot Control Center

A dedicated website is being developed using:

- HTML5
- CSS3
- JavaScript
- Adafruit IO API
- GitHub Pages

The website is designed as a centralized monitoring interface for the robotic system.

### Website dashboard features

**1. Industrial Dashboard**

A dark-themed interface designed around an industrial monitoring environment.

**2. Sensor Monitoring**

Displays:

- Ultrasonic distance
- Left IR sensor status
- Right IR sensor status
- Buzzer status

**3. Virtual Factory**

A visual factory environment containing a virtual robot and obstacles.

**4. AUTO Mode**

Reads the latest available sensor and robot-status information from Adafruit IO and uses it to update the website's robot visualization.

**5. MANUAL Mode**

Provides directional controls:

- Forward
- Reverse
- Left
- Right
- Stop

The current manual controls operate the website's virtual robot preview only. Direct commands to the ESP8266 have not yet been implemented.

**6. Activity Monitoring**

Displays the latest robot activity and the time the website received the data.

### Website architecture

```text
ESP8266 NODEMCU
       |
       | Wi-Fi / HTTPS
       v
   ADAFRUIT IO
       |
       | Cloud API
       v
   JAVASCRIPT
       |
       v
 GITHUB PAGES WEBSITE
       |
       v
 INDUSTRIAL ROBOT DASHBOARD
```

The website retrieves the latest feed values periodically. It does not directly access the ESP8266 Serial Monitor.

## 💻 10. Software and Technologies

| Technology      | Application                        |
| --------------- | ---------------------------------- |
| Arduino C++     | Embedded robot programming         |
| ESP8266 NodeMCU | Main controller                    |
| Wi-Fi           | Wireless communication             |
| HTTPS           | Cloud data transmission            |
| Adafruit IO     | Cloud storage and monitoring       |
| HTML            | Website structure                  |
| CSS             | Website styling                    |
| JavaScript      | Dashboard logic and data retrieval |
| GitHub          | Source-code repository             |
| GitHub Pages    | Website hosting                    |

## 📁 11. Repository Structure

```text
smart-industrial-robot/
│
├── index.html       # Website structure
├── style.css        # Dashboard styling
├── script.js        # Dashboard and robot visualization logic
│
└── README.md        # Project documentation
```

The embedded ESP8266 firmware and circuit documentation can be added to the repository as separate files as the project develops.

## 🚀 12. Website Deployment

The website is intended to be hosted using GitHub Pages.

### Deployment procedure

1. Open the GitHub repository.
2. Navigate to Settings.
3. Select Pages.
4. Under Build and deployment, choose Deploy from a branch.
5. Select the `main` branch.
6. Select the `/ (root)` folder.
7. Save the configuration.
8. Wait for GitHub Pages to publish the website.

The published website will be available at:

`https://aarushsoni18-oss.github.io/smart-industrial-robot/`

## 🔐 13. Security Considerations

- Do not publish private Adafruit IO Active Keys in a public repository.
- Public website access should use only public read-only feed access or a secure backend.
- Do not expose credentials in JavaScript source files.
- Use HTTPS for cloud communication.
- Physical hardware deployment requires safe power management and correct voltage levels.

## 🧪 14. Current Implementation Status

| Feature                            | Status                   |
| ---------------------------------- | ------------------------ |
| ESP8266 NodeMCU configuration      | Implemented in simulator |
| Ultrasonic sensor integration      | Implemented              |
| Dual IR sensor integration         | Implemented              |
| L298N motor control logic          | Implemented in simulator |
| Obstacle avoidance logic           | Implemented in simulator |
| Buzzer and LED alerts              | Implemented in simulator |
| Wi-Fi connectivity                 | Tested                   |
| Adafruit IO group and feeds        | Created                  |
| Cloud data transmission            | Successfully tested      |
| Adafruit IO dashboard              | Created                  |
| Website HTML structure             | Created                  |
| Website CSS design                 | Created                  |
| Website JavaScript integration     | Initial implementation   |
| GitHub Pages deployment            | Pending                  |
| Live website data verification     | Pending                  |
| Website manual-to-hardware control | Planned                  |
| Physical robot testing             | Pending                  |

## 🔭 15. Future Improvements

The project can be expanded with the following features:

1. **Two-way IoT communication:** Connect website manual commands to the ESP8266 through a secure command channel.
2. **Advanced navigation:** Improve obstacle avoidance with more intelligent path selection.
3. **Real-time visualization:** Synchronize robot movement with incoming sensor and motor-state data.
4. **Movement history:** Record robot navigation and obstacle events.
5. **Industrial mapping:** Develop a more detailed virtual factory environment.
6. **Remote operation:** Enable secure remote robot operation.
7. **Safety improvements:** Add emergency stop functionality and improved motor protection.
8. **Physical deployment:** Validate the complete system using the actual robot chassis and hardware.

## 🏭 16. Real-World Applications

Potential applications of the system include:

- Industrial warehouse monitoring
- Autonomous material transport prototypes
- Factory floor surveillance
- Obstacle detection in industrial environments
- Smart manufacturing demonstrations
- Educational IoT and robotics applications

These are potential applications of the prototype concept, not claims of a production-ready industrial safety system.

## 👨‍💻 17. Project Information

| Field             | Details                                                                       |
| ----------------- | ----------------------------------------------------------------------------- |
| Project Title     | IoT-Based Smart Industrial Surveillance & Autonomous Obstacle-Avoidance Robot |
| Project Number    | Gyansify Project 02                                                           |
| Controller        | ESP8266 NodeMCU ESP-12E                                                       |
| Domain            | Industrial IoT and Robotics                                                   |
| Cloud Platform    | Adafruit IO                                                                   |
| Web Hosting       | GitHub Pages                                                                  |
| Programming       | Arduino C++ and JavaScript                                                    |
| Development Stage | Prototype and integration                                                     |

## 📜 18. Disclaimer

This project is an educational prototype developed to demonstrate IoT-based monitoring, embedded programming, and autonomous robot navigation.

It is not a certified industrial safety, security, or autonomous transport system. Deployment in real industrial environments requires additional engineering, testing, safety mechanisms, and compliance with applicable standards.

---

\<p align="center">
&#x20; \<strong>SMART INDUSTRIAL ROBOT\</strong>\<br>
&#x20; Building smarter industrial systems through IoT, robotics, and automation.
\</p>
