import {
    FaceLandmarker,
    FilesetResolver,
    DrawingUtils
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm";

const $ = (id) => document.getElementById(id);
const camera = $("camera");
const canvas = $("trackingCanvas");
const ctx = canvas.getContext("2d");
const startButton = $("startButton");
const stopButton = $("stopButton");
const liveBadge = $("liveBadge");
const statusText = $("status");
const directionText = $("direction");
const voiceStatus = $("voice-status");

// الحساسية بالدرجات (صغّرها لتصير أسرع استجابة)
const YAW_LIMIT = 15;
const PITCH_LIMIT = 12;
const STABLE_FRAMES = 4;
const CALIBRATION_FRAMES = 25;
const SPEECH_DELAY = 700;

let faceLandmarker, drawingUtils, stream;
let running = false;
let frameId, lastVideoTime, center, samples;
let current, candidate, count, lastSpoken, lastSpokenAt;

function resetState() {
    lastVideoTime = -1;
    center = null;
    samples = [];
    current = "Center";
    candidate = "Center";
    count = 0;
    lastSpoken = "";
    lastSpokenAt = 0;
}

async function loadModel() {
    if (faceLandmarker) return;

    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );

    const create = (delegate) => FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
            delegate
        },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFacialTransformationMatrixes: true
    });

    try {
        faceLandmarker = await create("GPU");
    } catch (error) {
        console.warn("GPU failed, using CPU", error);
        faceLandmarker = await create("CPU");
    }

    drawingUtils = new DrawingUtils(ctx);
}

// زوايا الرأس: yaw يمين/يسار ، pitch فوق/تحت
function getAngles(matrix) {
    const m = matrix.data;
    const deg = 180 / Math.PI;
    return {
        yaw: Math.atan2(m[8], m[10]) * deg,
        pitch: Math.asin(Math.max(-1, Math.min(1, m[9]))) * deg
    };
}

function classify({ yaw, pitch }) {
    const dy = yaw - center.yaw;
    const dp = pitch - center.pitch;

    // بعد الخروج من الوسط نخفف الحد حتى لا يتذبذب
    const factor = current === "Center" ? 1 : 0.7;
    const h = Math.abs(dy) / (YAW_LIMIT * factor);
    const v = Math.abs(dp) / (PITCH_LIMIT * factor);

    if (h < 1 && v < 1) return "Center";
    if (h >= v) return dy < 0 ? "Right" : "Left";
