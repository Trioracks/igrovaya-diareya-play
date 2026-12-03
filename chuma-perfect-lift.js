(function () {
  'use strict';

  const clamp = value => Math.max(0, Math.min(1, value));
  const sweep = value => {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const halfTurn = Math.PI / 2;
  const cabX = 96;
  const middle = 6.33;
  const foyerCabDepth = .82;
  const foyerCabWidth = .85;
  const entryDepth = .64;
  const entryPitch = -.04;
  const cabDoorOffset = -.027;
  const demonImages = new WeakMap();
  let greenDiode;
  const floorThree = 3;
  const stoppedCab = 2.82;
  const rideStop = .82;
  const segments = [
    [0, 4, 3, 1], [3, 2, 1, 2], [3, 0, 1, 2], [0, 0, 3, 1],
    [-1, 0, 1, 2], [-1, 2, 1, 2], [0, 2, 3, 1],
  ];
  const digits = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg'];

  function block(boxes, x, y, z, w, h, d, material, shade = 1, shape) {
    boxes.push({x, y, z, w, h, d, material, shade, ...shape});
  }

  function eye(x, y, z, yaw, pitch, zone, motion = 0, roll = 0) {
    return {x, y, z, yaw, pitch, zone, motion, roll, dusk: 1};
  }

  function lookAt(camera, aim, weight = 1) {
    const dx = aim.x - camera.x, dy = aim.y - camera.y, dz = aim.z - camera.z;
    const targetYaw = Math.atan2(dx, dz);
    const difference = Math.atan2(Math.sin(targetYaw - camera.yaw), Math.cos(targetYaw - camera.yaw));
    camera.yaw += difference * weight;
    camera.pitch = lerp(camera.pitch, Math.atan2(dy, Math.hypot(dx, dz)), weight);
    return camera;
  }

  function digit(add, x, y, z, size, number, material, shade) {
    for (const [index, [column, row, w, h]] of segments.entries()) {
      if (!digits[number].includes('abcdefg'[index])) continue;
      add(x, y + row * size, z - (column + w) * size, .012, h * size, w * size, material, shade);
    }
  }

  function doorPair(add, x, opening, worn = false, sealed = false) {
    for (const side of [-1, 1]) {
      const z = middle + (side < 0 ? -.609 : .006) + side * opening;
      add(x, .014, z, .068, 2.292, .602, 'burgundy', worn ? 1.28 : 1.62);
      add(x - .009, .042, z + .018, .086, .070, .566, 'metal', .78);
      add(x - .012, .21, z + .073, .095, .028, .415, 'burgundy', .72);
      add(x - .012, 2.16, z + .032, .095, .047, .534, 'burgundy', 1.9);
      const edge = z + (side < 0 ? .561 : .013);
      add(x - .018, .08, edge, .105, 2.15, .026, 'metal', .73);
      add(x - .022, 1.05, edge - (side < 0 ? .050 : 0), .116, .19, .070, 'dark', .9);
      if (worn) add(x - .022, 1.62, edge - .033, .117, .04, .084, 'metal', .90);
      if (sealed) add(x + .005, .014, z + (side < 0 ? .602 : -.007), .059, 2.292, .007, 'dark', .79);
    }
  }

  function foyerPoint(door, depth, height, lateral) {
    return { x: door.x + middle - lateral, y: door.y + height, z: door.z + depth };
  }

  function foyerBox(boxes, door) {
    return (depth, height, lateral, w, h, d, material, shade) => {
      const {x, y, z} = foyerPoint(door, depth, height, lateral + d);
      block(boxes, x, y, z, d, h, w, material, shade);
    };
  }

  function drawFoyerFacade(map, boxes, { opening = 0, signal, stairOpen = 0, inside = false, called = false, cabin = true } = {}) {
    const { liftDoor, liftReader, stairDoor, officeGlass } = map.foyer;
    boxes.push({ glazing:true, material:'glass', points:officeGlass });
    const add = foyerBox(boxes, liftDoor);
    for (const side of [-1, 1]) {
      const leaf = middle + (side < 0 ? -.609 : .006) + side*opening;
      add(0, .014, leaf, .068, 2.292, .602, 'liftRed', side < 0 ? 1.20 : 1.11);
      add(-.013, .020, leaf + (side < 0 ? .590 : 0), .095, 2.283, .012, 'dark', .80);
    }
    if (cabin && (opening > 0 || inside)) {
      if (globalThis.ChumaChapterLift) boxes.push(...globalThis.ChumaChapterLift.entranceShell(liftDoor));
      else cab(boxes,liftDoor.y,0,false,called,1,0,liftDoor);
    }
    block(boxes, liftReader.x - .036, liftReader.y - .020, liftReader.z, .072, .034, .012,
      signal === 'green' ? 'green' : 'burgundy', signal ? 2.42 : 1.22);
    const { x, z } = liftReader;
    block(boxes, x-.082, 1.62, z+.015, .164, .31, .06, 'dark');
    for (const [bottom, direction] of [[1.659,-1], [1.786,1]]) {
      block(boxes, x-.015, bottom+.027, z+.005, .03, .061, .016, 'liftLamp', .79);
      for (let row = 0; row < 3; row++) {
        const w = .094-row*.029;
        const y = bottom+(direction > 0 ? .053+row*.014 : .041-row*.014);
        block(boxes, x-w/2, y, z+.004, w, .014, .016, 'liftLamp', 1);
      }
    }

    const seam = { yaw: -halfTurn * stairOpen, hingeX: stairDoor.x + stairDoor.w, hingeZ: stairDoor.z };
    boxes.push({ ...stairDoor, ...seam, shade: .87 });
    block(boxes, stairDoor.x + .086, 1.286, stairDoor.z - .021, .034, .111, .028, 'metal', .83, seam);
    block(boxes, stairDoor.x + .055, 1.338, stairDoor.z - .040, .122, .036, .040, 'metal', .99, seam);
    block(boxes, stairDoor.x + .211, 1.65, stairDoor.z - .015, .35, .29, .017, 'metal', 1.25, seam);
    for (let step = 0; step < 4; step++) {
      block(boxes, stairDoor.x + .26 + step*.061, 1.705 + step*.046, stairDoor.z - .021,
        .064, .052, .017, 'dark', .79, seam);
    }
  }

  function cabinGlance(camera, doorwayX, y) {
    return {x: doorwayX - (camera.x - doorwayX) * .75, y: y + 1.41, z: middle + (camera.x - doorwayX) * .132};
  }

  function readerDiode(subjects, reader) {
    if (typeof document === 'undefined') return;
    if (!greenDiode) {
      greenDiode = document.createElement('canvas');
      greenDiode.width = 14;
      greenDiode.height = 9;
      const paint = greenDiode.getContext('2d');
      paint.fillStyle = 'rgba(77, 255, 95, .18)';
      paint.fillRect(0, 0, 14, 9);
      paint.fillStyle = '#4dff5f';
      paint.fillRect(2, 2, 10, 5);
      paint.fillStyle = '#c9ffac';
      paint.fillRect(3, 2, 7, 2);
    }
    subjects.push({ ...reader, y: reader.y - .022, z: reader.z - .007, image: greenDiode,
      width: .085, height: .047, sideX: 1, sideZ: 0 });
  }

  function demonImage(art) {
    if (demonImages.has(art)) return demonImages.get(art);
    const body = art.sprite('mutant');
    if (typeof document === 'undefined') return body;
    const image = document.createElement('canvas');
    image.width = body.width;
    image.height = body.height + 8;
    const paint = image.getContext('2d');
    paint.drawImage(body, 0, 8);
    const pixels = paint.getImageData(0, 0, image.width, image.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const light = pixels.data[i] * .33 + pixels.data[i + 1] * .48 + pixels.data[i + 2] * .19;
      pixels.data[i] = light * .85 + 18;
      pixels.data[i + 1] = light * .40 + 7;
      pixels.data[i + 2] = light * .37 + 13;
    }
    paint.putImageData(pixels, 0, 0);
    for (const [left, side] of [[17, 1], [34, -1]]) {
      paint.save();
      paint.translate(left, 0);
      paint.scale(side, 1);
      paint.fillStyle = '#261a24';
      paint.beginPath();
      paint.moveTo(6, 14);
      paint.lineTo(-4, 13);
      paint.lineTo(-9, 8);
      paint.lineTo(-10, 1);
      paint.lineTo(-4, 6);
      paint.lineTo(1, 6);
      paint.closePath();
      paint.fill();
      paint.fillStyle = '#844841';
      paint.fillRect(-6, 6, 2, 3);
      paint.fillRect(-4, 8, 4, 2);
      paint.restore();
    }
    paint.fillStyle = '#f7683d';
    paint.fillRect(18, 20, 4, 2);
    paint.fillRect(28, 20, 4, 2);
    paint.fillStyle = '#ffcb81';
    paint.fillRect(19, 20, 2, 1);
    paint.fillRect(29, 20, 2, 1);
    demonImages.set(art, image);
    return image;
  }

  function corridorDemon(subjects, art, door, age) {
    if (age < .20) return;
    const run = clamp((age - .20) / .43);
    const gait = Math.sin(run * Math.PI * 5) * Math.sin(run * Math.PI);
    const reach = 1 - sweep((run - .83) / .17);
    subjects.push({
      image: demonImage(art), x: door.x + lerp(.65, -.06, run) + gait * .049,
      y: door.y + Math.abs(gait) * .125, z: door.z + lerp(-2.95, -.20, run),
      height: 1.94 - Math.abs(gait) * .13, width: 1.20 + .08 * gait,
      tiltX: -.29 * reach, flip: gait < 0, shade: .92 + run * .19,
    });
  }

  function foyerScene(s, map, boxes, subjects, art) {
    const {id, progress: p, hits, actionAge} = s;
    const {liftDoor: door, liftReader: reader} = map.foyer;
    const entering = id === 'enterLift';
    const selecting = id === 'selectEight';
    const scan = globalThis.ChumaPerfect.interactionTiming['card-use'];
    const openAfterScan = scan.contact + scan.doorDelay;
    const released = selecting ? 1 - (hits ? sweep((actionAge - .46) / .17) : 0)
      : entering ? 1 : s.liftUnlocked ? sweep((actionAge - openAfterScan) / .29) : 0;
    const unlocked = entering || selecting || s.liftUnlocked;
    drawFoyerFacade(map, boxes, { opening: .617 * released, signal: unlocked ? 'green' : undefined,
      inside: entering || selecting, called: selecting && hits > 0 && actionAge >= .16 });
    if (unlocked && id === 'cardReader') readerDiode(subjects, reader);

    const cabinEye = () => ({...eye(door.x,door.y+1.55,door.z+1.03,0,.091,'Лифт'),fov:49,
      lamps:[{x:door.x-.11,y:door.y+2.35,z:door.z+.47}]});
    if (selecting) {
      const camera = cabinEye();
      const panel = foyerPoint(door, 1.558 * foyerCabDepth, 1.28, middle + (5.905 - middle) * foyerCabWidth);
      lookAt(camera, panel, sweep(p / .28));
      if (hits) {
        corridorDemon(subjects, art, door, actionAge);
        lookAt(camera, { x: door.x - .07, y: door.y + 1.41, z: door.z - .40 }, sweep((actionAge - .20) / .23));
      }
      return {camera, boxes, subjects, aim: panel, label: 'ЛИФТ · 1-Й ЭТАЖ'};
    }

    const settled = lookAt(eye(.42, door.y + 1.55, door.z - .78, 0, 0, 'Лифт'), reader);
    if (entering) {
      const arrival = cabinEye();
      const move = sweep((p - .14) / .86);
      const turn = sweep(p / .42);
      const stride = Math.sin(Math.PI * move);
      const camera = eye(lerp(settled.x, arrival.x, move), lerp(settled.y, arrival.y, move) - stride * .035,
        lerp(settled.z, arrival.z, move), lerp(settled.yaw, arrival.yaw, turn),
        lerp(settled.pitch, arrival.pitch, turn), 'Лифт', stride * .66);
      camera.fov=lerp(64,arrival.fov,move);
      if (p>.55) camera.lamps=arrival.lamps;
      return {camera, boxes, subjects, label: 'КРАСНЫЙ ЛИФТ'};
    }

    const turn = sweep(p / .26);
    const move = sweep((p - .14) / .48);
    const stride = Math.sin(Math.PI * move);
    const hallDrop = (map.foyer.hallSteps.top - map.foyer.hallSteps.base) * (1-move);
    const camera = eye(lerp(lerp(map.foyer.hallEast-.54, .54, turn), settled.x, move),
      settled.y - hallDrop + stride * Math.sin(move * Math.PI * 6) * .024, lerp(.71, settled.z, move),
      lerp(-1.20, settled.yaw, turn), lerp(-.01, settled.pitch, turn), 'Подъезд', stride * .72);
    lookAt(camera, reader, move);
    return {camera, boxes, subjects, aim: reader, label: 'КРАСНЫЙ ЛИФТ'};
  }

  function landing(boxes) {
    const add = (...args) => block(boxes, ...args);
    add(90, 2.85, 4.7, 6, .15, 3.30, 'concrete', .82);
    add(90, 5.57, 4.7, 6, .14, 3.30, 'plaster', .78);
    for (const [x, w, z] of [[90, 6, 8], [90, .60, 4.68], [91.90, 4.10, 4.68]]) {
      add(x, 3, z, w, .97, .04, 'paint', .79);
      add(x, 3.97, z, w, 1.60, .04, 'plaster', .80);
      add(x, 3, z, w, .073, .055, 'wood', .65);
    }
    add(89.98, 3, 4.7, .07, 2.57, 3.30, 'plaster', .76);
    add(91.45, 5.50, 5.85, .58, .08, .27, 'lamp', .8);
    add(94.46, 5.50, 6.40, .52, .08, .24, 'lamp', .93);
    for (const [z, d] of [[4.7, 1.02], [6.94, 1.06]]) {
      add(95.93, 3, z, .10, 1.02, d, 'paint', .82);
      add(95.93, 4.02, z, .10, 1.55, d, 'plaster', .88);
    }
    add(95.93, 5.33, 5.72, .10, .24, 1.22, 'plaster', .85);
    for (const z of [5.66, 6.94]) add(95.90, 3, z, .15, 2.36, .061, 'metal', .98);
    add(95.90, 5.31, 5.66, .15, .065, 1.34, 'metal', .93);
    add(95.885, 4.74, 7.19, .040, .42, .34, 'dark', .94);
    digit(add, 95.87, 4.83, 7.46, .045, 3, 'screen', 1.04);
  }

  function controls(add, called, floor) {
    add(1.622, .88, 5.845, .047, .70, .31, 'metal', 1.38);
    add(1.602, 1.43, 5.877, .046, .111, .239, 'dark', .84);
    digit(add, 1.584, 1.448, 6.036, .014, floor, 'lamp', 1.18);
    for (let number = 1; number <= 8; number++) {
      const y = .96 + Math.floor((number - 1) / 2) * .100;
      const z = 6.014 - ((number - 1) % 2) * .108;
      add(1.588, y - .018, z - .047, .036, .080, .083, 'dark', .95);
      add(1.577, y - .010, z - .043, .021, .064, .074, called && number === 8 ? 'lamp' : 'metal', 1.22);
      digit(add, 1.563, y, z + .007, .010, number, called && number === 8 ? 'dark' : 'screen', 1.17);
    }
    add(1.644, 1.845, 6.050, .038, .269, .585, 'dark', .87);
    digit(add, 1.625, 1.889, 6.382, .037, floor, 'lamp', 1.19);
  }

  function cab(boxes, y, opening, torn, called, floor, tilt, foyerDoor) {
    const attitude = {tiltX: tilt, pivotY: y, pivotZ: middle};
    const lowerCab = foyerDoor && foyerBox(boxes, foyerDoor);
    const add = lowerCab
      ? (x, height, z, w, h, d, material, shade) => lowerCab(x * foyerCabDepth, height,
        middle + (z - middle) * foyerCabWidth, w * foyerCabDepth, h, d * foyerCabWidth, material, shade)
      : (x, height, ...args) => block(boxes, cabX + x, y + height, ...args, attitude);
    add(.005, -.08, 5.62, 1.759, .080, 1.42, 'metal', .93);
    add(.021, -.004, 5.73, 1.706, .01, 1.199, 'grate', .82);
    add(-.069, -.06, 5.716, .157, .067, 1.238, 'metal', 1.12);
    add(1.672, 0, 5.62, .095, 2.35, 1.42, 'burgundy', 1.52);
    for (const z of [5.62, 6.96]) {
      add(.00, 0, z, 1.68, 2.35, .080, 'burgundy', z < middle ? 1.34 : 1.20);
      add(.13, .90, z < middle ? z + .075 : z - .045, 1.54, .045, .045, 'metal', 1.30);
      add(.11, .13, z < middle ? z + .076 : z - .033, 1.57, .025, .033, 'metal', .93);
      for (const x of [.15, .54, 1.15]) {
        add(x, 1.01, z < middle ? z + .074 : z - .007, .021, .88, .014, 'burgundy', .82);
      }
    }
    add(1.626, .90, 5.69, .046, .041, 1.28, 'metal', 1.27);
    add(1.635, .108, 5.73, .038, .105, 1.22, 'metal', .62);
    add(.014, 2.267, 5.65, 1.72, .080, .182, 'metal', .85);
    add(.014, 2.267, 6.824, 1.72, .080, .218, 'metal', .84);
    add(.014, 2.266, 5.827, torn ? .460 : 1.725, .081, 1.0, 'metal', .95);
    add(.117, 2.247, 6.089, .249, .034, .354, 'lamp', torn ? .76 : 1.06);

    if (torn) {
      add(1.58, 2.230, 5.828, .173, .158, .991, 'metal', .93);
      add(.393, 2.155, 5.802, .22, .102, .29, 'metal', .92);
      add(.595, 2.190, 5.802, .14, .077, .16, 'metal', 1.12);
      add(1.315, 2.195, 6.533, .277, .080, .320, 'metal', .81);
      add(1.405, 2.073, 6.736, .173, .150, .116, 'metal', .84);
      add(.651, 2.44, 5.70, .89, .054, .063, 'rail', .85);
      add(1.50, 2.437, 5.68, .055, 1.55, .050, 'rail', .88);
      add(.56, 4.00, 5.73, 1.48, .105, 1.21, 'dark', .55);
      add(1.921, 2.31, 5.62, .093, 1.70, 1.4, 'dark', .79);
    }
    add(-.005, .012, 5.635, .090, 2.30, .087, 'metal', .83);
    add(-.005, .012, 6.939, .09, 2.30, .089, 'metal', .84);
    add(-.005, 2.273, 5.635, .092, .081, 1.39, 'metal', .76);
    if (!foyerDoor) doorPair(add, cabDoorOffset, opening, torn);
    controls(add, called, floor);
  }

  function looseRoof(boxes, y, age) {
    for (const [x, z, w, d, direction] of [[.62, 5.85, .23, .14, -1], [1.01, 6.72, .29, .12, 1],
      [1.27, 5.90, .10, .086, -1], [.49, 6.39, .13, .15, 1]]) {
      const debrisX = cabX + x - age * (.36 + w);
      const debrisZ = z + direction * age * .28;
      const debrisY = y + Math.max(.02, 2.26 + w - age ** 2 * 7.7);
      block(boxes, debrisX, debrisY, debrisZ, w, .034, d, 'metal', .88,
        {tiltX: direction * Math.min(age * 5, 2.4), yaw: direction * age * 3.2});
    }
  }

  function attacker(s, boxes, subjects, art, y, fallenAge) {
    const {progress: p, hits, actionAge} = s;
    const fall = fallenAge === null ? 0 : sweep(fallenAge / .39);
    const descend = sweep(p / .68);
    const flinch = fallenAge === null && hits === 1 ? 1 - sweep(actionAge / .24) : 0;
    const x = cabX + 1.14 + flinch * .09 + fall * .15;
    const z = middle - .039 - flinch * .12 + fall * .50;
    const height = lerp(1.72, 1.09, fall);
    const bottom = y + lerp(2.79 - 1.74 * descend, .032, fall);
    const aim = {x, y: bottom + lerp(.96, .18, fall), z};
    const image = art.actor?.('guard', 0)?.image || art.sprite('guard');
    const lie = fall ? {sideX: Math.sin(fall * halfTurn), sideZ: -Math.cos(fall * halfTurn)} : {};
    subjects.push({x, y: bottom, z, width: lerp(.80, .72, fall), height, tiltX: -1.51 * fall,
      image, shade: .91, primary: fallenAge === null, ...lie});
    if (hits || fallenAge !== null) {
      const age = fallenAge ?? actionAge;
      for (let i = 0; i < 14; i++) {
        const angle = i * 2.4;
        const drip = Math.min(age, .49 + (i % 4) * .025);
        const size = .022 + (i % 5) * .012;
        const reach = .26 + drip * (1.3 + i % 4 * .2);
        const xx = clamp((1.10 + Math.sin(angle) * reach) / 1.67) * 1.67;
        const zz = middle + Math.cos(angle) * reach * .61;
        const yy = Math.max(.016, 1.84 + Math.sin(angle * 2) * .36 - drip ** 2 * 8.53);
        block(boxes, cabX + xx, y + yy, zz, size, yy > .04 ? size * 1.8 : .013, size, 'burgundy', 1.38 + i % 3 * .19);
      }
    }
    if (fallenAge !== null) {
      const pool = sweep(fallenAge / .65);
      for (const [dx, dz, w, d] of [[.96, -.35, .47, .38], [1.01, -.20, .58, .26], [1.16, -.01, .28, .40]]) {
        block(boxes, cabX + dx, y + .013, middle + dz, w * pool + .005, .008, d * pool + .005, 'burgundy', 1.63);
      }
    }
    return aim;
  }

  function scene(s, map, art) {
    const boxes = [], subjects = [];
    const {id, progress: p, hits, actionAge, time} = s;
    if (id === 'cardReader' || id === 'enterLift' || id === 'selectEight') {
      return foyerScene(s, map, boxes, subjects, art);
    }

    const inFight = id === 'roofFight';
    const crashing = id === 'crash';
    const prying = id === 'pry';
    const exiting = id === 'exitLift';
    const wrecked = crashing || prying || exiting;
    const riding = id === 'ride';
    const stopped = riding && p >= rideStop;
    const rise = riding ? sweep(p / rideStop) : 0;
    const drop = crashing ? sweep(p * 1.42) : 0;
    const y = wrecked ? lerp(6, stoppedCab, crashing ? drop : 1) : inFight ? 6 : -3 + 9 * rise;
    const floor = wrecked ? (crashing && drop < .77 ? 4 : floorThree)
      : inFight ? 4 : riding ? 1 + Math.min(3, Math.floor(p * 4)) : 1;
    const torn = wrecked || inFight && p > .12;
    const cant = wrecked ? .082 * (crashing ? drop : 1) : 0;
    const opening = exiting ? .565 : prying ? .171 + (hits ? .394 * sweep(actionAge / .26) : 0)
      : crashing ? .171 * sweep((p - .56) / .36) : 0;

    if (wrecked) landing(boxes);
    cab(boxes, y, opening, torn, true, floor, cant);

    const shake = crashing ? Math.sin(p * 36) * Math.sin(Math.PI * p) : 0;
    let camera = eye(cabX + .48, y + 1.55 + shake * .079, middle + shake * .024, halfTurn,
      -.09 + shake * .096, 'Лифт', Math.abs(shake) * .57, cant + shake * .055);
    const panel = {x: cabX + 1.558, y: y + 1.28, z: 5.905};
    const roof = {x: cabX + 1.19, y: y + 2.22, z: middle};
    let aim;
    let screenBlood = 0;
    if (riding) {
      const bounce = stopped ? 0 : Math.sin(time * 16) * Math.sin(p / rideStop * Math.PI);
      const lookAhead = sweep(p / .22);
      camera.x = cabX + lerp(entryDepth * foyerCabDepth + cabDoorOffset, .48, lookAhead);
      camera.y += bounce * .012;
      lookAt(camera, panel);
      lookAt(camera, {x: cabX + 1.624, y: y + 1.84, z: 6.19}, lookAhead);
      lookAt(camera, cabinGlance(camera, cabX + cabDoorOffset, y), 1 - lookAhead);
      lookAt(camera, roof, sweep((p - .91) / .09));
    } else if (inFight) {
      const fallen = hits >= Math.max(2, s.required || 0);
      if (torn) {
        looseRoof(boxes, y, Math.min(.60, (p - .12) * 1.3));
        aim = attacker(s, boxes, subjects, art, y, fallen ? actionAge : null);
      }
      lookAt(camera, roof);
      if (aim) lookAt(camera, aim, sweep((p - .12) / .14));
      if (fallen) screenBlood = Math.max(0, .66 - actionAge * 1.13);
      else if (hits) screenBlood = Math.max(0, .21 - actionAge * .80);
    } else if (wrecked) {
      looseRoof(boxes, y, .60);
      attacker({...s, progress: 1}, boxes, subjects, art, y, crashing ? .24 + p * .70 : 1);
      const turn = crashing ? sweep((p - .30) / .69) : 1;
      camera.yaw = lerp(halfTurn, 3 * halfTurn, turn);
      camera.pitch += crashing ? lerp(-.30, -.15, turn) * Math.sin(Math.PI * p) : 0;
      if (crashing) screenBlood = .58 * (1 - sweep(p / .83));
      if (prying) {
        aim = {x: cabX + .025, y: y + 1.48, z: middle};
        camera.x -= hits ? .064 * Math.sin(Math.PI * sweep(actionAge / .34)) : 0;
        lookAt(camera, aim);
      }
      if (exiting) {
        const walk = sweep(p);
        camera = eye(lerp(cabX + .48, 93.90, walk), lerp(y + 1.55, 4.56, sweep(p / .58))
          + Math.sin(p * 4 * Math.PI) * .037 * Math.sin(Math.PI * p), middle, -halfTurn, -.09 * (1 - walk),
          'Третий этаж', .89 * Math.sin(Math.PI * p), cant * (1 - walk));
      }
    }
    const label = stopped ? 'ЛИФТ · ОСТАНОВКА НА 4-М' : 'ЛИФТ · ' + floor + '-Й ЭТАЖ';
    return {camera, boxes, subjects, aim, label, screenBlood};
  }

  globalThis.ChumaPerfectLift = {scene, drawFoyerFacade};
})();
