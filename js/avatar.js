// Draws the hero as an SVG string. Every value that reaches the markup is checked or escaped first.
import { HAIR_STYLES, EYES } from './logic.js';

const HEX = /^#[0-9a-f]{6}$/i;
const color = (v, fallback) => (HEX.test(v) ? v : fallback);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Lighten (amt > 0) or darken (amt < 0) a hex colour. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  const mix = (c) => Math.round((t - c) * p + c);
  const r = mix(n >> 16);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export const BACKDROPS = {
  night: ['#3d43a8', '#121438'],
  forest: ['#3f9b62', '#0f2e1f'],
  dusk: ['#ff9466', '#5b2163'],
  ocean: ['#35c6e0', '#0c3566'],
  ember: ['#ffb44a', '#7a1d22'],
  cosmos: ['#7a4bff', '#0a0620'],
};

const STARS = [
  [34, 62, 1.6], [58, 34, 1.2], [150, 40, 1.4], [170, 80, 1.1], [26, 110, 1], [176, 128, 1.5],
  [44, 150, 1.1], [132, 26, 1], [80, 22, 1.3], [160, 160, 1], [20, 84, 1.2], [118, 46, 0.9],
];

function backdropArt(kind, b1) {
  const stars = (n, o) => STARS.slice(0, n).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${o}"/>`).join('');
  switch (kind) {
    case 'forest':
      return `<circle cx="150" cy="54" r="14" fill="#fff3c4" opacity=".55"/>
        <path d="M-4 180 L22 112 L48 180 Z M24 196 L46 132 L68 196 Z M134 196 L156 128 L178 196 Z M156 180 L182 108 L208 180 Z" fill="#0b2616" opacity=".75"/>`;
    case 'dusk':
      return `<circle cx="100" cy="150" r="62" fill="#ffd27a" opacity=".32"/><circle cx="100" cy="150" r="40" fill="#ffe2a0" opacity=".3"/>
        <path d="M0 176 Q50 160 100 172 T200 166 V220 H0 Z" fill="#3b1446" opacity=".55"/>`;
    case 'ocean':
      return `${stars(4, 0.5)}<path d="M0 168 Q25 158 50 168 T100 168 T150 168 T200 168 V220 H0 Z" fill="#0a2a52" opacity=".55"/>
        <path d="M0 184 Q25 174 50 184 T100 184 T150 184 T200 184 V220 H0 Z" fill="#071d3b" opacity=".6"/>`;
    case 'ember':
      return `<g class="av-sparks" fill="#ffd27a">${[[40, 150], [62, 120], [150, 140], [164, 104], [128, 70], [70, 70]]
        .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.4 + (i % 3) * 0.6}" opacity=".8" style="--d:${i * 0.4}s"/>`)
        .join('')}</g>`;
    case 'cosmos':
      return `${stars(12, 0.85)}<g opacity=".8"><circle cx="156" cy="56" r="13" fill="#ffb3e1"/>
        <ellipse cx="156" cy="56" rx="24" ry="6" fill="none" stroke="#ffe6f6" stroke-width="2" transform="rotate(-20 156 56)"/></g>`;
    default:
      return `${stars(8, 0.7)}<circle cx="152" cy="54" r="13" fill="#fff6d5" opacity=".9"/><circle cx="158" cy="49" r="12" fill="${b1}"/>`;
  }
}

const HAIR_FRONT = {
  short: 'M58 100 C54 62 76 48 100 48 C126 48 148 62 142 100 C136 84 128 76 116 72 C104 80 86 82 70 80 C64 86 60 92 58 100 Z',
  spiky: 'M58 102 L54 70 L68 76 L66 50 L84 64 L92 38 L104 60 L118 40 L122 66 L140 54 L136 78 L148 74 L142 102 C134 84 120 76 100 76 C82 76 66 84 58 102 Z',
  long: 'M58 100 C56 60 78 48 100 48 C124 48 146 62 142 98 C130 78 112 70 94 74 C80 78 66 88 58 100 Z',
  bun: 'M60 98 C58 64 78 52 100 52 C122 52 142 64 140 98 C132 82 118 74 100 74 C82 74 68 82 60 98 Z',
  buzz: 'M62 92 C64 64 80 54 100 54 C120 54 136 64 138 92 C128 80 114 74 100 74 C86 74 72 80 62 92 Z',
};

function hairBack(style, hair) {
  if (style === 'long') {
    return `<path d="M56 100 C52 56 76 44 100 44 C124 44 148 56 144 100 L150 170 C138 178 126 176 118 168 L118 120 L82 120 L82 168 C74 176 62 178 50 170 Z" fill="${shade(hair, -0.18)}"/>`;
  }
  if (style === 'bun') {
    return `<circle cx="100" cy="42" r="19" fill="${hair}"/><path d="M84 56 Q100 62 116 56" stroke="${shade(hair, -0.3)}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  }
  return '';
}

function eyes(kind) {
  const ink = '#1d1830';
  if (kind === 'happy') {
    return `<path d="M77 106 Q84 97 91 106 M109 106 Q116 97 123 106" stroke="${ink}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
  }
  if (kind === 'sharp') {
    return `<path d="M76 102 L92 100 L90 108 Q83 111 78 106 Z M124 102 L108 100 L110 108 Q117 111 122 106 Z" fill="${ink}"/>
      <circle cx="87" cy="103" r="1.6" fill="#fff"/><circle cx="113" cy="103" r="1.6" fill="#fff"/>`;
  }
  return `<ellipse cx="84" cy="104" rx="5.5" ry="7" fill="${ink}"/><ellipse cx="116" cy="104" rx="5.5" ry="7" fill="${ink}"/>
    <circle cx="86" cy="101" r="2" fill="#fff"/><circle cx="118" cy="101" r="2" fill="#fff"/>`;
}

function accessory(kind) {
  switch (kind) {
    case 'glasses':
      return `<g><circle cx="84" cy="104" r="11.5" fill="#bfe8ff" opacity=".18"/><circle cx="116" cy="104" r="11.5" fill="#bfe8ff" opacity=".18"/>
        <g fill="none" stroke="#1d1830" stroke-width="3" stroke-linecap="round"><circle cx="84" cy="104" r="11.5"/><circle cx="116" cy="104" r="11.5"/>
        <path d="M95.5 103 Q100 99 104.5 103 M72.5 101 L62 98 M127.5 101 L138 98"/></g></g>`;
    case 'headband':
      return `<path d="M59 84 Q100 70 141 84 L141 95 Q100 81 59 95 Z" fill="#e64553"/>
        <path d="M140 86 L158 78 L153 91 L162 99 L143 96 Z" fill="#c83442"/><path d="M62 88 Q100 76 138 88" stroke="#ff8a95" stroke-width="2" fill="none" opacity=".7"/>`;
    case 'wizard':
      return `<path d="M64 82 L106 2 L136 82 Z" fill="#5a49d6"/><path d="M106 2 L136 82 L120 82 Z" fill="#4636b8"/>
        <path d="M100 34 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" fill="#ffd76a"/>
        <path d="M66 74 Q100 84 134 74 L136 82 Q100 92 64 82 Z" fill="#ffd76a"/>
        <path d="M50 86 Q100 100 150 86 L156 92 Q100 108 44 92 Z" fill="#4b3bb5"/>`;
    case 'crown':
      return `<path d="M66 68 L70 36 L86 54 L100 28 L114 54 L130 36 L134 68 Z" fill="#ffcc4d" stroke="#d99a1a" stroke-width="2.5" stroke-linejoin="round"/>
        <rect x="66" y="62" width="68" height="9" rx="3" fill="#f0b429"/>
        <circle cx="100" cy="66" r="3.4" fill="#e64553"/><circle cx="82" cy="66" r="2.6" fill="#4b8cff"/><circle cx="118" cy="66" r="2.6" fill="#4b8cff"/>`;
    default:
      return '';
  }
}

function pet(kind, id) {
  switch (kind) {
    case 'slime':
      return `<g transform="translate(166 184)"><g class="av-pet">
        <ellipse cx="0" cy="20" rx="18" ry="3.5" fill="#000" opacity=".25"/>
        <path d="M-20 18 C-22 0 -10 -16 0 -16 C10 -16 22 0 20 18 Z" fill="#6ee07a"/>
        <ellipse cx="-7" cy="-6" rx="5" ry="3" fill="#fff" opacity=".55"/>
        <circle cx="-6" cy="4" r="2.6" fill="#173b1f"/><circle cx="6" cy="4" r="2.6" fill="#173b1f"/>
        <path d="M-4 10 Q0 13 4 10" stroke="#173b1f" stroke-width="2" fill="none" stroke-linecap="round"/></g></g>`;
    case 'cat':
      return `<g transform="translate(166 182)"><g class="av-pet">
        <ellipse cx="0" cy="22" rx="18" ry="3.5" fill="#000" opacity=".25"/>
        <path d="M14 14 Q30 6 24 -8" stroke="#e08a3c" stroke-width="5" fill="none" stroke-linecap="round"/>
        <ellipse cx="0" cy="12" rx="15" ry="11" fill="#f2a65a"/>
        <path d="M-13 -6 L-12 -20 L-3 -12 Z M13 -6 L12 -20 L3 -12 Z" fill="#f2a65a"/>
        <circle cx="0" cy="-3" r="13" fill="#f2a65a"/>
        <circle cx="-5" cy="-4" r="2.2" fill="#2b1a0e"/><circle cx="5" cy="-4" r="2.2" fill="#2b1a0e"/>
        <path d="M-2 1 L2 1 L0 3 Z" fill="#c45a6a"/><path d="M-9 1 L-16 0 M-9 3 L-16 4 M9 1 L16 0 M9 3 L16 4" stroke="#fff3e3" stroke-width="1"/></g></g>`;
    case 'wisp':
      return `<g transform="translate(166 170)"><g class="av-pet av-pet--wisp">
        <defs><radialGradient id="${id}wisp"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#9ff3ff"/><stop offset="1" stop-color="#5b8cff" stop-opacity="0"/></radialGradient></defs>
        <circle r="24" fill="url(#${id}wisp)" opacity=".7"/><circle r="9" fill="#eafcff"/>
        <circle cx="-3" cy="-1" r="1.6" fill="#264a7a"/><circle cx="3" cy="-1" r="1.6" fill="#264a7a"/>
        <path d="M-14 -16 l1.5 3 3 1.5 -3 1.5 -1.5 3 -1.5 -3 -3 -1.5 3 -1.5z M16 12 l1 2 2 1 -2 1 -1 2 -1 -2 -2 -1 2 -1z" fill="#fff"/></g></g>`;
    default:
      return '';
  }
}

const EMBLEM = {
  scholar: '<path d="M-8 -6 H-1 V7 H-8 Z M1 -6 H8 V7 H1 Z"/>',
  warrior: '<path d="M0 -10 L3 2 L0 5 L-3 2 Z M-7 3 H7 V6 H-7 Z M-1.5 6 H1.5 V11 H-1.5 Z"/>',
  monk: '<circle r="8" fill="none" stroke="#ffd76a" stroke-width="2.4"/><circle r="3"/>',
  sage: '<path d="M0 -9 L2.6 -2.6 L9 0 L2.6 2.6 L0 9 L-2.6 2.6 L-9 0 L-2.6 -2.6 Z"/>',
  ranger: '<path d="M-7 7 C-7 -4 0 -9 8 -9 C8 0 3 7 -7 7 Z M-7 7 L2 -2" stroke="#ffd76a" stroke-width="1.5"/>',
};

let uid = 0;

export function avatarSVG(hero, { label = '' } = {}) {
  uid += 1;
  const id = `av${uid}`;
  const skin = color(hero.skin, '#f1c7a1');
  const hair = color(hero.hairColor, '#2b2236');
  const outfit = color(hero.outfit, '#6d5dfc');
  const style = HAIR_STYLES.includes(hero.hairStyle) ? hero.hairStyle : 'short';
  const eyeKind = EYES.includes(hero.eyes) ? hero.eyes : 'round';
  const backdrop = BACKDROPS[hero.backdrop] ? hero.backdrop : 'night';
  const [b1, b2] = BACKDROPS[backdrop];
  const emblem = EMBLEM[hero.cls] || EMBLEM.scholar;
  const a11y = label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"';

  return `<svg class="avatar-svg" viewBox="0 0 200 220" ${a11y} focusable="false">
  <defs>
    <radialGradient id="${id}bg" cx="50%" cy="32%" r="78%"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></radialGradient>
    <linearGradient id="${id}cloth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(outfit, 0.14)}"/><stop offset="1" stop-color="${shade(outfit, -0.28)}"/></linearGradient>
    <clipPath id="${id}clip"><circle cx="100" cy="112" r="96"/><rect x="0" y="-40" width="200" height="152"/></clipPath>
  </defs>
  <circle cx="100" cy="112" r="96" fill="url(#${id}bg)"/>
  <circle cx="100" cy="112" r="95" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>
  <g clip-path="url(#${id}clip)">
    <g>${backdropArt(backdrop, b1)}</g>
    <g class="av-figure"><g class="av-breathe">
      ${hairBack(style, hair)}
      <path d="M32 232 C34 184 60 160 100 160 C140 160 166 184 168 232 Z" fill="url(#${id}cloth)"/>
      <path d="M80 160 L100 188 L120 160 Z" fill="${shade(outfit, -0.4)}"/>
      <rect x="88" y="130" width="24" height="36" rx="11" fill="${shade(skin, -0.14)}"/>
      <path d="M88 160 L100 178 L112 160 Z" fill="${shade(skin, -0.08)}"/>
      <g transform="translate(100 204)"><circle r="12" fill="${shade(outfit, -0.45)}"/><g fill="#ffd76a">${emblem}</g></g>
      <circle cx="61" cy="104" r="10" fill="${skin}"/><circle cx="139" cy="104" r="10" fill="${skin}"/>
      <circle cx="61" cy="104" r="5" fill="${shade(skin, -0.16)}"/><circle cx="139" cy="104" r="5" fill="${shade(skin, -0.16)}"/>
      <ellipse cx="100" cy="98" rx="40" ry="44" fill="${skin}"/>
      <ellipse cx="78" cy="117" rx="8" ry="5" fill="#ff7a8a" opacity=".3"/><ellipse cx="122" cy="117" rx="8" ry="5" fill="#ff7a8a" opacity=".3"/>
      <g class="av-eyes">${eyes(eyeKind)}</g>
      <path d="M76 90 Q84 85 92 89 M108 89 Q116 85 124 90" stroke="${shade(hair, -0.1)}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M99 108 Q102.5 112 99 115" stroke="${shade(skin, -0.28)}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path class="av-mouth" d="M90 121 Q100 129 110 121" stroke="#5a2a3a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path class="av-mouth-open" d="M88 119 Q100 136 112 119 Z" fill="#5a2a3a"/>
      <path d="M${HAIR_FRONT[style].slice(1)}" fill="${hair}" ${style === 'buzz' ? 'opacity=".92"' : ''}/>
      <path d="M80 60 Q96 53 114 57" stroke="${shade(hair, 0.28)}" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>
      ${accessory(hero.accessory)}
    </g></g>
  </g>
  ${pet(hero.pet, id)}
</svg>`;
}
