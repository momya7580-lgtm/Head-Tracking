const camera = document.getElementById("camera");
const canvas = document.getElementById("trackingCanvas");
const ctx = canvas.getContext("2d");

const startButton = document.getElementById("startButton");
const statusText = document.getElementById("status");
const directionText = document.getElementById("direction");
const voiceStatus = document.getElementById("voice-status");

let cameraStream = null;
let systemRunning = false;
let lastDirection = "";

const speech = window.speechSynthesis;

function speakDirection(direction) {

    if (direction === lastDirection) return;

    lastDirection = direction;

    const words = {
        right: "Right",
        left: "Left",
        up: "Up",
        down: "Down",
        center: "Center"
    };

    const message = new SpeechSynthesisUtterance(words[direction]);

    message.lang = "en-US";
    message.rate = 1;
    message.pitch = 1;

    speech.cancel();
    speech.speak(message);

    voiceStatus.textContent = "Speaking: " + words[direction];
}

async function startCamera() {

    try {

        startButton.disabled = true;
        statusText.textContent = "Starting camera...";

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: "user",
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        });

        camera.srcObject = cameraStream;

        await camera.play();

        canvas.width = camera.videoWidth;
        canvas.height = camera.videoHeight;

        systemRunning = true;

        statusText.textContent = "Camera connected";
        directionText.textContent = "Waiting for head tracking...";
        voiceStatus.textContent = "Voice system ready";

        startButton.textContent = "Camera Active";

    } catch (error) {

        console.error(error);

        statusText.textContent = "Camera access failed";
        startButton.disabled = false;

    }
}

startButton.addEventListener("click", startCamera);
