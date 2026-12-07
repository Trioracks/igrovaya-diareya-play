(() => {
  const { images } = window.Level4Art;
  const clamp = value => Math.max(0, Math.min(1, value));
  const lampColors = ['67,137,255', '255,59,86'];

  function blastAt(motion) {
    const patrols = motion.getaway?.tail.patrols;
    if (!patrols) return null;
    const wreck = patrols.find(patrol => patrol.blastAge >= -.55 && patrol.blastAge < 3.10);
    if (!wreck) return null;
    const age = wreck.blastAge;
    const push = clamp((age + .55) / .42);
    const settle = clamp((2.45 - age) / .80);
    return {
      age, side: Math.sign(wreck.lane), focus: push * push * (3 - 2 * push) * settle,
      flash: age < 0 ? 0 : (1 - clamp(age / .54)) ** 1.5,
      shake: age < 0 ? 0 : (1 - clamp(age / .96)) ** 1.2,
      heat: age < 0 ? 0 : (1 - clamp(age / 1.72)) ** 1.45,
    };
  }

  function glow(ctx, x, y, radius, color, intensity) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, `rgba(${color},${intensity})`);
    light.addColorStop(.38, `rgba(${color},${intensity * .48})`);
    light.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }

  function draw(ctx, view, x, z, time, { rear = false, phase = 0, roll = 0, wreck = false, braking = 0 } = {}) {
    if (z <= view.distance) return;
    const [sx, foot] = view.project(x, 0, z);
    const scale = view.scaleAt(z);
    const height = Math.max(2, Math.round(26 * scale));
    const width = Math.max(3, Math.round(height * 96 / 80));
    const step = Math.floor((time + phase) * 6.5) % 2;
    const color = lampColors[step];
    const [rx, ry] = view.project(x + (step ? 9 : -9), .1, z);
    if (sx + width < 0 || sx - width > ctx.canvas.width) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.translate(rx, ry);
    ctx.scale(1, .32);
    glow(ctx, 0, 0, 4 + 39 * scale, color, wreck ? .18 : .45);
    ctx.restore();

    ctx.save();
    ctx.translate(Math.round(sx), Math.round(foot));
    if (roll) ctx.rotate(roll);
    ctx.fillStyle = '#14131fbb';
    ctx.fillRect(-Math.round(width * .46), -1, Math.round(width * .92), Math.max(1, Math.round(2 * scale)));
    if (wreck) ctx.filter = 'brightness(.78) saturate(.72)';
    ctx.drawImage(images[rear ? 'patrol-car-rear' : 'patrol-car-front'], step * 96, 0, 96, 80,
      -Math.round(width / 2), -height, width, height);
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'screen';
    glow(ctx, (step ? 1 : -1) * width * .10, -height * .945, 2 + scale * 9.5, color, wreck ? .44 : .85);
    if (rear && braking > .02) {
      for (const side of [-1, 1]) {
        const x = side * width * .34;
        const y = -height * .38;
        glow(ctx, x, y, 3 + 8.5 * scale, '253,42,59', braking * .86);
        ctx.fillStyle = `rgba(255,137,123,${braking})`;
        ctx.fillRect(Math.round(x - 2 * scale), Math.round(y), Math.max(2, Math.round(4 * scale)), Math.max(1, Math.round(scale)));
      }
    }
    if (wreck) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#a4a3b6b8';
      ctx.lineWidth = Math.max(1, scale);
      ctx.beginPath();
      ctx.moveTo(-width * .34, -height * .43);
      ctx.lineTo(-width * .11, -height * .54);
      ctx.lineTo(width * .10, -height * .47);
      ctx.lineTo(width * .22, -height * .62);
      ctx.stroke();
    }
    ctx.restore();
  }

  function sirenAt(city) {
    let loudest = { gain: 0, rate: 1 };
    for (const car of city.patrols) {
      const near = clamp(1 - Math.abs(car.ahead) / 575);
      const drivingPast = 1 - clamp(-car.ahead / 245);
      const impact = car.hit ? 1 - .66 * clamp(car.age / .46) : 1;
      const gain = .69 * near ** 1.65 * drivingPast * impact;
      if (gain > loudest.gain) {
        const passed = clamp((16 - car.ahead) / 59);
        loudest = { gain, rate: 1.07 + near * .23 - passed * .47 };
      }
    }
    if (city.ram && !city.ram.parked && city.ram.ahead < 560) {
      const near = clamp(1 - Math.abs(city.ram.ahead) / 435);
      const passed = clamp(-city.ram.ahead / 178);
      const gain = .45 * near ** 1.8 * (1 - passed);
      if (gain > loudest.gain) loudest = { gain, rate: 1.02 - passed * .19 };
    }
    return loudest;
  }

  function drawSpikes(ctx, view, strip) {
    if (strip.z <= view.distance) return;
    const [sx, ground] = view.project(strip.x ?? strip.side * (strip.anchor ?? 19), 0, strip.z);
    const scale = view.scaleAt(strip.z);
    const lift = 12 * (1 - clamp(strip.progress * 2.8));
    const w = Math.round((strip.width ?? 92) * scale);
    const h = Math.round(14 * scale);
    if (!w || !h) return;
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(ground - lift * scale));
    ctx.scale(-strip.side, 1);
    if (strip.emphasis && strip.frame === 2) {
      ctx.fillStyle = '#141a31d4';
      ctx.fillRect(1, -3, w, Math.max(2, Math.round(6 * scale)));
    }
    ctx.drawImage(images['patrol-spike-strip'], strip.frame * 128, 0, 128, 20, 0, -h + 2, w, h);
    if (strip.emphasis && strip.frame === 2) {
      ctx.fillStyle = '#d8e6e8ed';
      for (let i = 1; i < 10; i += 2) ctx.fillRect(Math.round(w * i / 11), -Math.max(3, Math.round(h * .50)), Math.max(1, Math.round(scale)), 1);
    }
    ctx.restore();
  }

  function brakeSmoke(ctx, view, x, z, time, brake) {
    if (brake <= .02) return;
    const flow = (time * 14) % 1;
    for (let i = 5; i >= 0; i--) {
      const age = (i + flow) / 6;
      const depth = z - 7 - age * 57;
      if (depth <= view.distance + 1) continue;
      const size = view.scaleAt(depth) * (.28 + .58 * age);
      const frame = Math.min(3, Math.floor(age * 4));
      for (const side of [-1, 1]) {
        const [px, py] = view.project(x + side * (11 + age * 12), 1 + age * 4, depth);
        ctx.globalAlpha = brake * (.24 + (1 - age) * .63);
        ctx.drawImage(images['filya-drift-smoke'], 56 * frame, 0, 56, 20,
          Math.round(px - 15 * size), Math.round(py - 18 * size), Math.max(1, Math.round(56 * size)), Math.max(1, Math.round(20 * size)));
      }
    }
    ctx.globalAlpha = 1;
  }

  window.Level4Patrol = { draw, sirenAt, drawSpikes, brakeSmoke, blastAt };
})();
