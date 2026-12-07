(() => {
  const width = 384;
  const height = 216;
  const cellW = 112;
  const cellH = 96;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);
  const mix = (from, to, p) => from + (to - from) * p;
  const black = '#09060c';

  function create(ctx, images) {
    const density = ctx.canvas.width / width;
    const tyoma = { x: 142, y: 178, scale: .80 };
    const goblin = { x: 233, y: 179, scale: .80 };
    const makarevich = { x: 190, y: 183, scale: .72 };

    function camera(zoom, center = 192) {
      return {
        x: Math.max(width - width * zoom, Math.min(0, width / 2 - center * zoom)),
        y: (height - height * zoom) * .76,
        zoom,
      };
    }

    function point(view, x, y) {
      return { x: view.x + x * view.zoom, y: view.y + y * view.zoom };
    }

    function positionCamera(view) {
      ctx.translate(Math.round(view.x * density) / density, Math.round(view.y * density) / density);
      ctx.scale(view.zoom, view.zoom);
    }

    function still(ink, sheet, frame) {
      const art = images[sheet];
      const w = art.width / 2;
      const h = art.height / 2;
      ink.imageSmoothingEnabled = false;
      ink.drawImage(art, (frame % 2) * w, Math.floor(frame / 2) * h, w, h, 0, 0, width, height);
    }

    function sprite(ink, sheet, frame, x, y, scale, angle = 0, stretch = 1, flip = false) {
      const columns = sheet === 'finale-vehicles' || sheet === 'finale-pastoral' ? 2 : 3;
      ink.save();
      ink.imageSmoothingEnabled = false;
      ink.translate(Math.round(x), Math.round(y));
      if (angle) ink.rotate(angle);
      if (flip) ink.scale(-1, 1);
      const w = Math.round(cellW * scale);
      const h = Math.round(cellH * scale * stretch);
      ink.drawImage(images[sheet], frame % columns * cellW, Math.floor(frame / columns) * cellH,
        cellW, cellH, -Math.round(w / 2), -h, w, h);
      ink.restore();
    }

    function shadow(ink, x, y, w, alpha = .50) {
      ink.fillStyle = 'rgba(27,17,29,' + alpha + ')';
      ink.beginPath();
      ink.ellipse(x, y, w, w * .15, 0, 0, Math.PI * 2);
      ink.fill();
    }

    function jet(ink, x, y, size, angle, time, parked = false) {
      const art = images['airbase-departure'];
      const h = size * art.height / art.width;
      if (parked) {
        shadow(ink, x + 1, y + 6, size * .39, .42);
        ink.fillStyle = '#211829';
        for (const shift of [-18, 19]) ink.fillRect(x + shift, y - 4, 3, 10);
      }
      ink.save();
      ink.translate(Math.round(x), Math.round(y));
      ink.rotate(angle);
      ink.imageSmoothingEnabled = false;
      ink.drawImage(art, -Math.round(size / 2), -Math.round(h * .66), Math.round(size), Math.round(h));
      if (Math.sin(time * 4.1) > .71) {
        ink.fillStyle = '#ffb17a';
        ink.fillRect(-Math.round(size * .37), Math.round(h * .11), size > 35 ? 2 : 1, 1);
      }
      ink.restore();
    }

    function runway(shot) {
      still(ctx, 'finale-plates', 0);
      jet(ctx, 282, 150, 118, .31, shot.age, true);
      const p = ease(shot.progress);
      const x = mix(52, 175, p);
      const y = mix(175, 161, p);
      shadow(ctx, x, y, mix(28, 22, p));
      sprite(ctx, 'finale-vehicles', 0, x, y, mix(.75, .61, p), .016 * Math.sin(shot.age * 20));
    }

    function leap(shot, motion) {
      still(ctx, 'finale-plates', 1);
      const { x, y, scale, pitch } = motion;
      const roadY = 200 + (x - 120) * .009;
      shadow(ctx, x + 4, roadY, 20, .42 - .28 * clamp((roadY - y) / 80));
      sprite(ctx, 'finale-vehicles', 1, x, y, scale, pitch);
    }

    function sparks(ink, x, y, time, count = 9) {
      if (time < 0 || time >= .52) return;
      ink.save();
      ink.globalAlpha = 1 - time / .52;
      for (let i = 0; i < count; i++) {
        const dx = (i - count / 2) * (2 + 21 * time);
        const dy = (i % 4) * .29 + time * (i % 4 * 13 + 19) - 74 * time ** 2;
        ink.fillStyle = i % 3 === 0 ? '#ffe4a8' : '#f5ad72';
        ink.fillRect(Math.round(x + dx), Math.round(y - dy), i % 3 === 0 ? 3 : 2, 1);
      }
      ink.restore();
    }

    function yard() {
      still(ctx, 'finale-plates', 2);
    }

    function impact(shot) {
      const time = shot.age;
      const settle = ease(clamp(time / .76));
      const fly = clamp((time - .44) / 2.08);
      const roll = ease(fly);
      const hitX = mix(181, 222, settle);
      yard();
      const bossBike = time < .44 ? 0 : 3;
      shadow(ctx, 241, 178, 34);
      sprite(ctx, 'finale-vehicles', bossBike, 240, 178, .78, bossBike ? 0 : .10 * settle);
      shadow(ctx, hitX, 178, 31, .48 * settle);
      if (time < 2.12) {
        sprite(ctx, 'finale-vehicles', 1, hitX, 174 - 46 * (1 - settle) + Math.sin(Math.PI * settle) * 5,
          .86, -.08 + .26 * (1 - settle));
      } else {
        parkedGoblinBike(hitX, 178);
        sprite(ctx, 'finale-rear', 2, mix(hitX + 8, 278, ease(clamp((time - 2.12) / .63))),
          182, .87, .06 * Math.sin(time * 17));
      }
      if (time >= .44) {
        const x = mix(262, 317, roll);
        shadow(ctx, x, 179, 17, .35);
        if (fly < 1) {
          sprite(ctx, 'finale-vehicles', 2, x, 179 - 46 * Math.sin(Math.PI * fly),
            .77, .14 + roll * .76);
        } else {
          sprite(ctx, 'finale-rear', 4, x, 179, .76);
        }
      }
      sparks(ctx, 230, 151, time - .40);
      sparks(ctx, 315, 173, time - 2.49, 5);
    }

    function parkedGoblinBike(x, y) {
      shadow(ctx, x, y, 27, .38);
      ctx.drawImage(images['goblin-bike-empty'], x - 25, y - 69, 50, 69);
    }

    function groundedBikes() {
      parkedGoblinBike(218, 178);
      shadow(ctx, 245, 180, 34, .44);
      sprite(ctx, 'finale-vehicles', 3, 245, 180, .72);
    }

    function crawl(shot) {
      const travel = ease(shot.progress);
      positionCamera(camera(mix(1, 1.72, travel), mix(217, 313, travel)));
      yard();
      groundedBikes();
      const x = mix(317, 293, travel);
      shadow(ctx, x, 179, 24, .33);
      sprite(ctx, 'finale-pastoral', Math.floor(shot.age * 5.2) % 2, x, 179, .82, 0, 1, true);
      const walkingX = mix(278, 345, travel);
      const step = Math.abs(Math.sin(shot.age * 13)) * 2 * Math.sin(Math.PI * travel);
      shadow(ctx, walkingX, 181, 17, .39);
      sprite(ctx, 'finale-rear', 2, walkingX, 181 - step, .87, .06 * Math.sin(shot.age * 14) * (1 - travel));
    }

    function strikeSparks(x, y, age) {
      if (age >= .47) return;
      const rise = age * 64;
      ctx.save();
      ctx.globalAlpha = 1 - age / .47;
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI + i * Math.PI / 8;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const length = i % 2 ? 3.8 : 6.2;
        const d = rise * (.45 + (i % 3) * .21);
        ctx.strokeStyle = i % 3 ? '#ffb66c' : '#fff1aa';
        ctx.lineWidth = i % 3 ? 1 : 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.round(x + dx * (d + 2)), Math.round(y + dy * (d + 2) + age * age * 38));
        ctx.lineTo(Math.round(x + dx * (d + length)), Math.round(y + dy * (d + length) + age * age * 38));
        ctx.stroke();
      }
      if (age < .095) {
        ctx.fillStyle = '#fff3bb';
        ctx.fillRect(x - 1, y - 3, 2, 6);
        ctx.fillRect(x - 3, y - 1, 6, 2);
      }
      ctx.restore();
    }

    function guitar(shot) {
      const windup = shot.id === 'windup';
      const settle = ease(clamp(shot.age / .70));
      const tyomaX = windup ? mix(345, 352, ease(shot.progress)) : mix(348, 352, settle);
      const makX = windup ? 293 : mix(296, 291, settle);
      positionCamera(camera(1.72, 313));
      yard();
      groundedBikes();
      shadow(ctx, tyomaX, 179, 17);
      const makGround = 176;
      shadow(ctx, makX, makGround, 22);
      if (windup) sprite(ctx, 'finale-pastoral', 1, makX, makGround, .82, 0, 1, true);
      else if (shot.age < .62) sprite(ctx, 'finale-action', 2, makX, makGround, .80, .16 * settle);
      else sprite(ctx, 'finale-rear', 4, makX, makGround, .75);
      const pose = windup ? 3 : shot.age < .31 ? 4 : 5;
      sprite(ctx, 'finale-action', pose, tyomaX, 179, .88, windup ? -.13 + .15 * ease(shot.progress) : .03, 1, true);
      if (!windup) strikeSparks(makX + 11, makGround - 34, shot.age);
    }

    function arrival(ink, ride) {
      const { x, y, scale, turn, stopped } = ride;
      const frame = turn > .64 ? 3 : 2;
      if (scale > .10) shadow(ink, x, y, 23 * scale, .43);
      sprite(ink, 'finale-pastoral', frame, x, y, scale, stopped ? 0 : -.054 * turn);
      if (scale < .19) {
        ink.fillStyle = scale < .06 ? '#efbf89' : '#ffe0a6';
        ink.fillRect(Math.round(x), Math.round(y - 47 * scale), scale < .10 ? 1 : 2, 1);
      }
    }

    function sun(ink, age) {
      const sky = 137;
      const climb = ease(clamp((age - 9) / 51));
      const cy = sky + 12 - 64 * climb;
      ink.save();
      ink.beginPath();
      ink.rect(0, 0, width, sky);
      ink.clip();
      ink.fillStyle = '#ffc695';
      ink.beginPath();
      ink.arc(192, cy, 19, 0, 2 * Math.PI);
      ink.fill();
      ink.restore();
      const shade = ink.createLinearGradient(0, sky, 0, height);
      shade.addColorStop(0, '#170c2400');
      shade.addColorStop(1, 'rgba(24,12,35,' + (.06 + .15 * climb) + ')');
      ink.fillStyle = shade;
      ink.fillRect(0, sky, width, height - sky);
    }

    function speakerAnchor(shot, motion) {
      const view = camera(motion.zoom);
      const wriggle = Math.sin(shot.time * 1.60);
      switch (shot.speaker) {
        case 'Тёма': return point(view, tyoma.x + 2, tyoma.y - 75 * tyoma.scale);
        case 'Гоблин': return point(view, goblin.x - 3, goblin.y - 70 * goblin.scale);
        case 'Пастораль': return point(view, shot.pastoral.x - 5, shot.pastoral.y - 83 * shot.pastoral.scale);
        default: return point(view, makarevich.x - 18 + wriggle * 2.5, makarevich.y - 43 * makarevich.scale);
      }
    }

    function rear(shot, motion) {
      const { time, age, speaker } = shot;
      const { airfieldAge, zoom } = motion;
      positionCamera(camera(zoom));
      still(ctx, 'finale-plates', 3);
      if (shot.departure) {
        const p = ease(clamp((airfieldAge - .32) / 6.05));
        jet(ctx, mix(250, 338, p ** 1.75), mix(134, -16, p), mix(79, 10, p),
          mix(.28, -.25, p), time, p < .03);
      }
      sun(ctx, airfieldAge);
      if (shot.pastoral) arrival(ctx, shot.pastoral);
      const turn = Math.sin(time * 1.22) > .67;
      const goblinTurns = speaker === 'Гоблин' ? Math.sin(age * 3.6) > -.35 : turn;
      const tyomaTurns = speaker === 'Тёма' && Math.sin(age * 3.1) > -.65;
      const wriggle = Math.sin(time * 1.60);
      ctx.fillStyle = '#1f132855';
      for (const x of [tyoma.x, goblin.x]) {
        ctx.beginPath();
        ctx.moveTo(x - 6, 174);
        ctx.lineTo(x + 6, 175);
        ctx.lineTo(x + (x - 192) * .74 + 10, 216);
        ctx.lineTo(x + (x - 192) * .74 - 9, 216);
        ctx.fill();
      }
      shadow(ctx, tyoma.x, tyoma.y, 17, .40);
      shadow(ctx, goblin.x, goblin.y, 15, .40);
      shadow(ctx, makarevich.x, makarevich.y, 24, .40);
      ctx.filter = 'brightness(1.15)';
      sprite(ctx, 'finale-rear', tyomaTurns ? 3 : 2, tyoma.x, tyoma.y, tyoma.scale,
        .024 * Math.sin(time * 2.4), 1 + .017 * Math.sin(time * 4.2));
      sprite(ctx, 'finale-rear', goblinTurns ? 1 : 0, goblin.x, goblin.y, goblin.scale,
        .014 * Math.sin(time * 2.9), 1 + .024 * Math.sin(time * 4.5));
      sprite(ctx, 'finale-rear', wriggle < 0 ? 4 : 5, makarevich.x + wriggle * 2.5, makarevich.y,
        makarevich.scale, .057 * wriggle);
    }

    function draw(shot, motion) {
      ctx.setTransform(density, 0, 0, density, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = black;
      ctx.fillRect(0, 0, width, height);
      if (shot.id === 'black' || shot.id === 'end') return;
      ctx.fillStyle = '#836a65';
      ctx.fillRect(4, 4, width - 8, height - 8);
      ctx.save();
      ctx.beginPath();
      ctx.rect(5, 5, width - 10, height - 10);
      ctx.clip();
      if (shot.rear) rear(shot, motion);
      else if (shot.portrait !== undefined) {
        still(ctx, 'finale-portraits', shot.portrait);
        if (shot.id === 'noise' && shot.age < .22) {
          ctx.fillStyle = 'rgba(243,175,124,' + (.24 * (1 - shot.age / .22)) + ')';
          ctx.fillRect(0, 0, width, height);
        }
      } else {
        switch (shot.id) {
          case 'runway': runway(shot); break;
          case 'leap': leap(shot, motion.jump); break;
          case 'impact': impact(shot); break;
          case 'crawl': crawl(shot); break;
          case 'windup':
          case 'strike': guitar(shot); break;
          case 'flash': {
            const energy = 1 - shot.progress;
            ctx.fillStyle = energy > .52 ? '#ffe1a0' : '#4d302e';
            ctx.fillRect(0, 0, width, height);
            break;
          }
        }
      }
      ctx.restore();
      if (shot.id === 'fade') {
        ctx.fillStyle = 'rgba(9,6,12,' + shot.progress + ')';
        ctx.fillRect(0, 0, width, height);
      }
    }

    return { draw, speakerAnchor };
  }

  window.Level4GetawayComicArt = { create };
})();
