
import {
    FaceLandmarker,
    FilesetResolver,
    DrawingUtils
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm";

const camera = document.getElementById("camera");
const canvas = document.getElementById("trackingCanvas");
const ctx = canvas.getContext("2d");

const startButton = document.getElementById("startButton");
const statusText = document.getElementById("status");
const directionText = document.getElementById("direction");
const voiceStatus = document.getElementById("voice-status");

let faceLandmarker;
let drawingUtils;
let cameraStream;
let running = false;
let lastDirection = "";
let lastVideoTime = -1;
let lastSpokenAt = 0;

const SPEECH_DELAY = 900;

async function initializeModel() {
    statusText.textContent = "Loading AI model...";

    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );

    const options = {
        baseOptions: {
            modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
            delegate: "GPU"
        },
        runningMode: "VIDEO",
        numFaces: 1
    };

    try {
        faceLandmarker = await FaceLandmarker.createFromOptions(
            vision,
            options
        );
    } catch (gpuError) {
        console.warn("GPU unavailable, trying CPU:", gpuError);

        options.baseOptions.delegate = "CPU";

        faceLandmarker = await FaceLandmarker.createFromOptions(
            vision,
            options
        );
    }

    drawingUtils = new DrawingUtils(ctx);
}

function detectDirection(landmarks) {
    const nose = landmarks[1];
    const leftEye = landmarks[33];
    const rightEye = landmarks[263];

    const eyeCenterX = (leftEye.x + rightEye.x) / 2;
    const eyeCenterY = (leftEye.y + rightEye.y) / 2;

    const horizontal = nose.x - eyeCenterX;
    const vertical = nose.y - eyeCenterY;

    if (horizontal < -0.045) return "Left";
    if (horizontal > 0.045) return "Right";
    if (vertical < -0.12) return "Up";
    if (vertical > 0.08) return "Down";

    return "Center";
}

function speakDirection(direction) {
    const now = Date.now();

    if (
        direction === lastDirection ||
        now - lastSpokenAt < SPEECH_DELAY
    ) {
        return;
    }

    lastDirection = direction;
    lastSpokenAt = now;

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(direction);
    speech.lang = "en-US";
    speech.rate = 1;
    speech.pitch = 1;

    window.speechSynthesis.speak(speech);

    voiceStatus.textContent = "Speaking: " + direction;
}

function drawFace(landmarks) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawingUtils.drawConnectors(
        landmarks,
        FaceLandmarker.FACE_LANDMARKS_TESSELATION,
        {
            color: "rgba(0, 220, 255, 0.35)",
            lineWidth: 0.5
        }
    );

    drawingUtils.drawConnectors(
        landmarks,
        FaceLandmarker.FACE_LANDMARKS_CONTOURS,
        {
            color: "#00f5ff",
            lineWidth: 1
        }
    );

    drawingUtils.drawConnectors(
        landmarks,
        FaceLandmarker.FACE_LANDMARKS_IRISES,
        {
            color: "#00ff99",
            lineWidth: 1.5
        }
    );
}

function trackingLoop() {
    if (!running) return;

    if (
        camera.readyState >= 2 &&
        camera.currentTime !== lastVideoTime
    ) {
        lastVideoTime = camera.currentTime;

        const results = faceLandmarker.detectForVideo(
            camera,
            performance.now()
        );

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (results.faceLandmarks.length > 0) {
            const landmarks = results.faceLandmarks[0];

            drawFace(landmarks);

            const direction = detectDirection(landmarks);

            directionText.textContent = direction;
            speakDirection(direction);

        } else {
            directionText.textContent = "Face not detected";
            lastDirection = "";
        }
    }

    requestAnimationFrame(trackingLoop);
}

async function startSystem() {
    try {
        startButton.disabled = true;
        statusText.textContent = "Connecting to camera...";

        cameraStream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
                facingMode: "user",
                width: { ideal: 1280 },
                height: { ideal: 720 }
            }
        });

        camera.srcObject = cameraStream;

        await new Promise((resolve) => {
            camera.onloadedmetadata = resolve;
        });

        await camera.play();

        canvas.width = camera.videoWidth;
        canvas.height = camera.videoHeight;

        await initializeModel();

        running = true;

        statusText.textContent = "AI tracking active";
        directionText.textContent = "Center";
        voiceStatus.textContent = "Voice system ready";

        startButton.textContent = "System Active";

        trackingLoop();

    } catch (error) {
        console.error("NEUROTRACK ERROR:", error);

        statusText.textContent = "Error: " + error.message;
        directionText.textContent = "System unavailable";

        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
        }

        startButton.disabled = false;
        startButton.textContent = "Try Again";
    }
}

startButton.addEventListener("click", startSystem);
