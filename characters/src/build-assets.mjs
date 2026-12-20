#!/usr/bin/env node
/**
 * Builds every static SVG character asset for the MF DOOM rigs.
 *
 * Run: node characters/src/build-assets.mjs
 *
 * Outputs:
 *   characters/breakdown-body.svg, breakdown-chain.svg, breakdown-head.svg
 *   characters/breakdown-doom.svg          (single self-animating SVG)
 *   characters/lipsync-doom-base.svg       (base artwork, no mouth)
 *   characters/mouths/<shape>.svg          (transparent mouth overlays)
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '..');

// Set by lipsync/build-track.mjs. Fallback is 95 BPM.
const BPM = Number(process.env.MF_DOOM_BPM || 95);
const BEAT = 60 / BPM;
const LOOP = BEAT * 2;

const C = {
  ink: '#07060d',
  outline: '#0b0c12',
  metalShadow: '#232a35',
  hood: '#3e2f6a',
  hoodDark: '#1b1432',
  hoodie: '#2a2048',
  goldStroke: '#3d2205',
};

const n = (v) => Number(v.toFixed(2));

function svg(viewBox, body, extra = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="600" height="720"${extra}>\n${body}\n</svg>\n`;
}

function metalGradient(id, { x1, y1, x2, y2 }) {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
      <stop offset="0" stop-color="#fbfcff"/>
      <stop offset=".16" stop-color="#d2d8e2"/>
      <stop offset=".38" stop-color="#929bab"/>
      <stop offset=".56" stop-color="#727b8d"/>
      <stop offset=".74" stop-color="#a9b1c0"/>
      <stop offset=".9" stop-color="#e7ebf2"/>
      <stop offset="1" stop-color="#ffffff"/>
    </linearGradient>`;
}

function hoodGradient(id) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#41316f"/>
      <stop offset=".5" stop-color="#2c214c"/>
      <stop offset="1" stop-color="#1a1330"/>
    </linearGradient>`;
}

function hoodieGradient(id) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3b2c65"/>
      <stop offset=".48" stop-color="#291f47"/>
      <stop offset="1" stop-color="#17112a"/>
    </linearGradient>`;
}

function sleeveGradient(id) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#34265b"/>
      <stop offset=".55" stop-color="#281e45"/>
      <stop offset="1" stop-color="#1b1432"/>
    </linearGradient>`;
}

function goldGradient(id) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff2ad"/>
      <stop offset=".28" stop-color="#ffc94f"/>
      <stop offset=".62" stop-color="#e59b24"/>
      <stop offset="1" stop-color="#9c6112"/>
    </linearGradient>`;
}

function glowFilter(id, blur = 5) {
  return `<filter id="${id}" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="${blur}" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>`;
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

function rivet(x, y, r = 4.4) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#f0f3f8" stroke="#343b47" stroke-width="2.2"/><circle cx="${n(x - r * 0.28)}" cy="${n(y - r * 0.28)}" r="${n(r * 0.32)}" fill="#ffffff"/>`;
}

function sparkle(x, y, r, opacity = 1, fill = '#ffe89a') {
  const k = n(r * 0.2);
  return `<g transform="translate(${x} ${y})" opacity="${opacity}">
      <path d="M0 ${-r} Q ${k} ${-k} ${r} 0 Q ${k} ${k} 0 ${r} Q ${-k} ${k} ${-r} 0 Q ${-k} ${-k} 0 ${-r} Z" fill="${fill}"/>
      <circle r="${n(r * 0.16)}" fill="#fffdf0"/>
    </g>`;
}

function cubicAt(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

function cubicTangent(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [
    3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
    3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
  ];
}

/** Cuban-link chain along a cubic curve. Links overlap so they read as interlocked. */
function chainLinks(p0, p1, p2, p3, { count = 15, size = 1 } = {}) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const t = 0.02 + (0.96 * i) / (count - 1);
    const [x, y] = cubicAt(p0, p1, p2, p3, t);
    const [tx, ty] = cubicTangent(p0, p1, p2, p3, t);
    const angle = n((Math.atan2(ty, tx) * 180) / Math.PI);
    const long = i % 2 === 0;
    const rx = n((long ? 11 : 8.4) * size);
    const ry = n((long ? 6.2 : 5.3) * size);
    const fill = i % 2 === 0 ? '#f7bd4a' : '#d79322';
    out += `<g transform="translate(${n(x)} ${n(y)}) rotate(${angle})">
        <ellipse rx="${rx}" ry="${ry}" fill="${fill}" stroke="${C.goldStroke}" stroke-width="${n(3 * size)}"/>
        <ellipse rx="${n(rx * 0.45)}" ry="${n(ry * 0.34)}" fill="#fff0b8" opacity=".85"/>
      </g>`;
  }
  return out;
}

/** Gold medallion with a tiny DOOM mask emblem. Relative coordinates, scaled by r. */
function medallion(cx, cy, r, goldId) {
  const k = n(r / 41);
  return `<g transform="translate(${cx} ${cy}) scale(${k})">
      <circle cy="-45" r="10.5" fill="none" stroke="${C.goldStroke}" stroke-width="10"/>
      <circle cy="-45" r="10.5" fill="none" stroke="#ffd35f" stroke-width="5"/>
      <circle r="41" fill="url(#${goldId})" stroke="${C.goldStroke}" stroke-width="7"/>
      <circle r="32" fill="#16101f" stroke="#ffe08a" stroke-width="2.5"/>
      <path d="M0 -21 C 12 -21 22 -14 25 -3 L 26 8 C 25 18 14 26 0 28 C -14 26 -25 18 -26 8 L -25 -3 C -22 -14 -12 -21 0 -21 Z" fill="#dfe4ec" stroke="#0c0b12" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M-18 1 L -4 2 L -6 8 L -15 6 Z M18 1 L 4 2 L 6 8 L 15 6 Z" fill="#ff5b3e"/>
      <path d="M-9 15 H 9 M-5 12 V 20 M0 12 V 21 M5 12 V 20" fill="none" stroke="#1a1424" stroke-width="2.2" stroke-linecap="round"/>
    </g>`;
}

// ---------------------------------------------------------------------------
// BREAKDOWN CHARACTER — three layers (body, chain, head), 600 x 720
// ---------------------------------------------------------------------------

function breakdownBody() {
  const defs = `<defs>
    ${hoodieGradient('b-hoodie')}
    ${sleeveGradient('b-sleeve')}
    ${goldGradient('b-gold')}
  </defs>`;
  const group = `<g id="b-body" stroke-linejoin="round" stroke-linecap="round">
    <!-- neck shadow -->
    <rect x="242" y="304" width="116" height="108" rx="46" fill="#0b0813"/>

    <!-- hoodie torso -->
    <path d="M300 322 C 262 322 230 334 194 348 C 130 366 82 410 62 482 C 44 550 28 642 18 720 L 582 720 C 572 642 556 550 538 482 C 518 410 470 366 406 348 C 370 334 338 322 300 322 Z" fill="url(#b-hoodie)" stroke="${C.ink}" stroke-width="8"/>
    <path d="M66 478 C 86 422 130 380 190 358" fill="none" stroke="#7560bd" stroke-width="9" opacity=".55"/>
    <path d="M534 478 C 514 422 470 380 410 358" fill="none" stroke="#7560bd" stroke-width="9" opacity=".42"/>

    <!-- fabric shadows -->
    <path d="M172 386 C 154 440 158 504 180 552" fill="none" stroke="#0d0918" stroke-width="7" opacity=".62"/>
    <path d="M428 386 C 446 440 442 504 420 552" fill="none" stroke="#0d0918" stroke-width="7" opacity=".62"/>
    <path d="M250 480 C 278 496 322 496 350 480" fill="none" stroke="#4d3b86" stroke-width="6" opacity=".45"/>
    <path d="M266 552 C 284 564 316 564 334 552" fill="none" stroke="#4d3b86" stroke-width="5" opacity=".35"/>

    <!-- sleeves -->
    <path d="M104 392 C 56 404 26 460 34 524 C 40 572 78 620 142 642 L 170 590 C 136 570 110 542 102 504 C 96 470 108 432 134 414 Z" fill="url(#b-sleeve)" stroke="${C.ink}" stroke-width="8"/>
    <path d="M496 392 C 544 404 574 460 566 524 C 560 572 522 620 458 642 L 430 590 C 464 570 490 542 498 504 C 504 470 492 432 466 414 Z" fill="url(#b-sleeve)" stroke="${C.ink}" stroke-width="8"/>
    <path d="M66 446 C 50 492 58 542 82 582" fill="none" stroke="#6a56ad" stroke-width="7" opacity=".5"/>
    <path d="M534 446 C 550 492 542 542 518 582" fill="none" stroke="#6a56ad" stroke-width="7" opacity=".42"/>
    <path d="M62 510 C 68 552 92 588 128 612" fill="none" stroke="#0d0918" stroke-width="6" opacity=".65"/>
    <path d="M538 510 C 532 552 508 588 472 612" fill="none" stroke="#0d0918" stroke-width="6" opacity=".65"/>

    <!-- kangaroo pocket: hides both hands -->
    <path d="M132 642 C 190 614 236 603 300 601 C 364 603 410 614 468 642 L 498 720 L 102 720 Z" fill="#211737" stroke="${C.ink}" stroke-width="8"/>
    <path d="M154 646 C 206 624 246 615 300 613" fill="none" stroke="#5a4596" stroke-width="6" opacity=".55"/>
    <path d="M146 648 C 164 672 170 696 168 720" fill="none" stroke="#0c0916" stroke-width="6" opacity=".7"/>
    <path d="M454 648 C 436 672 430 696 432 720" fill="none" stroke="#0c0916" stroke-width="6" opacity=".7"/>
    <path d="M300 612 L 300 720" fill="none" stroke="#0c0916" stroke-width="4" opacity=".35"/>

    <!-- collar band -->
    <path d="M198 342 C 220 382 256 400 300 402 C 344 400 380 382 402 342 L 426 362 C 398 416 350 444 300 446 C 250 444 202 416 174 362 Z" fill="#181229" stroke="${C.ink}" stroke-width="7"/>
    <path d="M208 372 C 232 402 264 420 300 422" fill="none" stroke="#5a4796" stroke-width="5" opacity=".55"/>

    <!-- drawstrings -->
    <g fill="none">
      <path d="M264 386 C 250 428 246 474 258 512" stroke="${C.ink}" stroke-width="13"/>
      <path d="M264 386 C 250 428 246 474 258 512" stroke="#efe9ff" stroke-width="6"/>
      <path d="M336 386 C 350 422 352 458 340 492" stroke="${C.ink}" stroke-width="13"/>
      <path d="M336 386 C 350 422 352 458 340 492" stroke="#efe9ff" stroke-width="6"/>
    </g>
    <g fill="url(#b-gold)" stroke="${C.goldStroke}" stroke-width="2.5">
      <rect x="251" y="508" width="14" height="24" rx="5" transform="rotate(-8 258 520)"/>
      <rect x="333" y="488" width="14" height="24" rx="5" transform="rotate(7 340 500)"/>
    </g>
  </g>`;

  return { defs, group };
}

function breakdownChain() {
  const defs = `<defs>
    ${goldGradient('c-gold')}
    <filter id="c-soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7"/></filter>
  </defs>`;

  const left = chainLinks([212, 348], [210, 410], [238, 466], [292, 500], { count: 15, size: 0.95 });
  const right = chainLinks([388, 348], [390, 410], [362, 466], [308, 500], { count: 15, size: 0.95 });

  const group = `<g id="c-chain" stroke-linecap="round" stroke-linejoin="round">
    <!-- soft shadow behind the chain -->
    <path d="M212 350 C 212 410 240 466 300 498 C 360 466 388 410 388 350" fill="none" stroke="#05040a" stroke-width="24" opacity=".35" filter="url(#c-soft)"/>
    ${left}
    ${right}
    ${medallion(300, 544, 41, 'c-gold')}
    ${sparkle(238, 422, 13, 0.95)}
    ${sparkle(367, 482, 9, 0.85, '#fff4c4')}
    ${sparkle(354, 590, 7, 0.65, '#fff4c4')}
  </g>`;

  return { defs, group };
}

function breakdownHead() {
  const defs = `<defs>
    ${metalGradient('h-metal', { x1: 178, y1: 96, x2: 426, y2: 336 })}
    ${hoodGradient('h-hood')}
    ${glowFilter('h-glow', 4.5)}
  </defs>`;

  const group = `<g id="h-head" stroke-linejoin="round" stroke-linecap="round">
    <!-- hood -->
    <path d="M300 38 C 388 34 450 88 456 176 C 460 238 444 294 420 336 C 402 354 370 364 340 362 L 260 362 C 230 364 198 354 180 336 C 156 294 140 238 144 176 C 150 88 212 34 300 38 Z" fill="url(#h-hood)" stroke="${C.ink}" stroke-width="8"/>
    <path d="M196 102 C 226 66 264 48 300 46" fill="none" stroke="#7560bd" stroke-width="6" opacity=".65"/>
    <path d="M404 86 C 424 114 436 148 442 186" fill="none" stroke="#0c0818" stroke-width="7" opacity=".55"/>
    <path d="M236 52 C 254 64 270 78 282 96" fill="none" stroke="#0c0818" stroke-width="5" opacity=".7"/>
    <path d="M364 52 C 346 64 330 78 318 96" fill="none" stroke="#0c0818" stroke-width="5" opacity=".7"/>
    <path d="M300 40 C 292 58 294 74 300 88" fill="none" stroke="#0c0818" stroke-width="6" opacity=".75"/>

    <!-- dark hood opening -->
    <path d="M300 74 C 370 72 420 118 426 184 C 430 238 416 282 396 312 C 360 336 240 336 204 312 C 184 282 170 238 174 184 C 180 118 230 72 300 74 Z" fill="#0a0812"/>

    <!-- metal mask -->
    <path d="M300 92 C 346 92 392 112 408 152 L 414 208 C 416 250 390 286 352 316 C 334 328 316 336 300 338 C 284 336 266 328 248 316 C 210 286 184 250 186 208 L 192 152 C 208 112 254 92 300 92 Z" fill="url(#h-metal)" stroke="${C.outline}" stroke-width="7"/>
    <path d="M300 92 C 254 92 208 112 192 152 L 186 208 C 184 238 198 268 224 294 C 211 260 206 230 210 198 L 216 154 C 228 122 262 104 300 100 Z" fill="#ffffff" opacity=".38"/>
    <path d="M300 100 C 336 104 364 124 376 160 L 380 206 C 374 248 342 286 300 302 L 300 338 C 316 336 334 328 352 316 C 390 286 416 250 414 208 L 408 152 C 392 112 346 92 300 92 Z" fill="#1c2230" opacity=".2"/>
    <path d="M300 102 C 340 102 380 120 396 154 L 402 208 C 404 244 380 278 346 304 C 330 316 314 324 300 326 C 286 324 270 316 254 304 C 220 278 196 244 198 208 L 204 154 C 220 120 260 102 300 102 Z" fill="none" stroke="#4c5666" stroke-width="3" opacity=".75"/>

    <!-- forehead engraving -->
    <path d="M236 140 C 262 122 338 122 364 140" fill="none" stroke="#4d5666" stroke-width="4"/>
    <path d="M240 136 C 264 119 336 119 360 136" fill="none" stroke="#ffffff" stroke-width="2" opacity=".6"/>
    <path d="M300 96 L 300 166" fill="none" stroke="#596272" stroke-width="4"/>
    <path d="M296 100 L 296 164" fill="none" stroke="#ffffff" stroke-width="2" opacity=".55"/>

    <!-- heavy brows -->
    <path d="M204 190 L 284 172 L 286 185 L 222 206 Z" fill="#eef1f7" stroke="#3a424f" stroke-width="3"/>
    <path d="M396 190 L 316 172 L 314 185 L 378 206 Z" fill="#e4e9f1" stroke="#3a424f" stroke-width="3"/>

    <!-- eye sockets -->
    <path d="M220 196 L 276 200 L 268 228 L 232 224 Z" fill="#07080d" stroke="#2a303a" stroke-width="3"/>
    <path d="M380 196 L 324 200 L 332 228 L 368 224 Z" fill="#07080d" stroke="#2a303a" stroke-width="3"/>

    <!-- glowing eyes -->
    <g filter="url(#h-glow)">
      <path d="M236 204 L 266 207 L 263 217 L 242 215 Z" fill="#ff5a3a"/>
      <path d="M364 204 L 334 207 L 337 217 L 358 215 Z" fill="#ff5a3a"/>
    </g>
    <path d="M244 208 L 262 210 L 260 214 L 247 213 Z" fill="#fff3dd"/>
    <path d="M356 208 L 338 210 L 340 214 L 353 213 Z" fill="#fff3dd"/>

    <!-- nose bridge -->
    <path d="M286 182 L 314 182 L 322 246 L 300 264 L 278 246 Z" fill="#7c8596" opacity=".78"/>
    <path d="M286 182 L 314 182 L 322 246 L 300 264 L 278 246 Z" fill="none" stroke="#3b4350" stroke-width="3"/>
    <path d="M300 188 L 300 254" fill="none" stroke="#ffffff" stroke-width="4" opacity=".6"/>
    <path d="M281 250 Q 288 258 296 253 M319 250 Q 312 258 304 253" fill="none" stroke="#161922" stroke-width="4.5"/>

    <!-- cheek lines -->
    <path d="M278 246 C 258 254 236 252 214 240 M322 246 C 342 254 364 252 386 240" fill="none" stroke="#3b4350" stroke-width="4"/>
    <path d="M240 258 C 226 258 214 254 204 246 M360 258 C 374 258 386 254 396 246" fill="none" stroke="#ffffff" stroke-width="3" opacity=".4"/>

    <!-- mouth grille -->
    <path d="M250 268 C 276 279 324 279 350 268 C 346 293 332 307 300 312 C 268 307 254 293 250 268 Z" fill="#08080d" stroke="#2f3540" stroke-width="5"/>
    <g fill="none" stroke-linecap="round">
      <path d="M268 280 V301 M284 282 V306 M300 283 V308 M316 282 V306 M332 280 V301" stroke="#1b1f27" stroke-width="11"/>
      <path d="M268 280 V301 M284 282 V306 M300 283 V308 M316 282 V306 M332 280 V301" stroke="#cfd5df" stroke-width="5.5"/>
      <path d="M266.5 282 V300 M282.5 284 V304 M298.5 285 V306 M314.5 284 V304 M330.5 282 V300" stroke="#ffffff" stroke-width="1.7" opacity=".8"/>
    </g>
    <path d="M258 272 C 278 280 322 280 342 272 L 338 284 C 320 290 280 290 262 284 Z" fill="#dfe3eb" stroke="#2f3540" stroke-width="3"/>
    <path d="M280 276 V287 M300 275 V289 M320 276 V287" fill="none" stroke="#8a93a3" stroke-width="2.5"/>
    <path d="M270 303 C 286 308 314 308 330 303 L 326 313 C 310 318 290 318 274 313 Z" fill="#aeb6c4" stroke="#2f3540" stroke-width="3"/>
    <path d="M280 322 Q 300 328 320 322" fill="none" stroke="#f4f6fa" stroke-width="4" opacity=".65"/>

    <!-- wear + rivets -->
    <path d="M344 144 L 360 136 M350 150 L 362 144 M218 258 L 232 263" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".5"/>
    ${rivet(226, 150)}
    ${rivet(374, 150)}
    ${rivet(204, 244, 4)}
    ${rivet(396, 244, 4)}
    ${rivet(236, 288, 4)}
    ${rivet(364, 288, 4)}

    <!-- hood rim folded over the mask edge -->
    <path d="M176 170 C 168 222 178 280 208 322 C 188 306 170 272 160 228 C 156 204 162 184 176 170 Z" fill="#3b2d65" stroke="#08070f" stroke-width="4"/>
    <path d="M424 170 C 432 222 422 280 392 322 C 412 306 430 272 440 228 C 444 204 438 184 424 170 Z" fill="#332659" stroke="#08070f" stroke-width="4"/>

    <!-- hood collar resting on the shoulders -->
    <path d="M180 334 C 214 356 254 370 300 372 C 346 370 386 356 420 334 C 412 366 368 392 300 394 C 232 392 188 366 180 334 Z" fill="#1c1431" stroke="#08070f" stroke-width="6"/>
    <path d="M212 360 C 240 378 270 386 300 387" fill="none" stroke="#5a4796" stroke-width="5" opacity=".55"/>
  </g>`;

  return { defs, group };
}

function breakdownStandalone() {
  const parts = [breakdownBody(), breakdownChain(), breakdownHead()];
  const defs = parts.map((p) => p.defs.replace(/^<defs>|<\/defs>$/g, '')).join('\n');
  const body = parts[0].group.replace('<g id="b-body"', '<g class="mf-body-group" id="b-body"');
  const chain = parts[1].group.replace('<g id="c-chain"', '<g class="mf-chain-group" id="c-chain"');
  const head = parts[2].group.replace('<g id="h-head"', '<g class="mf-head-group" id="h-head"');

  const loop = n(LOOP);
  const beat = n(BEAT);

  const style = `<style>
    :root { --mf-loop: ${loop}s; --mf-beat: ${beat}s; }
    .mf-body-group { animation: mf-body-sway var(--mf-loop) cubic-bezier(.37,0,.63,1) infinite; transform-origin: 300px 560px; }
    .mf-chain-group { animation: mf-chain-swing var(--mf-loop) cubic-bezier(.45,.05,.55,.95) infinite; transform-origin: 300px 350px; }
    .mf-head-group { animation: mf-head-bob var(--mf-loop) cubic-bezier(.37,0,.63,1) infinite; transform-origin: 300px 350px; }
    @keyframes mf-head-bob {
      0%, 50%, 100% { transform: translateY(5px) rotate(0deg); }
      25% { transform: translateY(-4px) rotate(5deg); }
      75% { transform: translateY(-4px) rotate(-5deg); }
    }
    @keyframes mf-chain-swing {
      0%, 100% { transform: rotate(-8deg); }
      50% { transform: rotate(8deg); }
    }
    @keyframes mf-body-sway {
      0%, 50%, 100% { transform: translateY(2px) rotate(0deg); }
      25% { transform: translateY(0px) rotate(-1.2deg); }
      75% { transform: translateY(0px) rotate(1.2deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      .mf-body-group, .mf-chain-group, .mf-head-group { animation: none; }
    }
  </style>`;

  return svg('0 0 600 720', `<defs>\n${defs}\n</defs>\n${style}\n${body}\n${chain}\n${head}`, ' role="img" aria-label="MF DOOM character bobbing his head and swinging a gold chain"');
}

// ---------------------------------------------------------------------------
// LIPSYNC CHARACTER — static base + transparent mouth overlays, 600 x 720
// ---------------------------------------------------------------------------

function lipsyncBase() {
  const defs = `<defs>
    ${metalGradient('l-metal', { x1: 146, y1: 86, x2: 454, y2: 428 })}
    ${hoodGradient('l-hood')}
    ${hoodieGradient('l-hoodie')}
    ${sleeveGradient('l-sleeve')}
    ${goldGradient('l-gold')}
    ${glowFilter('l-glow', 7)}
    <filter id="l-soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>
  </defs>`;

  const chainLeft = chainLinks([222, 492], [214, 552], [242, 604], [294, 626], { count: 16, size: 1.08 });
  const chainRight = chainLinks([378, 492], [386, 552], [358, 604], [306, 626], { count: 16, size: 1.08 });

  const body = `<g id="l-body" stroke-linejoin="round" stroke-linecap="round">
    <!-- neck shadow -->
    <rect x="232" y="420" width="136" height="120" rx="50" fill="#0b0813"/>

    <!-- shoulders -->
    <path d="M300 492 C 246 492 196 506 152 526 C 80 558 34 612 14 720 L 586 720 C 566 612 520 558 448 526 C 404 506 354 492 300 492 Z" fill="url(#l-hoodie)" stroke="${C.ink}" stroke-width="9"/>
    <path d="M42 612 C 72 568 112 544 164 522" fill="none" stroke="#7560bd" stroke-width="10" opacity=".55"/>
    <path d="M558 612 C 528 568 488 544 436 522" fill="none" stroke="#7560bd" stroke-width="10" opacity=".42"/>
    <path d="M120 560 C 96 612 74 664 58 720" fill="none" stroke="#0d0918" stroke-width="8" opacity=".62"/>
    <path d="M480 560 C 504 612 526 664 542 720" fill="none" stroke="#0d0918" stroke-width="8" opacity=".62"/>
    <path d="M88 648 C 80 674 78 696 80 720" fill="none" stroke="#6a56ad" stroke-width="7" opacity=".42"/>
    <path d="M512 648 C 520 674 522 696 520 720" fill="none" stroke="#6a56ad" stroke-width="7" opacity=".35"/>
    <path d="M188 594 C 218 618 258 634 300 636 C 342 634 382 618 412 594" fill="none" stroke="#0d0918" stroke-width="7" opacity=".5"/>

    <!-- collar band -->
    <path d="M188 496 C 218 542 258 562 300 564 C 342 562 382 542 412 496 L 448 522 C 412 586 356 612 300 614 C 244 612 188 586 152 522 Z" fill="#181229" stroke="${C.ink}" stroke-width="8"/>
    <path d="M196 530 C 226 574 262 594 300 596" fill="none" stroke="#5a4796" stroke-width="6" opacity=".55"/>
  </g>`;

  const chain = `<g id="l-chain" stroke-linecap="round" stroke-linejoin="round">
    <path d="M222 498 C 218 556 242 606 300 628 C 358 606 382 556 378 498" fill="none" stroke="#05040a" stroke-width="28" opacity=".35" filter="url(#l-soft)"/>
    ${chainLeft}
    ${chainRight}
    ${medallion(300, 664, 35, 'l-gold')}
    ${sparkle(204, 566, 12, 0.9)}
    ${sparkle(406, 620, 9, 0.8, '#fff4c4')}
  </g>`;

  const head = `<g id="l-head" stroke-linejoin="round" stroke-linecap="round">
    <!-- hood -->
    <path d="M300 24 C 412 24 490 96 496 214 C 500 294 478 370 444 426 C 422 456 378 472 340 468 L 260 468 C 222 472 178 456 156 426 C 122 370 100 294 104 214 C 110 96 188 24 300 24 Z" fill="url(#l-hood)" stroke="${C.ink}" stroke-width="9"/>
    <path d="M142 110 C 180 62 236 36 300 34" fill="none" stroke="#7560bd" stroke-width="8" opacity=".62"/>
    <path d="M454 104 C 478 144 490 190 492 240" fill="none" stroke="#0c0818" stroke-width="8" opacity=".55"/>
    <path d="M214 44 C 240 60 262 78 276 98" fill="none" stroke="#0c0818" stroke-width="6" opacity=".7"/>
    <path d="M386 44 C 360 60 338 78 324 98" fill="none" stroke="#0c0818" stroke-width="6" opacity=".7"/>
    <path d="M300 26 C 290 48 292 66 300 82" fill="none" stroke="#0c0818" stroke-width="7" opacity=".75"/>
    <path d="M188 326 C 174 360 166 400 170 438" fill="none" stroke="#0c0818" stroke-width="7" opacity=".6"/>
    <path d="M412 326 C 426 360 434 400 430 438" fill="none" stroke="#0c0818" stroke-width="7" opacity=".6"/>

    <!-- hood opening -->
    <path d="M300 66 C 380 66 444 122 450 210 C 454 280 434 336 406 378 C 378 408 338 420 300 420 C 262 420 222 408 194 378 C 166 336 146 280 150 210 C 156 122 220 66 300 66 Z" fill="#0a0812"/>

    <!-- metal mask -->
    <path d="M300 92 C 360 92 420 116 440 164 L 448 236 C 452 292 420 348 368 392 C 346 408 322 420 300 422 C 278 420 254 408 232 392 C 180 348 148 292 152 236 L 160 164 C 180 116 240 92 300 92 Z" fill="url(#l-metal)" stroke="${C.outline}" stroke-width="8.5"/>
    <path d="M300 96 C 240 96 180 118 160 164 L 152 236 C 148 278 166 324 198 360 C 180 318 176 270 184 226 L 194 162 C 212 124 252 102 300 98 Z" fill="#ffffff" opacity=".38"/>
    <path d="M300 102 C 346 106 392 126 414 162 L 420 230 C 416 286 380 336 326 366 L 300 422 C 322 420 346 408 368 392 C 420 348 452 292 448 236 L 440 164 C 420 116 360 92 300 92 Z" fill="#1c2230" opacity=".2"/>
    <path d="M300 104 C 354 104 408 126 428 164 L 436 234 C 440 284 410 336 362 378 C 342 394 320 404 300 406 C 280 404 258 394 238 378 C 190 336 160 284 164 234 L 172 164 C 192 126 246 104 300 104 Z" fill="none" stroke="#4c5666" stroke-width="3.5" opacity=".75"/>

    <!-- forehead engraving -->
    <path d="M212 154 C 248 130 352 130 388 154" fill="none" stroke="#4d5666" stroke-width="5"/>
    <path d="M218 148 C 252 126 348 126 382 148" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".6"/>
    <path d="M300 96 L 300 182" fill="none" stroke="#596272" stroke-width="5"/>
    <path d="M295 102 L 295 178" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".55"/>

    <!-- heavy brows -->
    <path d="M180 196 L 284 178 L 288 192 L 204 214 Z" fill="#eef1f7" stroke="#3a424f" stroke-width="3.5"/>
    <path d="M420 196 L 316 178 L 312 192 L 396 214 Z" fill="#e4e9f1" stroke="#3a424f" stroke-width="3.5"/>

    <!-- eye sockets -->
    <path d="M196 204 L 274 210 L 264 246 L 216 240 Z" fill="#07080d" stroke="#2a303a" stroke-width="4"/>
    <path d="M404 204 L 326 210 L 336 246 L 384 240 Z" fill="#07080d" stroke="#2a303a" stroke-width="4"/>

    <!-- red eye glow underlight -->
    <ellipse cx="238" cy="230" rx="34" ry="18" fill="#ff5a3a" opacity=".2" filter="url(#l-soft)"/>
    <ellipse cx="362" cy="230" rx="34" ry="18" fill="#ff5a3a" opacity=".2" filter="url(#l-soft)"/>
    <g filter="url(#l-glow)">
      <path d="M216 215 L 264 219 L 260 234 L 228 230 Z" fill="#ff5a3a"/>
      <path d="M384 215 L 336 219 L 340 234 L 372 230 Z" fill="#ff5a3a"/>
    </g>
    <path d="M230 221 L 259 224 L 256 230 L 237 228 Z" fill="#fff3dd"/>
    <path d="M370 221 L 341 224 L 344 230 L 363 228 Z" fill="#fff3dd"/>

    <!-- nose bridge -->
    <path d="M284 196 L 316 196 L 330 282 L 300 306 L 270 282 Z" fill="#7c8596" opacity=".78"/>
    <path d="M284 196 L 316 196 L 330 282 L 300 306 L 270 282 Z" fill="none" stroke="#3b4350" stroke-width="4"/>
    <path d="M300 204 L 300 296" fill="none" stroke="#ffffff" stroke-width="5" opacity=".6"/>
    <path d="M274 285 Q 285 296 297 289 M326 285 Q 315 296 303 289" fill="none" stroke="#161922" stroke-width="5.5"/>

    <!-- cheek lines -->
    <path d="M270 282 C 250 291 226 291 204 274 M330 282 C 350 291 374 291 396 274" fill="none" stroke="#3b4350" stroke-width="5"/>
    <path d="M242 268 C 226 266 212 259 202 248 M358 268 C 374 266 388 259 398 248" fill="none" stroke="#ffffff" stroke-width="3.5" opacity=".4"/>

    <!-- cheek vents -->
    <g fill="none" stroke="#2b313c" stroke-width="5">
      <path d="M180 306 L 200 316 M175 322 L 196 332 M176 340 L 194 348"/>
      <path d="M420 306 L 400 316 M425 322 L 404 332 M424 340 L 406 348"/>
    </g>

    <!-- wear + rivets -->
    <path d="M372 146 L 392 136 M380 154 L 396 146 M194 262 L 212 268" fill="none" stroke="#ffffff" stroke-width="3" opacity=".5"/>
    ${rivet(208, 150, 5.4)}
    ${rivet(392, 150, 5.4)}
    ${rivet(170, 224, 5)}
    ${rivet(430, 224, 5)}
    ${rivet(200, 330, 4.8)}
    ${rivet(400, 330, 4.8)}

    <!-- hood rim folded over the mask edge -->
    <path d="M108 188 C 100 266 120 340 160 400 C 132 378 106 330 94 268 C 88 238 94 206 108 188 Z" fill="#3b2d65" stroke="#08070f" stroke-width="5"/>
    <path d="M492 188 C 500 266 480 340 440 400 C 468 378 494 330 506 268 C 512 238 506 206 492 188 Z" fill="#332659" stroke="#08070f" stroke-width="5"/>

    <!-- hood collar -->
    <path d="M150 422 C 196 458 246 478 300 480 C 354 478 404 458 450 422 C 438 470 376 506 300 510 C 224 506 162 470 150 422 Z" fill="#1c1431" stroke="#08070f" stroke-width="8"/>
    <path d="M190 460 C 226 482 262 492 300 494" fill="none" stroke="#5a4796" stroke-width="6" opacity=".55"/>
  </g>`;

  return svg('0 0 600 720', `${defs}\n${body}\n${chain}\n${head}`, ' role="img" aria-label="MF DOOM close-up character, lipsync base artwork"');
}

// ---- Mouth overlays -------------------------------------------------------

const MOUTH_STYLES = `fill="none" stroke-linecap="round" stroke-linejoin="round"`;

function grilleBars(xs, bottoms, top = 346) {
  const dark = xs.map((x, i) => `M${x} ${top} V${bottoms[i]}`).join(' ');
  const light = dark;
  const shine = xs.map((x, i) => `M${x - 1.5} ${top + 2} V${bottoms[i] - 3}`).join(' ');
  return `<g fill="none" stroke-linecap="round">
      <path d="${dark}" stroke="#1b1f27" stroke-width="11"/>
      <path d="${light}" stroke="#cfd5df" stroke-width="5.5"/>
      <path d="${shine}" stroke="#ffffff" stroke-width="1.7" opacity=".8"/>
    </g>`;
}

/** Dark outline + steel fill for a single solid grille bar. */
function solidBar(x, top, bottom, width = 8) {
  return `<g fill="none" stroke-linecap="round">
      <path d="M${x} ${top} V${bottom}" stroke="#1b1f27" stroke-width="${width + 5}"/>
      <path d="M${x} ${top} V${bottom}" stroke="#cfd5df" stroke-width="${width}"/>
      <path d="M${n(x - width * 0.24)} ${top + 2} V${bottom - 3}" stroke="#ffffff" stroke-width="1.7" opacity=".8"/>
    </g>`;
}

const MOUTHS = {
  /** Relaxed, closed metal vent. */
  r: () => `<g ${MOUTH_STYLES}>
    <path d="M226 352 C 254 362 268 366 300 366 C 332 366 346 362 374 350" stroke="#222832" stroke-width="11"/>
    <path d="M232 351 C 260 361 272 364 300 364 C 328 364 342 360 368 349" stroke="#c9cfd9" stroke-width="5"/>
    <path d="M250 356 C 270 364 330 364 350 354" stroke="#ffffff" stroke-width="2" opacity=".75"/>
    <path d="M258 372 C 280 380 320 380 342 372" stroke="#f4f6fa" stroke-width="4" opacity=".7"/>
    <circle cx="230" cy="349" r="4.5" fill="#edf0f5" stroke="#343b47" stroke-width="2"/>
    <circle cx="370" cy="347" r="4.5" fill="#edf0f5" stroke="#343b47" stroke-width="2"/>
  </g>`,

  /** Closed / M, B, P. Pressed grille seam. */
  m: () => `<g ${MOUTH_STYLES}>
    <path d="M240 348 C 262 340 338 340 360 348 C 356 364 336 374 300 375 C 264 374 244 364 240 348 Z" fill="#0a0a10" stroke="#222832" stroke-width="6"/>
    <path d="M252 356 C 272 351 328 351 348 356" stroke="#c9cfd9" stroke-width="6"/>
    <path d="M260 362 C 280 367 320 367 340 362" stroke="#f4f6fa" stroke-width="3" opacity=".65"/>
    <path d="M270 382 Q 300 389 330 382" stroke="#f4f6fa" stroke-width="3.5" opacity=".6"/>
  </g>`,

  /** Wide open A. */
  a: () => `<g ${MOUTH_STYLES}>
    <path d="M220 334 C 260 314 340 314 380 334 C 386 364 370 396 336 406 C 318 411 282 411 264 406 C 230 396 214 364 220 334 Z" fill="#09090f" stroke="#222832" stroke-width="6.5"/>
    ${grilleBars([268, 284, 300, 316, 332], [386, 392, 395, 392, 386], 346)}
    <path d="M234 336 C 262 322 338 322 366 336 L 356 354 C 330 344 270 344 244 354 Z" fill="#e2e6ed" stroke="#222832" stroke-width="4"/>
    <path d="M270 327 V352 M300 325 V351 M330 327 V352" fill="none" stroke="#8a93a3" stroke-width="2.5"/>
    <path d="M262 394 C 282 405 318 405 338 394 L 330 411 C 314 418 286 418 270 411 Z" fill="#aeb6c3" stroke="#222832" stroke-width="4"/>
    <path d="M278 410 C 292 415 308 415 322 410" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".65"/>
  </g>`,

  /** Broad, medium-open E. */
  e: () => `<g ${MOUTH_STYLES}>
    <path d="M224 340 C 260 324 340 324 376 340 C 374 366 352 390 322 396 C 310 398 290 398 278 396 C 248 390 226 366 224 340 Z" fill="#09090f" stroke="#222832" stroke-width="6.5"/>
    ${grilleBars([268, 284, 300, 316, 332], [372, 376, 378, 376, 372], 346)}
    <path d="M238 341 C 264 326 336 326 362 341 L 354 357 C 330 346 270 346 246 357 Z" fill="#e2e6ed" stroke="#222832" stroke-width="4"/>
    <path d="M270 332 V355 M300 330 V354 M330 332 V355" fill="none" stroke="#8a93a3" stroke-width="2.5"/>
    <path d="M268 386 C 284 396 316 396 332 386 L 326 402 C 312 409 288 409 274 402 Z" fill="#aeb6c3" stroke="#222832" stroke-width="4"/>
    <path d="M280 399 C 292 403 308 403 320 399" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".65"/>
  </g>`,

  /** Clenched, wide I. */
  i: () => `<g ${MOUTH_STYLES}>
    <path d="M244 344 C 264 330 336 330 356 344 C 354 364 336 384 320 388 L 280 388 C 264 384 246 364 244 344 Z" fill="#09090f" stroke="#222832" stroke-width="6.5"/>
    <path d="M248 343 C 270 328 330 328 352 343 L 348 367 C 328 356 272 356 252 367 Z" fill="#e2e6ed" stroke="#222832" stroke-width="4"/>
    <path d="M264 337 V360 M276 334 V360 M288 332 V361 M300 331 V362 M312 332 V361 M324 334 V360 M336 337 V360" fill="none" stroke="#8a93a3" stroke-width="2.5"/>
    <path d="M256 352 C 276 346 324 346 344 352" fill="none" stroke="#ffffff" stroke-width="2" opacity=".65"/>
    <path d="M282 386 C 292 392 308 392 318 386 L 314 400 C 308 403 292 403 286 400 Z" fill="#aeb6c3" stroke="#222832" stroke-width="4"/>
  </g>`,

  /** Round O. */
  o: () => `<g ${MOUTH_STYLES}>
    <ellipse cx="300" cy="356" rx="35" ry="41" fill="#09090f" stroke="#222832" stroke-width="7"/>
    ${grilleBars([288, 300, 312], [374, 378, 374], 344)}
    <path d="M274 340 C 282 327 318 327 326 340 L 321 350 C 312 342 288 342 279 350 Z" fill="#e2e6ed" stroke="#222832" stroke-width="3.5"/>
    <path d="M286 386 C 292 392 308 392 314 386 L 312 397 C 308 401 292 401 288 397 Z" fill="#aeb6c3" stroke="#222832" stroke-width="3.5"/>
    <path d="M270 383 C 280 398 320 398 330 383" fill="none" stroke="#f4f6fa" stroke-width="4" opacity=".8"/>
  </g>`,

  /** Small round U. */
  u: () => `<g ${MOUTH_STYLES}>
    <ellipse cx="300" cy="360" rx="22" ry="25" fill="#09090f" stroke="#222832" stroke-width="6.5"/>
    ${solidBar(294, 346, 373, 5)}
    ${solidBar(306, 346, 373, 5)}
    <path d="M283 346 Q 300 338 317 346 L 313 353 Q 300 347 287 353 Z" fill="#e2e6ed" stroke="#222832" stroke-width="3"/>
    <path d="M290 381 Q 300 388 310 381 L 308 389 Q 300 393 292 389 Z" fill="#aeb6c3" stroke="#222832" stroke-width="3"/>
    <path d="M274 372 C 282 394 318 394 326 372" fill="none" stroke="#f4f6fa" stroke-width="4" opacity=".8"/>
  </g>`,

  /** F / V: upper grille over the lower lip. */
  f: () => `<g ${MOUTH_STYLES}>
    <path d="M244 344 C 266 338 334 338 356 344 C 352 362 338 374 320 378 L 280 378 C 262 374 248 362 244 344 Z" fill="#09090f" stroke="#222832" stroke-width="6.5"/>
    <path d="M248 340 C 270 329 330 329 352 340 L 346 363 C 326 353 274 353 254 363 Z" fill="#e2e6ed" stroke="#222832" stroke-width="4"/>
    <path d="M264 336 V359 M276 333 V358 M288 331 V358 M300 331 V358 M312 331 V358 M324 333 V358 M336 336 V359" fill="none" stroke="#8a93a3" stroke-width="2.5"/>
    <path d="M278 375 C 290 383 310 383 322 375 L 318 391 C 310 396 290 396 282 391 Z" fill="#aeb6c3" stroke="#222832" stroke-width="4"/>
    <path d="M286 389 C 294 393 306 393 314 389" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".65"/>
  </g>`,

  /** Puckered W. */
  w: () => `<g ${MOUTH_STYLES}>
    <ellipse cx="300" cy="357" rx="23" ry="25" fill="#c9cfd9" stroke="#222832" stroke-width="5"/>
    <ellipse cx="300" cy="357" rx="13" ry="16" fill="#09090f" stroke="#222832" stroke-width="4"/>
    ${solidBar(295, 347, 366, 4.5)}
    ${solidBar(305, 347, 366, 4.5)}
    <path d="M286 349 Q 300 340 314 349" fill="none" stroke="#ffffff" stroke-width="2.5" opacity=".6"/>
    <path d="M278 372 C 286 389 314 389 322 372" fill="none" stroke="#f4f6fa" stroke-width="3.5" opacity=".75"/>
  </g>`,
};

// ---------------------------------------------------------------------------
// Write files
// ---------------------------------------------------------------------------

function layerFile({ defs, group }) {
  return svg('0 0 600 720', `${defs}\n${group}`);
}

async function main() {
  await mkdir(join(OUT, 'mouths'), { recursive: true });

  const body = breakdownBody();
  const chain = breakdownChain();
  const head = breakdownHead();

  await writeFile(join(OUT, 'breakdown-body.svg'), layerFile(body));
  await writeFile(join(OUT, 'breakdown-chain.svg'), layerFile(chain));
  await writeFile(join(OUT, 'breakdown-head.svg'), layerFile(head));
  await writeFile(join(OUT, 'breakdown-doom.svg'), breakdownStandalone());
  await writeFile(join(OUT, 'lipsync-doom-base.svg'), lipsyncBase());

  for (const [name, build] of Object.entries(MOUTHS)) {
    await writeFile(join(OUT, 'mouths', `${name}.svg`), svg('0 0 600 720', build()));
  }

  console.log(`Built character assets at ${BPM} BPM (beat ${n(BEAT)}s, loop ${n(LOOP)}s).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
