// Builds the two "Off the clock" figures on the home page, a Fujifilm GFX100RF and a
// Breville Barista Express, with the Anatomy kit (MIT, https://github.com/wheresryan22/anatomy),
// and writes ../figures.js (the drawings plus figures/live.js, the code that moves them).
//
//   git clone https://github.com/wheresryan22/anatomy ../anatomy
//   node figures/build.mjs --kit ../anatomy/kit
//
// World units are millimetres of the real object: x and y on the counter, z up.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const flag = process.argv.indexOf("--kit");
if (flag < 0 || !process.argv[flag + 1]) {
  console.error("usage: node figures/build.mjs --kit <path to anatomy/kit>");
  process.exit(1);
}
const KIT = resolve(process.argv[flag + 1]);
const k = await import(pathToFileURL(join(KIT, "iso-kit.mjs")).href);
const G = await import(pathToFileURL(join(KIT, "lathe.mjs")).href);

const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const F = (list, style) => k.fadedSvg(list, style);
const fix = (value, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;
const rad = (degrees) => (degrees * Math.PI) / 180;
const haloSvg = (plan, P, blur) => `<path class="iso-halo" d="${k.haloOf(plan, 0, 0.1, P)}"${blur ? ` style="filter:blur(${blur}px)"` : ""}/>`;
const ribs = (frame, s0, s1, r, count, P, tone = "lo") => F(G.ribsOf(frame, s0, s1, r, count, P, { fade: [0.04, 0.42], seams: true }), { tone });
const along = (o, a) => G.frameAlong(o, a);

// A rounded rectangle drawn on a vertical face: "y" is a face whose normal is +y (coordinates x, z),
// "x" a face whose normal is +x (coordinates y, z).
function faceRect(face, at, { a, b, w, h, r }, P, steps = 4) {
  const ring = k.roundedPlan({ x: a, y: b, w, d: h, r }, steps);
  return k.pathOf(ring.map(([u, v]) => k.iso(face === "y" ? [u, at, v] : [at, u, v], P)), true);
}

// An arc in a flat (u, w) plane drawn inside a plane matrix group; angles in degrees, w points down.
function planeArc(r, from, to) {
  const p = (t) => [fix(r * Math.cos(rad(t))), fix(r * Math.sin(rad(t)))];
  const [x0, y0] = p(from);
  const [x1, y1] = p(to);
  return `M${x0} ${y0}A${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} 1 ${x1} ${y1}`;
}

/* ------------------------------------------------------------------ */
/* Fig. 1  Fujifilm GFX100RF                                           */
/* 133.5 x 90.4 x 76.5 mm, 37.2 mm deep at the body, fixed 35 mm f/4    */
/* lens with a leaf shutter, shutter-speed dial with a lift-up ISO      */
/* ring, exposure-compensation dial, knurled front command dial.        */
/* ------------------------------------------------------------------ */
function camera() {
  const W = 300;
  const H = 260;
  const BODY = { x: -66.75, y: -18.6, w: 133.5, d: 37.2, r: 7 };
  const FRONT = BODY.y + BODY.d;
  const RIGHT = BODY.x + BODY.w;
  const TOP = 80;
  const LENS = [-2, FRONT, 38];
  const REACH = 38.3;
  const P = k.fitProjection(
    [
      ...k.boxCorners(BODY, 0, 90.4),
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [LENS[0] + sx * 31, FRONT + REACH, LENS[2] + sz * 31])),
      [RIGHT + 9, -3, 60],
    ],
    W,
    H,
    { pad: 10, azimuth: 60 },
  );
  const at = (point) => k.iso(point, P);
  const out = [];

  // Shadows, base plate, leatherette band, machined top plate.
  out.push(haloSvg(k.insetPlan(BODY, 3), P));
  out.push(haloSvg({ x: LENS[0] - 24, y: FRONT, w: 48, d: REACH - 2, r: 20 }, P, 6));
  out.push(S(k.slabOf(k.insetPlan(BODY, 1.4), 0, 2.6, P, 8), { tone: "lo" }));
  const BAND = k.insetPlan(BODY, 0.5);
  out.push(S(k.slabOf(BAND, 2.6, 54, P, 8), { tone: "mid", inner: L(k.sideSeam(BAND, 6.4, P, 8), { tone: "faint" }) + L(k.sideSeam(BAND, 52.6, P, 8), { tone: "faint" }) }));
  out.push(S(k.slabOf(BODY, 56.6, TOP - 56.6, P, 8, 1.2), { tone: "mid", inner: L(k.sideSeam(BODY, 59, P, 8), { tone: "faint" }) }));
  out.push(k.faceTextSvg(k.sideMatrix([LENS[0], FRONT], 69.6, P, "left"), "FUJIFILM", { size: 5, tone: "mid", anchor: "middle" }));

  // Port door on the +x end, and the strap lug with its ring.
  out.push(L(faceRect("x", RIGHT, { a: -8, b: 16, w: 16, h: 28, r: 2.4 }, P), { tone: "lo" }));
  out.push(D([at([RIGHT, 0, 19.5])], { size: 0.55, tone: "mid" }));
  const LUG = along([RIGHT, -3, 69], [1, 0, 0]);
  out.push(S(G.disc(0, 3.2, 3.1, LUG, P), { tone: "mid" }));
  out.push(L(G.circleOf(along([RIGHT + 5, -3, 65.4], [0, 1, 0]), 0, 4, P, 32), { tone: "hi" }));

  // Front: the grip, up to the top plate, and the AF-assist lamp.
  const GRIP = { x: -64.6, y: FRONT - 2, w: 20, d: 5.4, r: 2.6 };
  out.push(S(k.slabOf(GRIP, 6.5, 50, P, 5, 0.6), { tone: "mid" }));
  const LAMP = along([46, FRONT, 70.5], [0, 1, 0]);
  out.push(S(G.disc(0, 0.8, 2.7, LAMP, P), { tone: "hi" }));
  out.push(L(G.circleOf(LAMP, 0.8, 1.5, P, 24), { tone: "lo" }));

  // Top plate, back to front: exposure compensation dial, Fn button, shutter-speed and ISO dial,
  // shutter button with its power lever, hot shoe.
  const EV = [-55.6, -9.2];
  out.push(S(k.cylinder(EV[0], EV[1], 8.8, TOP, 6.6, P, 40, 0.5), { tone: "hi" }));
  out.push(L(k.knurl(EV[0], EV[1], 8.8, TOP + 2.2, TOP + 6.6, 34, P), { tone: "lo" }));
  const evTicks = k.radialTicks(EV[0], EV[1], 7.4, 18, 3, TOP + 6.6, [1, 2], P);
  out.push(L(evTicks.minor, { tone: "lo" }), L(evTicks.major, { tone: "mid" }));
  out.push(L(k.ring(EV[0], EV[1], 2.4, TOP + 6.6, P, 20), { tone: "lo" }));

  out.push(S(k.cylinder(-58.4, 6.4, 2.6, TOP, 1.5, P, 20), { tone: "mid" }));

  const SS = [-29.6, -3];
  out.push(S(k.cylinder(SS[0], SS[1], 12.6, TOP, 3.4, P, 48), { tone: "mid" }));
  out.push(L(k.knurl(SS[0], SS[1], 12.6, TOP + 0.6, TOP + 3.4, 52, P), { tone: "faint" }));
  out.push(S(k.cylinder(SS[0], SS[1], 11, TOP + 3.4, 6.9, P, 48, 0.6), { tone: "hi" }));
  out.push(L(k.knurl(SS[0], SS[1], 11, TOP + 6, TOP + 10.3, 48, P), { tone: "lo" }));
  const ssTicks = k.radialTicks(SS[0], SS[1], 9.6, 24, 4, TOP + 10.3, [1.1, 2.4], P);
  out.push(L(ssTicks.minor, { tone: "lo" }), L(ssTicks.major, { tone: "mid" }));
  out.push(L(k.ring(SS[0], SS[1], 4.6, TOP + 10.3, P, 28), { tone: "faint" }));
  out.push(L(k.lineOnTop([SS[0], SS[1] + 13.6], [SS[0], SS[1] + 15.6], TOP, P), { tone: "hi" }));

  const SB = [-46.6, 8.6];
  out.push(S(k.slabOf({ x: SB[0] - 12.6, y: SB[1] - 1.9, w: 8, d: 3.8, r: 1.6 }, TOP, 1.6, P, 3), { tone: "mid" }));
  out.push(S(k.cylinder(SB[0], SB[1], 6.8, TOP, 1.6, P, 36), { tone: "mid" }));
  const threads = [2.4, 3.3, 4.2].map((z) => k.sideArc(SB[0], SB[1], 4.4, TOP + z, P, 20)).join("");
  out.push(S(k.cylinder(SB[0], SB[1], 4.4, TOP + 1.6, 3.2, P, 28), { tone: "mid", inner: L(threads, { tone: "faint" }) }));
  out.push(`<g data-part="button">${S(k.cylinder(SB[0], SB[1], 3.1, TOP + 4.8, 1.8, P, 24, 0.4), { tone: "hi", lit: true })}</g>`);

  const SHOE = { x: LENS[0] - 9.5, y: -9.8, w: 19, d: 19, r: 1.2 };
  out.push(S(k.slabOf(SHOE, TOP, 0.9, P, 3), { tone: "mid", crease: "none" }));
  for (const x of [SHOE.x, SHOE.x + SHOE.w - 2.6]) out.push(S(k.slabOf({ x, y: SHOE.y, w: 2.6, d: SHOE.d, r: 0.6 }, TOP + 0.9, 1.6, P, 2), { tone: "mid" }));
  out.push(D([-3.6, -1.2, 1.2, 3.6].map((dx) => at([LENS[0] + dx, -1.6, TOP + 0.9])), { size: 0.5, tone: "hi" }));
  out.push(D([at([SHOE.x + 4.6, SHOE.y + 2.4, TOP + 0.9]), at([SHOE.x + SHOE.w - 4.6, SHOE.y + SHOE.d - 2.4, TOP + 0.9])], { size: 0.45, tone: "mid" }));

  // The lens, from the mount outward: collar, aperture ring (scale, knurl, one of its two nubs),
  // step, control ring, front barrel, front bezel.
  const LF = along(LENS, [0, 1, 0]);
  const scale = [70, 83, 96, 109, 122, 135, 148]
    .map((t) => k.pathOf([at(G.pointOf(LF, 3.4, 29, rad(t))), at(G.pointOf(LF, t === 70 ? 6.6 : 5.6, 29, rad(t)))]))
    .join("");
  out.push(S(G.disc(0, 2.4, 30.2, LF, P), { tone: "mid" }));
  out.push(S(G.disc(2.4, 14, 29, LF, P), { tone: "hi", inner: ribs(LF, 8.6, 13.2, 29, 72, P) + L(scale, { tone: "mid" }) }));
  out.push(D([at(G.pointOf(LF, 1.2, 30.2, rad(70)))], { size: 0.6, tone: "hi" }));
  out.push(S(G.sphereOf(G.pointOf(LF, 10.9, 29.4, rad(165)), 1.9, P, { steps: 24 }), { tone: "hi" }));
  out.push(S(G.disc(14, 16, 27.4, LF, P), { tone: "mid" }));
  out.push(S(G.disc(16, 27.5, 28.4, LF, P), { tone: "hi", inner: ribs(LF, 17.4, 26.1, 28.4, 110, P) }));
  out.push(S(G.disc(27.5, 36.6, 26.8, LF, P), { tone: "mid", inner: L(G.arcOf(LF, 31.4, 26.8, P), { tone: "faint" }) }));
  out.push(S(G.ringBand(36.6, REACH, 20.6, 27.3, LF, P), { tone: "hi" }));
  out.push(L(G.circleOf(LF, REACH, 24.2, P, 72), { tone: "faint" }));

  // Looking into the lens: the recess, the front element, five leaf-shutter blades behind it, and
  // two reflections on the glass. The blades sit in the plane s = 32.4 and swing about pivots outside
  // the opening; at rest every blade is outside the clear aperture.
  const plane = (s) => k.sideMatrix([LENS[0], FRONT + s], LENS[2], P, "left");
  const GLASS = 18.4;
  const blades = [];
  const PIVOT = 26;
  const ARM = 20;
  const DISC = 15.5;
  for (let index = 0; index < 5; index++) {
    const theta = rad(-90 + index * 72);
    const p = [PIVOT * Math.cos(theta), PIVOT * Math.sin(theta)];
    const inward = [-Math.cos(theta), -Math.sin(theta)];
    const turn = rad(-110);
    const dir = [inward[0] * Math.cos(turn) - inward[1] * Math.sin(turn), inward[0] * Math.sin(turn) + inward[1] * Math.cos(turn)];
    const c = [p[0] + dir[0] * ARM, p[1] + dir[1] * ARM];
    const normal = [-dir[1] * 2.6, dir[0] * 2.6];
    const arm = [
      [p[0] + normal[0], p[1] + normal[1]],
      [c[0] + normal[0], c[1] + normal[1]],
      [c[0] - normal[0], c[1] - normal[1]],
      [p[0] - normal[0], p[1] - normal[1]],
    ];
    blades.push(
      `<g data-blade data-px="${fix(p[0])}" data-py="${fix(p[1])}" transform="rotate(0 ${fix(p[0])} ${fix(p[1])})">` +
        `<path class="hobby-blade" d="M${arm.map(([x, y]) => `${fix(x)} ${fix(y)}`).join("L")}Z"/>` +
        `<circle class="hobby-blade" cx="${fix(c[0])}" cy="${fix(c[1])}" r="${DISC}"/></g>`,
    );
  }
  out.push(`<clipPath id="gfx-opening"><path d="${G.circleOf(LF, REACH, 20.4, P, 72)}"/></clipPath>`);
  out.push(`<clipPath id="gfx-glass"><path d="${G.circleOf(LF, 34.6, GLASS, P, 72)}"/></clipPath>`);
  out.push(`<path class="hobby-recess" d="${G.circleOf(LF, REACH, 20.6, P, 72)}"/>`);
  out.push(
    `<g clip-path="url(#gfx-opening)">` +
      `<path class="hobby-glass" d="${G.circleOf(LF, 34.6, GLASS, P, 72)}"/>` +
      `<g clip-path="url(#gfx-glass)"><g transform="${plane(32.4)}">${blades.join("")}</g></g>` +
      `<g transform="${plane(34.6)}"><path class="hobby-glint" d="${planeArc(14.2, 198, 246)}"/><path class="hobby-glint" data-soft d="${planeArc(9.6, 204, 232)}"/></g>` +
      `</g>`,
  );
  out.push(L(G.circleOf(LF, REACH, 20.6, P, 72), { tone: "lo" }));

  const svg = k.figureSvg({
    width: W,
    height: H,
    label: "A Fujifilm GFX100RF: a compact medium-format camera with a fixed 35 mm f/4 lens, a shutter-speed dial with a lift-up ISO ring, an exposure-compensation dial and a shutter button with a power lever around it. Pressing the shutter closes and reopens the leaf-shutter blades inside the lens.",
    body: out,
  });
  return { svg, press: k.axisVector(P, [0, 0, -1.2]), blades: 110 };
}

/* ------------------------------------------------------------------ */
/* Fig. 2  Breville Barista Express (BES870)                           */
/* About 318 x 351 x 404 mm: conical-burr grinder under a 1/2 lb        */
/* hopper, 54 mm portafilter, 15 bar pump that pre-infuses at low       */
/* pressure and then extracts at about 9 bar, pressure gauge, steam     */
/* wand on the right and the steam dial on the right side.              */
/* ------------------------------------------------------------------ */
function espresso() {
  const W = 300;
  const H = 260;
  const UP = { x: -159, y: -176, w: 318, d: 296, r: 14 };
  const LO = { x: -159, y: -176, w: 318, d: 216, r: 14 };
  const FOOT = 10;
  const SPLIT = 210;
  const TOPZ = 318;
  const FRONT = UP.y + UP.d;
  const BACKFRONT = LO.y + LO.d;
  const RIGHT = UP.x + UP.w;
  const GH = [40, 84];
  const TRAY = { x: -150, y: BACKFRONT, w: 300, d: 122, r: 10 };
  const TRAY_TOP = 43.2;
  const HOP = { x: -150, y: -58, w: 116, d: 160, r: 26 };
  const P = k.fitProjection(
    [
      ...k.boxCorners(UP, 0, TOPZ),
      ...k.boxCorners(TRAY, 0, TRAY_TOP),
      ...k.boxCorners(HOP, TOPZ, 404),
      [GH[0], 236, 180],
      [RIGHT + 17, 64, 285],
    ],
    W,
    H,
    { pad: 10, azimuth: 60 },
  );
  const at = (point) => k.iso(point, P);
  const out = [];

  // Shadow, feet, lower body (behind the brew area), upper body.
  out.push(haloSvg(k.insetPlan(UP, 6), P));
  out.push(haloSvg(k.insetPlan(TRAY, 4), P, 7));
  const feet = k.corners(LO, 26).sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
  for (const [x, y] of feet) out.push(S(k.cylinder(x, y, 9, 0, FOOT, P, 24), { tone: "lo" }));
  out.push(S(k.slabOf(LO, FOOT, SPLIT - FOOT, P, 10), { tone: "mid" }));
  out.push(S(k.slabOf(UP, SPLIT, TOPZ - SPLIT, P, 10, 1.4), { tone: "mid", inner: L(k.sideSeam(UP, TOPZ - 6, P, 10), { tone: "faint" }) }));

  // Top: cup-warming tray, water tank lid at the back, bean hopper with its lid.
  out.push(L(k.planOutline({ x: -18, y: -150, w: 160, d: 248, r: 12 }, TOPZ, P, 6), { tone: "lo" }));
  out.push(L(k.planOutline({ x: -12, y: -144, w: 148, d: 236, r: 9 }, TOPZ, P, 6), { tone: "faint" }));
  const TANK = { x: 0, y: -173, w: 150, d: 40, r: 8 };
  out.push(S(k.slabOf(TANK, TOPZ, 16, P, 6, 0.6), { tone: "lo", className: "hobby-tint" }));
  out.push(S(k.slabOf({ x: 50, y: -160, w: 50, d: 14, r: 6 }, TOPZ + 16, 4, P, 4), { tone: "mid" }));

  out.push(S(k.slabOf(k.insetPlan(HOP, -3), TOPZ, 8, P, 10), { tone: "mid" }));
  const hopper = k.slabOf(HOP, TOPZ + 8, 66, P, 10);
  const beans = [];
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const bean = (u, w, tilt) => `<g transform="translate(${fix(u)} ${fix(w)}) rotate(${fix(tilt)})"><ellipse rx="4.2" ry="2.9"/><path d="M-3 0.4Q0 -0.9 3 0.4"/></g>`;
  const frontBeans = [];
  const sideBeans = [];
  for (let row = 0; row < 5; row++) {
    const z = TOPZ + 12 + row * 8.4;
    for (let u = HOP.x + 16 + (row % 2) * 6; u < HOP.x + HOP.w - 12; u += 12) frontBeans.push(bean(u - HOP.x, -(z - TOPZ - 8) + (random() - 0.5) * 2.4, random() * 180));
    for (let v = HOP.y + HOP.d - 16 - (row % 2) * 6; v > HOP.y + 14; v -= 12) sideBeans.push(bean(HOP.y + HOP.d - v, -(z - TOPZ - 8) + (random() - 0.5) * 2.4, random() * 180));
  }
  beans.push(`<g transform="${k.sideMatrix([HOP.x, HOP.y + HOP.d], TOPZ + 8, P, "left")}">${frontBeans.join("")}</g>`);
  beans.push(`<g transform="${k.sideMatrix([HOP.x + HOP.w, HOP.y + HOP.d], TOPZ + 8, P, "right")}">${sideBeans.join("")}</g>`);
  out.push(`<clipPath id="bes-hopper"><path d="${hopper.fill}"/></clipPath>`);
  out.push(S(hopper, { tone: "hi", className: "hobby-tint", inner: `<g class="hobby-beans" clip-path="url(#bes-hopper)">${beans.join("")}</g>` + L(k.sideSeam(HOP, TOPZ + 52, P, 10), { tone: "faint" }) }));
  out.push(S(k.slabOf(k.insetPlan(HOP, -1.6), TOPZ + 74, 7, P, 10, 0.8), { tone: "mid" }));
  out.push(S(k.cylinder(HOP.x + HOP.w / 2, HOP.y + HOP.d / 2, 15, TOPZ + 81, 5, P, 36, 0.5), { tone: "mid" }));

  // Upper front panel: outline, grind-amount knob and its scale, four buttons, the pressure gauge,
  // the power button.
  out.push(L(faceRect("y", FRONT, { a: -147, b: 222, w: 294, h: 86, r: 10 }, P, 6), { tone: "faint" }));
  const GRIND = along([-110, FRONT, 265], [0, 1, 0]);
  const grindTicks = Array.from({ length: 9 }, (_, index) => {
    const t = rad(-40 - index * 25);
    return k.pathOf([at(G.pointOf(GRIND, 0, 25.5, t)), at(G.pointOf(GRIND, 0, index % 4 === 0 ? 30 : 28.2, t))]);
  }).join("");
  out.push(L(grindTicks, { tone: "lo" }));
  out.push(S(G.disc(0, 3, 22.6, GRIND, P), { tone: "mid" }));
  out.push(S(G.disc(3, 16, 19, GRIND, P), { tone: "hi", inner: ribs(GRIND, 4.4, 14.6, 19, 44, P) }));
  out.push(L(k.pathOf([at(G.pointOf(GRIND, 16, 4, rad(-120))), at(G.pointOf(GRIND, 16, 15, rad(-120)))]), { tone: "hi" }));

  for (const [x, z] of [[-58, 290], [-30, 290], [-58, 260], [-30, 260]]) {
    const B = along([x, FRONT, z], [0, 1, 0]);
    out.push(S(G.disc(0, 3, 7.4, B, P), { tone: "hi" }));
    out.push(L(G.circleOf(B, 3, 4.2, P, 24), { tone: "faint" }));
  }
  const POWER = along([112, FRONT, 286], [0, 1, 0]);
  out.push(S(G.disc(0, 3.4, 8.4, POWER, P), { tone: "hi" }));
  out.push(L(G.circleOf(POWER, 3.4, 5, P, 28), { tone: "lo" }));

  const GAUGE = [40, 262];
  const GF = along([GAUGE[0], FRONT, GAUGE[1]], [0, 1, 0]);
  const gaugePlane = (s) => k.sideMatrix([GAUGE[0], FRONT + s], GAUGE[1], P, "left");
  const angleOf = (bar) => 135 + (bar / 16) * 270;
  const ticks = [];
  for (let bar = 0; bar <= 16; bar++) {
    const t = rad(angleOf(bar));
    const r0 = bar % 4 === 0 ? 17.6 : 19.6;
    ticks.push(`M${fix(r0 * Math.cos(t))} ${fix(r0 * Math.sin(t))}L${fix(22 * Math.cos(t))} ${fix(22 * Math.sin(t))}`);
  }
  out.push(S(G.ringBand(0, 5.4, 25.6, 32, GF, P), { tone: "hi" }));
  out.push(`<clipPath id="bes-gauge"><path d="${G.circleOf(GF, 5.4, 25.4, P, 64)}"/></clipPath>`);
  out.push(
    `<g clip-path="url(#bes-gauge)"><path class="hobby-recess" d="${G.circleOf(GF, 5.4, 25.6, P, 64)}"/>` +
      `<path class="hobby-dial" d="${G.circleOf(GF, 3, 25.6, P, 64)}"/>` +
      `<g transform="${gaugePlane(3)}">` +
      `<path class="hobby-range" d="${planeArc(19.6, angleOf(8), angleOf(11.5))}"/>` +
      `<path class="iso-line" data-tone="mid" d="${ticks.join("")}"/>` +
      `<g data-part="needle" transform="rotate(${angleOf(0)})"><path class="iso-line" data-tone="lit" data-free="" d="M-4 0L20.5 0" style="stroke-width:1.1"/></g>` +
      `<circle class="hobby-cap" r="2.4"/></g></g>`,
  );
  out.push(L(G.circleOf(GF, 5.4, 25.6, P, 64), { tone: "lo" }));
  out.push(`<g transform="${gaugePlane(5.4)}"><path class="hobby-glint" data-soft d="${planeArc(22.4, 200, 244)}"/></g>`);

  // Steam / hot-water dial on the right side.
  const STEAM = along([RIGHT, 64, 262], [1, 0, 0]);
  const steamTicks = [-150, -90, -30].map((t) => k.pathOf([at(G.pointOf(STEAM, 0, 26, rad(t))), at(G.pointOf(STEAM, 0, 29.5, rad(t)))])).join("");
  out.push(L(steamTicks, { tone: "lo" }));
  out.push(S(G.disc(0, 3, 23, STEAM, P), { tone: "mid" }));
  out.push(S(G.disc(3, 16, 20, STEAM, P), { tone: "hi", inner: ribs(STEAM, 4.4, 14.6, 20, 46, P) }));
  out.push(L(k.pathOf([at(G.pointOf(STEAM, 16, 4, rad(-90))), at(G.pointOf(STEAM, 16, 16, rad(-90)))]), { tone: "hi" }));

  // Brew area under the overhang: grinder chute and cradle on the left, the tamper in its holder,
  // the group head.
  out.push(L(faceRect("y", BACKFRONT, { a: -154, b: 118, w: 82, h: 84, r: 8 }, P, 6), { tone: "lo" }));
  out.push(S(k.slabOf({ x: -146, y: BACKFRONT, w: 7, d: 30, r: 2 }, 138, 6, P, 2), { tone: "mid" }));
  out.push(S(k.slabOf({ x: -118, y: BACKFRONT, w: 14, d: 6, r: 2 }, 128, 22, P, 2, 0.4), { tone: "hi" }));
  out.push(S(k.slabOf({ x: -84, y: BACKFRONT, w: 7, d: 30, r: 2 }, 138, 6, P, 2), { tone: "mid" }));
  out.push(S(k.slabOf({ x: -124, y: 66, w: 26, d: 24, r: 6 }, 184, SPLIT - 184, P, 4, 0.5), { tone: "mid" }));
  out.push(S(k.cylinder(-34, 74, 8.5, 198, SPLIT - 198, P, 28), { tone: "mid" }));
  out.push(S(k.cylinder(-34, 74, 24, 186, 12, P, 56, 0.6), { tone: "hi", inner: L(k.sideArc(-34, 74, 24, 190, P, 40), { tone: "faint" }) }));
  out.push(S(k.cylinder(GH[0], GH[1], 36, 192, SPLIT - 192, P, 64), { tone: "mid", inner: L(k.sideArc(GH[0], GH[1], 36, 201, P, 48), { tone: "faint" }) }));

  // Portafilter: ears, basket holder, spout block, two spouts.
  out.push(S(k.slabOf({ x: GH[0] - 41, y: GH[1] - 4, w: 9, d: 8, r: 2 }, 185, 6, P, 2), { tone: "hi" }));
  out.push(S(k.cylinder(GH[0], GH[1], 32, 170, 22, P, 64, 0.8), { tone: "hi", inner: L(k.sideArc(GH[0], GH[1], 32, 186, P, 48), { tone: "faint" }) }));
  out.push(S(k.slabOf({ x: GH[0] + 32, y: GH[1] - 4, w: 9, d: 8, r: 2 }, 185, 6, P, 2), { tone: "hi" }));
  out.push(S(k.cylinder(GH[0], GH[1], 17, 160, 10, P, 40), { tone: "mid" }));
  const SPOUTS = [GH[0] - 8.5, GH[0] + 8.5];
  for (const x of SPOUTS) out.push(S(k.cylinder(x, GH[1], 3.6, 149, 11, P, 20), { tone: "mid" }));

  // Drip tray: body, grille plate with slots, the float indicator.
  out.push(S(k.slabOf(TRAY, 4, TRAY_TOP - 5.2, P, 8, 0.8), { tone: "mid" }));
  const GRILLE = k.insetPlan(TRAY, 6);
  out.push(S(k.slabOf(GRILLE, TRAY_TOP - 1.2, 1.2, P, 6), { tone: "hi", crease: "none" }));
  const slots = [];
  for (let x = GRILLE.x + 10; x < GRILLE.x + GRILLE.w - 18; x += 10) slots.push(k.planOutline({ x, y: GRILLE.y + 10, w: 4, d: GRILLE.d - 34, r: 2 }, TRAY_TOP, P, 3));
  out.push(L(slots.join(""), { tone: "lo" }));
  out.push(S(k.cylinder(GRILLE.x + GRILLE.w - 14, GRILLE.y + GRILLE.d - 12, 5.4, TRAY_TOP, 1, P, 24), { tone: "hi" }));

  // Saucer and cup, with the coffee inside it.
  const CUP_Z = TRAY_TOP + 3.6;
  const CUP_H = 48;
  const CUP = { bottom: 19.5, top: 26 };
  out.push(S(k.cylinder(GH[0], GH[1], 46, TRAY_TOP, 3.6, P, 72, 0.6), { tone: "hi" }));
  out.push(L(k.ring(GH[0], GH[1], 33, CUP_Z, P, 64), { tone: "faint" }));
  const CF = along([GH[0], GH[1], CUP_Z], [0, 0, 1]);
  out.push(S(G.solidOf([[0, 18.5], [2, 21.5], [CUP_H, 28.4]], CF, P, { smooth: false }), { tone: "hi" }));
  const topPlane = (z) => k.topMatrix(GH, z, P, "x");
  out.push(`<clipPath id="bes-cup"><path d="${G.circleOf(CF, CUP_H, CUP.top, P, 64)}"/></clipPath>`);
  out.push(
    `<g clip-path="url(#bes-cup)"><path class="hobby-inside" d="${G.circleOf(CF, CUP_H, CUP.top, P, 64)}"/>` +
      `<g data-part="level" transform="translate(0 0)"><g transform="${topPlane(CUP_Z + 3)}">` +
      `<circle class="hobby-coffee" data-part="coffee" r="0"/><circle class="hobby-crema" data-part="crema" r="0"/></g></g></g>`,
  );
  out.push(L(G.circleOf(CF, CUP_H, CUP.top, P, 64), { tone: "lo" }));
  const cupHandle = `M24.6 -40C42 -43 44.5 -15 22.4 -12.6`;
  out.push(`<g transform="${k.sideMatrix([GH[0], GH[1]], CUP_Z, P, "left")}"><path class="hobby-handle" d="${cupHandle}"/><path class="hobby-handle-in" d="${cupHandle}"/></g>`);

  // The two streams, from the spout tips down to the coffee.
  const streams = SPOUTS.map((x) => {
    const [sx, sy] = at([x, GH[1], 149]);
    return `<path class="hobby-stream" data-part="stream" d="M${fix(sx)} ${fix(sy)}L${fix(sx)} ${fix(sy)}"/>`;
  });
  out.push(...streams);

  // Portafilter handle and the steam wand, nearest the viewer.
  const HF = along([GH[0], GH[1] + 30, 181], [0, 1, 0]);
  out.push(S(G.disc(0, 18, 6.2, HF, P), { tone: "hi" }));
  out.push(S(G.solidOf([[18, 9.6], [40, 12.2], [104, 13.2], [113, 12], [118, 8.6]], HF, P, { smooth: false }), { tone: "mid" }));
  const WAND = [134, 102, 204];
  const WF = along(WAND, [0.1, 0.22, -1]);
  out.push(S(G.disc(5, 128, 4.2, WF, P), { tone: "hi" }));
  out.push(S(G.solidOf([[128, 4.2], [134, 3.4], [138, 2]], WF, P, { smooth: false }), { tone: "mid" }));
  out.push(S(G.sphereOf(WAND, 7.4, P, { steps: 36 }), { tone: "hi" }));

  const svg = k.figureSvg({
    width: W,
    height: H,
    label: "A Breville Barista Express: a bean hopper on top over a built-in grinder, a pressure gauge above the group head, a portafilter with two spouts over a cup on the drip tray, a steam wand on the right. Pulling a shot moves the gauge needle through low-pressure pre-infusion to about 9 bar while coffee runs into the cup.",
    body: out,
  });

  const zVector = k.axisVector(P, [0, 0, 1]);
  const spoutTips = SPOUTS.map((x) => at([x, GH[1], 149]));
  return {
    svg,
    gauge: { zero: angleOf(0), perBar: 270 / 16 },
    cup: { z0: CUP_Z + 3, bottom: CUP.bottom, top: CUP.top - 1.2, height: CUP_H - 6 },
    zVector,
    spoutTips,
    surfaceAt: SPOUTS.map((x) => at([x, GH[1], CUP_Z + 3])),
  };
}

// The kit samples curves for print-size figures. These figures show at about one viewBox unit per
// screen pixel, so drop polyline points that sit within TOLERANCE of the line through their
// neighbours (Douglas-Peucker). Paths with arcs or curves are left alone.
const TOLERANCE = 0.16;
function thin(points) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax;
    const dy = by - ay;
    const length = Math.hypot(dx, dy);
    let worst = -1;
    let index = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      const off = length < 1e-9 ? Math.hypot(px - ax, py - ay) : Math.abs(dy * px - dx * py + bx * ay - by * ax) / length;
      if (off > worst) [worst, index] = [off, i];
    }
    if (worst > TOLERANCE) {
      keep[index] = 1;
      stack.push([a, index], [index, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}
function thinPath(d) {
  if (/[^MLZ0-9.\s-]/.test(d)) return d;
  const out = [];
  for (const piece of d.split(/(?=M)/)) {
    if (!piece) continue;
    const closed = piece.endsWith("Z");
    const points = piece
      .replace(/Z$/, "")
      .slice(1)
      .split("L")
      .map((pair) => {
        const [x, y] = pair.trim().split(/\s+/);
        return [Number(x), Number(y), x, y];
      });
    out.push(`M${thin(points).map(([, , x, y]) => `${x} ${y}`).join("L")}${closed ? "Z" : ""}`);
  }
  return out.join("");
}
const thinSvg = (svg) => svg.replace(/ d="([^"]*)"/g, (_, d) => ` d="${thinPath(d)}"`).replace(/<path class="iso-top" d=""\/>/g, "");

const camera1 = camera();
const espresso1 = espresso();
camera1.svg = thinSvg(camera1.svg);
espresso1.svg = thinSvg(espresso1.svg);
const data = {
  camera: { svg: camera1.svg, press: camera1.press, blades: camera1.blades },
  espresso: {
    svg: espresso1.svg,
    gauge: espresso1.gauge,
    cup: espresso1.cup,
    zVector: espresso1.zVector,
    spoutTips: espresso1.spoutTips,
    surfaceAt: espresso1.surfaceAt,
  },
};
const live = readFileSync(join(HERE, "live.js"), "utf8");
const banner = "// Generated by figures/build.mjs from the Anatomy kit (MIT, https://github.com/wheresryan22/anatomy). Do not edit by hand.\n";
const script = `${banner}(() => {\nconst FIGURES = ${JSON.stringify(data)};\n${live}\n})();\n`;
writeFileSync(join(HERE, "..", "figures.js"), script);
console.log(`wrote figures.js: ${(script.length / 1024).toFixed(1)} KB (camera ${(camera1.svg.length / 1024).toFixed(1)} KB, espresso ${(espresso1.svg.length / 1024).toFixed(1)} KB)`);
