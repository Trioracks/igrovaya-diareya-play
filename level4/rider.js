(() => {
  const { images } = window.Level4Art;
  const helmetBand = { ride: [40, 59], windup: [42, 59], strike: [38, 56], recover: [39, 57] };

  function drawFilya(ctx, sprite, wind, phase) {
    const hemLeft = 30;
    const hemTop = 33;
    const hemBottom = 43;
    ctx.drawImage(sprite, 0, 0, sprite.width, hemTop, 0, 0, sprite.width, hemTop);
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

  function drawRival(ctx, sprite, pose, flip, small) {
    const [left, right] = helmetBand[pose];
    const cut = 15;
    ctx.drawImage(sprite, 0, cut, sprite.width, sprite.height - cut, 0, cut, sprite.width, sprite.height - cut);
    ctx.drawImage(sprite, 0, 0, left, cut, 0, 0, left, cut);
    ctx.drawImage(sprite, right, 0, sprite.width - right, cut, right, 0, sprite.width - right, cut);
    if (small) return;
    ctx.save();
    if (flip) {
      ctx.translate(sprite.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(images['rival-ride'], 40, 0, 19, cut, 40, 0, 19, cut);
    ctx.restore();
  }

  function distantHelmet(ctx, x, y, height, opacity) {
    const w = Math.max(2, Math.round(height * .20));
    const h = Math.max(2, Math.round(height * .20));
    const left = Math.round(x - w / 2);
    const top = Math.round(y - height);
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = '#33293f';
    ctx.fillRect(left, top + 1, w, h - 1);
    ctx.fillStyle = '#a294ac';
    ctx.fillRect(left + (w > 2 ? 1 : 0), top, Math.max(1, w - 1), 1);
    ctx.fillStyle = '#655674';
    ctx.fillRect(left, top + 1, w, 1);
    ctx.restore();
  }

  function draw(ctx, x, y, height, { lean = 0, roll = 0, rival = false, pose = 'ride', flip = false, compression = 0, wind = 0, phase = 0, opacity = 1, kick = null } = {}) {
    const sprite = kick ? images[kick] : rival ? images[`rival-${pose}`] : images.filya;
    const width = Math.round(height * sprite.width / sprite.height);
    const model = rival ? images.rival : images.filya;
    const shadowWidth = height * model.width / model.height * .8;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = '#141321';
    if (opacity === 1) {
      ctx.globalAlpha = .68;
      ctx.fillRect(-Math.round(shadowWidth / 2), 0, Math.round(shadowWidth), Math.max(1, Math.round(height / 27)));
      ctx.fillRect(-Math.round(shadowWidth / 3), -1, Math.round(shadowWidth * .66), Math.max(1, Math.round(height / 13)));
    }
    ctx.globalAlpha = opacity;
    ctx.rotate(roll);
    if (flip) ctx.scale(-1, 1);
    ctx.transform(1, 0, -lean * .15, 1, 0, 0);
    ctx.translate(Math.round(-width / 2), -height + compression);
    ctx.scale(width / sprite.width, (height - compression) / sprite.height);
    const smallRival = rival && height < 22 && roll === 0;
    if (rival) drawRival(ctx, sprite, pose, flip, smallRival);
    else if (kick || wind === 0) ctx.drawImage(sprite, 0, 0);
    else drawFilya(ctx, sprite, wind, phase);
    ctx.restore();
    if (smallRival) distantHelmet(ctx, x, y, height, opacity);
  }

  window.Level4Rider = { draw };
})();
