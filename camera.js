// Squat counting with Google's MediaPipe Pose model. Video stays on the phone; nothing is uploaded.
import { squatDepth, createRepCounter } from './logic.js';

const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
// Landmark numbers for [hip, knee, ankle] on each side
const LEGS = [[23, 25, 27], [24, 26, 28]];

let landmarker;

async function loadModel() {
  if (landmarker) return landmarker;
  const { PoseLandmarker, FilesetResolver } = await import(`${CDN}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
  landmarker = await PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL },
    runningMode: 'VIDEO',
  });
  return landmarker;
}

/** Starts the camera and calls onRep() for every squat. Returns a stop() function. */
export function startSquatCamera(video, onRep, onStatus) {
  let stream, frame, stopped = false;
  const stop = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(t => t.stop());
  };

  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      if (stopped) return stop();
      video.srcObject = stream;
      await video.play();
      onStatus('Loading the rep counter…');
      const model = await loadModel();
      if (stopped) return;
      const count = createRepCounter();
      let lastTime = -1;
      const tick = () => {
        if (stopped) return;
        if (video.currentTime !== lastTime) {
          lastTime = video.currentTime;
          const pose = model.detectForVideo(video, performance.now()).landmarks[0];
          // Use whichever leg the camera sees better
          const seen = leg => Math.min(...leg.map(i => pose[i].visibility ?? 0));
          const leg = pose && LEGS.reduce((a, b) => (seen(b) > seen(a) ? b : a));
          if (leg && seen(leg) > 0.5) {
                        const [h, k, a] = leg.map(i => pose[i]);
            if (count(squatDepth(h, k, a))) onRep();
            onStatus(count.isDown() ? 'Good. Now stand up fully.' : 'I can see you. Sit down low.');
          } else {
            onStatus('Step back until your hips, knees and feet all show.');
          }
        }
        frame = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      stop();
      onStatus('Camera not available. Tap the big button for each rep.');
    }
  })();

  return stop;
}
