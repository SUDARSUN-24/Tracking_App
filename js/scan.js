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
      minFaceDetectionConfidence: 0.6,
      minTrackingConfidence: 0.6,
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

/** Scan ratios -> portrait parameters (an average face gives the defaults). Use gain 1 for ratios from an already exaggerated mesh. */
export function toParams(ratios, gain = GAIN) {
  const out = {};
  for (const [k, [lo, hi, def]] of Object.entries(FACE_KEYS)) {
    const v = ratios[k];
    if (!Number.isFinite(v)) continue;
    out[k] = k === 'tilt' ? def + (v - CANON.tilt) * gain : def * (1 + gain * (v / CANON[k] - 1));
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

/* ---------- face shape: the real outlines, straightened in 3D ---------- */

// MediaPipe Face Mesh landmark numbers for each outline. "eye" and "brow" are the subject's right side (left in the picture).
export const SHAPE_IDX = {
  oval: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109],
  eye: [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7],
  eyeL: [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249],
  brow: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
  browL: [300, 293, 334, 296, 336, 285, 295, 282, 283, 276],
  lips: [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146],
  lipsIn: [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95],
  nose: [168, 6, 197, 195, 5, 4, 1, 2, 98, 327, 129, 358, 49, 279, 64, 294, 48, 278],
};

/** The same outlines on MediaPipe's average face: x and y in face widths from the point between the eyes, y down. */
export const CANON_SHAPE = {"oval":[[0,-0.3678],[0.1234,-0.3661],[0.2299,-0.3511],[0.3349,-0.3171],[0.4097,-0.2604],[0.4624,-0.1833],[0.4929,-0.0967],[0.5051,0.0169],[0.5,0.1273],[0.492,0.2397],[0.4743,0.3598],[0.4384,0.4836],[0.3876,0.5772],[0.3318,0.6395],[0.2655,0.6927],[0.2095,0.7279],[0.1506,0.7567],[0.0843,0.7777],[0,0.7847],[-0.0843,0.7777],[-0.1506,0.7567],[-0.2095,0.7279],[-0.2655,0.6927],[-0.3318,0.6395],[-0.3876,0.5772],[-0.4384,0.4836],[-0.4743,0.3598],[-0.492,0.2397],[-0.5,0.1273],[-0.5051,0.0169],[-0.4929,-0.0967],[-0.4624,-0.1833],[-0.4097,-0.2604],[-0.3349,-0.3171],[-0.2299,-0.3511],[-0.1234,-0.3661]],"eye":[[-0.29,-0.0026],[-0.2775,-0.0096],[-0.2622,-0.0152],[-0.2394,-0.0198],[-0.2073,-0.0221],[-0.1777,-0.022],[-0.1493,-0.0171],[-0.1304,-0.0078],[-0.1211,0.0026],[-0.1304,0.0084],[-0.1493,0.0147],[-0.1777,0.0201],[-0.2073,0.0216],[-0.2394,0.0173],[-0.2622,0.0092],[-0.2775,0.0031]],"brow":[[-0.3732,-0.1063],[-0.3253,-0.1421],[-0.2601,-0.1621],[-0.1801,-0.1616],[-0.091,-0.1557],[-0.0797,-0.099],[-0.1725,-0.124],[-0.2437,-0.1229],[-0.2994,-0.1094],[-0.3427,-0.082]],"lips":[[-0.1602,0.4545],[-0.1491,0.4355],[-0.1249,0.4193],[-0.0934,0.3996],[-0.0464,0.3884],[0,0.3935],[0.0464,0.3884],[0.0934,0.3996],[0.1249,0.4193],[0.1491,0.4355],[0.1602,0.4545],[0.1433,0.4712],[0.1199,0.4862],[0.0864,0.5044],[0.0456,0.5165],[0,0.5212],[-0.0456,0.5165],[-0.0864,0.5044],[-0.1199,0.4862],[-0.1433,0.4712]],"nose":[[0,-0.0422],[0,0.0099],[0,0.0585],[0,0.1021],[0,0.1474],[0,0.2014],[0,0.2447],[0,0.3075],[-0.0917,0.2831],[0.0917,0.2831],[-0.1165,0.235],[0.1165,0.235],[-0.1077,0.2111],[0.1077,0.2111],[-0.1039,0.2533],[0.1039,0.2533],[-0.1049,0.2327],[0.1049,0.2327]],"line":[[-0.1405,0.4502],[-0.1198,0.4484],[-0.098,0.4472],[-0.0693,0.4468],[-0.0364,0.4488],[0,0.4497],[0.0364,0.4488],[0.0693,0.4468],[0.098,0.4472],[0.1198,0.4484],[0.1405,0.4502]]};

// like a caricaturist, push what makes a face different from the average a little further. The outline gets more,
// because the landmark model itself pulls jaws and chins towards the average shape.
const SHAPE_GAIN = { oval: 1.5, eye: 1.35, brow: 1.3, lips: 1.3, line: 1.3, nose: 1.3 };

// pairs of mirrored landmarks; their directions give the head's left-right axis
const AXIS_PAIRS = [[33, 263], [133, 362], [234, 454], [61, 291], [172, 397], [127, 356], [93, 323], [58, 288], [132, 361], [70, 300], [105, 334], [129, 358]];
const v3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  unit: (a) => v3.mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1)),
};

/**
 * A function giving any landmark as if the head faced the camera squarely: the head's own axes come from
 * mirrored landmark pairs (left-right) and the forehead-to-chin line (up-down), using the landmarks' depth too.
 * Units are face widths (cheek to cheek), with the origin between the eyes.
 */
export function frontal(lm, w, h) {
  const P = (i) => [lm[i].x * w, lm[i].y * h, (lm[i].z || 0) * w];
  let X = [0, 0, 0];
  for (const [r, l] of AXIS_PAIRS) X = v3.add(X, v3.sub(P(l), P(r)));
  X = v3.unit(X);
  let Y = v3.add(v3.sub(P(152), P(10)), v3.sub(P(17), P(6)));
  Y = v3.unit(v3.sub(Y, v3.mul(X, v3.dot(Y, X))));
  const c = v3.mul([33, 133, 263, 362].reduce((a, i) => v3.add(a, P(i)), [0, 0, 0]), 0.25);
  const width = v3.dot(v3.sub(P(454), P(234)), X) || 1;
  return (i) => {
    const d = v3.sub(P(i), c);
    return [v3.dot(d, X) / width, v3.dot(d, Y) / width];
  };
}

/** One frame's outlines (frontal), with the iris size and how open the eyes are. */
export function shapeSample(lm, w, h) {
  const F = frontal(lm, w, h);
  const out = {};
  for (const [k, ids] of Object.entries(SHAPE_IDX)) out[k] = ids.map(F);
  const eyeBox = (o, i) => {
    const a = F(o);
    const b = F(i);
    return { cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, w: Math.abs(a[0] - b[0]) || 1e-3 };
  };
  const boxes = [eyeBox(33, 133), eyeBox(263, 362)];
  out.iris = [];
  if (lm.length >= 478) {
    for (const [c, a, b] of [[468, 469, 471], [473, 474, 476]]) {
      const C = F(c);
      const r = Math.hypot(F(a)[0] - F(b)[0], F(a)[1] - F(b)[1]) / 2;
      // the eye this iris sits in is the closest one
      const box = boxes.reduce((best, bx) => (Math.abs(bx.cx - C[0]) < Math.abs(best.cx - C[0]) ? bx : best));
      out.iris.push([r / box.w, (C[1] - box.cy) / box.w]);
    }
  }
  const open = (u, d, o, i) => (F(d)[1] - F(u)[1]) / (Math.abs(F(o)[0] - F(i)[0]) || 1e-3);
  out.open = (open(159, 145, 33, 133) + open(386, 374, 263, 362)) / 2;
  return out;
}

const mirrorX = ([x, y]) => [-x, y];
const avg2 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const r3 = (v) => Math.round(v * 1000) / 1000;
const LINE_BOTTOM = [0, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10]; // inner lower lip, matched to the inner upper lip

/** Many frames of outlines -> one clean, symmetric face mesh (what hero.face.mesh stores). */
export function buildMesh(samples) {
  // leave out frames where the eyes were less open than usual: blinks and squints change the eye shape
  const opens = samples.map((s) => s.open).sort((a, b) => a - b);
  const typical = opens[Math.floor(opens.length * 0.75)] || 0;
  const kept = samples.filter((s) => s.open >= typical * 0.82);
  const use = kept.length >= 8 ? kept : samples;
  const med = (key) => use[0][key].map((_, i) => [median(use.map((s) => s[key][i][0])), median(use.map((s) => s[key][i][1]))]);
  const m = {};
  for (const k of Object.keys(SHAPE_IDX)) m[k] = med(k);
  const inner = m.lipsIn.slice(0, 11).map((p, i) => avg2(p, m.lipsIn[LINE_BOTTOM[i]]));
  const sym = {
    oval: m.oval.map((p, i) => avg2(p, mirrorX(m.oval[(36 - i) % 36]))),
    eye: m.eye.map((p, i) => avg2(p, mirrorX(m.eyeL[i]))),
    brow: m.brow.map((p, i) => avg2(p, mirrorX(m.browL[i]))),
    lips: m.lips.map((p, i) => avg2(p, mirrorX(m.lips[(30 - i) % 20]))),
    line: inner.map((p, i) => avg2(p, mirrorX(inner[10 - i]))),
    nose: m.nose.map((p, i) => (i < 8 ? [0, p[1]] : avg2(p, mirrorX(m.nose[i % 2 ? i - 1 : i + 1])))),
  };
  const mesh = {};
  for (const [k, pts] of Object.entries(sym)) {
    mesh[k] = pts.map((p, i) => {
      const c = CANON_SHAPE[k][i];
      return [r3(c[0] + SHAPE_GAIN[k] * (p[0] - c[0])), r3(c[1] + SHAPE_GAIN[k] * (p[1] - c[1]))];
    });
  }
  const irisR = median(use.flatMap((s) => s.iris.map((x) => x[0])));
  const irisDy = median(use.flatMap((s) => s.iris.map((x) => x[1])));
  mesh.iris = { r: r3(Number.isFinite(irisR) ? clamp(irisR, 0.14, 0.28) : 0.2), dy: r3(Number.isFinite(irisDy) ? clamp(irisDy, -0.12, 0.12) : 0) };
  return mesh;
}

/** The headline proportions of a mesh, in the same units as CANON (for the face-shape name and the editor). */
export function meshRatios(m) {
  const eyeW = Math.abs(m.eye[0][0] - m.eye[8][0]);
  return {
    length: m.oval[18][1] - m.oval[0][1],
    jaw: 2 * Math.abs(m.oval[12][0]),
    chin: 2 * Math.abs(m.oval[16][0]),
    eyeSize: eyeW,
    eyeOpen: (m.eye[12][1] - m.eye[4][1]) / eyeW,
    eyeGap: 2 * Math.abs(m.eye[8][0]),
    nose: 2 * Math.abs(m.nose[11][0]),
    mouth: Math.abs(m.lips[10][0] - m.lips[0][0]),
    lips: m.lips[15][1] - m.lips[5][1],
    brow: m.eye[4][1] - m.brow[2][1],
    tilt: (m.eye[8][1] - m.eye[0][1]) / eyeW,
  };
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
