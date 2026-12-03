(function (root, factory) {
  const map = factory();
  if (typeof module === 'object' && module.exports) module.exports = map;
  else root.ChumaMap = map;
})(globalThis, function () {
  'use strict';

  const faces = [];
  const boxes = [];
  const signs = [];
  const waypoints = [];
  const targets = [];
  const pi = Math.PI;

  function face(points, material, shade = 1) {
    faces.push({ points, material, shade });
  }

  function box(x, y, z, w, h, d, material, shade = 1) {
    boxes.push({ x, y, z, w, h, d, material, shade });
  }

  function floor(x1, x2, z1, z2, y, material, shade = 1) {
    face([[x1, y, z1], [x1, y, z2], [x2, y, z2], [x2, y, z1]], material, shade);
  }

  function ceiling(x1, x2, z1, z2, y, material, shade = 1) {
    face([[x1, y, z1], [x2, y, z1], [x2, y, z2], [x1, y, z2]], material, shade);
  }

  function wall(axis, at, start, end, y, top, material = 'plaster', openings = [], shade = 1) {
    function panel(first, last, bottom, high, finish = material, tint = shade) {
      if (first >= last || bottom >= high) return;
      const point = axis === 'z' ? (u, v) => [u, v, at] : (u, v) => [at, v, u];
      face([point(first, bottom), point(last, bottom), point(last, high), point(first, high)], finish, tint);
    }

    function intact(first, last) {
      if (material === 'hallPlaster') {
        panel(first, last, y, 1.32, 'hallPaint', shade);
        panel(first, last, Math.max(y, 1.32), top);
      } else if (material === 'plaster') {
        panel(first, last, y, y + 0.1, 'wood', 0.63 * shade);
        panel(first, last, y + 0.1, y + 1.03, 'paint', 0.92 * shade);
        panel(first, last, y + 1.03, y + 1.09, 'paint', 0.65 * shade);
        panel(first, last, y + 1.09, top);
      } else {
        panel(first, last, y, top);
      }
    }

    let cursor = start;
    for (const [left, right, head = 2.25, sill = 0] of openings) {
      intact(cursor, left);
      if (material === 'hallPlaster' && sill) {
        panel(left, right, y, Math.min(1.32, y + sill), 'hallPaint');
        panel(left, right, 1.32, y + sill);
      } else {
        panel(left, right, y, y + sill);
      }
      panel(left, right, y + head, top);
      cursor = right;
    }
    intact(cursor, end);
  }

  function sign(text, x, y, z, width, height, yaw, style) {
    signs.push({ text, x, y, z, width, height, yaw, style });
  }

  function frame(axis, at, start, end, y, height, material = 'wood') {
    const trim = 0.07;
    const depth = 0.12;
    if (axis === 'z') {
      box(start - trim, y, at - depth / 2, trim, height, depth, material);
      box(end, y, at - depth / 2, trim, height, depth, material);
      box(start - trim, y + height, at - depth / 2, end - start + trim * 2, trim, depth, material);
    } else {
      box(at - depth / 2, y, start - trim, depth, height, trim, material);
      box(at - depth / 2, y, end, depth, height, trim, material);
      box(at - depth / 2, y + height, start - trim, depth, trim, end - start + trim * 2, material);
    }
  }

  function stairs(axis, start, end, across, breadth, yStart, yEnd, count, material) {
    const step = (end - start) / count;
    const riser = (yEnd - yStart) / count;
    for (let index = 0; index < count; index += 1) {
      const along = start + step * index;
      const height = yStart + riser * (index + (riser < 0 ? 0 : 1));
      const shade = 0.88 + 0.045 * (index % 3);
      if (axis === 'z') {
        box(across, height - Math.abs(riser), along, breadth, Math.abs(riser), step, material, shade);
      } else {
        box(along, height - Math.abs(riser), across, step, Math.abs(riser), breadth, material, shade);
      }
    }
  }

  function fixture(x, y, z, width, depth = 0.24) {
    box(x - 0.035, y, z - 0.035, width + 0.07, 0.095, depth + 0.07, 'metal', 0.57);
    box(x, y - 0.045, z, width, 0.06, depth, 'lamp');
  }

  function hallFixture(x, y, z, width, depth) {
    box(x - .055, y, z - .048, width + .11, .070, depth + .096, 'metal', .54);
    box(x, y - .012, z, width, .039, depth, 'lamp', .68);
    for (let strip = 0; strip < 3; strip++) {
      box(x + .044, y - .025, z + .039 + strip * depth / 3, width - .088, .022, depth / 3 - .045,
        'diffuser', strip === 1 ? 1.04 : .96);
    }
  }

  function crate(x, y, z, w, h, d, shade = 1) {
    box(x, y, z, w, h, d, 'box', shade);
    box(x + w * 0.42, y + h, z + 0.015, w * 0.13, 0.013, d - 0.03, 'wood', 1.15);
  }

  function table(x, y, z, w, h, d, finish) {
    for (const legX of [x + 0.1, x + w - 0.23]) {
      for (const legZ of [z + 0.1, z + d - 0.23]) {
        box(legX, y, legZ, 0.13, h - 0.11, 0.13, 'wood', 0.62);
      }
    }
    box(x, y + h - 0.12, z, w, 0.12, d, finish);
  }

  function door(x, y, z, w, h, d, material = 'metal') {
    return { x, y, z, w, h, d, material, slide: 'up' };
  }

  function subject(x, y, z, width, height, leaf) {
    const target = { x, y, z, width, height };
    if (leaf) target.door = leaf;
    return target;
  }

  function cue(x, y, z, zone, target, via = [], aim) {
    const [lookX, lookY, lookZ] = aim || [target.x, target.y + target.height / 2, target.z];
    const range = Math.hypot(lookX - x, lookZ - z);
    const yaw = Math.atan2(lookX - x, lookZ - z);
    const pitch = Math.atan2(lookY - y - 1.55, range);
    const point = { x, y, z, yaw, pitch, zone };
    if (via.length) point.via = via.map(([a, b, c]) => ({ x: a, y: b, z: c, zone }));
    waypoints.push(point);
    targets.push(target);
  }

  const hallWest = -3.30, hallEast = 2.76, hallTop = 2.93;
  const officeEast = 6.93, officeBack = 4.12;
  // Keep the courtyard surface outside the lowered entrance and office floors.
  floor(-25, 74, -17, -1, -.035, 'road', .72);
  floor(-25, hallWest, -1, officeBack, -.035, 'road', .72);
  floor(officeEast, 74, -1, officeBack, -.035, 'road', .72);
  floor(-25, 74, officeBack, 91, -.035, 'road', .72);
  floor(-27, 24, -10.62, -5.34, -.022, 'road', .90);
  floor(-27, 24, -5.30, -1, 0, 'paving', .89);
  floor(-27, hallWest, -1, 0, 0, 'paving', .89);
  floor(officeEast, 24, -1, 0, 0, 'paving', .89);
  floor(-29, 24, -14.55, -10.64, 0, 'paving', .84);
  for (const z of [-10.65, -5.43]) {
    box(-27, -.021, z, 51, .11, .13, 'concrete', .90);
    floor(-24, 22, z + (z < -8 ? .22 : -.12), z + (z < -8 ? .27 : -.07), -.012, 'screen', .76);
  }
  for (let x = -26; x < 23; x += 3.7) {
    floor(x, x + 1.65, -8.055, -7.97, -.011, 'screen', .86);
  }
  for (let z = -10.30; z < -5.72; z += .58) {
    floor(-13.65, -11.65, z, z + .24, -.011, 'screen', .84);
  }

  for (const [left, width, tall, shade] of [[-30, 6.6, 8.7, .76], [-22.9, 6.7, 6.5, .82],
    [-15.6, 6.0, 9.0, .63], [-8.9, 7.4, 6.75, .76], [-.65, 6.2, 8.0, .70], [6.3, 6.5, 6.2, .79]]) {
    box(left, 0, -18.6, width, tall, 3.35, 'facade', shade);
    box(left - .15, tall - .15, -18.72, width + .3, .31, 3.55, 'concrete', shade * .74);
    box(left, 0, -15.24, width, .59, .08, 'brick', shade * .86);
    for (let row = .94; row + .70 < tall; row += 1.29) {
      box(left + .06, row - .17, -15.22, width - .12, .09, .11, 'concrete', shade * .78);
      for (let col = .57; col + .68 < width; col += 1.30) {
        const lit = (Math.round(row * 2.33 + col * 4.12 + left * 3.4) & 3) === 0;
        box(left + col, row, -15.21, .73, .78, .08, 'dark', .73);
        box(left + col + .075, row + .09, -15.12, .58, .60, .027, lit ? 'windowGlow' : 'glass', lit ? .93 : .71);
        box(left + col + .34, row + .08, -15.08, .045, .64, .02, 'metal', .86);
      }
    }
  }
  for (const x of [-19.5, -2.35, 7.0]) {
    box(x - .18, 0, -11.05, .37, .24, .33, 'concrete', .72);
    box(x, .12, -10.96, .086, 3.85, .09, 'metal', .70);
    box(x, 3.85, -10.96, .086, .08, .42, 'metal', .79);
    fixture(x - .11, 3.86, -10.63, .31, .17);
  }

  const billboard = { x: -8.0, y: 2.14, z: -11.39, width: 4.62, height: 2.23, base: .17 };
  for (const x of [billboard.x - 1.73, billboard.x + 1.61]) {
    box(x - .14, 0, billboard.z - .16, .43, .17, .50, 'concrete', .74);
  }
  floor(-1.6, 1.6, -1.65, -1, 0.32, 'paving', .89);
  const hallSteps = { start:1.34, end:2.29, base:-.10, top:.32, count:3 };
  const officeFloor = hallSteps.base;
  const streetWindow = { x:officeEast, near:.25, far:2.86, bottom:.92, top:2.47 };
  const windowStrike = { x:streetWindow.x, y:1.72, z:1.76 };
  const lobbyWindow = { near:1.49, far:3.14, bottom:1.04, top:2.48 };
  const pane = (x, { near, far, bottom, top }) =>
    [[x,bottom,near], [x,bottom,far], [x,top,far], [x,top,near]];
  floor(hallWest, hallEast, -1, -.56, .32, 'hallFloor', .88);
  floor(hallWest, hallEast, -.56, hallSteps.start, hallSteps.base, 'hallFloor', .91);
  box(hallWest, hallSteps.base, -.60, hallEast - hallWest, .42, .04, 'hallRiser', .89);
  for (let i = 0; i < hallSteps.count; i++) {
    const depth = (hallSteps.end - hallSteps.start) / hallSteps.count;
    const height = (hallSteps.top - hallSteps.base) / hallSteps.count;
    const y = hallSteps.base + height * (i + 1);
    const z = hallSteps.start + i * depth;
    box(hallWest, y - height, z, hallEast - hallWest, height, depth, 'hallRiser', .88);
    floor(hallWest, hallEast, z, z + depth, y+.003, 'hallFloor', .98);
    box(hallWest, y - .023, z - .018, hallEast - hallWest, .025, .049, 'hallRiser', 1.19);
  }
  floor(hallWest, hallEast, hallSteps.end, 3.2, .32, 'hallFloor', 1.04);
  box(-1.6, 0, -2.35, 3.2, 0.16, 0.7, 'paving');
  box(-1.6, 0, -1.65, 3.2, 0.32, 0.65, 'paving');
  const groundWindows = [[-4.77, -3.09], [3.23, 4.93], [6.43, 7.94]];
  wall('z', -1, -8.3, 9.2, 0.32, 3.05, 'facade',
    [groundWindows[0].concat([2.35, 1.02]), [-.87, .87, 2.27], ...groundWindows.slice(1).map(window => window.concat([2.35, 1.02]))], .91);
  wall('z', -1.013, -8.3, 9.2, .06, 1.34, 'paint', [[-.87, .87, 2.27]], .93);
  box(-8.3, 0, -1.018, 6.7, .08, .14, 'paving', .73);
  box(1.6, 0, -1.018, 7.6, .08, .14, 'paving', .73);
  for (const [left, right] of groundWindows) {
    box(left, 1.34, -.989, right - left, 1.33, .055, 'windowGlow', .87);
    box(left - .12, 1.26, -1.15, right - left + .24, .12, .29, 'paving', .78);
    box(left - .105, 1.34, -1.04, .135, 1.39, .12, 'wood', .73);
    box(right - .015, 1.34, -1.04, .12, 1.39, .12, 'wood', .73);
    box((left + right) / 2 - .043, 1.34, -1.045, .086, 1.36, .12, 'wood', .66);
    box(left, 2.65, -1.04, right - left, .085, .12, 'wood', .73);
  }
  frame('z', -1, -.87, .87, 0.32, 2.27, 'dark');
  const entranceDoor = { x: -.855, y: .32, z: -1.08, w: 1.71, h: 2.26, d: .075, material: 'entryDoor' };
  wall('z', -1, -8.3, 9.2, 3.05, 7.1, 'facade', [[-5.8, -4.25, 2.56, 1.1], [3.95, 5.85, 2.56, 1.1]], .93);
  for (const [left, right] of [[-5.8, -4.25], [3.95, 5.85]]) {
    box(left - 0.09, 4.07, -1.05, right - left + 0.18, 0.09, 0.17, 'concrete');
    box(left, 4.15, -1, right - left, 1.46, 0.06, 'windowGlow', 0.71);
    box((left + right) / 2 - 0.025, 4.15, -1.025, 0.05, 1.46, 0.09, 'wood');
  }
  box(-1.32, 2.80, -1.66, 2.65, 0.17, .81, 'paving', .79);
  fixture(-.23, 2.763, -1.42, .47, .18);
  wall('x', hallWest, -1, 6.32, hallSteps.base, hallTop, 'hallPlaster', [], .82);
  wall('x', hallEast, -1, officeBack, officeFloor, hallTop, 'hallPlaster', [
    [-.09,1.31,2.43], [lobbyWindow.near,lobbyWindow.far,lobbyWindow.top-officeFloor,lobbyWindow.bottom-officeFloor],
  ], .94);
  frame('x', hallEast, -.09, 1.31, officeFloor, 2.43);
  frame('x', hallEast, lobbyWindow.near, lobbyWindow.far, lobbyWindow.bottom, lobbyWindow.top-lobbyWindow.bottom);
  box(hallEast-.18, lobbyWindow.bottom-.069, lobbyWindow.near-.08, .38, .076, 1.81, 'wood', 1.11);
  sign('КОНСЬЕРЖКА', hallEast-.025, 2.55, .61, 1.21, .19, -pi/2, 'notice');
  box(hallEast+.035, officeFloor+.02, -.14, .045, 2.36, .10, 'wood', .80);
  box(hallEast+.068, 1.09, -.113, .043, .115, .16, 'metal', .97);

  floor(hallWest, -1.58, 3.2, 6.32, .32, 'hallFloor', .76);
  ceiling(hallWest, -1.58, 3.2, 6.32, 2.64, 'hallCeiling', .78);
  wall('z', 6.32, hallWest, -1.58, .32, 2.77, 'hallPlaster', [], .68);
  for (const z of [3.52,4.97]) {
    box(hallWest+.02, .32, z, .065, 2.07, .77, 'wood', .76);
    frame('x', hallWest+.03, z, z+.77, .32, 2.07);
    box(hallWest+.091, 1.30, z+.60, .03, .038, .13, 'metal', 1.07);
    hallFixture(-2.87, 2.59, z+.38, .74, .34);
  }

  floor(hallEast, officeEast, -.99, officeBack, officeFloor, 'hallFloor', .94);
  ceiling(hallEast, officeEast, -.99, officeBack, hallTop, 'hallCeiling', .92);
  wall('z', -.877, hallEast, officeEast, officeFloor, hallTop, 'hallPlaster', [], .83);
  wall('z', officeBack, hallEast, officeEast, officeFloor, hallTop, 'hallPlaster', [], .86);
  wall('x', officeEast, -.99, officeBack, officeFloor, hallTop, 'hallPlaster',
    [[streetWindow.near,streetWindow.far,streetWindow.top-officeFloor,streetWindow.bottom-officeFloor]], .87);
  frame('x', officeEast, streetWindow.near, streetWindow.far, streetWindow.bottom, streetWindow.top-streetWindow.bottom);
  box(officeEast-.16, streetWindow.bottom-.065, streetWindow.near-.085, .35, .080, 2.78, 'wood', 1);
  hallFixture(4.03, 2.862, 2.53, 1.48, .72);

  const deskTop = officeFloor + .94;
  table(3.13, officeFloor, 3.25, 3.23, .94, .74, 'foyerWood');
  box(3.265, deskTop, 3.472, .79, .110, .46, 'crtPlastic', .96);
  box(3.319, deskTop+.110, 3.55, .68, .505, .39, 'crtPlastic', 1.15);
  box(3.358, deskTop+.148, 3.529, .609, .425, .048, 'dark', .93);
  box(3.403, deskTop+.190, 3.522, .51, .318, .023, 'glass', .84);
  box(3.32, deskTop+.034, 3.456, .49, .027, .016, 'metal', 1.04);
  for (const x of [3.17,5.63]) {
    box(x, officeFloor+.065, 3.28, .68, .75, .68, 'foyerWood', .84);
    for (let row = 0; row < 3; row++) {
      const y = officeFloor+.085 + row * .236;
      box(x+.025, y, 3.244, .63, .21, .044, 'foyerWood', 1.15);
      box(x+.238, y+.112, 3.22, .21, .032, .043, 'metal', 1.35);
    }
  }
  box(4.45, 1.40, 4.003, 1.72, .87, .11, 'dark', .75);
  for (let row = 0; row <= 3; row++) box(4.45, 1.40 + row * .278, 3.89, 1.72, .036, .17, 'foyerWood', 1.15);
  for (let column = 0; column <= 6; column++) box(4.45 + column * .28, 1.40, 3.89, .040, .87, .17, 'foyerWood', 1.11);
  sign('ДЕКАБРЬ', 3.76, 1.82, officeBack, .49, .62, pi, 'calendar');
  box(6.23, officeFloor, 3.29, .55, 1.48, .63, 'metal', .88);
  for (let row = 0; row < 4; row++) {
    const y = officeFloor+.041 + row * .349;
    box(6.265, y, 3.266, .48, .316, .053, 'metal', 1.04);
    box(6.42, y+.183, 3.249, .18, .052, .024, 'box', 1.10);
  }
  box(3.94, officeFloor+.36, 2.74, .60, .10, .50, 'taxiVinyl', .87);
  box(3.91, officeFloor+.39, 2.70, .66, .72, .10, 'taxiVinyl', .94);
  box(4.18, officeFloor+.055, 2.95, .10, .31, .10, 'metal', .82);
  box(3.87, officeFloor+.017, 2.92, .74, .055, .13, 'metal', .78);
  const cup = [[5.785,3.635],[5.824,3.598],[5.892,3.598],[5.931,3.635],
    [5.931,3.702],[5.892,3.738],[5.824,3.738],[5.785,3.702]];
  for (let i = 0; i < cup.length; i++) {
    const [x,z] = cup[i];
    const [nextX,nextZ] = cup[(i+1)%cup.length];
    face([[x,deskTop,z],[nextX,deskTop,nextZ],[nextX,deskTop+.14,nextZ],[x,deskTop+.14,z]],
      'crtPlastic', .99 + i % 4 * .071);
  }
  face(cup.map(([x,z]) => [x,deskTop+.139,z]), 'dark', .94);
  for (const y of [deskTop+.042,deskTop+.116]) box(5.912,y,3.648,.066,.020,.027,'crtPlastic',1.18);
  box(5.965,deskTop+.060,3.648,.020,.064,.027,'crtPlastic',1.18);

  floor(officeEast, 14.4, -4.7, 9.1, .02, 'road', .70);
  wall('x', 13.91, -4.7, 9.1, .02, 9.7, 'dark', [], .67);
  for (const z of [-3.24,-1.47,.34,2.14,3.94,5.74,7.54]) {
    for (const y of [2.95,4.88,6.83]) {
      box(13.85, y, z, .08, .84, .83, 'skyline', .75);
      box(13.82, y+.12, z+.09, .04, .60, .63, 'glass', .70);
    }
  }
  ceiling(hallWest, hallEast, -1, 3.2, hallTop, 'hallCeiling', .92);
  const liftDoor = { x: 0, y: .32, z: 3.20 };
  const liftReader = { x: .764, y: 1.55, z: 3.102 };
  const stairDoor = { x: .925, y: .324, z: 3.177, w: .755, h: 2.144, d: .058, material: 'wood' };
  const stair = { x: .902, width: .856, start: 3.43, end: 6.35, base: .32, top: 3, count: 14 };
  wall('z', liftDoor.z, -1.58, hallEast, .32, hallTop, 'hallPlaster', [[-.612,.612,2.32], [.911,1.696,2.16]]);
  wall('z', liftDoor.z, hallWest, -1.58, 2.64, hallTop, 'hallPlaster', [], .78);
  frame('z', liftDoor.z, -.612, .612, .32, 2.32, 'metal');
  box(-.627, 2.64, 3.102, 1.254, .22, .13, 'liftRed', .82);
  box(-.217, 2.694, 3.085, .434, .107, .026, 'liftLamp', .95);
  frame('z', stairDoor.z + .02, .911, 1.696, .32, 2.16, 'metal');
  sign('ЛЕСТНИЦА', 1.303, 2.665, stairDoor.z, .77, .163, pi, 'notice');
  box(liftReader.x - .066, 1.34, 3.122, .132, .254, .074, 'dark', .94);
  box(liftReader.x - .060, 1.507, 3.108, .120, .050, .018, 'metal', 1.21);
  box(liftReader.x - .059, 1.381, 3.108, .118, .031, .019, 'metal', 1.26);
  floor(stair.x, stair.x + stair.width, 3.2, stair.start, stair.base, 'concrete', .88);
  hallFixture(-.61, 2.86, 2.34, 1.22, .58);
  hallFixture(-.56, 2.86, .36, 1.40, .76);
  for (const x of [-6.4, 3.6]) {
    box(x, 0, -4, 1.95, 0.38, 0.53, 'concrete', 0.64);
    box(x + 0.09, 0.38, -3.96, 1.77, 0.09, 0.46, 'wood');
  }
  box(-6.37, 0, -1.73, 1.45, 0.42, 0.56, 'box', 0.66);
  box(5.72, 0, -1.66, 0.62, 0.74, 0.58, 'metal', 0.72);

  stairs('z', stair.start, stair.end, stair.x, stair.width, stair.base, stair.top, stair.count, 'concrete');
  face([[stair.x, 2.93, 3.2], [1.76, 2.93, 3.2], [1.76, 5.75, 6.35], [stair.x, 5.75, 6.35]], 'plaster', .78);
  floor(-8.16, 1.76, 6.35, 7.7, 3, 'concrete');
  wall('x', stair.x, 3.2, 6.35, .32, 5.72, 'plaster', [], .81);
  wall('x', 1.76, 3.2, 7.72, .32, 5.72, 'plaster', [], .85);
  wall('x', -1.58, 3.2, 6.35, .32, 5.72, 'plaster', [], .84);
  wall('z', 6.35, -1.58, stair.x, .32, 5.72, 'plaster', [], .83);
  wall('z', 6.35, -8.16, -1.58, 3, 5.72, 'plaster', [], 0.83);
  wall('x', -8.16, 6.35, 21, 3, 9.9, 'plaster', [[10.5, 11.9, 4.55, 3.3], [16.4, 17.9, 6.97, 5.7]], 0.77);
  box(-8.16, 6.29, 10.5, 0.055, 1.29, 1.4, 'glass', 0.8);
  box(-8.16, 8.67, 16.4, 0.055, 1.29, 1.5, 'glass', 0.85);
  ceiling(-8.16, 1.76, 6.35, 7.75, 5.75, 'plaster', 0.78);
  fixture(-0.28, 5.69, 6.48, 0.56);
  fixture(-5.96, 5.68, 6.6, 0.57);

  // Apartment 18. The central corridor links both rooms at two ends of the pool table.
  floor(-5, 9.15, 7.7, 19.3, 3, 'wood', 0.93);
  floor(-4.95, 1.988, 9.51, 15.99, 3.005, 'tile');
  floor(4.62, 9.13, 9.51, 17.18, 3.009, 'carpet', 0.78);
  floor(-4.99, -1.2, 16.01, 19.28, 3.01, 'carpet', 0.86);
  floor(-1.19, 1.99, 16.01, 19.28, 3.01, 'concrete', 0.78);
  floor(-4.99, 9.14, 7.01, 7.7, 3, 'wood', 0.92);
  ceiling(-5, 9.15, 7, 19.3, 5.75, 'plaster', 0.94);
  wall('z', 7, -5, 9.15, 3, 5.75, 'plaster', [[-3.85, -2.35], [-1.46, 1.46, 2.7]]);
  wall('z', 7.64, -1.46, 1.46, 3, 5.75, 'plaster', [[-0.71, 0.71]]);
  for (const x of [-1.46, 1.46]) wall('x', x, 7, 7.64, 3, 5.75, 'plaster');
  wall('x', -5, 7, 19.3, 3, 5.75, 'plaster');
  wall('x', 9.15, 7, 19.3, 3, 5.75, 'plaster', [], 0.77);
  wall('z', 19.3, -5, 9.15, 3, 5.75, 'plaster', [[-3.9, -2.4, 2.54, 1.1], [6.28, 8.32, 2.56, 1.1]]);
  wall('z', 9.5, -5, 2, 3, 5.75, 'plaster', [[-0.76, 1.37]]);
  wall('x', 2, 9.5, 19.3, 3, 5.75, 'plaster', [[12.65, 14.2], [15.07, 15.97], [16.5, 17.73]]);
  wall('z', 16, -5, 2, 3, 5.75, 'plaster', [[-2.7, -1.45], [0.05, 1.4]]);
  wall('x', -1.2, 16, 19.3, 3, 5.75, 'plaster', [], 0.85);
  wall('x', 4.6, 7, 19.3, 3, 5.75, 'plaster', [[10.05, 11.48], [14.93, 16.45]], 0.91);
  wall('z', 9.5, 4.6, 9.15, 3, 5.75, 'plaster', [[7.71, 8.83]]);
  wall('z', 17.19, 4.6, 9.15, 3, 5.75, 'plaster', [], 0.85);
  for (const [axis, at, left, right, material] of [
    ['z', 7, -3.85, -2.35, 'metal'], ['z', 7.64, -0.71, 0.71, 'apartmentDoor'], ['z', 9.5, -0.76, 1.37],
    ['x', 2, 12.65, 14.2], ['x', 2, 15.07, 15.97], ['z', 16, -2.7, -1.45], ['z', 16, 0.05, 1.4],
    ['x', 4.6, 10.05, 11.48], ['x', 4.6, 14.93, 16.45], ['z', 9.5, 7.71, 8.83]
  ]) frame(axis, at, left, right, 3, 2.25, material);
  sign('ЛЕСТНИЦА', -3.08, 5.44, 7.015, 1.11, 0.21, 0, 'exit');
  sign('ПЕРЕЕЗД', -2.03, 4.94, 9.485, 1.15, 0.3, pi, 'notice');
  sign('ИЮНЬ\n30', 2.015, 4.65, 14.77, 0.38, 0.48, pi / 2, 'notice');
  sign('ИПОТЕКА\nЗАКРЫТА', -4.986, 4.95, 18.35, 0.86, 0.52, pi / 2, 'notice');
  sign('ТИХО. ИДЁТ ЗАПИСЬ', 7.03, 5.11, 17.177, 2.02, 0.27, pi, 'plaque');

  for (const [x, z, w, h, d] of [[-4.58, 7.31, 0.58, 0.58, 0.62], [-4.56, 7.37, 0.46, 0.34, 0.49],
    [-1.76, 7.37, 0.73, 0.56, 0.6], [1.01, 7.92, 0.69, 0.73, 0.65], [-1.02, 17.97, 0.66, 0.62, 0.7],
    [0.86, 18.5, 0.91, 0.43, 0.65], [8.36, 16.28, 0.51, 0.45, 0.59]]) {
    const y = x === -4.56 ? 3.58 : 3;
    crate(x, y, z, w, h, d, 0.86 + (w - 0.45) * 0.42);
  }
  floor(-3.87, -2.35, 7.31, 8.06, 3.016, 'carpet', 0.87);
  fixture(-0.31, 5.69, 8.04, 0.52);
  fixture(3.02, 5.69, 11.12, 0.68);
  fixture(3.02, 5.69, 15.99, 0.68);

  // Kitchen fittings, a shared dining table, and the bedroom dressing.
  box(-4.95, 3, 12.62, 0.56, 0.89, 2.83, 'wood', 0.78);
  box(-4.98, 3.88, 12.62, 0.66, 0.075, 2.83, 'tile', 1.06);
  wall('x', -4.988, 12.62, 15.46, 3.95, 4.58, 'tile', [], 0.9);
  for (let row = 0; row < 2; row += 1) {
    box(-4.385, 3.34, 12.7 + row * 0.81, 0.025, 0.035, 0.31, 'metal', 0.92);
  }
  box(-4.94, 3.945, 12.75, 0.41, 0.035, 0.66, 'metal');
  box(-4.83, 3.97, 13.07, 0.05, 0.19, 0.07, 'metal');
  box(-4.94, 3, 14.15, 1.04, 0.94, 0.93, 'metal', 0.77);
  box(-3.9, 3.14, 14.23, 0.027, 0.55, 0.76, 'dark');
  box(-3.855, 3.64, 14.27, 0.045, 0.04, 0.69, 'metal');
  table(-4.7, 3, 9.95, 0.88, 0.83, 2.2, 'wood');
  box(-4.97, 4.29, 10.16, 0.46, 0.09, 1.88, 'wood');
  for (const [z, shade] of [[10.28, 0.73], [10.68, 0.87], [11.08, 1.02]]) {
    box(-4.63, 4.38, z, 0.15, 0.28, 0.15, 'green', shade);
    box(-4.587, 4.66, z + 0.045, 0.064, 0.095, 0.064, 'green', shade);
  }
  box(0.99, 3, 10.05, 0.94, 1.88, 1.34, 'metal', 1.13);
  box(0.965, 4.49, 10.05, 0.032, 0.035, 1.34, 'dark');
  box(0.94, 4.05, 10.24, 0.08, 0.34, 0.045, 'metal', 0.69);
  sign('07', 0.98, 4.74, 10.93, 0.23, 0.18, -pi / 2, 'notice');
  table(-3.31, 3, 11.77, 2.1, 0.88, 2.86, 'wood');
  box(-3.1, 3.882, 11.8, 1.68, 0.014, 2.8, 'tile', 1.07);
  for (const [x, z] of [[-2.97, 11.96], [-1.77, 12.2], [-2.91, 13.45], [-1.82, 13.91]]) {
    box(x, 3.899, z, 0.31, 0.024, 0.31, 'tile', 1.22);
    box(x + 0.35, 3.88, z + 0.06, 0.084, 0.16, 0.084, 'glass', 1.01);
  }
  for (const [x, z] of [[-3.92, 12.31], [-3.92, 13.55], [-1.15, 12.3], [-1.15, 13.85]]) {
    box(x, 3.32, z, 0.43, 0.14, 0.45, 'wood', 0.8);
    box(x, 3.45, z, 0.06, 0.53, 0.45, 'wood', 0.87);
    box(x + 0.19, 3, z + 0.14, 0.08, 0.32, 0.1, 'wood', 0.72);
  }
  fixture(-2.9, 5.67, 12.17, 1.2, 0.38);
  fixture(-2.9, 5.67, 14.85, 1.2, 0.38);
  table(-3.1, 3, 18.16, 0.54, 0.65, 0.69, 'wood');
  box(-4.65, 3, 16.78, 1.55, 0.39, 2.14, 'wood', 0.61);
  box(-4.63, 3.39, 16.79, 1.51, 0.31, 2.11, 'seat', 1.2);
  box(-4.65, 3.65, 16.8, 1.56, 0.12, 1.54, 'burgundy', 0.89);
  box(-4.51, 3.69, 18.39, 0.61, 0.16, 0.43, 'tile', 1.06);
  box(-3.75, 3.69, 18.39, 0.48, 0.16, 0.43, 'tile');
  box(-4.67, 3, 18.92, 1.62, 1.13, 0.105, 'wood');
  box(-3.9, 4.1, 19.27, 1.5, 1.43, 0.055, 'glass');
  box(-4.13, 4.09, 19.11, 0.27, 1.49, 0.13, 'burgundy');
  box(-2.41, 4.09, 19.11, 0.27, 1.49, 0.13, 'burgundy', 0.9);
  table(0.05, 3, 18.6, 0.75, 0.92, 0.5, 'wood');
  box(0.06, 3.92, 18.74, 0.24, 0.115, 0.15, 'brick');
  box(0.4, 3.92, 18.77, 0.16, 0.105, 0.29, 'brick', 0.79);
  box(1.74, 3, 17.91, 0.11, 1.91, 0.97, 'wood', 0.88);
  sign('РЕМОНТ', 0.73, 5.48, 15.985, 0.86, 0.24, pi, 'notice');

  // Billiards and the record shelf are permanent landmarks of the apartment loop.
  table(6.03, 3, 11.43, 1.86, 0.91, 3.08, 'wood');
  box(6.1, 3.91, 11.5, 1.72, 0.036, 2.94, 'green', 0.92);
  for (const x of [6.03, 7.81]) box(x, 3.91, 11.43, 0.082, 0.078, 3.08, 'wood', 1.13);
  for (const z of [11.43, 14.43]) box(6.11, 3.91, z, 1.7, 0.078, 0.085, 'wood', 1.13);
  for (const x of [6.115, 7.75]) {
    for (const z of [11.51, 12.915, 14.35]) box(x - 0.035, 3.948, z, 0.12, 0.012, 0.12, 'dark');
  }
  for (const [x, z, material] of [[6.57, 11.85, 'tile'], [6.34, 11.96, 'brick'], [6.84, 13.32, 'lamp'], [7.12, 13.6, 'metal']]) {
    box(x, 3.947, z, 0.09, 0.09, 0.09, material);
  }
  fixture(6.74, 5.58, 12.23, 0.56, 0.27);
  box(7.84, 3, 17.16, 1.2, 2.34, 0.74, 'wood', 0.77);
  box(8.42, 3, 17.138, 0.034, 2.26, 0.043, 'dark', 0.83);
  for (const x of [8.36, 8.49]) box(x, 4.12, 17.095, 0.037, 0.15, 0.082, 'metal', 0.87);
  box(6.11, 3, 16.65, 1.96, 0.76, 0.48, 'wood', 0.72);
  box(6.08, 3.76, 16.61, 2.01, 0.09, 0.57, 'wood');
  box(6.06, 4.33, 16.73, 2.2, 0.076, 0.4, 'wood');
  for (const [x, shade] of [[6.28, 0.72], [6.82, 0.83], [7.9, 0.91]]) {
    box(x, 4.406, 16.86, 0.14, 0.27, 0.15, 'green', shade);
    box(x + 0.05, 4.676, 16.905, 0.044, 0.082, 0.061, 'green', shade);
  }
  box(7.23, 3.85, 16.77, 0.58, 0.14, 0.34, 'metal', 0.57);
  box(7.31, 3.997, 16.82, 0.36, 0.024, 0.29, 'dark');
  for (let n = 0; n < 7; n += 1) box(6.19 + n * 0.095, 3.07, 16.626, 0.064, 0.58, 0.14, n % 2 ? 'burgundy' : 'plaster', 0.7 + n * 0.045);
  box(8.86, 3, 10.01, 0.22, 0.78, 2.24, 'wood', 0.68);
  box(8.73, 3.38, 10.01, 0.38, 0.18, 2.24, 'seat', 0.84);

  // The western stairwell climbs past the apartment without cutting through its rooms.
  floor(-8.16, -5, 7.7, 9.24, 3, 'concrete');
  stairs('z', 9.24, 13, -8.13, 3.1, 3, 6, 16, 'concrete');
  floor(-8.16, -5, 13, 15, 6, 'concrete', 0.91);
  stairs('z', 15, 21, -8.13, 3.1, 6, 9, 17, 'concrete');
  ceiling(-8.16, -5, 7.7, 9.24, 5.75, 'plaster', 0.71);
  face([[-8.16, 5.75, 9.24], [-5, 5.75, 9.24], [-5, 8.86, 13], [-8.16, 8.86, 13]], 'plaster', 0.66);
  ceiling(-8.16, -5, 13, 15, 8.86, 'plaster', 0.62);
  face([[-8.16, 8.86, 15], [-5, 8.86, 15], [-5, 11.77, 21], [-8.16, 11.77, 21]], 'plaster', 0.65);
  wall('x', -5, 7.7, 21, 5.75, 9.79, 'plaster', [], 0.75);
  wall('x', -5, 19.3, 21, 3, 5.75, 'plaster', [], 0.79);
  wall('z', 10.62, -8.16, -5, 4.11, 7.5, 'plaster', [[-7.48, -5.72, 2.3]]);
  frame('z', 10.62, -7.48, -5.72, 4.11, 2.3, 'metal');
  sign('2 ЭТАЖ', -8.14, 4.55, 7.07, 0.68, 0.24, pi / 2, 'plaque');
  floor(-7.42, -5.79, 8.76, 9.225, 3.011, 'puddle');
  floor(-7.04, -6.16, 8.57, 8.76, 3.011, 'puddle');
  floor(-6.45, -5.66, 9.225, 9.238, 3.011, 'puddle', 0.91);
  floor(-7.59, -7.32, 8.65, 8.75, 3.011, 'puddle', 0.91);
  box(-7.92, 3, 8.5, 0.11, 2.8, 0.11, 'metal', 0.75);
  box(-7.96, 3.45, 8.53, 0.31, 0.1, 0.1, 'metal', 0.82);
  for (const [z, y] of [[9.45, 3.16], [10.2, 3.77], [11.1, 4.48], [12.06, 5.25],
    [15.27, 6.14], [16.51, 6.76], [17.75, 7.39], [18.99, 8.01], [20.23, 8.62]]) {
    box(-7.96, y, z, 0.045, 0.89, 0.045, 'metal', 0.7);
    box(-7.99, y + 0.84, z, 0.11, 0.075, 0.61, 'wood', 0.69);
  }
  fixture(-6.9, 7.18, 11.15, 0.6);
  box(-7.95, 6, 13.86, 0.4, 0.27, 0.44, 'brick', 0.94);
  box(-5.4, 6, 14.06, 0.27, 0.13, 0.34, 'brick', 0.76);
  box(-7.96, 7.12, 17.12, 0.39, 0.15, 0.35, 'brick', 0.86);
  box(-5.43, 8.06, 19.02, 0.39, 0.14, 0.27, 'brick', 0.82);

  // Roof deck, its ventilator entry and an original industrial skyline.
  floor(-8.16, 9.21, 21, 32.2, 9, 'roof', 0.85);
  box(-8.19, 8.72, 21, 17.43, 0.24, 11.24, 'concrete', 0.68);
  wall('z', 21, -8.16, 9.21, 9, 11.76, 'brick', [[-7.73, -5.37, 2.33]], 0.78);
  frame('z', 21, -7.73, -5.37, 9, 2.33, 'metal');
  box(-8.15, 9, 21.01, 0.29, 0.68, 11.19, 'concrete');
  box(8.92, 9, 21.01, 0.29, 0.66, 11.19, 'concrete');
  box(-8.15, 9, 31.91, 9.81, 0.54, 0.29, 'concrete');
  box(5.89, 9, 31.91, 3.32, 0.54, 0.29, 'concrete');
  for (const x of [-7.97, -6.1, -4.25, -2.4, -0.55, 1.3, 6.09, 7.45, 9.04]) {
    box(x, 9.53, 32.02, 0.065, 1.53, 0.071, 'metal', 0.82);
  }
  wall('z', 32.063, -7.97, 1.36, 9.56, 11, 'grate', [], 0.77);
  wall('z', 32.063, 1.36, 1.83, 9.56, 11, 'grate', [], 0.77);
  wall('z', 32.063, 6.09, 9.08, 9.56, 11, 'grate', [], 0.77);
  for (const [x, w, shade] of [[-7.45, 2.21, 0.91], [-5.24, 2.21, 0.97], [-3.03, 2.21, 0.88],
    [-0.82, 2.21, 0.95], [1.39, 2.21, 0.87], [3.6, 1.56, 0.91]]) {
    floor(x, x + w - 0.009, 23.33, 29.07, 9.026, 'wood', shade);
  }
  box(-4.52, 9, 22.02, 1.93, 1.18, 1.11, 'metal', 0.65);
  box(-4.46, 9.28, 23.13, 1.81, 0.69, 0.04, 'grate');
  box(-1.04, 9, 30.38, 1.34, 0.73, 0.84, 'metal', 0.77);
  box(-0.88, 9.69, 30.49, 1.03, 0.072, 0.59, 'grate');
  box(3.21, 9, 27.3, 2.35, 1.3, 1.7, 'metal', 0.88);
  face([[3.21, 10.3, 27.3], [5.56, 10.3, 27.3], [5.56, 11.38, 29], [3.21, 11.38, 29]], 'metal', 1.15);
  face([[3.21, 10.3, 27.3], [3.21, 11.38, 29], [3.21, 10.3, 29], [3.21, 10.3, 27.75]], 'metal', 0.67);
  box(3.45, 9.28, 27.273, 1, 0.57, 0.033, 'dark', 0.74);
  for (const y of [9.33, 9.45, 9.57, 9.69, 9.79]) box(3.5, y, 27.24, 0.9, 0.047, 0.078, 'metal', 0.73);
  box(4.39, 10.95, 28.22, 0.79, 0.18, 0.52, 'box', 0.91);
  crate(-6.3, 9, 30.68, 0.65, 0.47, 0.67, 0.8);
  sign('ВЫТЯЖКА 04', 2.64, 11.21, 28.981, 1.38, 0.22, pi, 'plaque');
  wall('z', 29, 1.64, 5.7, 9, 11.78, 'metal', [[1.87, 3.37, 2.26]], 0.87);
  wall('x', 1.64, 29, 35.2, 9, 11.78, 'metal', [], 0.72);
  wall('x', 5.7, 29, 35.2, 9, 11.78, 'metal', [[32.2, 35.2, 2.73]], 0.78);
  wall('z', 35.2, 1.64, 5.7, 9, 11.78, 'metal', [], 0.72);
  frame('z', 29, 1.87, 3.37, 9, 2.26, 'metal');
  floor(1.64, 5.7, 29, 35.2, 9.012, 'metal', 0.79);
  ceiling(1.64, 5.7, 29, 35.2, 11.78, 'metal', 0.69);
  fixture(2.27, 11.7, 31.02, 0.64);
  fixture(4.03, 11.7, 33.24, 0.6);
  for (const x of [3.38, 3.88, 4.38, 4.88]) box(x, 9.014, 34.89, 0.027, 2.45, 0.11, 'metal', 0.95);

  function chute(start, end, across, yStart, yEnd) {
    const breadth = 3;
    const height = 2.68;
    stairs('x', start, end, across, breadth, yStart, yEnd, 24, 'metal');
    for (const z of [across, across + breadth]) {
      face([[start, yStart - 0.24, z], [end, yEnd - 0.24, z],
        [end, yEnd + height, z], [start, yStart + height, z]], 'metal', z === across ? 0.71 : 0.83);
    }
    face([[start, yStart + height, across], [end, yEnd + height, across],
      [end, yEnd + height, across + breadth], [start, yStart + height, across + breadth]], 'metal', 0.71);
    for (let index = 1; index < 6; index += 1) {
      const gap = index / 6;
      const x = start + (end - start) * gap;
      const y = yStart + (yEnd - yStart) * gap;
      box(x, y, across, 0.07, 2.62, 0.13, 'metal', 1.06);
      box(x, y, across + breadth - 0.13, 0.07, 2.62, 0.13, 'metal', 1.06);
      if (index % 2 !== 0) fixture(x, y + 2.53, across + 1.23, 0.34, 0.52);
    }
  }

  chute(5.7, 16.3, 32.2, 9, 4.5);
  floor(16.3, 18.2, 32.2, 38.3, 4.5, 'metal', 0.83);
  ceiling(16.3, 18.2, 32.2, 38.3, 7.18, 'metal', 0.73);
  wall('z', 32.2, 16.3, 18.2, 4.5, 7.18, 'metal', [], 0.73);
  wall('z', 38.3, 16.3, 18.2, 4.5, 7.18, 'metal', [], 0.75);
  wall('x', 16.3, 35.2, 38.3, 4.5, 7.18, 'metal', [], 0.74);
  wall('x', 18.2, 32.2, 35.3, 4.5, 7.18, 'metal', [], 0.75);
  fixture(16.94, 7.09, 35.04, 0.44, 0.36);
  chute(18.2, 28.4, 35.3, 4.5, 0);
  wall('x', 28.4, 35.3, 38.3, 0, 2.68, 'metal', [[35.64, 37.97, 2.34]], 0.81);
  frame('x', 28.4, 35.64, 37.97, 0, 2.34, 'metal');
  sign('ВЫХОД', 28.383, 2.48, 36.81, 0.74, 0.21, -pi / 2, 'exit');

  for (const [x, z, w, h, d, shade] of [[-19, 39, 4.6, 8, 4, 0.58], [-13, 43, 4.4, 11.2, 4.5, 0.71],
    [-7.5, 43.1, 4, 13.6, 3.2, 0.66], [-2.4, 43.6, 3.8, 8.9, 4, 0.63],
    [2.4, 43.3, 4, 12.5, 5.3, 0.68], [7, 45, 4.6, 11.4, 5.8, 0.59],
    [13.3, 46, 4.6, 14.1, 5.8, 0.54], [18.7, 47, 7.9, 8.7, 6.4, 0.63]]) {
    box(x, 0, z, w, h, d, 'skyline', shade);
    for (let col = 0; col < Math.floor(w); col += 1) {
      for (let row = 2; row < Math.floor(h - 1); row += 2) {
        if ((col * 5 + row * 3 + Math.floor(x)) % 4 !== 0) {
          box(x + 0.45 + col, row, z - 0.018, 0.19, 0.29, 0.024, row % 3 ? 'lamp' : 'glass', 0.49 + col * 0.1);
        }
      }
    }
  }
  face([[-6.06, 12.46, 38.8], [-3.38, 12.04, 38.8], [-4.45, 12.93, 39.19], [-5.43, 13.02, 39.19]], 'metal', 0.64);
  box(-5.02, 12.25, 39.08, 0.91, 0.31, 0.38, 'lamp', 1.24);

  // Street furniture, the cinema marquee and its side concourse.
  floor(27.5, 48.4, 35.02, 50.06, 0.016, 'concrete', 0.88);
  floor(26.9, 31.2, 36, 47.7, 0.027, 'road', 0.86);
  floor(31.2, 31.38, 36, 47.7, 0.038, 'tile', 0.8);
  for (let z = 36.1; z < 47.4; z += 1.5) floor(30.87, 31.05, z, z + 0.59, 0.041, 'paint', 0.84);
  floor(32.75, 33.55, 39.2, 40.1, 0.029, 'grate', 0.65);
  floor(35.56, 36.24, 41.06, 41.75, 0.03, 'grate', 0.7);
  floor(36.8, 37.52, 46.14, 48.61, 0.031, 'tile', 1.02);
  floor(43.2, 44.05, 45.78, 48.61, 0.031, 'tile', 0.95);
  for (const [x, z] of [[32.3, 43.2], [45.7, 40.9], [46.1, 47.4]]) {
    box(x, 0, z, 0.14, 3.76, 0.14, 'metal', 0.8);
    box(x - 0.045, 0, z - 0.045, 0.23, 0.23, 0.23, 'concrete', 0.76);
    box(x, 3.67, z, 0.72, 0.07, 0.12, 'metal');
    fixture(x + 0.48, 3.64, z - 0.07, 0.37, 0.26);
  }
  for (const x of [37.17, 38.94]) box(x, 0, 47.42, 0.13, 0.48, 0.34, 'metal', 0.74);
  box(37.05, 0.46, 47.3, 2.15, 0.083, 0.47, 'wood', 1.16);
  box(37.05, 0.72, 47.68, 2.15, 0.27, 0.085, 'wood', 1.08);
  box(37.16, 0.48, 47.7, 0.1, 0.54, 0.082, 'metal', 0.75);
  box(38.91, 0.48, 47.7, 0.1, 0.54, 0.082, 'metal', 0.75);
  box(36.58, 0, 47.53, 0.36, 0.56, 0.36, 'metal', 0.69);
  box(44.91, 0, 47.58, 1.66, 0.47, 1.58, 'concrete', 0.72);
  box(44.99, 0.46, 47.66, 1.5, 0.11, 1.42, 'green', 0.58);
  box(45.75, 0, 45.88, 0.17, 4.05, 0.18, 'metal', 0.84);
  box(47.19, 0, 45.88, 0.17, 4.05, 0.18, 'metal', 0.84);
  box(44.32, 2.71, 45.9, 4.19, 0.1, 0.16, 'metal', 0.8);
  box(44.32, 4.64, 45.9, 4.19, 0.1, 0.16, 'metal', 0.83);
  box(44.32, 2.8, 45.9, 0.1, 1.84, 0.16, 'metal', 0.8);
  box(48.41, 2.8, 45.9, 0.1, 1.84, 0.16, 'metal', 0.8);

  wall('z', 50, 31, 48, 0, 5.56, 'plaster', [[32.5, 35.8, 2.85, 0.88], [38.25, 41.48, 2.73], [43.84, 46.79, 2.85, 0.88]]);
  for (const [left, right] of [[31, 32.5], [35.8, 38.25], [41.48, 43.84], [46.79, 48]]) {
    wall('z', 49.982, left, right, 0, 1.2, 'foyer', [], 0.91);
  }
  wall('x', 31, 50, 75.8, 0, 5.6, 'brick', [], 0.8);
  wall('x', 48, 50, 75.8, 0, 5.6, 'brick', [[69.83, 71.48, 2.35]], 0.82);
  wall('z', 75.8, 31, 48, 0, 5.6, 'brick', [], 0.71);
  frame('z', 50, 38.25, 41.48, 0, 2.73, 'metal');
  frame('x', 48, 69.83, 71.48, 0, 2.35, 'metal');
  box(32.5, 0.88, 49.98, 3.3, 1.97, 0.068, 'glass', 1.02);
  box(43.84, 0.88, 49.98, 2.95, 1.97, 0.068, 'glass', 0.86);
  for (const x of [33.57, 34.67, 44.81, 45.81]) box(x, 0.88, 49.91, 0.07, 1.97, 0.17, 'metal', 0.83);
  box(34.85, 3.38, 48.71, 10.33, 0.35, 1.29, 'burgundy', 1.18);
  for (let index = 0; index < 14; index += 1) fixture(35.11 + index * 0.72, 3.36, 48.9, 0.34, 0.13);
  sign('КИНО', 39.98, 4.49, 49.932, 7.03, 1.16, pi, 'marquee');
  sign('ВЕЧЕРНИЙ СЕАНС', 34.2, 1.86, 49.903, 1.58, 0.98, pi, 'poster');
  sign('КАССА', 45.32, 2.06, 49.902, 1.36, 0.44, pi, 'plaque');

  floor(31, 48, 50, 59, 0.012, 'tile', 0.84);
  ceiling(31, 48, 50, 59, 3.98, 'plaster', 0.79);
  wall('z', 59, 31, 48, 0, 5.6, 'plaster', [[38.7, 41.9, 2.68]], 0.78);
  frame('z', 59, 38.7, 41.9, 0, 2.68, 'metal');
  sign('ЗАЛ 1', 40.32, 3.01, 58.984, 1.02, 0.35, pi, 'marquee');
  wall('z', 58.97, 41.9, 48, 0, 3.98, 'foyer', [], 0.82);
  wall('x', 47.99, 50.03, 58.97, 0, 3.98, 'foyer', [], 0.77);
  wall('x', 42.07, 55.44, 58.97, 0, 3.98, 'foyer', [], 0.85);
  for (const [x, z] of [[34.96, 51.8], [39.34, 52.15], [44.09, 52.15], [34.96, 56.06], [39.34, 56.71], [44.09, 56.71]]) {
    fixture(x, 3.91, z, 1.15, 0.32);
  }
  box(41.55, 0, 54.45, 5.11, 1.04, 0.76, 'wood', 0.75);
  box(41.52, 1.03, 54.38, 5.18, 0.095, 0.9, 'tile', 1.05);
  box(43.27, 0.77, 54.442, 1.84, 0.1, 0.026, 'paint', 1.12);
  box(42.15, 1.14, 57.76, 1.66, 0.08, 1.19, 'wood', 0.91);
  for (const x of [42.25, 42.72, 43.14]) {
    box(x, 1.22, 57.85, 0.25, 0.38, 0.23, 'tile', 1.1);
    box(x + 0.036, 1.6, 57.888, 0.18, 0.07, 0.16, 'metal', 0.75);
    box(x + 0.05, 1.31, 57.838, 0.15, 0.12, 0.025, 'burgundy', 1.07);
  }
  crate(32.19, 0, 57.79, 0.68, 0.43, 0.54, 0.9);
  sign('БИЛЕТЫ', 31.025, 2.19, 55.8, 1.34, 0.6, pi / 2, 'poster');

  // Rows flank the open center aisle. The front aisle turns towards the site exit.
  floor(31, 48, 59, 75.8, 0.012, 'auditorium', 0.81);
  floor(39.16, 41.55, 59, 73.47, 0.024, 'auditorium', 1.13);
  floor(40.35, 48, 69.85, 71.48, 0.025, 'auditorium', 1.03);
  ceiling(31, 48, 59, 75.8, 5.6, 'auditorium', 0.72);
  wall('x', 31.011, 59, 75.8, 0, 5.6, 'auditorium');
  wall('x', 47.99, 59, 75.8, 0, 5.6, 'auditorium', [[69.83, 71.48, 2.35]]);
  for (const [left, right] of [[31.12, 38.68], [42.02, 47.86]]) {
    wall('z', 74.4, left, right, 0, 4.7, 'burgundy', [], 0.75);
    for (let x = left; x < right; x += 0.49) box(x, 0.19, 74.365, 0.09, 4.49, 0.06, 'burgundy', 1.03);
  }
  for (let row = 0; row < 5; row += 1) {
    const z = 61.17 + row * 1.45;
    for (const start of [34.55, 41.48]) {
      for (let column = 0; column < 5; column += 1) {
        const x = start + column * 0.94;
        box(x, 0.01, z, 0.69, 0.37, 0.51, 'seat', 0.66 + (row % 3) * 0.072);
        box(x + 0.018, 0.37, z, 0.654, 0.46, 0.135, 'seat', 0.92);
        box(x + 0.014, 0.35, z + 0.13, 0.659, 0.13, 0.41, 'burgundy', 0.89);
        box(x - 0.046, 0.43, z + 0.08, 0.073, 0.08, 0.49, 'wood', 0.65);
      }
    }
    floor(39.1, 39.26, z + 0.38, z + 0.66, 0.04, 'lamp', 0.55);
    floor(41.47, 41.59, z + 0.38, z + 0.66, 0.04, 'lamp', 0.55);
  }
  for (const z of [60.75, 64.15, 67.59, 71.95]) {
    box(31.025, 1.98, z, 0.14, 0.27, 0.23, 'lamp', 0.73);
    box(47.837, 1.98, z, 0.15, 0.27, 0.23, 'lamp', 0.76);
  }
  box(38.91, 3.63, 59.17, 1.98, 0.32, 0.19, 'metal', 0.56);
  box(39.21, 3.72, 59.356, 0.28, 0.17, 0.046, 'glass', 1.2);
  box(34.56, 0, 73.72, 10.22, 0.27, 0.98, 'wood', 0.59);
  box(34.48, 0.76, 74.13, 10.27, 3.55, 0.13, 'dark');
  box(34.65, 0.89, 74.08, 9.93, 3.27, 0.075, 'screen');
  // Object-shaped silhouettes on the screen depict the room as a scuffed projection.
  wall('z', 74.067, 35.05, 36.87, 1.23, 3.44, 'plaster', [], 0.84);
  wall('z', 74.063, 35.26, 36.63, 1.37, 3.24, 'dark', [], 0.8);
  wall('z', 74.068, 41.1, 43.72, 2.04, 3.64, 'lamp', [], 0.72);
  wall('z', 74.06, 42.3, 42.4, 2.04, 3.64, 'dark', [], 0.6);
  wall('z', 74.059, 41.1, 43.72, 2.83, 2.92, 'dark', [], 0.6);
  face([[35.88, 1.48, 74.047], [38.56, 1.78, 74.047], [38.03, 3.04, 74.047], [35.55, 2.61, 74.047]], 'wood', 0.78);
  face([[36.02, 1.61, 74.042], [38.34, 1.88, 74.042], [37.88, 2.9, 74.042], [35.72, 2.51, 74.042]], 'green', 0.79);
  face([[35.72, 1.5, 74.042], [35.96, 1.57, 74.042], [35.69, 1.08, 74.042], [35.47, 1.05, 74.042]], 'wood', 0.6);
  face([[37.9, 2.36, 74.04], [38.08, 2.47, 74.04], [37.47, 3.43, 74.04], [37.28, 3.32, 74.04]], 'wood', 0.59);
  wall('z', 74.033, 41.7, 43.94, 1.16, 1.64, 'burgundy', [], 0.71);
  wall('z', 74.026, 42.94, 43.79, 1.61, 1.91, 'tile', [], 0.9);
  for (let arc = 0; arc < 8; arc += 1) {
    const start = arc * pi / 4;
    const end = start + pi / 4;
    const edge = (angle, distance, z) => [39.86 + Math.cos(angle) * distance, 1.71 + Math.sin(angle) * distance * 0.57, z];
    face([edge(start, 0.81, 74.03), edge(end, 0.81, 74.03), edge(end, 0.22, 74.03), edge(start, 0.22, 74.03)], 'dark', 0.88);
  }
  wall('z', 74.024, 39.635, 40.085, 1.59, 1.83, 'burgundy', [], 0.88);
  const projectionCover = { x: 34.65, y: 0.89, z: 74.019, w: 9.93, h: 3.27, d: 0.004, material: 'auditorium', shade: 0.72 };
  sign('ВЫХОД', 47.98, 2.63, 70.62, 1.18, 0.28, -pi / 2, 'exit');

  // The unfinished building surrounds one shared arena and a warm, completed window.
  floor(48, 72.7, 62, 86.34, 0.006, 'arena', 0.82);
  floor(49.71, 69.16, 68.47, 83.3, 0.012, 'arena', 0.95);
  wall('x', 72.7, 62, 86.34, 0, 3.28, 'concrete', [], 0.8);
  wall('z', 86.34, 48, 72.7, 0, 3.43, 'concrete', [], 0.82);
  wall('z', 62, 48, 72.7, 0, 2.57, 'metal', [], 0.69);
  wall('x', 48.01, 75.8, 86.34, 0, 2.38, 'brick', [], 0.81);
  for (const x of [51.52, 55.37, 59.27, 63.18, 67.07]) {
    box(x, 0, 82.4, 0.55, 7.01, 0.57, 'concrete', 0.83);
    box(x, 0, 85.07, 0.55, 7.01, 0.57, 'concrete', 0.76);
    for (const a of [0.08, 0.42]) box(x + a, 6.95, 82.52, 0.024, 0.98, 0.027, 'metal', 0.72);
  }
  box(51.5, 3.18, 82.32, 16.19, 0.33, 3.38, 'concrete', 0.78);
  box(51.5, 6.64, 82.32, 16.19, 0.39, 3.38, 'concrete', 0.8);
  for (const x of [51.64, 63.18]) {
    box(x, 0, 73.1, 0.57, 4.77, 0.6, 'arena', 0.88);
    box(x, 0, 79.12, 0.57, 4.77, 0.6, 'arena', 0.83);
    box(x, 4.72, 73.05, 0.65, 0.4, 10.02, 'arena', 0.9);
  }
  box(51.64, 4.72, 73.1, 12.17, 0.48, 0.58, 'arena', 0.95);
  box(51.64, 4.72, 79.12, 12.17, 0.44, 0.57, 'arena', 0.83);
  wall('z', 84.92, 56.03, 63.52, 0, 3.18, 'brick', [[56.92, 60.38, 2.97, 1.05]], 0.83);
  box(56.92, 1.048, 84.9, 3.46, 1.919, 0.08, 'lamp', 0.98);
  box(58.41, 1.048, 84.84, 0.14, 1.919, 0.09, 'wood', 0.65);
  box(59.77, 1.048, 84.84, 0.11, 1.919, 0.09, 'wood', 0.65);
  box(56.92, 1.97, 84.84, 3.46, 0.1, 0.09, 'wood', 0.65);
  box(56.78, 0.99, 84.82, 3.73, 0.09, 0.25, 'concrete');
  for (const [x, z] of [[49.65, 72.98], [50.56, 78.1], [61.6, 71.96], [64.46, 76.47], [58.88, 81.51]]) {
    box(x, 0, z, 1.29, 0.18, 0.7, 'brick', 0.76);
    box(x + 0.033, 0.18, z + 0.04, 0.77, 0.15, 0.44, 'brick', 0.85);
    box(x + 0.47, 0.33, z + 0.26, 0.29, 0.13, 0.21, 'brick', 0.96);
  }
  for (const x of [64.7, 66.26]) {
    for (const z of [68.32, 71.52]) box(x, 0, z, 0.065, 4.39, 0.065, 'metal', 0.87);
    for (const y of [0.86, 2.44, 4.21]) box(x, y, 68.32, 0.071, 0.061, 3.27, 'metal', 0.83);
  }
  box(64.56, 2.31, 68.27, 1.86, 0.1, 3.43, 'wood', 0.72);
  box(64.56, 4.1, 68.27, 1.86, 0.11, 3.43, 'wood', 0.74);
  fixture(64.42, 3.94, 68.36, 0.35, 0.54);
  sign('СТРОЙПЛОЩАДКА', 48.029, 2.42, 73.26, 2.18, 0.34, pi / 2, 'notice');
  sign('СЕКЦИЯ Б', 55.98, 4.75, 82.313, 1.62, 0.45, pi, 'plaque');

  // Four prologue cues, thirty-six song cues and one final camera destination.
  const courtyard = 'Двор';
  const lobby = 'Тамбур';
  const stairwell = 'Лестница';
  const conciergeRoom = 'Консьержка';
  const apartment = 'Квартира';
  const kitchen = 'Кухня';
  const studio = 'Бильярдная';
  const roof = 'Крыша';
  const vents = 'Вентиляция';
  const street = 'Улица';
  const cinema = 'Кинотеатр';
  const site = 'Стройка';

  const taxiZone = 'Такси';
  const taxi = { body: [], door: [], hinge: { x: -.09, z: -5.74 },
    latch: { x: 1.105, y: .962, z: -.158 }, glass: [], doorGlass: [] };
  const part = (group, x, y, z, w, h, d, material, shade = 1, topInset) =>
    group.push({ x, y, z, w, h, d, material, shade, topInset });
  const body = (...parts) => part(taxi.body, ...parts);
  const leaf = (...parts) => part(taxi.door, ...parts);

  body(-2.51, .25, -7.77, 5.02, .257, 2.02, 'taxi', .86, [.08, .08, .035, .035]);
  body(-2.53, .43, -7.82, 1.34, .46, 2.11, 'taxi', 1.06, [.15, .02, .10, .10]);
  body(-2.29, .889, -7.62, 1.09, .038, 1.71, 'taxi', 1.16, [.03, .03, .035, .035]);
  body(1.36, .44, -7.82, 1.19, .45, 2.11, 'taxi', .99, [.03, .14, .09, .09]);
  body(1.47, .884, -7.65, .88, .047, 1.75, 'taxi', 1.09, [.015, .07, .04, .035]);
  body(-1.34, .36, -7.82, 2.73, .17, 2.11, 'taxi', .94);
  body(-1.35, .50, -7.81, 2.83, .36, .145, 'taxi', .98);
  body(-1.31, .51, -5.866, 1.22, .39, .142, 'taxi', 1.06);
  body(1.37, .53, -5.868, .20, .34, .16, 'taxi', .94);
  body(-2.57, .342, -7.83, .155, .14, 2.13, 'metal', 1.10, [.03, 0, .03, .03]);
  body(2.42, .34, -7.83, .17, .16, 2.13, 'metal', .94, [0, .034, .04, .04]);
  body(-2.52, .546, -7.31, .036, .233, 1.13, 'dark', .61);
  for (let slat=0; slat<4; slat++) body(-2.526, .566+slat*.051, -7.27, .019, .012, 1.05, 'metal', 1.21);
  for (const z of [-7.65, -6.14]) {
    body(-2.50, .591, z, .044, .155, .28, 'lamp', .79);
    body(2.50, .564, z - .035, .055, .185, .35, 'burgundy', 1.32);
    body(2.558, .662, z + .025, .02, .035, .18, 'burgundy', 1.50);
  }
  body(2.552, .556, -7.02, .037, .145, .51, 'dark', .68);
  body(2.591, .581, -6.98, .012, .106, .43, 'screen', .97);
  for (let i=0; i<5; i++) body(2.605, .605, -6.937+i*.063, .011, .052, .023, 'dark', .53);

  body(-.94, 1.625, -7.64, 2.02, .18, 1.72, 'taxi', 1.07, [.10, .12, .07, .07]);
  // Headliner, roof rails and dome lamp above the seats.
  body(-.91, 1.575, -7.577, 1.95, .042, 1.59, 'taxiVinyl', 1.10, [.03,.04,0,0]);
  body(-.93, 1.544, -7.56, 1.98, .052, .044, 'dark', 1.25);
  body(-.93, 1.544, -6.026, 1.98, .052, .046, 'dark', 1.27);
  body(-.30, 1.562, -6.915, .26, .024, .27, 'metal', .97);
  body(-.273, 1.551, -6.888, .206, .017, .215, 'screen', .76);
  for (const z of [-7.61, -5.996]) {
    body(-1.46, .89, z, .097, .76, .10, 'metal', .83, [.54, -.54, .02, -.02]);
    body(-.188, .88, z, .081, .79, .10, 'metal', .87);
    body(1.47, .90, z, .123, .74, .10, 'taxi', .90, [-.53, .53, .02, -.02]);
  }
  taxi.glass.push(
    [[-1.397,1.01,-7.51], [-1.397,1.01,-6.055], [-.921,1.574,-6.073], [-.921,1.574,-7.49]],
    [[-1.35,1.005,-5.92], [-.195,1.005,-5.92], [-.195,1.541,-5.98], [-.929,1.541,-5.98]],
    [[-1.35,1.005,-7.615], [-.20,1.005,-7.615], [-.20,1.541,-7.555], [-.929,1.541,-7.555]],
    [[-.074,1.005,-7.62], [1.435,1.005,-7.62], [1.066,1.543,-7.551], [-.074,1.543,-7.551]]);
  body(-1.425, .963, -7.526, .059, .048, 1.495, 'dark', .97, [.041,-.041,0,0]);
  body(-.947, 1.547, -7.505, .055, .049, 1.44, 'dark', 1.09, [.038,-.038,0,0]);
  body(-.86, 1.47, -6.848, .037, .103, .34, 'dark', .90);
  body(-.821, 1.49, -6.823, .008, .069, .291, 'metal', 1.09);
  body(-.85, 1.488, -6.69, .031, .087, .040, 'metal', .76);
  body(1.54, .949, -7.556, .044, .625, 1.46, 'dark', 1.11, [-.48, .48, .024, .024]);
  body(1.453, 1.095, -7.475, .025, .134, .88, 'metal', .70, [-.103, .103, .025, .025]);
  body(1.351, 1.225, -7.40, .025, .093, .74, 'metal', .69, [-.072, .072, .027, .027]);
  body(1.545, .969, -7.53, .037, .039, 1.4, 'metal', 1.18, [-.026, .026, 0, 0]);
  body(1.17, 1.45, -7.49, .034, .030, 1.34, 'metal', .98, [-.023, .023, 0, 0]);
  body(-1.30, .977, -5.75, .19, .106, .20, 'dark', .79);
  body(-1.29, 1.00, -5.70, .041, .073, .16, 'glass', 1.20);
  // Keep the yellow bodywork below the cabin floor and the door lining.
  body(-1.34, .515, -7.72, 2.77, .077, 1.90, 'dark', .95, [.02,.02,.016,.025]);
  for (const z of [-7.545,-6.495]) {
    body(-.45, .593, z, .97, .010, .478, 'taxiVinyl', .70);
    for (let rib=0; rib<5; rib++) body(-.36+rib*.176,.604,z+.032,.028,.009,.414,'dark',1.03);
  }
  body(-1.31, .521, -5.951, 1.18, .374, .143, 'taxiVinyl', 1.04);
  body(-1.24, .759, -5.973, .91, .095, .137, 'dark', .83, [.08,.03,0,0]);
  body(-1.33, .879, -5.955, 1.20, .061, .128, 'dark', .93);
  body(-1.35, .555, -7.748, 2.50, .349, .148, 'taxiVinyl', .86);
  for (const [z, shade] of [[-7.60,.91],[-6.59,1.08]]) {
    body(-.89, .58, z, .58, .162, .61, 'taxiVinyl', shade, [.014,.047,.061,.061]);
    body(-.71, .694, z, .178, .536, .605, 'taxiVinyl', shade, [.098,-.098,.070,.057]);
    body(-.538, .715, z+.056, .031, .205, .496, 'taxiVinyl', shade*.73, [.036,-.036,.025,.025]);
    body(-.498, .884, z+.086, .022, .027, .436, 'metal', shade*.75, [.005,-.005,0,0]);
    for (const dz of [.198,.359]) body(-.488,1.190,z+dz,.036,.115,.036,'metal',1.13);
    body(-.505, 1.279, z+.122, .237, .179, .342, 'taxiVinyl', shade, [.035,.029,.035,.035]);
    body(-.279, 1.323, z+.166, .014, .080, .254, 'taxiVinyl', shade*.83, [.005,.006,.02,.02]);
  }
  body(.81, .63, -6.664, .061, .083, .056, 'burgundy', 1.24);
  body(-1.04, .63, -7.45, .31, .62, .44, 'dark', 1.26);
  body(-.99, 1.27, -7.39, .219, .227, .245, 'wood', 1.23);
  body(-1.03, 1.477, -7.418, .282, .091, .29, 'dark', 1.20);
  body(-1.125, 1.474, -7.376, .112, .030, .220, 'dark', 1.13);
  body(-1.001, 1.411, -7.338, .021, .034, .064, 'wood', 1.36);
  body(-1.290, 1.009, -7.397, .052, .239, .201, 'dark', 1.01);
  body(-1.305, 1.228, -7.382, .038, .034, .177, 'metal', .79);
  body(.87, .50, -7.59, .52, .17, 1.64, 'taxiVinyl', .87);
  body(1.38, .60, -7.55, .136, .45, 1.61, 'taxiVinyl', .89);
  // Dashboard, center vents and meter.
  body(-1.165, .570, -7.623, .071, .318, 1.645, 'dark', .90, [.016,.016,.02,.02]);
  body(-1.10, .602, -7.001, .91, .128, .284, 'taxiVinyl', .87, [.015,.078,.020,.020]);
  body(-.910, .719, -6.954, .185, .046, .148, 'dark', .87, [.026,.026,.014,.014]);
  body(-.837, .749, -6.902, .031, .148, .031, 'metal', .86, [.043,-.043,0,0]);
  body(-.811, .879, -6.926, .084, .048, .079, 'dark', 1.18, [.012,.012,.014,.014]);
  body(-.124, .866, -5.994, .029, .618, .033, 'dark', .87, [.036,-.036,0,0]);
  body(-.151, 1.469, -6.016, .072, .077, .042, 'metal', .91);
  for (const z of [-7.40,-6.69]) {
    body(-1.376, 1.033, z, .028, .028, .408, 'dark', .70, [.027,-.027,.023,-.023]);
    body(-1.352, 1.049, z+.255, .026, .035, .159, 'dark', .87, [.024,-.024,.058,-.058]);
  }
  body(-1.46, .84, -7.56, .364, .185, 1.55, 'dark', 1.11, [.043,.058,.035,.035]);
  body(-1.393, .999, -7.44, .277, .093, 1.34, 'taxiVinyl', .81, [.045,.034,.036,.034]);
  body(-1.122, .872, -6.973, .057, .16, .43, 'metal', .81, [.021,-.021,.025,.025]);
  for (let row=0; row<3; row++) body(-1.058,.919+row*.025,-6.925,.012,.010,.337,'dark',.67);
  body(-1.217, 1.087, -6.956, .192, .105, .365, 'dark', .86, [.025,.025,.025,.025]);
  body(-1.025, 1.105, -6.924, .009, .052, .299, 'green', .62);
  for (const z of [-6.873,-6.812,-6.747]) {
    body(-1.015, 1.117, z, .008, .027, .014, 'lamp', .79);
    body(-1.014, 1.138, z, .008, .007, .045, 'lamp', .79);
  }
  for (const [y,z,h,d] of [[1.181,-7.386,.024,.219],[.991,-7.386,.024,.219],[1.019,-7.407,.158,.024],
    [1.019,-7.167,.158,.024],[1.089,-7.387,.035,.22]]) body(-1.230,y,z,.035,h,d,'dark',1.04);

  const wheel = (cx, z, near) => {
    body(cx - .355, .155, z, .71, .43, .244, 'dark', .46);
    body(cx - .285, .068, z - .010, .57, .605, .266, 'dark', .55);
    body(cx - .198, .024, z + .012, .396, .687, .23, 'dark', .57);
    const faceZ = near ? z + .262 : z - .031;
    body(cx - .188, .208, faceZ, .376, .304, .023, 'metal', 1.05, [.025, .025, 0, 0]);
    body(cx - .127, .172, faceZ + (near ? .006 : -.005), .254, .364, .024, 'metal', 1.12, [.025, .025, 0, 0]);
    body(cx - .087, .272, faceZ + (near ? .025 : -.019), .174, .176, .025, 'dark', .81);
    body(cx - .036, .323, faceZ + (near ? .044 : -.034), .072, .077, .022, 'metal', 1.28);
  };
  for (const center of [-1.76, 1.63]) {
    wheel(center, -7.90, false);
    wheel(center, -5.89, true);
    body(center - .39, .695, -5.792, .78, .087, .09, 'taxi', 1.17, [.075, .075, 0, 0]);
  }

  body(-.31, 1.801, -7.07, .71, .045, .39, 'dark', .82);
  body(-.23, 1.846, -7.037, .55, .146, .323, 'lamp', .90, [.06, .06, .037, .037]);
  for (let i=0; i<5; i++) {
    body(-.166 + i*.082, 1.893 + (i % 2)*.037, -6.710, .046, .038, .009, 'dark', .71);
    body(-1.12 + i*.145, .754 + (i % 2)*.056, -5.72, .12, .055, .012, 'dark', .86);
    body(.20 + i*.145, .768 + (i % 2)*.056, -7.825, .116, .053, .012, 'dark', .89);
  }
  body(-.39, .777, -5.715, .195, .039, .018, 'metal', 1.17);

  leaf(0, .502, 0, 1.45, .400, .097, 'taxi', 1.04, [-.004, .035, .005, .006]);
  leaf(.042, .507, -.119, 1.361, .391, .081, 'taxiVinyl', 1.04, [.023,.033,.004,0]);
  leaf(.086, .571, -.130, 1.182, .121, .048, 'taxiVinyl', .70, [.035,.035,.003,0]);
  leaf(.253, .739, -.178, .665, .070, .099, 'dark', .88, [.041,.043,.009,.009]);
  leaf(.093, .868, -.142, 1.253, .047, .092, 'dark', .91);
  leaf(.973, .903, -.161, .252, .091, .043, 'dark', .69, [.016,.016,0,0]);
  leaf(1.005, .937, -.171, .182, .042, .023, 'metal', 1.30, [.016,.020,0,0]);
  leaf(1.196, .936, -.160, .022, .028, .016, 'burgundy', 1.14);
  taxi.doorGlass.push([[.115,.957,.027], [1.336,.957,.028], [1.120,1.543,.030], [.097,1.543,.025]]);
  leaf(.015, .895, -.008, 1.38, .080, .105, 'metal', 1.07);
  leaf(.055, .96, -.004, .055, .60, .056, 'metal', .91, [-.018, .018, .006, -.006]);
  leaf(1.342, .97, .007, .057, .599, .056, 'metal', 1.02, [-.22, .22, .003, -.003]);
  leaf(.046, 1.55, -.005, 1.082, .049, .075, 'metal', .95);
  leaf(1.005, .837, .105, .202, .033, .023, 'metal', 1.18);
  for (let i=0; i<10; i++) leaf(.20 + i*.103, .755 + (i % 2)*.057, .099, .088, .050, .013, 'dark', .84);

  const intercom = subject(1.34, 1.47, -1.108, .27, .29);
  const granny = subject(.06, .32, 1.82, .91, 1.68);
  const foyer = {
    seat: subject(3.18, .52, 2.75, .83, 1.20),
    wallImpact: { x: 5.12, y: 1.15, z: 2.78 },
    corpse: { x: 1.31, y: .709, z: 3.68 },
    liftSeam: { x: liftDoor.x, y: liftDoor.y + 1.1, z: liftDoor.z - .028 },
    lift: subject(liftReader.x, liftReader.y - .047, liftReader.z - .027, .125, .17),
    liftDoor, liftReader, stairDoor, stair, hallSteps, hallEast, officeFloor, officeEast,
    key: subject(3.06, 1.205, 2.23, .23, .102),
    pistol: subject(4.65, deskTop+.017, 3.46, .37, .168),
    streetWindow, windowStrike,
    window: pane(officeEast, streetWindow),
    officeGlass: pane(hallEast, lobbyWindow),
  };
  const introArrival = [
    [0, 1.10, -.255, -6.86, -1.55, -.085, taxiZone],
    [.57, 1.10, -.255, -6.86, -1.49, -.068, taxiZone],
    [1.07, 1.06, -.263, -6.83, -.96, -.137, taxiZone],
    [1.24, 1.04, -.27, -6.79, -.50, -.224, taxiZone],
    [1.36, 1.02, -.27, -6.71, -.52, -.205, taxiZone],
    [1.78, .94, -.16, -6.27, -.18, -.12, taxiZone],
    [2.12, .84, 0, -4.93, -.20, .02, courtyard],
    [2.44, .84, 0, -4.93, -2.62, -.13, courtyard],
    [2.60, .84, 0, -4.93, -2.36, -.115, courtyard],
    [2.84, .84, 0, -4.93, -2.22, .09, courtyard],
    [3.15, .84, 0, -4.93, -2.22, .155, courtyard],
    [3.40, .84, 0, -4.93, -2.21, .14, courtyard],
    [3.87, .84, 0, -4.93, -2.02, -.026, courtyard],
    [4.30, .84, 0, -4.93, -1.99, -.069, courtyard],
    [5.00, .84, 0, -4.93, -1.99, -.07, courtyard],
    [5.20, .84, 0, -4.93, .12, -.014, courtyard],
    [5.53, .84, 0, -2.91, .26, -.016, courtyard],
    [5.63, .82, 0, -2.70, .31, -.027, courtyard],
    [5.93, .73, .10, -2.29, .43, -.076, courtyard],
    [6.18, .40, .16, -2.01, .025, -.075, courtyard],
    [6.40, .15, .16, -1.81, -.07, -.096, courtyard],
    [6.64, .08, .32, -1.54, -.035, -.030, courtyard],
    [6.90, .07, .32, -.55, .055, -.035, lobby],
  ];
  const stormedEntrance = [
    [7.21, .06, .32, .28, .035, -.056, lobby],
    [7.60, .055, .32, .98, .045, -.066, lobby],
    [7.81, .10, .32, .91, .045, -.085, lobby],
    [8.10, .12, .32, 1.12, -.046, -.034, lobby],
    [8.36, .10, .32, 1.60, .00, -.14, lobby],
    [8.66, .06, .32, 2.06, -.036, -.45, lobby],
  ];
  const openedEntrance = [
    [7.15, .68, .32, .50, .69, -.057, lobby],
    [7.40, 1.55, .32, .96, 1.03, -.079, conciergeRoom],
    [7.63, 2.05, .32, 1.35, .76, -.11, conciergeRoom],
    [8.06, 2.19, .32, 1.43, 1.04, -.12, conciergeRoom],
    [8.24, 2.13, .32, 1.19, -.48, -.065, conciergeRoom],
    [8.49, 1.16, .32, 1.32, -.76, -.046, lobby],
    [8.69, .34, .32, 2.40, -.20, .018, lobby],
  ];
  const liftRoute = [
    [8.83, .10, .32, 2.14, -.15, -.12, lobby],
    [9.18, -.03, .32, 2.25, -.30, -.04, lobby],
    [9.62, -.20, .32, 2.29, .20, -.04, lobby],
    [9.79, -.20, .32, 2.29, .21, -.04, lobby],
    [10.44, -.20, .32, 2.29, .21, -.04, lobby],
    [10.75, .04, .32, 2.14, 1.92, -.16, lobby],
    [11.11, .38, .32, 1.51, 2.56, -.20, lobby],
    [11.58, .54, .32, 1.16, 2.01, -.14, lobby],
    [12.10, .56, .32, 1.91, 2.46, -.044, lobby],
    [12.42, 1.52, .32, 1.17, 1.89, -.025, conciergeRoom],
    [12.63, 2.31, .32, 1.09, 2.20, -.046, conciergeRoom],
    [12.83, 2.62, .32, 1.12, .79, -.09, conciergeRoom],
    [13.07, 2.75, .32, 1.34, -.81, -.12, conciergeRoom],
    [13.20, 2.76, .32, 1.52, .48, -.51, conciergeRoom],
    [13.43, 2.80, .32, 1.60, .43, -.62, conciergeRoom],
    [13.68, 2.81, .32, 1.61, .49, -.62, conciergeRoom],
    [14.03, 2.81, .32, 1.60, .64, -.62, conciergeRoom],
    [14.27, 2.70, .32, 1.52, .40, -.39, conciergeRoom],
    [14.49, 2.17, .32, 1.13, -1.38, -.061, conciergeRoom],
    [14.70, 1.39, .32, 1.12, -1.24, -.040, lobby],
    [15.02, .38, .32, 1.21, -.19, -.050, lobby],
    [15.45, .26, .32, 1.78, -.013, -.19, lobby],
    [16.04, .26, .32, 1.98, .016, -.24, lobby],
    [16.31, .19, .32, 2.23, -.09, -.05, lobby],
    [16.72, .16, .32, 2.34, -.07, -.03, lobby],
    [17.18, .16, .32, 2.35, -.15, -.05, lobby],
    [17.45, .30, .32, 2.51, .40, -.05, lobby],
    [17.59, 1.30, .32, 3.28, .04, .17, stairwell],
    [17.74, 1.30, 1.45, 4.65, .015, .30, stairwell],
    [17.96, 1.30, 3, 6.44, -.57, .02, stairwell],
    [18.06, .08, 3, 6.53, .015, -.032, stairwell],
  ];
  const introPath = [...introArrival, ...stormedEntrance, ...liftRoute];
  const introPathPressed = [...introArrival, ...openedEntrance, ...liftRoute];
  waypoints.push({ x: .99, y: -.3, z: -6.77, zone: taxiZone, yaw: -1.27, pitch: -.07 });
  targets.push(null);
  cue(.81, 0, -4.73, courtyard, intercom);
  cue(.1, .32, -1.63, lobby, granny);
  waypoints.push({ x: .01, y: .32, z: 3.2, zone: stairwell, yaw: .01, pitch: .11 });
  targets.push(null);

  cue(0.08, 3, 6.53, stairwell, subject(-1.01, 4.52, 7.587, 0.21, 0.21,
    door(-0.7, 3, 7.59, 1.4, 2.25, 0.1, 'apartmentDoor')), [[0.08, 3, 7.3], [0.28, 3, 8.86], [0.25, 3, 10.02]], [0, 4.38, 7.64]); // 01
  cue(-0.25, 3, 10.55, kitchen, subject(-4.52, 4.38, 11.62, 0.2, 0.42), [[0.57, 3, 15.3], [0.72, 3, 16.18]], [-4.3, 4.52, 11.04]); // 02
  targets.at(-1).companion = { x: -2.85, y: 3.012, z: 9.82, width: 0.68, height: 1.62 };
  cue(0.72, 3, 16.94, apartment, subject(0.62, 4.02, 18.21, 0.65, 1.26), [[0.72, 3, 15.55], [-2.08, 3, 15.55]]); // 03
  cue(-2.08, 3, 17.02, apartment, subject(-2.92, 3.65, 18.42, 0.28, 0.28), [[-2.08, 3, 15.53], [0.43, 3, 15.53]]); // 04
  cue(0.27, 3, 12.14, kitchen, subject(0.58, 3, 10.95, 0.58, 1.73), [[0.33, 3, 11.43], [0.34, 3, 9.57]]); // 05
  cue(0.15, 3, 8.83, apartment, subject(-1.69, 3.84, 8.81, 0.49, 0.5), [[2.98, 3, 8.78]]); // 06
  cue(3.24, 3, 10.05, apartment, subject(3.22, 3, 12.37, 0.73, 1.78), [[3.31, 3, 10.76], [4.78, 3, 10.76]]); // 07
  cue(6.77, 3, 10.87, studio, subject(6.9, 3.99, 12.01, 0.86, 0.34), [[3.24, 3, 10.76], [3.23, 3, 13.43], [1.71, 3, 13.43]], [6.9, 4.35, 12.53]); // 08
  cue(0.07, 3, 11.94, kitchen, subject(-1.35, 3.23, 14.83, 1.62, 1.62), [[2.53, 3, 13.45], [3.3, 3, 13.53]]); // 09
  cue(3.29, 3, 14.34, apartment, subject(2.17, 4.49, 14.78, 0.64, 0.49), [[3.29, 3, 15.53], [4.86, 3, 15.53], [8.36, 3, 15.44]]); // 10
  cue(8.35, 3, 13.75, studio, subject(7.46, 4.41, 16.79, 0.21, 0.43), [[8.34, 3, 15.44], [3.29, 3, 15.53], [0.52, 3, 15.53]]); // 11
  cue(-0.59, 3, 15.29, kitchen, subject(-3.76, 3.71, 14.72, 0.8, 1.18), [[-0.34, 3, 14.66]]); // 12
  cue(-0.24, 3, 13.77, kitchen, subject(-1.42, 4.03, 12.94, 0.42, 0.35), [[0.48, 3, 13.44], [3.16, 3, 13.44], [3.19, 3, 10.77], [5.36, 3, 10.77]]); // 13
  cue(5.36, 3, 12.16, studio, subject(6.28, 4.002, 12.76, 0.19, 0.19), [[5.33, 3, 10.76], [3.24, 3, 10.76], [3.24, 3, 8.71], [-2.76, 3, 8.71]]); // 14
  cue(-2.81, 3, 8.12, apartment, subject(-2.05, 4.43, 7.057, 0.23, 0.23,
    door(-3.84, 3, 6.953, 1.48, 2.25, 0.095)), [[-3.11, 3, 7.35], [-3.11, 3, 6.75], [-5.71, 3, 6.9]]); // 15
  cue(-6.41, 3, 7.03, stairwell, subject(-6.63, 3, 9.04, 0.86, 1.79)); // 16
  cue(-6.58, 3, 6.56, stairwell, subject(-5.49, 5.35, 10.563, 0.23, 0.23,
    door(-7.47, 4.11, 10.565, 1.74, 2.3, 0.09, 'rail')), [[-6.57, 3, 9.24], [-6.56, 6, 13], [-6.56, 6, 15.01]], [-6.6, 4.15, 10.62]); // 17
  cue(-6.55, 6.72, 16.44, stairwell, subject(-6.52, 7.87, 18.76, 1.13, 1.92), [[-6.55, 9, 21], [-6.55, 9, 24.03]]); // 18
  cue(0.97, 9, 24.62, roof, subject(4.82, 9.97, 27.22, 0.27, 0.27,
    door(1.88, 9, 28.95, 1.48, 2.26, 0.1, 'grate')), [], [3.05, 10.34, 29]); // 19
  cue(2.63, 9, 27.43, roof, subject(4.75, 11.15, 28.41, 0.63, 0.43), [[2.59, 9, 30.15], [2.59, 9, 33.67]]); // 20
  cue(5.13, 9, 33.67, vents, subject(7.43, 8.26, 33.61, 0.86, 1.8), [[5.7, 9, 33.67], [16.96, 4.5, 33.67], [16.96, 4.5, 36.82], [18.2, 4.5, 36.82]]); // 21
  cue(25.24, 1.39, 36.82, vents, subject(26.65, 0.955, 36.82, 0.31, 0.24), [[28.4, 0, 36.82], [29.16, 0, 37.47]]); // 22
  cue(30.19, 0, 38.28, street, subject(31.12, 0, 41.41, 1.05, 1.7)); // 23
  cue(32.33, 0, 40.5, street, subject(33.94, 0.016, 43.05, 0.69, 0.55)); // 24
  cue(33.58, 0, 42.28, street, subject(34.56, 0.027, 43.12, 0.28, 0.19)); // 25
  cue(37.25, 0, 45.63, street, subject(38.15, 0.545, 47.49, 0.46, 0.44)); // 26
  cue(43.4, 0, 40.1, street, subject(46.4, 2.8, 45.83, 3.85, 1.83), [[40.44, 0, 46.42], [40.3, 0, 50.48]], [44.86, 3.32, 46.42]); // 27
  cue(44.55, 0, 52.35, cinema, subject(44.65, 0.64, 56.04, 0.92, 1.88), [[40.3, 0, 54.34], [40.3, 0, 58.16]]); // 28
  cue(40.27, 0, 60.26, cinema, subject(40.37, 0.02, 64.03, 1.21, 1.75), [], [40.38, 0.94, 64.03]); // 29
  cue(40.31, 0, 66.15, cinema, subject(40.44, 1.21, 71.48, 0.29, 0.33), [[40.34, 0, 69.43], [46.4, 0, 69.43]], [40.44, 1.95, 72]); // 30
  cue(46.51, 0, 70.52, cinema, subject(47.946, 1.46, 71.88, 0.26, 0.26,
    door(47.945, 0, 69.846, 0.11, 2.35, 1.62)), [[47.62, 0, 70.63], [48.47, 0, 70.63]]); // 31

  const boss = subject(57.75, 0.015, 77.14, 3.83, 3.52);
  cue(56.64, 0, 72.72, site, boss); // 32
  cue(56.06, 0, 73.26, site, boss); // 33
  cue(55.72, 0, 73.40, site, boss); // 34
  cue(55.92, 0, 73.68, site, boss); // 35
  cue(56.12, 0, 73.83, site, boss); // 36
  waypoints.push({ x: 54.07, y: 0, z: 72.61, zone: site, yaw: Math.atan2(3.68, 4.53), pitch: 0.11 });

  for (let index = 0; index < waypoints.length - 1; index += 1) {
    const start = waypoints[index];
    if (!start.via) continue;
    const route = [start, ...start.via, waypoints[index + 1]];
    for (let turn = 1; turn < route.length - 1; turn += 1) {
      const previous = route[turn - 1];
      const next = route[turn + 1];
      const dx = next.x - previous.x;
      const dz = next.z - previous.z;
      const rise = next.y - previous.y;
      route[turn].yaw = Math.atan2(dx, dz);
      route[turn].pitch = Math.max(-0.3, Math.min(0.3, Math.atan2(rise, Math.hypot(dx, dz)) * 0.65));
    }
  }

  const regions = [
    { x: -8.3, z: -9.8, w: 17.45, d: 8.8, label: courtyard },
    { x: -1.58, z: -1, w: 3.16, d: 4.2, label: lobby },
    { x: 1.58, z: -1, w: 3.6, d: 4.2, label: conciergeRoom },
    { x: stair.x, z: 3.2, w: stair.width, d: 3.15, label: stairwell },
    { x: -1.58, z: 6.35, w: 3.16, d: 1.35, label: stairwell },
    { x: -5, z: 6.35, w: 3.42, d: 0.66, label: stairwell },
    { x: -8.16, z: 6.35, w: 3.18, d: 14.65, label: stairwell },
    { x: -5, z: 7, w: 14.15, d: 12.3, label: apartment },
    { x: -5, z: 9.5, w: 7, d: 6.5, label: kitchen },
    { x: 4.6, z: 9.5, w: 4.55, d: 7.69, label: studio },
    { x: -8.16, z: 21, w: 17.37, d: 11.2, label: roof },
    { x: 1.64, z: 32.2, w: 26.76, d: 6.1, label: vents },
    { x: 27.5, z: 35.02, w: 20.89, d: 14.98, label: street },
    { x: 31, z: 50, w: 17, d: 25.8, label: cinema },
    { x: 48, z: 62, w: 24.7, d: 24.34, label: site }
  ];

  return { faces, boxes, signs, waypoints, targets, regions, projectionCover, introPath, introPathPressed, taxi, billboard, entranceDoor, foyer };
});
