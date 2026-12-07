(() => {
  const { images } = window.Level4Art;
  const rivalFrames = { normal: {}, mirrored: {} };
  const raceFrames = [];
  const colors = [
    { visor: '#e5b16b', jacket: '#ac6046', seam: '#f3bb7e' },
    { visor: '#bbdacc', jacket: '#487a80', seam: '#aac6bc' },
    { visor: '#e6d9aa', jacket: '#708447', seam: '#c4ca71' },
  ];
  const helmet = { x: 41, width: 18, height: 15 };
  const poseHeads = { ride: [41, 59], windup: [42, 60], strike: [38, 58], recover: [39, 58] };

  function rivalFrame(pose, flip) {
    const source = images[`rival-${pose}`];
    const frames = flip ? rivalFrames.mirrored : rivalFrames.normal;
    if (frames[pose]) return frames[pose];

    const frame = document.createElement('canvas');
    frame.width = source.width;
    frame.height = source.height;
    const paint = frame.getContext('2d');
    if (flip) paint.setTransform(-1, 0, 0, 1, frame.width, 0);
    paint.drawImage(source, 0, 0);
    paint.resetTransform();

    // The rider faces down the road while only the body and chain arm change pose.
    const [left, right] = poseHeads[pose];
    paint.clearRect(flip ? frame.width - right : left, 0, right - left, helmet.height);
    paint.clearRect(helmet.x, 0, helmet.width, helmet.height);
    paint.drawImage(images['rival-ride'], helmet.x, 0, helmet.width, helmet.height,
      helmet.x, 0, helmet.width, helmet.height);
    frames[pose] = frame;
    return frame;
  }

  function raceFrame(variant) {
    if (raceFrames[variant]) return raceFrames[variant];
    const base = rivalFrame('ride', false);
    const frame = document.createElement('canvas');
    frame.width = base.width;
    frame.height = base.height;
    const paint = frame.getContext('2d');
    const ink = colors[variant];
    paint.drawImage(base, 0, 0);
    paint.globalCompositeOperation = 'source-atop';
    paint.globalAlpha = .67;
    paint.fillStyle = ink.jacket;
    paint.fillRect(30, 17, 40, 11);
    paint.fillRect(38, 28, 24, 5);
    paint.globalAlpha = .87;
    paint.fillStyle = ink.seam;
    paint.fillRect(33, 17, 8, 2);
    paint.fillRect(59, 17, 7, 2);
    paint.fillRect(45, 28, 10, 2);
    paint.fillStyle = ink.visor;
    paint.fillRect(44, 5, 12, 3);
    raceFrames[variant] = frame;
    return frame;
  }

  function drawFilya(ctx, sprite, wind, phase, tuck) {
    const hemLeft = 30;
    const hemTop = 33;
    const hemBottom = 43;
    const drop = Math.round(tuck * 5);
    ctx.drawImage(sprite, 0, 0, sprite.width, hemTop, 0, drop, sprite.width, hemTop - drop);
    ctx.drawImage(sprite, 0, hemBottom, sprite.width, sprite.height - hemBottom,
      0, hemBottom, sprite.width, sprite.height - hemBottom);
    ctx.drawImage(sprite, 0, hemTop, hemLeft, hemBottom - hemTop,
      0, hemTop, hemLeft, hemBottom - hemTop);
    for (let y = hemTop; y < hemBottom; y++) {
      const slack = (y - hemTop) / (hemBottom - hemTop - 1);
      const shift = Math.round(wind * slack * (1.1 + 1.65 * Math.sin(phase - slack * 1.5)));
      const span = sprite.width - hemLeft;
      ctx.drawImage(sprite, hemLeft, y, span, 1, hemLeft, y, span + shift, 1);
    }
  }

  function draw(ctx, x, y, height, { lean = 0, roll = 0, rival = false, pose = 'ride', flip = false, compression = 0, wind = 0, phase = 0, opacity = 1, kick = null, airborne = false, livery, tuck = 0 } = {}) {
    const sprite = livery !== undefined ? raceFrame(livery) : kick ? images[kick] : rival ? rivalFrame(pose, flip) : images.filya;
    const width = Math.round(height * sprite.width / sprite.height);
    const model = rival ? images.rival : images.filya;
    const shadowWidth = height * model.width / model.height * .8;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = '#141321';
    if (opacity === 1 && !airborne) {
      ctx.globalAlpha = .68;
      ctx.fillRect(-Math.round(shadowWidth / 2), 0, Math.round(shadowWidth), Math.max(1, Math.round(height / 27)));
      ctx.fillRect(-Math.round(shadowWidth / 3), -1, Math.round(shadowWidth * .66), Math.max(1, Math.round(height / 13)));
    }
    ctx.globalAlpha = opacity;
    ctx.rotate(roll);
    if (flip && (!rival || kick)) ctx.scale(-1, 1);
    ctx.transform(1, 0, -lean * .15, 1, 0, 0);
    ctx.translate(Math.round(-width / 2), -height + compression);
    ctx.scale(width / sprite.width, (height - compression) / sprite.height);
    if (rival || kick || wind === 0) ctx.drawImage(sprite, 0, 0);
    else drawFilya(ctx, sprite, wind, phase, tuck);
    ctx.restore();
  }

  function drawDrift(ctx, x, y, height, bank, returning, airborne) {
    const strength = Math.abs(bank);
    const frame = returning ? 3 : strength > .60 ? 2 : strength > .30 ? 1 : 0;
    const row = bank < 0 ? 0 : 1;
    const scale = height / 84;
    if (!airborne) {
      ctx.fillStyle = '#141321a8';
      ctx.fillRect(Math.round(x - 9 * scale), Math.round(y - 1), Math.round(18 * scale), Math.max(1, Math.round(3 * scale)));
    }
    ctx.drawImage(images['filya-drift-atlas'], frame * 136, row * 84, 136, 84,
      Math.round(x - 68 * scale), Math.round(y - 83 * scale), Math.round(136 * scale), Math.round(84 * scale));
  }

  function drawStunt(ctx, view, x, z, stunt) {
    const { progress, lift, advance, flip } = stunt;
    const separate = Math.min(1, progress / .10, (1 - progress) / .12);
    const [bikeX, bikeY] = view.project(x, 0, z);
    const scale = view.scaleAt(z);
    if (stunt.mounted) {
      ctx.fillStyle = '#17152594';
      ctx.beginPath();
      ctx.ellipse(bikeX, bikeY, 8.5 * scale, 1.6 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      const depth = z + advance;
      const [xOnScreen, yOnScreen] = view.project(x, lift, depth);
      draw(ctx, xOnScreen, yOnScreen, Math.round(34 * view.scaleAt(depth)), {
        airborne: true, roll: -.16 * Math.sin(progress * Math.PI * 2),
      });
      return;
    }
    if (separate < 1) draw(ctx, bikeX, bikeY, Math.round(34 * scale), { opacity: 1 - separate });

    ctx.save();
    ctx.globalAlpha = separate;
    ctx.fillStyle = '#17152594';
    ctx.beginPath();
    ctx.ellipse(bikeX, bikeY, 8 * scale, 1.6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    const motorcycle = images['filya-stunt-bike'];
    const bikeHeight = 22 * scale;
    const bikeWidth = bikeHeight * motorcycle.width / motorcycle.height;
    ctx.drawImage(motorcycle, Math.round(bikeX - bikeWidth / 2), Math.round(bikeY - bikeHeight),
      Math.round(bikeWidth), Math.round(bikeHeight));

    const pose = flip ? (progress < .27 ? 'push' : progress < .66 ? 'tuck' : 'land') : progress < .56 ? 'push' : 'land';
    const body = images[`filya-stunt-${pose}`];
    const [riderX, riderY] = view.project(x, 4 + lift, z + advance);
    const riderScale = view.scaleAt(z + advance);
    let height = 22;
    if (flip && pose === 'push') height -= 6 * Math.max(0, (progress - .10) / .17);
    if (pose === 'tuck') height = 16.8 + 3.4 * Math.sin(Math.PI * (progress - .27) / .39);
    if (pose === 'land') height = 22 + 3.5 * progress;
    const bodyHeight = height * riderScale;
    const bodyWidth = bodyHeight * body.width / body.height;
    ctx.drawImage(body, Math.round(riderX - bodyWidth / 2), Math.round(riderY - bodyHeight),
      Math.round(bodyWidth), Math.round(bodyHeight));
    ctx.restore();
  }

  window.Level4Rider = { draw, drawDrift, drawStunt };
})();
