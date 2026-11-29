// Face scan with the camera, done entirely on this device.
// MediaPipe Face Landmarker (Google, Apache-2.0) runs in the browser as WebAssembly. The model file is downloaded once
// (about 4 MB); camera frames are never uploaded or saved. The app keeps only face measurements and three colours.
import { FACE_KEYS } from './logic.js';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

/** The same ratios measured on MediaPipe's canonical (average) face, so an average face maps to the default portrait. */
export const CANON = { length: 1.152, jaw: 0.775, chin: 0.301, eyeSize: 0.169, eyeOpen: 0.259, eyeGap: 0.242, nose: 0.233, mouth: 0.32, lips: 0.128, brow: 0.14, tilt: 0.03 };
const GAIN = 1.25; // a little exaggeration keeps the likeness readable at avatar size

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

let model = null;
let loading = null;
export function loadModel() {
  if (model) return Promise.resolve(model);
  loading ||= (async () => {
    const vision = await import(/* webpackIgnore: true */ `${MP}/vision_bundle.mjs`);
    const files = await vision.FilesetResolver.forVisionTasks(`${MP}/wasm`);
    model = await vision.FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFaceBlendshapes: true,
    });
    return model;
  })().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

const pt = (lm, i, w, h) => [lm[i].x * w, lm[i].y * h];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Ratios of the face (relative to the width at the cheekbones), plus head pose. lm: 478 landmarks, w/h: frame size. */
export function measure(lm, w, h) {
  const P = (i) => pt(lm, i, w, h);
  const d = (a, b) => dist(P(a), P(b));
  const W = d(234, 454);
  const eyeR = d(33, 133);
  const eyeL = d(362, 263);
  const mid = [(P(234)[0] + P(454)[0]) / 2, (P(234)[1] + P(454)[1]) / 2];
  const roll = (Math.atan2(P(263)[1] - P(33)[1], P(263)[0] - P(33)[0]) * 180) / Math.PI;
  const eyeY = (P(159)[1] + P(145)[1] + P(386)[1] + P(374)[1]) / 4;
  const mouthY = (P(13)[1] + P(14)[1]) / 2;
  return {
    ratios: {
      length: d(10, 152) / W,
      jaw: d(172, 397) / W,
      chin: d(176, 400) / W,
      eyeSize: (eyeR + eyeL) / 2 / W,
      eyeOpen: (d(159, 145) / eyeR + d(386, 374) / eyeL) / 2,
      eyeGap: d(133, 362) / W,
      nose: d(129, 358) / W,
      mouth: d(61, 291) / W,
      lips: d(0, 17) / W,
      brow: (P(159)[1] - P(105)[1] + (P(386)[1] - P(334)[1])) / 2 / W,
      tilt: ((P(133)[1] - P(33)[1]) / eyeR + (P(362)[1] - P(263)[1]) / eyeL) / 2,
    },
    pose: {
      yaw: (P(1)[0] - mid[0]) / W, // + = nose towards the right of the image
      roll,
      pitch: (P(1)[1] - eyeY) / Math.max(1, mouthY - eyeY),
      size: W / w,
    },
  };
}

/** Scan ratios -> portrait parameters (an average face gives the defaults). */
export function toParams(ratios) {
  const out = {};
  for (const [k, [lo, hi, def]] of Object.entries(FACE_KEYS)) {
    const v = ratios[k];
    if (!Number.isFinite(v)) continue;
    out[k] = k === 'tilt' ? def + (v - CANON.tilt) * GAIN : def * (1 + GAIN * (v / CANON[k] - 1));
    out[k] = clamp(out[k], lo, hi);
  }
  return out;
}

export function median(values) {
  const a = values.filter(Number.isFinite).sort((x, y) => x - y);
  if (!a.length) return NaN;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

/* ---------- colours ---------- */

const hex = (c) => `#${c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Skin, hair and eye colours from one frame. Hair is null when it can't be told apart from skin or background. */
export function sampleColors(video, lm) {
  const cw = 360;
  const ch = Math.round((video.videoHeight / video.videoWidth) * cw) || 270;
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, cw, ch);
  const img = ctx.getImageData(0, 0, cw, ch).data;

  // grey-world white balance, at half strength (webcams lean warm or blue)
  let sr = 0;
  let sg = 0;
  let sb = 0;
  for (let i = 0; i < img.length; i += 16) {
    sr += img[i];
    sg += img[i + 1];
    sb += img[i + 2];
  }
  const avg = (sr + sg + sb) / 3;
  const gain = [sr, sg, sb].map((v) => Math.sqrt(avg / Math.max(1, v)));

  const patch = ([x, y], r) => {
    const px = [[], [], []];
    for (let yy = Math.round(y - r); yy <= y + r; yy += 1) {
      for (let xx = Math.round(x - r); xx <= x + r; xx += 1) {
        if (xx < 0 || yy < 0 || xx >= cw || yy >= ch) continue;
        const i = (yy * cw + xx) * 4;
        for (let k = 0; k < 3; k += 1) px[k].push(img[i + k] * gain[k]);
      }
    }
    return px[0].length ? px.map(median) : null;
  };
  const P = (i) => pt(lm, i, cw, ch);
  const faceW = dist(P(234), P(454));
  const combine = (list) => {
    const ok = list.filter(Boolean);
    return ok.length ? [0, 1, 2].map((k) => median(ok.map((c) => c[k]))) : null;
  };

  const skin = combine([50, 280, 205, 425, 151].map((i) => patch(P(i), faceW * 0.035)));
  const up = [(P(10)[0] - P(152)[0]) * 0.2, (P(10)[1] - P(152)[1]) * 0.2];
  const hairPts = [10, 109, 338].map((i) => [P(i)[0] + up[0], P(i)[1] + up[1]]);
  let hair = combine(hairPts.map((p) => patch(p, faceW * 0.04)));
  if (hair && skin && Math.hypot(hair[0] - skin[0], hair[1] - skin[1], hair[2] - skin[2]) < 48) hair = null;
  if (hairPts.every((p) => p[1] < 0)) hair = null;

  const irisR = (dist(P(469), P(471)) / 2) * 0.5;
  let eye = combine([468, 473].map((i) => patch(P(i), Math.max(1, irisR))));
  if (eye && luma(eye) < 55) {
    // dark irises read as black on camera; lift them so the colour shows on the portrait
    const k = 55 / Math.max(8, luma(eye));
    eye = eye.map((v) => v * Math.min(2.2, k));
  }
  if (skin && luma(skin) < 40) {
    const k = 40 / Math.max(8, luma(skin));
    for (let i = 0; i < 3; i += 1) skin[i] *= Math.min(1.6, k);
  }
  return { skin: skin && hex(skin), hair: hair && hex(hair), eye: eye && hex(eye) };
}

/* ---------- live expression (for the mirror) ---------- */

/** A smoothed reading of the face that the portrait copies, mirror-style (your left shows on the left). */
export function createExpression() {
  const s = { yaw: 0, pitch: 0, roll: 0, gx: 0, gy: 0, smile: 0, jaw: 0, brow: 0, lidL: 0, lidR: 0 };
  let earMaxR = 0.2;
  let earMaxL = 0.2;
  let pitch0 = null;
  return function update(lm, blend, w, h) {
    const P = (i) => pt(lm, i, w, h);
    const { pose } = measure(lm, w, h);
    pitch0 = pitch0 == null ? pose.pitch : pitch0 * 0.995 + pose.pitch * 0.005;
    const eyeR = dist(P(33), P(133));
    const eyeL = dist(P(362), P(263));
    const earR = dist(P(159), P(145)) / eyeR; // your right eye: on the right in a mirror
    const earL = dist(P(386), P(374)) / eyeL;
    earMaxR = Math.max(earMaxR * 0.998, earR);
    earMaxL = Math.max(earMaxL * 0.998, earL);
    const closed = (ear, max) => clamp((max * 0.85 - ear) / (max * 0.6), 0, 1);
    const gazeR = (P(468)[0] - (P(33)[0] + P(133)[0]) / 2) / eyeR;
    const gazeL = (P(473)[0] - (P(362)[0] + P(263)[0]) / 2) / eyeL;
    const b = {};
    for (const c of blend || []) b[c.categoryName] = c.score;
    const target = {
      yaw: clamp(-pose.yaw * 6, -1.3, 1.3),
      pitch: clamp((pose.pitch - pitch0) * 7, -1.2, 1.2),
      roll: clamp(-pose.roll, -16, 16),
      gx: clamp(-((gazeR + gazeL) / 2) * 7, -1, 1),
      gy: clamp(((b.eyeLookDownLeft || 0) + (b.eyeLookDownRight || 0) - (b.eyeLookUpLeft || 0) - (b.eyeLookUpRight || 0)) * 0.9, -1, 1),
      smile: clamp((((b.mouthSmileLeft || 0) + (b.mouthSmileRight || 0)) / 2) * 1.6, 0, 1),
      jaw: clamp((b.jawOpen || 0) * 1.7, 0, 1),
      brow: clamp((b.browInnerUp || 0) * 1.4 + (((b.browOuterUpLeft || 0) + (b.browOuterUpRight || 0)) / 2) * 0.6, 0, 1.2),
      lidR: closed(earR, earMaxR),
      lidL: closed(earL, earMaxL),
    };
    for (const k of Object.keys(s)) {
      const fast = k === 'lidL' || k === 'lidR' ? 0.75 : 0.45;
      s[k] += (target[k] - s[k]) * fast;
    }
    return { ...s };
  };
}

/** Applies an expression to a rendered portrait <svg>. */
export function applyExpression(svg, e) {
  if (!svg) return;
  const st = svg.style;
  for (const k of ['yaw', 'pitch', 'roll', 'gx', 'gy', 'smile', 'jaw', 'brow']) st.setProperty(`--${k}`, e[k].toFixed(3));
  svg.querySelectorAll('.av-lid').forEach((lid) => {
    const droop = Number(lid.style.getPropertyValue('--droop')) || 0.06;
    const side = lid.classList.contains('av-lid--l') ? e.lidL : e.lidR;
    lid.style.setProperty(lid.classList.contains('av-lid--l') ? '--lid-l' : '--lid-r', (droop + (1 - droop) * side).toFixed(3));
  });
}
