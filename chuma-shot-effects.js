(function () {
  "use strict";

  const NEAR = .045;
  const FAR = 180;
  const EPSILON = 1e-8;
  const SHELL_LIFE = .73;
  const HUD_HEIGHT = 28;
  const AXES = [0, 1, 2];
  const TRANSPARENT = new Set(["grate", "rail"]);
  const CHIP = [
    ".........",
    "....a....",
    "..aabb...",
    "..bccb.a.",
    ".abcddba.",
    "..cddcb..",
    "...bbca..",
    "..a......",
    ".........",
  ];
  const BRASS = [
    ".oooo.",
    "ohhhoo",
    "olllbo",
    ".oooo.",
  ];
  const chipColors = { a:"#9f856e", b:"#635044", c:"#302624", d:"#130f11" };
  const brassColors = { o:"#4b3324", h:"#eac16e", l:"#b9803d", b:"#785027" };

  const subtract = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [
    a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0],
  ];

  function paintPixels(ctx, pattern, palette, pixel) {
    for (let y = 0; y < pattern.length; y++) {
      for (let x = 0; x < pattern[y].length; x++) {
        const color = palette[pattern[y][x]];
        if (color) {
          ctx.fillStyle = color;
          pixel(x, y);
        }
      }
    }
  }

  function chipImage() {
    const image = document.createElement("canvas");
    image.width = image.height = CHIP.length;
    const ctx = image.getContext("2d");
    paintPixels(ctx, CHIP, chipColors, (x, y) => ctx.fillRect(x, y, 1, 1));
    return image;
  }

  function aimRay(camera, aim, view) {
    const {x, y, z, yaw = 0, pitch = 0, roll = 0} = camera;
    const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
    const sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch);
    const forward = [sinYaw*cosPitch, sinPitch, cosYaw*cosPitch];
    if (!aim) return forward;

    // Project the forward vector to read the viewport center in canvas pixels.
    const center = view.project(x + forward[0], y + forward[1], z + forward[2], camera);
    const fov = Math.max(25, Math.min(120, camera.fov || 64));
    const focal = center.y / Math.tan(fov * Math.PI / 360);
    const right = (aim.x - center.x) / focal;
    const up = (center.y - aim.y) / focal;
    const horizontal = right*Math.cos(roll) + up*Math.sin(roll);
    const vertical = up*Math.cos(roll) - right*Math.sin(roll);
    const along = cosPitch - vertical*sinPitch;
    return [
      along*sinYaw + horizontal*cosYaw,
      sinPitch + vertical*cosPitch,
      along*cosYaw - horizontal*sinYaw,
    ];
  }

  function triangles(points) {
    const result = [];
    const origin = points[0];
    for (let i = 1; i < points.length - 1; i++) {
      const along = subtract(points[i], origin);
      const across = subtract(points[i + 1], origin);
      const perpendicular = cross(along, across);
      const length = Math.hypot(...perpendicular);
      if (length > EPSILON) {
        result.push({ origin, along, across, normal:perpendicular.map(value => value / length) });
      }
    }
    return result;
  }

  function triangleHit(eye, ray, triangle, limit) {
    const {origin, along, across, normal} = triangle;
    const h = cross(ray, across);
    const determinant = dot(along, h);
    if (Math.abs(determinant) < EPSILON) return null;
    const offset = subtract(eye, origin);
    const u = dot(offset, h) / determinant;
    if (u < -EPSILON || u > 1 + EPSILON) return null;
    const q = cross(offset, along);
    const v = dot(ray, q) / determinant;
    if (v < -EPSILON || u + v > 1 + EPSILON) return null;
    const depth = dot(across, q) / determinant;
    if (depth < NEAR || depth >= limit) return null;
    return { depth, normal: determinant > 0 ? normal : normal.map(value => -value) };
  }

  function bounds(box) {
    return { min:[box.x,box.y,box.z], max:[box.x+box.w,box.y+box.h,box.z+box.d] };
  }

  function boundsHit(eye, ray, {min, max}, limit) {
    let entry = -Infinity, exit = Infinity;
    let entryAxis, exitAxis;
    for (const axis of AXES) {
      if (Math.abs(ray[axis]) < EPSILON) {
        if (eye[axis] < min[axis] || eye[axis] > max[axis]) return null;
        continue;
      }
      const a = (min[axis] - eye[axis]) / ray[axis];
      const b = (max[axis] - eye[axis]) / ray[axis];
      const first = Math.min(a, b), last = Math.max(a, b);
      if (first > entry) { entry = first; entryAxis = axis; }
      if (last < exit) { exit = last; exitAxis = axis; }
      if (entry > exit || exit < NEAR || entry >= limit) return null;
    }
    const fromOutside = entry >= NEAR;
    const depth = fromOutside ? entry : exit;
    if (depth >= limit) return null;
    const axis = fromOutside ? entryAxis : exitAxis;
    const normal = [0, 0, 0];
    normal[axis] = -Math.sign(ray[axis]);
    return { depth, normal };
  }

  function transformedBox(box) {
    const {x, y, z, w, h, d, yaw = 0, tiltX = 0, hingeX = x, hingeZ = z, pivotY = y, pivotZ = z,
      topInset: [left, right, near, far] = [0, 0, 0, 0]} = box;
    const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
    const sinTilt = Math.sin(tiltX), cosTilt = Math.cos(tiltX);
    function transform([px, py, pz]) {
      const dx = px - hingeX, dz = pz - hingeZ;
      const rx = hingeX + dx*cosYaw - dz*sinYaw;
      const rz = hingeZ + dx*sinYaw + dz*cosYaw;
      const dy = py - pivotY, nearZ = rz - pivotZ;
      return [rx, pivotY + dy*cosTilt - nearZ*sinTilt, pivotZ + dy*sinTilt + nearZ*cosTilt];
    }
    const [a,b,c,e,f,g,j,k] = [
      [x,y,z], [x+w,y,z], [x+w-right,y+h,z+near], [x+left,y+h,z+near],
      [x,y,z+d], [x+w,y,z+d], [x+w-right,y+h,z+d-far], [x+left,y+h,z+d-far],
    ].map(transform);
    return [[a,b,c,e], [f,g,j,k], [a,f,k,e], [b,g,j,c], [e,c,j,k], [a,b,g,f]].flatMap(triangles);
  }

  function opaqueBox(box) {
    return !box.glazing && !TRANSPARENT.has(box.material) && box.w > 0 && box.h > 0 && box.d > 0;
  }

  function create(map, view) {
    const walls = (map.faces || []).filter(face => !TRANSPARENT.has(face.material)).flatMap(face => triangles(face.points));
    const solids = (map.boxes || []).filter(opaqueBox).map(bounds);
    const image = chipImage();
    const marks = [];
    const shells = [];

    function shot(camera, aim, boxes, event) {
      const serial = event.serial || 0;
      shells.push({ started:performance.now(), variation:(serial * 37 % 11) / 10 });
      if (event.hit) return;

      const eye = [camera.x, camera.y, camera.z];
      const ray = aimRay(camera, aim, view);
      let nearest = null;
      const remember = hit => { if (hit) nearest = hit; };
      const tryTriangle = face => remember(triangleHit(eye, ray, face, nearest?.depth ?? FAR));
      const tryBounds = solid => remember(boundsHit(eye, ray, solid, nearest?.depth ?? FAR));
      for (const wall of walls) tryTriangle(wall);
      for (const solid of solids) tryBounds(solid);
      for (const box of boxes || []) {
        if (!opaqueBox(box)) continue;
        if (box.yaw || box.tiltX || box.topInset) transformedBox(box).forEach(tryTriangle);
        else tryBounds(bounds(box));
      }
      if (!nearest || Math.abs(nearest.normal[1]) > .12) return;

      const {normal, depth} = nearest;
      const width = Math.min(.23, Math.max(.105, depth * .039));
      // Keep the chip above the wall's raised texture overlays while preserving the original aim ray.
      const offset = .032 / Math.max(.22, -dot(ray, normal));
      const [x, y, z] = eye.map((value, axis) => value + ray[axis] * (depth-offset));
      const sideLength = Math.hypot(normal[0], normal[2]);
      marks.push({ normal, centerY:y, sprite:{
        x, y:y-width/2, z, image, width, height:width,
        sideX:normal[2]/sideLength, sideZ:-normal[0]/sideLength, flip:Boolean(serial % 2), shade:.80,
      } });
    }

    function subjects(camera, _time, drawn) {
      for (const {normal, centerY, sprite} of marks) {
        const side = [camera.x - sprite.x, camera.y - centerY, camera.z - sprite.z];
        if (dot(normal, side) > 0) drawn.push(sprite);
      }
    }

    function drawShells(ctx, _time) {
      const now = performance.now();
      const { width, height } = ctx.canvas;
      const previousFill = ctx.fillStyle;
      for (let i = shells.length - 1; i >= 0; i--) {
        const {started, variation} = shells[i];
        const age = Math.max(0, (now-started)/1000);
        if (age >= SHELL_LIFE) {
          shells.splice(i, 1);
          continue;
        }
        const x = width * (.565 + (.29 + .09*variation) * age);
        const y = height * (.59 - (.25 + .09*variation)*age + .93*age*age);
        const angle = (1 + variation*1.35) + age * (17 + 6*variation);
        const cosine = Math.cos(angle), sine = Math.sin(angle);
        paintPixels(ctx, BRASS, brassColors, (column, row) => {
          const u = column - 2.5, v = row - 1.5;
          const px = Math.round(x + u*cosine - v*sine);
          const py = Math.round(y + u*sine + v*cosine);
          if (py < height - HUD_HEIGHT) ctx.fillRect(px, py, 1, 1);
        });
      }
      ctx.fillStyle = previousFill;
    }

    function reset() {
      marks.length = 0;
      shells.length = 0;
    }

    return { shot, subjects, drawShells, reset };
  }

  globalThis.ChumaShotEffects = { create };
})();
