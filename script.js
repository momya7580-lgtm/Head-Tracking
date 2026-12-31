
import {
    FaceLandmarker,
    FilesetResolver,
    DrawingUtils
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm";

// Elements
const camera = document.getElementById("camera");
const canvas = document.getElementById("trackingCanvas");
const ctx = canvas.getContext("2d");

const startButton = document.getElementById("startButton");
const statusText = document.getElementById("status");
const directionText = document.getElementById("direction");
const voiceStatus = document.getElementById("voice-status");

// System variables
let faceLandmarker = null;
let cameraStream = null;
let drawingUtils = null;
let running = false;
let lastDirection = "";
let lastVideoTime = -1;

// Voice system
function speakDirection(direction) {
    if (direction === lastDirection) return;

    lastDirection = direction;

    const speech = new SpeechSynthesisUtterance(direction);
    speech.lang = "en-US";
    speech.rate = 1;
    speech.pitch = 1;

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);

    voiceStatus.textContent = "Speaking: " + direction;
}

// Head direction detection
function detectDirection(landmarks) {
    const nose = landmarks[1];
    const leftEye = landmarks[33];
    const rightEye = landmarks[263];

    const centerX = (leftEye.x + rightEye.x) / 2;
    const centerY = (leftEye.y + rightEye.y) / 2;

    const horizontal = nose.x - centerX;
    const vertical = nose.y - centerY;

    if (horizontal < -0.045) return "Left";
    if (horizontal > 0.045) return "Right";

    if (vertical < -0.12) return "Up";
    if (vertical > 0.08) return "Down";

    return "Center";
}

// Initialize AI model
async function initializeModel() {
    statusText.textContent = "Loading AI model...";

    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );

    faceLandmarker = await FaceLandmarker.createFromOptions(
        vision,
        {
            baseOptions: {
                modelAssetPath:
                    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
                delegate: "GPU"
            },
            runningMode: "VIDEO",
            numFaces: 1,
            outputFaceBlendshapes: false,
            outputFacialTransformationMatrixes: false
        }
    );

    drawingUtils = new DrawingUtils(ctx);
}

// Tracking loop
function trackingLoop() {
    if (!running) return;

    if (camera.readyState >= 2 &&
        camera.currentTime !== lastVideoTime) {

        lastVideoTime = camera.currentTime;

        const results = faceLandmarker.detectForVideo(
            camera,
            performance.now()
        );

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (results.faceLandmarks.length > 0) {
            const landmarks = results.faceLandmarks[0];

            // Draw face mesh
            drawingUtils.drawConnectors(
                landmarks,
                FaceLandmarker.FACE_LANDMARKS_TESSELATION,
                {
                    color: "rgba(0, 220, 255, 0.45)",
                    lineWidth: 0.5
                }
            );

            // Draw face contours
            drawingUtils.drawConnectors(
                landmarks,
                FaceLandmarker.FACE_LANDMARKS_CONTOURS,
                {
                    color: "#00f5ff",
                    lineWidth: 1
                }
            );

            // Draw eyes
            drawingUtils.drawConnectors(
                landmarks,
                FaceLandmarker.FACE_LANDMARKS_IRISES,
                {
                    color: "#00ff99",
                    lineWidth: 1.5
                }
            );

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

// Start camera and tracking
async function startSystem() {
    try {
        startButton.disabled = true;
        statusText.textContent = "Initializing camera...";

        cameraStream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
                facingMode: "user",
                width: { ideal: 1280 },
                height: { ideal: 960 }
            }
        });

        camera.srcObject = cameraStream;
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

        statusText.textContent = "System error: " + error.message;
        directionText.textContent = "Check camera or connection";
        startButton.disabled = false;
        startButton.textContent = "Try Again";
    }
}

startButton.addEventListener("click", startSystem);
