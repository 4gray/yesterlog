// Runs inside the web view of src/Scan.tsx: shows the camera and posts the text of a QR code to the app.
import decodeQr from "qr/decode.js";

const LONG_SIDE = 640;
const EVERY_MS = 120;
const video = document.querySelector("video");
const canvas = document.createElement("canvas");
const context = canvas.getContext("2d", { willReadFrequently: true });
const post = (message) => window.nsh.postMessage(JSON.stringify(message));

const look = () => {
  if (video.readyState >= 2 && video.videoWidth) {
    const scale = Math.min(1, LONG_SIDE / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    try {
      post({ text: decodeQr(context.getImageData(0, 0, canvas.width, canvas.height)) });
    } catch {
      // No code in this frame.
    }
  }
  setTimeout(look, EVERY_MS);
};

const start = async () => {
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    await video.play();
    post({ ready: true });
    look();
  } catch (error) {
    post({ problem: error?.name ?? "NotSupportedError" });
  }
};
void start();
