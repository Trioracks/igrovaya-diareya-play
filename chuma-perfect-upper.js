(function () {
  "use strict";

  const PI = Math.PI;
  const NORTH = -PI;
  const WEST = -PI / 2;
  const EAST = PI / 2;
  const F3 = 3;
  const F4 = 5.85;
  const F5 = 8.70;
  const F6 = 11.55;
  const F7 = 14.40;
  const F8 = 17.25;
  const EYE = 1.56;
  const SX = 91.25;
  const LIFT_Z = 6.33;
  const APARTMENT_X = 106.79;
  const clamp = n => Math.max(0, Math.min(1, n));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = n => {
    const t = clamp(n);
    return t * t * (3 - 2 * t);
  };

  function box(out, x, y, z, w, h, d, material, shade = 1, shape) {
    out.push({ x, y, z, w, h, d, material, shade, ...shape });
  }

  function floor(out, x, y, z, w, d, material = "tile", shade = .86) {
    box(out, x, y - .12, z, w, .12, d, material, shade);
  }

  function ceiling(out, x, y, z, w, d, material = "concrete", shade = .91) {
    box(out, x, y, z, w, .17, d, material, shade);
  }

  function panelZ(out, x, z, w, y, h = 2.60, color = "paint") {
    box(out, x, y, z, w, 1.04, .16, color, .86);
    box(out, x, y + 1.04, z, w, .035, .16, "metal", .73);
    box(out, x, y + 1.075, z, w, h - 1.075, .16, "plaster", .85);
  }

  function panelX(out, x, z, d, y, h = 2.60, color = "paint") {
    box(out, x, y, z, .16, 1.04, d, color, .85);
    box(out, x, y + 1.04, z, .16, .035, d, "metal", .75);
    box(out, x, y + 1.075, z, .16, h - 1.075, d, "plaster", .87);
  }

  function lamp(out, x, y, z, w = .72) {
    box(out, x - .07, y - .015, z - .05, w + .14, .14, .28, "metal", .70);
    box(out, x, y - .035, z, w, .065, .18, "lamp", .81);
  }

  function doorZ(out, x, y, z, w, material, shade = 1, yaw = 0) {
    const leaf = { yaw, hingeX: x, hingeZ: z };
    box(out, x, y, z, w, 2.14, .075, material, shade, leaf);
    box(out, x + .08, y + .14, z + .076, w - .16, 1.86, .020, material, shade * .85, leaf);
    box(out, x + w - .14, y + 1.00, z + .10, .09, .04, .035, "metal", 1.36, leaf);
    box(out, x + w - .14, y + 1.00, z - .04, .09, .04, .045, "metal", 1.12, leaf);
  }

  function jambZ(out, x, z, w, y, material = "wood") {
    box(out, x - .06, y, z, .08, 2.23, .23, material, .75);
    box(out, x + w - .02, y, z, .08, 2.23, .23, material, .75);
    box(out, x, y + 2.16, z, w, .09, .23, material, .82);
  }

  function jambX(out, x, z, d, y, material = "wood") {
    box(out, x, y, z - .06, .25, 2.23, .08, material, .78);
    box(out, x, y, z + d - .02, .25, 2.23, .08, material, .78);
    box(out, x, y + 2.16, z, .25, .09, d, material, .8);
  }

  // Lay out the flights from the lift toward screen right. Reflect the apartment
  // around its doorway too, so both right-hand turns meet at the same landing.
  function worldPoint({ x, z, ...rest }, room) {
    return { ...rest, x: room ? 2 * APARTMENT_X - x : x, z: 2 * LIFT_Z - z };
  }

  function worldBox({ x, z, w, d, yaw, hingeX = x, hingeZ = z, tiltX, pivotZ = z, topInset, ...rest }, room) {
    const reflected = worldPoint({ x, z, w, d, ...rest }, room);
    reflected.x -= room ? w : 0;
    reflected.z -= d;
    if (yaw) {
      reflected.yaw = room ? yaw : -yaw;
      reflected.hingeX = room ? 2 * APARTMENT_X - hingeX : hingeX;
      reflected.hingeZ = 2 * LIFT_Z - hingeZ;
    }
    if (tiltX) {
      reflected.tiltX = -tiltX;
      reflected.pivotZ = 2 * LIFT_Z - pivotZ;
    }
    if (topInset) {
      const [left, right, near, far] = topInset;
      reflected.topInset = [room ? right : left, room ? left : right, far, near];
    }
    return reflected;
  }

  function worldSprite(subject, room) {
    const reflected = worldPoint(subject, room);
    if (subject.sideX !== undefined) reflected.sideX *= -1;
    if (room && subject.sideZ !== undefined) reflected.sideZ *= -1;
    if (subject.tiltX) reflected.tiltX *= -1;
    return reflected;
  }

  function genCorridor() {
    const out = [];
    floor(out, 89.2, F3, 4.66, 7.08, 3.34);
    ceiling(out, 89.2, F3 + 2.60, 4.66, 7.08, 3.34);
    panelX(out, 89.15, 4.66, 3.34, F3);
    panelX(out, 96.22, 4.66, 3.34, F3);
    panelZ(out, 89.2, 4.58, 1.36, F3);
    panelZ(out, 91.94, 4.58, 4.28, F3);
    panelZ(out, 89.2, 7.94, 7.02, F3);
    box(out, 90.56, F3 + 2.20, 4.58, 1.38, .4, .16, "plaster", .86);
    jambZ(out, 90.56, 4.54, 1.38, F3, "box");
    for (const [x, z, material] of [
      [89.72, 7.81, "apartmentDoor"], [91.43, 7.81, "green"], [93.21, 7.81, "apartmentDoor"],
      [94.70, 7.81, "burgundy"], [92.35, 4.75, "apartmentDoor"], [94.1, 4.75, "green"],
    ]) {
      jambZ(out, x, z - .03, .86, F3, "metal");
      doorZ(out, x, F3, z, .86, material, .91);
    }
    for (const z of [5.06, 7.43]) {
      box(out, 96.12, F3, z, .14, 2.34, .52, "metal", .71);
    }
    box(out, 96.16, F3 + 2.22, 5.06, .15, .16, 2.88, "metal", .72);
    box(out, 96.16, F3, 5.56, .12, 2.23, 1.88, "dark", .67);
    lamp(out, 90.64, F3 + 2.58, 6.05);
    lamp(out, 93.15, F3 + 2.58, 6.05);
    for (const [x, z, w, d] of [[89.65, 5.33, .71, .35], [92.31, 7.14, .53, .25], [94.75, 5.38, .35, .63]]) {
      box(out, x, F3 + .002, z, w, .009, d, "puddle", .72);
    }
    return out;
  }

  function genFlightZ(z0, z1, from, to) {
    const out = [];
    const count = 13;
    const run = (z0 - z1) / count;
    const rise = (to - from) / count;
    const left = SX - 1.10, right = SX + 1.10;
    box(out, left - .16, from - .14, z1, .16, to - from + 2.80, z0 - z1, "plaster", .77);
    box(out, right, from - .14, z1, .16, to - from + 2.80, z0 - z1, "plaster", .84);
    for (let i = 0; i < count; i++) {
      const z = z0 - (i + 1) * run;
      const y = from + (i + 1) * rise;
      box(out, left, from - .14, z, 2.2, y - from + .14, run, "concrete", .88);
      box(out, left, y - .045, z + run - .037, 2.2, .046, .039, "tile", .74);
      box(out, right - .022, y - .01, z, .026, 1.08, run, "green", .82);
      box(out, left - .004, y - .01, z, .026, 1.08, run, "paint", .78);
      ceiling(out, left, y + 2.59, z, 2.2, run + .014, "concrete", .72);
      if (i % 3 === 0) {
        box(out, left + .18, y, z + .07, .042, .87, .042, "metal", .61);
        box(out, left + .16, y + .85, z + run - .04, .09, .054, run * 3, "metal", .72,
          { tiltX: -.49, pivotY: y + .85, pivotZ: z + run - .04 });
      }
    }
    lamp(out, SX - .35, to + 2.52, z1 + .1);
    return out;
  }

  function genLandingZ(z0, z1, y, door = false) {
    const out = [];
    const left = SX - 1.10, right = SX + 1.10;
    floor(out, left, y, z1, 2.2, z0 - z1);
    ceiling(out, left, y + 2.61, z1, 2.20, z0 - z1);
    panelX(out, left - .16, z1, z0 - z1, y);
    if (!door) {
      panelX(out, right, z1, z0 - z1, y);
    } else {
      panelX(out, right, z1, -16.38 - z1, y);
      panelX(out, right, -14.92, z0 + 14.92, y);
      box(out, right, y + 2.2, -16.38, .16, .4, 1.46, "plaster", .87);
      jambX(out, right - .02, -16.38, 1.46, y, "metal");
      panelZ(out, left, z1 - .16, 2.36, y);
    }
    const mid = (z1 + z0) / 2;
    lamp(out, SX - .30, y + 2.58, mid);
    if (!door) {
      box(out, left + .012, y + 1.26, mid - .53, .08, .74, 1.06, "metal", .81);
      box(out, left + .088, y + 1.31, mid - .48, .023, .64, .96, "windowGlow", .54);
      box(out, left + .091, y + 1.25, mid - .025, .04, .77, .05, "metal", .75);
      box(out, left + .06, y + 1.22, mid - .58, .12, .077, 1.16, "concrete", .79);
    }
    return out;
  }

  function barrel(out, x, z, size, material, shade) {
    const edges = [.08, .08, .08, .08];
    box(out, x - size / 2, F6, z - size / 2, size, size * 1.40, size, material, shade, { topInset: edges });
    for (const offset of [.12, .65, 1.18]) {
      box(out, x - size / 2 - .015, F6 + size * offset, z - size / 2 - .015,
        size + .03, .066, size + .03, "metal", .80, { topInset: [.045, .045, .045, .045] });
    }
    box(out, x - size * .29, F6 + size * 1.40, z - size * .29, size * .58, .023, size * .58, "metal", .74);
  }

  function genBarricade() {
    const out = [];
    for (const [x, z, size, material, shade] of [
      [90.48, -17.51, .65, "green", .98], [91.19, -17.78, .68, "metal", .88],
      [91.91, -17.46, .69, "green", .79], [90.79, -16.82, .53, "burgundy", .81],
    ]) barrel(out, x, z, size, material, shade);
    box(out, 91.24, F6, -17.13, .80, .44, .55, "box", .81, { yaw: -.22 });
    box(out, 91.46, F6 + .43, -17.03, .46, .21, .29, "metal", .81, { yaw: .30 });
    for (const [x, z, w, d] of [[91.33,-16.72,.72,.59],[90.42,-16.52,.62,.34],[91.59,-16.53,.47,.25]]) {
      box(out, x, F6 + .004, z, w, .017, d, "green", 1.18);
      box(out, x + .12, F6 + .019, z + .06, w - .22, .010, d * .48, "paint", 1.42);
    }
    return out;
  }

  function genSixHall() {
    const out = [];
    floor(out, 92.32, F6, -17.04, 7.98, 2.64, "tile", .72);
    panelZ(out, 92.32, -14.50, 8.02, F6, 2.58);
    panelZ(out, 92.32, -17.16, 1.58, F6, 2.58);
    panelZ(out, 95.48, -17.16, 4.86, F6, 2.58);
    box(out, 93.9, F6 + 2.18, -17.16, 1.58, .42, .16, "concrete", .77);
    jambZ(out, 93.92, -17.13, 1.54, F6, "metal");
    floor(out, 93.91, F6 - .30, -19.23, 1.56, 2.25, "metal", .52);
    panelX(out, 93.78, -19.32, 2.25, F6 - .28, 2.86, "dark");
    panelX(out, 95.47, -19.32, 2.25, F6 - .28, 2.86, "dark");
    box(out, 93.85, F6 - .29, -19.32, 1.78, 2.95, .18, "dark", .41);
    ceiling(out, 93.8, F6 + 2.18, -19.32, 1.78, 2.22, "dark", .58);
    ceiling(out, 92.32, F6 + 2.60, -17.15, 4.79, 2.72);
    ceiling(out, 99.04, F6 + 2.60, -17.15, 1.30, 2.72);
    ceiling(out, 97.11, F6 + 2.60, -14.93, 1.93, .53);
    ceiling(out, 97.11, F6 + 2.60, -17.15, 1.93, .55);
    ceiling(out, 97.02, F6 + 3.42, -16.60, 2.17, 1.67, "dark", .56);
    box(out, 97.025, F6 + 2.58, -16.61, .095, .87, 1.68, "concrete", .56);
    box(out, 99.015, F6 + 2.58, -16.61, .095, .87, 1.68, "concrete", .56);
    box(out, 97.11, F6 + 2.58, -16.62, 1.93, .87, .095, "concrete", .53);
    box(out, 97.11, F6 + 2.58, -14.94, 1.93, .87, .095, "concrete", .53);
    lamp(out, 93.0, F6 + 2.57, -15.75);
    lamp(out, 99.33, F6 + 2.57, -15.75, .58);
    for (const [x, z, w] of [[93.4,-15.65,.42],[96.2,-16.3,.55],[99.05,-15.01,.70]]) {
      box(out, x, F6 + .004, z, w, .012, .37, "puddle", .64);
    }
    return out;
  }

  function genFlightEast() {
    const out = [];
    const count = 13;
    const x0 = 100.25, x1 = 105.18;
    const run = (x1 - x0) / count;
    const rise = (F7 - F6) / count;
    for (const z of [-17.15, -14.42]) {
      box(out, x0, F6 - .12, z, x1 - x0, 5.54, .16, "plaster", .79);
    }
    for (let i = 0; i < count; i++) {
      const x = x0 + i * run, y = F6 + (i + 1) * rise;
      box(out, x, F6 - .12, -16.99, run, y - F6 + .12, 2.57, "concrete", .82);
      box(out, x, y - .04, -16.99, .048, .042, 2.57, "tile", .82);
      box(out, x, y, -16.99, run, 1.05, .035, "paint", .84);
      box(out, x, y, -14.44, run, 1.05, .035, "green", .84);
      ceiling(out, x, y + 2.59, -17.01, run + .012, 2.62, "concrete", .75);
      if (i % 3 === 0) box(out, x + .2, y, -16.73, .045, .90, .045, "metal", .73);
    }
    for (let i = 0; i < 13; i++) {
      box(out, x0 + i * run + .02, F6 + (i + 1) * rise + .85, -16.75, run + .025, .055, .074, "metal", .84);
    }
    lamp(out, 104.61, F7 + 2.55, -15.95);
    return out;
  }

  function genSeventh() {
    const out = [];
    floor(out, 105.18, F7, -17.03, 3.22, 2.77);
    ceiling(out, 105.18, F7 + 2.62, -17.03, 3.22, 2.77);
    panelZ(out, 105.18, -17.17, 3.22, F7);
    panelX(out, 108.24, -17.03, 2.77, F7);
    panelZ(out, 105.18, -14.47, .83, F7);
    panelZ(out, 107.57, -14.47, .83, F7);
    box(out, 106.01, F7 + 2.20, -14.47, 1.56, .40, .16, "plaster", .87);
    jambZ(out, 106.01, -14.49, 1.56, F7);
    lamp(out, 106.11, F7 + 2.59, -15.80);
    return out;
  }

  function genBedroom() {
    const out = [];
    floor(out, 104.70, F7, -14.46, 5.89, 6.47, "wood", .93);
    floor(out, 105.25, F7 + .016, -12.56, 4.42, 3.62, "carpet", .90);
    ceiling(out, 104.70, F7 + 2.68, -14.46, 5.89, 6.47);
    panelX(out, 104.65, -14.46, 6.47, F7, 2.68, "burgundy");
    panelZ(out, 104.75, -14.47, 1.26, F7, 2.68, "burgundy");
    panelZ(out, 107.57, -14.47, 3.02, F7, 2.68, "burgundy");
    panelZ(out, 104.75, -8.13, 5.84, F7, 2.68, "burgundy");
    panelX(out, 110.43, -14.46, 1.80, F7, 2.68, "burgundy");
    panelX(out, 110.43, -11.12, 3.13, F7, 2.68, "burgundy");
    box(out, 110.43, F7 + 2.23, -12.66, .16, .45, 1.54, "plaster", .86);
    jambX(out, 110.40, -12.66, 1.54, F7);
    lamp(out, 107.07, F7 + 2.64, -11.32, .55);

    box(out, 105.80, F7 + .14, -11.21, 2.16, .35, 2.37, "wood", .77);
    box(out, 105.79, F7 + .45, -11.23, 2.19, .22, 2.35, "burgundy", 1.15,
      { topInset: [.035, .035, .035, .035] });
    box(out, 105.71, F7, -9.05, 2.33, 1.02, .17, "apartmentDoor", .72);
    box(out, 105.86, F7 + .67, -10.14, 2.02, .04, 1.09, "seat", 1.22);
    for (const x of [105.88, 106.75]) {
      box(out, x, F7 + .68, -9.54, .71, .18, .42, "plaster", 1.04,
        { topInset: [.06, .07, .05, .05] });
    }
    box(out, 105.09, F7, -9.80, .56, .67, .56, "wood", .81);
    box(out, 105.31, F7 + .66, -9.62, .08, .34, .08, "metal", .83);
    box(out, 105.11, F7 + .99, -9.80, .47, .28, .44, "lamp", .76,
      { topInset: [.11, .11, .10, .10] });
    box(out, 108.66, F7 + .09, -8.16, 1.38, 1.68, .10, "carpet", .70);
    box(out, 109.83, F7, -8.75, .12, 1.62, .12, "metal", .74);
    box(out, 109.43, F7 + 1.57, -8.95, .70, .29, .38, "lamp", .81, { yaw: -.24 });
    box(out, 109.44, F7 + 1.61, -8.91, .73, .25, .12, "dark", .84, { yaw: -.24 });
    return out;
  }

  function bottle(out, x, z, material, shade, index) {
    box(out, x, F7 + .794, z, .110, .235, .104, material, shade, { topInset: [.016, .016, .016, .016] });
    box(out, x + .030, F7 + 1.017, z + .030, .05, .091, .049, material, shade);
    box(out, x + .027, F7 + 1.099, z + .026, .057, .028, .057, index % 2 ? "metal" : "box", 1.12);
    box(out, x - .003, F7 + .872, z - .003, .115, .055, .110, index % 2 ? "plaster" : "lamp", .74);
  }

  function genKitchen() {
    const out = [];
    floor(out, 110.57, F7, -14.36, 7.40, 6.38, "tile", .92);
    panelZ(out, 110.57, -14.38, 7.40, F7, 2.69, "green");
    panelZ(out, 110.57, -8.10, 7.40, F7, 2.69, "green");
    panelX(out, 117.66, -14.38, 6.4, F7, 2.83, "green");
    ceiling(out, 110.57, F8 - .12, -14.38, 5.95, 6.40);
    ceiling(out, 116.52, F8 - .12, -14.38, 1.18, 2.35);
    ceiling(out, 116.52, F8 - .12, -10.50, 1.18, 2.52);
    lamp(out, 113.30, F8 - .14, -11.52);
    for (const x of [111.17,111.99,112.81,113.63]) {
      box(out, x, F7, -8.86, .79, .84, .72, "green", 1.04);
      box(out, x - .015, F7 + .82, -8.90, .823, .075, .79, "tile", 1.10);
      box(out, x + .57, F7 + .47, -8.88, .13, .033, .031, "metal", 1.40);
      box(out, x, F7 + 1.49, -8.62, .78, .54, .48, "green", 1.03);
      box(out, x + .57, F7 + 1.61, -8.64, .13, .033, .032, "metal", 1.40);
    }
    box(out, 111.29, F7 + .902, -8.79, .48, .023, .44, "metal", .61);
    box(out, 111.49, F7 + .92, -8.40, .039, .22, .036, "metal", 1.32);
    box(out, 111.49, F7 + 1.11, -8.54, .039, .039, .16, "metal", 1.32);
    box(out, 114.54, F7, -8.94, .72, 1.94, .84, "concrete", 1.13);
    box(out, 114.58, F7 + 1.19, -8.96, .64, .038, .054, "metal", .81);
    box(out, 114.60, F7 + 1.43, -8.99, .055, .29, .058, "metal", 1.29);
    box(out, 114.60, F7 + .87, -8.99, .055, .22, .058, "metal", 1.29);
    box(out, 112.75, F7 + .71, -10.42, 1.79, .08, .89, "wood", 1.20);
    for (const x of [112.82, 114.39]) {
      for (const z of [-10.36, -9.68]) box(out, x, F7, z, .09, .72, .09, "wood", .86);
    }
    for (const [index, [x, z, material, shade]] of [
      [113.06,-10.20,"green",1.20], [113.39,-9.92,"burgundy",1.12],
      [113.78,-10.23,"green",1.40], [114.15,-9.97,"box",.79],
    ].entries()) bottle(out, x, z, material, shade, index);
    box(out, 112.98, F7 + .793, -9.91, .19, .030, .17, "tile", 1.26);
    box(out, 113.74, F7 + .793, -9.84, .19, .030, .17, "tile", 1.26);
    for (const z of [-11.78, -10.99]) {
      box(out, 117.39, F7, z, .095, 3.40, .065, "wood", 1.13);
      box(out, 117.49, F7 + .38, z, .19, .076, .075, "metal", .86);
      box(out, 117.49, F7 + 2.52, z, .19, .076, .075, "metal", .86);
    }
    for (let i = 1; i < 12; i++) {
      box(out, 117.34, F7 + i * .286, -11.77, .10, .071, .84, "wood", 1.18);
    }
    return out;
  }

  function genEighth() {
    const out = [];
    floor(out, 115.10, F8 + .001, -14.42, 2.60, 2.40, "concrete");
    floor(out, 115.10, F8 + .001, -10.50, 2.60, 1.69, "concrete");
    floor(out, 115.10, F8 + .001, -12.02, 1.42, 1.52, "concrete");
    floor(out, 117.70, F8 + .001, -14.42, 2.10, 5.61, "concrete");
    panelZ(out, 115.10, -14.49, 4.71, F8, 2.60);
    panelZ(out, 115.10, -8.95, 4.71, F8, 2.60);
    panelX(out, 114.99, -14.42, 5.61, F8, 2.60);
    panelX(out, 119.66, -14.42, 5.61, F8, 2.60);
    ceiling(out, 115.10, F8 + 2.60, -14.49, 4.71, 5.54);
    doorZ(out, 118.30, F8, -14.23, .92, "apartmentDoor", .76);
    lamp(out, 117.10, F8 + 2.57, -13.46, .70);
    return out;
  }

  const areas = {
    corridor: genCorridor(),
    landing3: genLandingZ(4.68, 3.06, F3),
    flight4: genFlightZ(3.06, -.96, F3, F4),
    landing4: genLandingZ(-.96, -4.43, F4),
    flight5: genFlightZ(-4.43, -8.39, F4, F5),
    landing5: genLandingZ(-8.39, -10.15, F5),
    flight6: genFlightZ(-10.15, -14.76, F5, F6),
    landing6: genLandingZ(-14.76, -18.38, F6, true),
    barricade: genBarricade(),
    hall: genSixHall(),
    flight7: genFlightEast(),
    landing7: genSeventh(),
    bedroom: genBedroom(),
    kitchen: genKitchen(),
    landing8: genEighth(),
  };

  const apartmentAreas = new Set(["bedroom", "kitchen", "landing8"]);
  const apartmentPhases = new Set(["bedroom", "checkWoman", "kitchen", "ladder", "koba"]);
  for (const [name, group] of Object.entries(areas)) {
    areas[name] = group.map(item => worldBox(item, apartmentAreas.has(name)));
  }

  const pictures = new Map();
  function pixelPicture(name, width, height, paint) {
    if (!pictures.has(name)) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      paint(ctx);
      pictures.set(name, canvas);
    }
    return pictures.get(name);
  }

  function blocks(ctx, color, entries) {
    ctx.fillStyle = color;
    for (const rectangle of entries) ctx.fillRect(...rectangle);
  }

  function shape(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  const numbers = {
    3: ["#####","....#","....#",".####","....#","....#","#####"],
    4: ["#...#","#...#","#...#","#####","....#","....#","....#"],
    5: ["#####","#....","#....","#####","....#","....#","#####"],
    6: ["#####","#....","#....","#####","#...#","#...#","#####"],
    7: ["#####","....#","...#.","..#..","..#..",".#...",".#..."],
    8: ["#####","#...#","#...#","#####","#...#","#...#","#####"],
  };

  function floorPlaque(number) {
    return pixelPicture("floor-" + number, 28, 30, ctx => {
      blocks(ctx, "#302e2c", [[0,0,28,30]]);
      blocks(ctx, "#97867a", [[1,1,26,28]]);
      blocks(ctx, "#3b3d3b", [[3,3,22,24]]);
      blocks(ctx, "#a29b83", [[4,4,1,1],[23,4,1,1],[4,25,1,1],[23,25,1,1]]);
      ctx.fillStyle = "#e5d1a2";
      for (const [y, row] of numbers[number].entries()) {
        for (const [x, bit] of [...row].entries()) {
          if (bit === "#") ctx.fillRect(6 + x * 3, 4 + y * 3, 3, 3);
        }
      }
    });
  }

  function hazard() {
    return pixelPicture("hazard", 29, 27, ctx => {
      shape(ctx, "#242522", [[14,0],[29,27],[0,27]]);
      shape(ctx, "#cbaa55", [[14,3],[25,24],[4,24]]);
      blocks(ctx, "#483821", [[13,9,3,9],[13,20,3,3]]);
    });
  }

  function smoke() {
    return pixelPicture("smoke", 14, 13, ctx => {
      blocks(ctx, "#716e66", [[4,1,6,9],[2,4,10,6],[5,7,4,6],[0,5,4,3],[10,3,4,3]]);
      blocks(ctx, "#a8a397", [[4,4,6,4],[5,6,5,4],[6,2,4,3]]);
    });
  }

  function smokerSprite(art) {
    return pixelPicture("smoker", 66, 76, ctx => {
      const source = art.sprite("mutant");
      ctx.drawImage(source, 0, 0, source.width, source.height, 7, 5, 54, 70);
      shape(ctx, "#33282d", [[23,26],[18,10],[13,3],[24,4],[32,16],[42,16],[49,5],[57,4],[55,14],[46,27]]);
      shape(ctx, "#906659", [[21,14],[16,5],[23,7],[30,18],[42,18],[49,8],[54,6],[50,15],[46,21],[46,29],[23,29]]);
      blocks(ctx, "#3c2b2d", [[24,20,7,3],[39,20,7,3],[28,28,14,2]]);
      blocks(ctx, "#c3a077", [[28,21,3,2],[39,21,3,2],[44,27,5,2]]);
      blocks(ctx, "#dac7a6", [[46,29,12,2]]);
      blocks(ctx, "#e7893e", [[58,29,2,2]]);
    });
  }

  function survivor() {
    return pixelPicture("survivor", 51, 57, ctx => {
      shape(ctx, "#342632", [[18,4],[30,2],[37,7],[39,23],[36,31],[15,31],[14,14]]);
      shape(ctx, "#9d7264", [[20,11],[32,9],[36,13],[36,22],[30,26],[22,23],[19,19]]);
      blocks(ctx, "#c5987d", [[24,13,9,4],[24,17,11,4],[27,21,6,3]]);
      blocks(ctx, "#543943", [[23,16,3,2],[31,16,3,2],[27,21,5,1]]);
      shape(ctx, "#584053", [[20,24],[24,24],[30,29],[35,24],[40,28],[41,41],[32,48],[17,43],[15,30]]);
      shape(ctx, "#70546b", [[17,29],[23,26],[29,30],[35,26],[38,31],[31,41],[21,40]]);
      shape(ctx, "#3b3c58", [[18,40],[33,40],[42,44],[48,53],[42,56],[32,49],[25,53],[12,56],[9,51]]);
      shape(ctx, "#51566f", [[19,41],[31,42],[39,45],[44,52],[41,53],[32,47],[24,50],[15,52]]);
      blocks(ctx, "#b78770", [[20,36,6,5],[34,36,5,5],[24,38,5,3],[30,39,5,3]]);
      blocks(ctx, "#262530", [[8,51,9,5],[42,53,8,4]]);
    });
  }

  function crawlerSprite(frame) {
    return pixelPicture("crawler-" + frame, 69, 37, ctx => {
      const offset = frame ? 4 : 0;
      shape(ctx, "#292727", [[3,26],[14,21],[25,18],[32,13],[51,14],[63,23],[66,28],[53,29],[40,25],[27,30],[13,30]]);
      shape(ctx, "#4e493e", [[9,25],[24,21],[33,13],[49,13],[56,20],[46,22],[35,21],[25,26]]);
      shape(ctx, "#2c2426", [[51,15],[52,8],[57,4],[65,5],[69,10],[67,20],[60,24],[54,21]]);
      shape(ctx, "#6c6052", [[53,14],[54,8],[59,5],[65,7],[67,11],[64,16],[61,18],[56,18]]);
      blocks(ctx, "#bd9564", [[58,12,3,2],[64,12,2,2]]);
      shape(ctx, "#776053", [[42,19],[51,18],[56,22],[54 + offset,28],[66 + offset,28],[68,33],[50,33],[44,27]]);
      shape(ctx, "#373336", [[17,22],[19,26],[11 + offset,28],[7 + offset,32],[0,32],[3,28]]);
      blocks(ctx, "#9c5145", [[38,19,3,4],[42,20,3,3],[32,23,4,2],[49,29,3,2]]);
    });
  }

  function videoCamera() {
    return pixelPicture("video", 57, 78, ctx => {
      shape(ctx, "#212529", [[26,29],[31,29],[38,36],[50,73],[46,77],[36,48],[31,77],[27,77],[29,44],[11,77],[7,74],[23,37]]);
      shape(ctx, "#6f666b", [[27,38],[30,39],[12,72],[10,73]]);
      shape(ctx, "#514a51", [[33,39],[36,42],[48,73],[45,73]]);
      blocks(ctx, "#272728", [[22,24,16,13],[27,18,7,25],[12,7,37,22],[8,11,10,14],[2,13,9,11],[37,4,9,5]]);
      blocks(ctx, "#4e5053", [[15,8,28,5],[15,14,24,10],[44,12,6,12],[4,15,7,6]]);
      blocks(ctx, "#849496", [[4,15,3,6],[15,9,27,2]]);
      blocks(ctx, "#a85348", [[40,14,4,3]]);
      blocks(ctx, "#f08c62", [[41,14,2,1]]);
    });
  }

  function splashImage() {
    return pixelPicture("splash", 17, 15, ctx => {
      blocks(ctx, "#612532", [[4,2,8,10],[2,6,13,6],[12,8,4,2],[5,1,3,3],[8,12,4,3],[1,8,2,3]]);
      blocks(ctx, "#9a4549", [[5,4,7,4],[4,8,5,3],[10,7,4,2]]);
    });
  }

  function addSpr(out, image, x, y, z, width, height, options) {
    out.push({ image, x, y, z, width, height, ...options });
  }

  function aimAt(x, y, z, height = .25, width = height) {
    return { x, y, z, height, width };
  }

  function actor(out, art, id, x, y, z, height = 1.75, width = 1.04, options) {
    const pose = art.actor?.(id, 0);
    const image = pose?.image ?? art.sprite(id);
    addSpr(out, image, x, y, z, width, height, options);
  }

  function sign(out, number, x, y, z, facingEast = false) {
    addSpr(out, floorPlaque(number), x, y, z, .64, .69,
      { sideX: facingEast ? 0 : -1, sideZ: facingEast ? -1 : 0, shade: .98 });
  }

  function splatter(out, age, originX, originY, originZ) {
    if (age > .45) return;
    for (let i = 0; i < 19; i++) {
      const angle = i * 2.4;
      const speed = .65 + i % 6 * .59;
      const size = .05 + i % 5 * .023;
      const dispersion = .07 + age * speed;
      addSpr(out, splashImage(), originX + Math.cos(angle) * dispersion,
        Math.max(originY - .86, originY + Math.sin(angle) * dispersion - age ** 2 * 4),
        originZ + (i % 4 - 1.5) * dispersion * .67, size, size, { tiltX: speed * age });
    }
  }

  function debris(out, age, x, y, z, source) {
    if (age > .67) return;
    for (let i = 0; i < 17; i++) {
      const speed = .7 + i % 5 * .38;
      box(out, x + Math.sin(i * 2.4) * age * speed, Math.max(F6 + .035, y - age * speed - age ** 2 * 2.5),
        z + Math.cos(i * 2.4) * age * speed, .04 + i % 3 * .04, .05, .07,
        i % 3 ? source : "metal", .67, { yaw: age * (i % 5) });
    }
  }

  function fallen(out, art, id, x, y, z, age, height = 1.75, width = 1.04) {
    const fall = ease(age / .29);
    actor(out, art, id, x + .30 * fall, y + .012, z + .055 * fall, lerp(height, .52, fall), lerp(width, 1.2, fall),
      { tiltX: fall * .85, shade: 1 - fall * .27 });
  }

  function route(p, stops, zone, motion = 0) {
    const i = Math.max(1, stops.findIndex(row => row[0] >= p));
    const a = stops[i - 1], b = stops[i];
    const t = ease((p - a[0]) / (b[0] - a[0]));
    let delta = b[4] - a[4];
    if (delta > PI) delta -= 2 * PI;
    if (delta < -PI) delta += 2 * PI;
    return {
      x: lerp(a[1], b[1], t), y: lerp(a[2], b[2], t), z: lerp(a[3], b[3], t),
      yaw: a[4] + delta * t, pitch: lerp(a[5], b[5], t), zone, motion, dusk: 0,
    };
  }

  function eye(stop, x, floorY, z, yaw, pitch = 0) {
    return [stop, x, floorY + EYE, z, yaw, pitch];
  }

  function scene(s, map, art) {
    const p = clamp(s.progress);
    const hit = s.hits > 0;
    const age = Math.max(0, s.actionAge ?? Infinity);
    const t = s.time ?? 0;
    const boxes = [], fixed = [], subjects = [];
    let camera, aim, label;
    const include = (...names) => names.forEach(name => fixed.push(...areas[name]));
    const move = (zone, stops, motion = 0) => {
      camera = route(p, stops, zone, motion);
    };

    switch (s.id) {
      case "thirdDoor": {
        include("corridor", "landing3", "flight4");
        sign(subjects, 3, 91.87, F3 + 1.40, 2.12);
        const swing = hit ? ease(age / .28) : 0;
        doorZ(boxes, 90.57, F3, 4.685, 1.36, "taxi", .97, -1.37 * swing);
        move("stair", [eye(0,93.90,F3,6.33,WEST), eye(.31,91.74,F3,5.92,WEST),
          eye(.47,91.26,F3,5.83,NORTH,-.14), eye(1,91.26,F3,5.83,NORTH,-.14)], .48);
        aim = aimAt(91.80, F3 + .94, 4.78, .24, .24);
        label = "Этаж 3 · жёлтая дверь";
        break;
      }
      case "stairsFour":
        include("corridor", "landing3", "flight4", "landing4", "flight5");
        doorZ(boxes, 90.57, F3, 4.685, 1.36, "taxi", .97, -1.37);
        sign(subjects, 3, 91.87, F3 + 1.40, 2.12);
        sign(subjects, 4, 90.47, F4 + 1.22, -3.69);
        move("stair", [eye(0,91.26,F3,5.83,NORTH,-.14), eye(.24,SX,F3,3.8,NORTH,.08),
          eye(.40,SX,F3 + .18,2.88,NORTH,.15), eye(.68,SX,F3 + 1.48,1.00,NORTH,.17),
          eye(.87,SX,F4,-1.02,NORTH,.02), eye(1,SX,F4,-1.19,NORTH,0)], .76);
        label = p < .87 ? "С 3-го на 4-й этаж" : "Этаж 4";
        break;
      case "smoker": {
        include("flight4", "landing4", "flight5");
        sign(subjects, 4, 90.47, F4 + 1.22, -3.69);
        const x = lerp(91.57, 91.28, ease(p / .61));
        const z = lerp(-3.43, -3.02, ease(p / .61));
        if (hit) {
          fallen(subjects, art, "mutant", x, F4, z, age);
          splatter(subjects, age, x, F4 + 1.21, z);
        } else {
          addSpr(subjects, smokerSprite(art), x, F4, z, 1.20, 1.77, { shade: 1.06 });
          for (let i = 0; i < 3; i++) {
            const drift = (t * 1.6 + i / 3) % 1;
            const size = .08 + drift * .13;
            addSpr(subjects, smoke(), x - .38 - drift * .08, F4 + 1.05 + drift * .39, z + .016,
              size, size, { shade: 1.20 - .45 * drift });
          }
        }
        move("stair", [eye(0,SX,F4,-1.19,NORTH), eye(.55,SX,F4,-1.52,NORTH,-.17),
          eye(1,SX,F4,-1.52,NORTH,-.17)], .23);
        aim = aimAt(x, F4 + .95, z, .38, .34);
        label = "Этаж 4 · демон с сигаретой";
        break;
      }
      case "stairsSix":
        include("landing4", "flight5", "landing5", "flight6", "landing6", "barricade", "hall");
        actor(subjects, art, "mutant", 91.59, F4 + .014, -2.97, .43, 1.20, { tiltX: .85, shade: .63 });
        sign(subjects, 4, 90.47, F4 + 1.22, -3.69);
        sign(subjects, 5, 90.54, F5 + 1.24, -9.98);
        sign(subjects, 6, 90.57, F6 + 1.43, -17.82);
        addSpr(subjects, hazard(), 91.76, F6 + .25, -17.10, .32, .30, { sideX: -1, sideZ: 0 });
        box(boxes, 92.41, F6, -16.36, .088, 2.14, 1.42, "metal", .87);
        move("stair", [eye(0,SX,F4,-1.52,NORTH,-.17), eye(.14,90.88,F4,-4.32,NORTH,.14),
          eye(.44,SX,F5,-8.60,NORTH,.035), eye(.56,90.96,F5,-9.13,NORTH,.04),
          eye(.64,91.08,F5,-10.10,NORTH,.12), eye(.90,SX,F6,-14.88,NORTH,.04),
          eye(1,SX,F6,-15.34,NORTH,-.09)], .76);
        label = p < .44 ? "С 4-го на 5-й этаж"
          : p < .64 ? "Этаж 5" : p < .90 ? "С 5-го на 6-й этаж" : "Этаж 6 · проход завален";
        break;
      case "sixDoor": {
        include("flight6", "landing6", "barricade", "hall");
        sign(subjects, 6, 90.57, F6 + 1.43, -17.82);
        ceiling(boxes, 97.11, F6 + 2.60, -16.60, 1.93, 1.67);
        const fall = hit ? ease(age / .28) : 0;
        if (fall < .91) {
          box(boxes, 92.43 + 1.45 * fall, F6 + .09 * Math.sin(fall * PI), -16.35,
            .086, 2.12, 1.40, "metal", .86, { yaw: .84 * fall, tiltX: .52 * fall });
          box(boxes, 92.38 + 1.45 * fall, F6 + 1.07, -15.16, .073, .06, .11, "box", 1.05);
        } else {
          box(boxes, 92.87, F6 + .015, -16.46, 1.71, .13, 1.18, "metal", .70, { yaw: .18 });
        }
        if (hit) debris(boxes, age, 92.74, F6 + 1.24, -15.63, "metal");
        move("stair", [eye(0,SX,F6,-15.34,NORTH,-.09), eye(.36,90.87,F6,-15.65,EAST,-.14),
          eye(.80,90.87,F6,-15.65,EAST,-.14), eye(1,91.87,F6,-15.65,EAST,-.08)], .35);
        aim = aimAt(92.33, F6 + 1.12, -15.64, .35, .45);
        label = "Этаж 6 · дверь сбоку";
        break;
      }
      case "shaft": {
        include("landing6", "hall", "flight7");
        ceiling(boxes, 97.11, F6 + 2.60, -16.60, 1.93, 1.67);
        box(boxes, 92.87, F6 + .015, -16.46, 1.71, .13, 1.18, "metal", .70, { yaw: .18 });
        const jump = ease((p - .23) / .37);
        const lift = .47 * Math.sin(jump * PI);
        const z = lerp(-18.91, -16.30, jump), x = lerp(94.90,94.72,jump);
        if (hit) {
          fallen(subjects, art, "mutant", x, F6, z, age, 1.66, 1.13);
          splatter(subjects, age, x, F6 + 1.02, z);
        } else if (p > .22) {
          actor(subjects, art, "mutant", x, F6 + lift - .19 * (1 - jump), z, 1.67, 1.14, { shade: .85 + jump * .17 });
        }
        move("stair", [eye(0,91.87,F6,-15.65,EAST,-.08), eye(.29,93.78,F6,-15.53,1.84,.01),
          eye(.57,94.67,F6,-14.85,NORTH,-.23), eye(1,94.67,F6,-14.85,NORTH,-.23)], .46);
        aim = aimAt(x, F6 + .91 + lift, z, .35, .38);
        label = "Открытая шахта слева";
        break;
      }
      case "ceilingFight": {
        include("hall", "flight7");
        const drop = ease((p - .16) / .27);
        if (p < .19) ceiling(boxes, 97.11, F6 + 2.60, -16.60, 1.93, 1.67);
        if (p >= .16) {
          const fallTime = (p - .16) * 1.31;
          debris(boxes, fallTime, 98.05, F6 + 2.60, -15.60, "concrete");
          if (fallTime < .45) {
            for (const [x, z, width, direction] of [[97.33,-16.25,.42,-1],[97.65,-15.60,.32,1],[98.18,-15.14,.36,1]]) {
              box(boxes, x - fallTime * 1.3, F6 + 2.56 - fallTime * 1.9 - fallTime ** 2 * 4.2,
                z + direction * fallTime * .68, width, .095, .32,
                "plaster", .73, { tiltX: direction * fallTime * 3.8, yaw: fallTime * 2.6 });
            }
          }
        }
        const rush = ease((p - .29) / .33);
        const x = lerp(98.13, 96.72, rush), jump = (1 - drop) * 2.3;
        const plagueZ = lerp(-16.09, -16.51, rush), guardZ = lerp(-15.53, -15.39, rush);
        if (p > .15) {
          if (hit) {
            fallen(subjects, art, "plague", x + .14, F6, plagueZ, age, 1.73, 1.02);
            const collapse = ease(age / .23);
            if (collapse < .92) {
              actor(subjects, art, "guard", x - .14, F6, guardZ, lerp(1.86,.52,collapse), 1.12,
                { tiltX: collapse * .66, shade: 1.12 });
            } else {
              addSpr(subjects, crawlerSprite(0), x - .14, F6 + .018, guardZ, 1.23, .55, { shade: 1.10 });
            }
            splatter(subjects, age, x, F6 + 1.20, plagueZ);
            splatter(subjects, age, x - .14, F6 + 1.15, guardZ);
          } else {
            actor(subjects, art, "plague", x + .14, F6 + jump, plagueZ, 1.74, 1.04, { shade: 1.10 });
            actor(subjects, art, "guard", x - .14, F6 + jump * 1.07, guardZ, 1.86, 1.22, { shade: 1.16 });
            box(boxes, x - .22, F6 + jump + 1.13, guardZ - .42, .09, .37, .09, "metal", .88);
            box(boxes, x - .24, F6 + jump + 1.46, guardZ - .44, .15, .11, .13, "lamp", .89);
          }
        }
        actor(subjects, art, "mutant", 94.93, F6 + .015, -16.22, .46, 1.16, { tiltX: .87, shade: .72 });
        move("stair", [eye(0,94.67,F6,-14.85,NORTH,-.23), eye(.19,94.72,F6,-15.72,1.61,.55),
          eye(.35,94.84,F6,-15.97,EAST,.36), eye(.61,94.96,F6,-15.99,EAST,-.20),
          eye(1,94.96,F6,-15.99,EAST,-.20)], .36);
        aim = aimAt(x, F6 + .96, -15.99, .42, .50);
        label = "Провал в потолке · двое";
        break;
      }
      case "crawler": {
        include("hall", "flight7");
        actor(subjects, art, "plague", 97.17, F6 + .02, -16.46, .50, 1.17, { tiltX: .86, shade: .70 });
        const crawl = ease(p / .58);
        const x = lerp(96.58, 96.11, crawl), z = lerp(-15.39, -15.68, crawl);
        const pose = hit ? 0 : Math.floor(t * 11) % 2;
        addSpr(subjects, crawlerSprite(pose), x, F6 + .017, z, 1.23, hit ? .40 : .56, { shade: hit ? .76 : 1.10 });
        if (hit) splatter(subjects, age, x, F6 + .26, z);
        move("stair", [eye(0,94.96,F6,-15.99,EAST,-.20), eye(.57,94.66,F6,-15.78,1.51,-.66),
          eye(1,94.66,F6,-15.78,1.51,-.66)], .22);
        aim = aimAt(x, F6 + .18, z, .29, .47);
        label = "Один ещё ползёт";
        break;
      }
      case "stairsSeven":
        include("hall", "flight7", "landing7", "bedroom");
        if (s.damageAge < 2.5) {
          addSpr(subjects, crawlerSprite(Math.floor(t * 11) % 2), 96.08, F6 + .017, -15.72, 1.23, .56, { shade: 1.05 });
        } else {
          addSpr(subjects, crawlerSprite(0), 96.12, F6 + .017, -15.66, 1.23, .40, { shade: .71 });
        }
        sign(subjects, 7, 108.18, F7 + 1.23, -15.84, true);
        doorZ(boxes, 106.02, F7, -14.36, 1.52, "apartmentDoor", .97, 1.33 * ease((p - .71) / .29));
        move("stair", [eye(0,94.66,F6,-15.78,1.51,-.66), eye(.24,99.71,F6,-15.79,EAST,.15),
          eye(.63,105.30,F7,-15.81,EAST,.08), eye(.84,106.81,F7,-15.90,EAST,.02),
          eye(1,106.79,F7,-15.47,0,-.045)], .76);
        label = p < .63 ? "С 6-го на 7-й этаж" : "Этаж 7 · квартира справа";
        break;
      case "bedroom":
      case "checkWoman": {
        include("landing7", "bedroom", "kitchen");
        doorZ(boxes, 106.02, F7, -14.36, 1.52, "apartmentDoor", .97, 1.33);
        addSpr(subjects, videoCamera(), 108.78, F7, -10.18, 1.13, 1.53, { shade: 1.06 });
        const checking = s.id === "checkWoman";
        const womanSettle = checking ? .06 * ease(p / .53) : 0;
        addSpr(subjects, survivor(), 106.36, F7 + .66 + womanSettle, -10.12, .95, .97, { shade: 1.14 });
        if (hit || checking) {
          fallen(subjects, art, "mutant", 107.27, F7, -10.96, checking ? Infinity : age, 1.84, 1.15);
          if (!checking) splatter(subjects, age, 107.28, F7 + 1.24, -10.94);
        } else {
          actor(subjects, art, "mutant", 107.28, F7, -10.96, 1.88, 1.21, { shade: 1.09 });
        }
        if (checking) {
          move("apartment", [eye(0,106.76,F7,-12.58,.26,-.13), eye(.54,106.28,F7,-11.66,.047,-.22),
            eye(1,106.28,F7,-11.66,.047,-.22)], .24);
          aim = aimAt(106.36, F7 + 1.04, -10.12, .38, .31);
          label = hit || p > .58 ? "Она в порядке" : "Проверить, всё ли с ней в порядке";
        } else {
          move("apartment", [eye(0,106.79,F7,-15.47,0,-.045), eye(.55,106.76,F7,-12.58,.26,-.13),
            eye(1,106.76,F7,-12.58,.26,-.13)], .65);
          aim = aimAt(107.27, F7 + .99, -10.96, .53, .41);
          label = "Комната · камера на штативе";
        }
        break;
      }
      case "kitchen":
        include("bedroom", "kitchen", "landing8");
        addSpr(subjects, survivor(), 106.36, F7 + .72, -10.12, .95, .97, { shade: 1.14 });
        addSpr(subjects, videoCamera(), 108.78, F7, -10.18, 1.13, 1.53, { shade: 1.06 });
        actor(subjects, art, "mutant", 107.57, F7 + .018, -10.91, .48, 1.2, { tiltX: .85, shade: .73 });
        move("apartment", [eye(0,106.28,F7,-11.66,.047,-.22), eye(.23,108.65,F7,-11.84,EAST,-.045),
          eye(.56,111.94,F7,-12.37,1.15,-.17), eye(.82,114.50,F7,-11.67,1.47,.02),
          eye(1,115.91,F7,-11.35,EAST,.13)], .88);
        aim = aimAt(117.31, F7 + 1.38, -11.36, .32, .42);
        label = "Кухня · лестница наверх";
        break;
      case "ladder":
        include("kitchen", "landing8");
        sign(subjects, 8, 116.35, F8 + 1.23, -14.305);
        move("apartment", [eye(0,115.91,F7,-11.35,EAST,.13), eye(.23,116.91,F7,-11.34,EAST,.48),
          eye(.69,117.04,F8 - .57,-11.34,EAST,.26), eye(1,117.24,F8,-11.34,EAST,.01)], .72);
        label = "Подъём на 8-й этаж";
        break;
      case "koba":
        include("kitchen", "landing8");
        sign(subjects, 8, 116.35, F8 + 1.23, -14.305);
        actor(subjects, art, "koba", 117.10, F8 + .013, -13.93, 1.81, 1.01, { shade: 1.12 });
        move("stair", [eye(0,117.24,F8,-11.34,EAST,.01), eye(.55,117.11,F8,-11.78,NORTH,-.12),
          eye(1,117.11,F8,-11.93,NORTH,-.16)], .32);
        aim = aimAt(117.10, F8 + 1.00, -13.93, .40, .31);
        label = "Этаж 8 · Коба";
        break;
      default:
        return null;
    }
    const room = apartmentPhases.has(s.id);
    const yaw = (room ? -1 : 1) * (PI - camera.yaw);
    camera = worldPoint({ ...camera, yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)) }, room);
    const roomDoor = s.id === "stairsSeven";
    return {
      camera,
      boxes: fixed.concat(boxes.map(item => worldBox(item, room || roomDoor))),
      subjects: subjects.map(subject => worldSprite(subject, room)),
      aim: aim && worldPoint(aim, room),
      label,
    };
  }

  globalThis.ChumaPerfectUpper = { scene };
})();
