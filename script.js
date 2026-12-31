const camera = document.getElementById("camera");
const canvas = document.getElementById("trackingCanvas");
const ctx = canvas.getContext("2d");

const startButton = document.getElementById("startButton");
const statusText = document.getElementById("status");
const directionText = document.getElementById("direction");
const voiceStatus = document.getElementById("voice-status");

let cameraStream = null;
let systemRunning = false;

async function startCamera() {
    try {
        startButton.disabled = true;
        statusText.textContent = "جاري تشغيل الكاميرا...";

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

        statusText.textContent = "الكاميرا تعمل بنجاح";
        directionText.textContent = "بانتظار تحليل حركة الرأس";
        voiceStatus.textContent = "النظام الصوتي جاهز";

        startButton.textContent = "الكاميرا تعمل";

    } catch (error) {
        console.error(error);

        statusText.textContent = "تعذر تشغيل الكاميرا";
        directionText.textContent = "تحقق من صلاحيات الكاميرا";

        startButton.disabled = false;
    }
}

startButton.addEventListener("click", startCamera);
