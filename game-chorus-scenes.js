(function (root) {
  "use strict";

  const WIDTH = 384, HEIGHT = 216;
  const { HERO_X, SPEED, streetHeight } = root.RunnerCore;
  const { bridge, blastAt, monumentCue } = root.FirstLevel;
  const clamp = t => Math.max(0, Math.min(1, t));
  const ease = t => { const n = clamp(t); return n * n * (3 - 2 * n); };

  const imageFiles = {
    bridgeRunnerBurn: "bridge-runner-burn.png",
    southGuests: "south-guests.png", southFighter: "south-fighter.png",
    southHorizon: "south-horizon.png", southPromenade: "south-promenade.png",
    countryValley: "country-valley.png", settlementApproach: "settlement-approach.png",
    villageMonument: "village-monument-panorama.png", villageMonumentFace: "village-monument-face.png",
    villageMoon: "village-moon.png", villageVerge: "village-verge.png",
    villageLastStreet: "village-last-street.png",
    castleRidge: "castle-night-ridge.png", castleGallery: "castle-gallery.png", castleCarved: "castle-carved-stairs.png",
    castleWindow: "castle-window.png", castlePillar: "castle-pillar.png",
    castleCoffin: "castle-coffin.png", castleSkull: "castle-skull.png",
    castleAltar: "castle-altar.png", castleStone: "castle-stone.png", castleCandles: "castle-candles.png",
  };
  const roadStart = 63.9, roadEnd = 69.8;
  const roadsideSpeed = 94;
  const monumentHeadX = 615;
  const portraitLeft = 544, portraitTop = 20;
  const monumentTurnAt = monumentCue.turn ?? monumentCue.change + 1;
  const frontEyes = [[604, 60], [631, 59]], rightEyes = [[632, 54], [642, 51]];
  const villageLeft = (time, actorX) => Math.round(390 - monumentHeadX +
    (monumentCue.arrival - time + (actorX - HERO_X) / SPEED) * roadsideSpeed);
  const roadMix = time => ease((time - roadStart) / (roadEnd - roadStart));

  // The fire eats a bay per beat. Each trailing bay stays solid until the runner has cleared it.
  const bayCount = 1 + Math.floor((bridge.strike - bridge.firstBeat) / bridge.beat);
  const bayEdge = i => bridge.start + (bridge.gapStart - bridge.start) * i / bayCount;
  const bridgeSpans = Array.from({ length: bayCount }, (_, i) => {
    const fall = bridge.firstBeat + (i + 2) * bridge.beat;
    return {
      start: bayEdge(i), end: i === bayCount - 1 ? bridge.gapStart : bayEdge(i + 1),
      warn: i === 0 ? bridge.ignite : fall - bridge.beat * 1.3, fall, index: i,
      ignition: i === 0 ? (bayEdge(0) + bayEdge(1)) / 2 : bayEdge(i),
    };
  });
  // Lightning takes the exit bay down in front of the runner.
  bridgeSpans.push({ start: bridge.gapStart, end: bridge.exit, warn: bridge.strike - bridge.beat,
    fall: bridge.strike, index: bayCount });
  const bridgeRunout = { start: bridgeSpans.find(span => span.fall > bridge.strike).start, end: bridge.gapStart, index: bayCount + 1 };

  function bridgeSurface(time) {
    if (time >= bridge.strike) return { start: bridge.gapStart, end: bridge.gapStart };
    let start = bridge.start;
    for (let i = 0; i < bayCount && time >= bridgeSpans[i].fall; i++) start = bridgeSpans[i].end;
    return { start, end: bridge.exit };
  }

  function bridgeOpenings(time) {
    const surface = bridgeSurface(time);
    if (surface.start === surface.end) return [{ start: bridge.start, end: bridge.exit, kind: "bridge" }];
    const openings = [];
    if (surface.start > bridge.start) openings.push({ start: bridge.start, end: surface.start, kind: "bridge" });
    if (surface.end < bridge.exit) openings.push({ start: surface.end, end: bridge.exit, kind: "bridge" });
    return openings;
  }

  function bridgeFireFront(span, time) {
    const ignition = span.ignition ?? span.start;
    const progress = (time - span.warn) / (span.fall - span.warn);
    return ignition + (span.end - ignition) * progress;
  }

  function bridgeStrikeTarget(mark) {
    if (mark === bridge.ignitionStrike) return bridgeSpans[0].ignition;
    if (mark === bridge.strike) return (bridge.gapStart + bridge.exit) / 2;
    const burning = bridgeSpans.find(span => span.warn <= mark && mark < span.fall);
    return bridgeFireFront(burning, mark);
  }

  function bridgeCollapseCues(previous, time) {
    return bridgeSpans.filter(span => span.fall <= bridge.strike && previous < span.fall && span.fall <= time && time - span.fall <= .24);
  }

  // Both positions are measured along the deck in song seconds, independent of the camera.
  const runnerContacts = new WeakMap();
  function bridgeRunnerContact(runner) {
    if (runnerContacts.has(runner)) return runnerContacts.get(runner);
    const speed = root.RunnerCore.objectDistance(runner, runner.time - 1) / SPEED - 1;
    let contact = null;
    for (const span of bridgeSpans) {
      const footAtWarn = runner.time + speed * (runner.time - span.warn) - 3 / SPEED;
      const ignition = span.ignition ?? span.start;
      const fireSpeed = (span.end - ignition) / (span.fall - span.warn);
      const time = span.warn + (footAtWarn - ignition) / (speed + fireSpeed);
      if (time >= span.warn && time < span.fall && (!contact || time < contact.time)) contact = { time, span };
    }
    runnerContacts.set(runner, contact);
    return contact;
  }

  function cameraX(time) {
    return HERO_X + 110 * ease((time - 48.30) / 2.65) * (1 - ease((time - bridge.exit) / 2.75));
  }

  // Only backdrop layers follow the rewind. Collision surfaces stay on the song clock.
  function sceneryTime(time) {
    const cue = root.FirstLevel.reversals.find(mark => time >= mark && time < mark + .88);
    if (cue === undefined) return time;
    const phase = (time - cue) / .88;
    return time - .98 * Math.sin(Math.PI * phase) ** 2;
  }

  function create(ctx, art) {
    const reducedMotion = root.matchMedia("(prefers-reduced-motion: reduce)");
    let distortionSource;
    function box(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }

    function shape(points, color) {
      ctx.beginPath();
      ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
      for (const [x, y] of points.slice(1)) ctx.lineTo(Math.round(x), Math.round(y));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }

    function repeated(time, speed, step, draw, actorX = HERO_X) {
      const travelled = Math.floor(time * speed - (actorX - HERO_X) * speed / SPEED);
      for (let n = Math.floor(travelled / step) - 1; n * step < travelled + WIDTH + step; n++) {
        draw(n * step - travelled, n);
      }
    }

    function light(x, y, spread, opacity, color = "236, 126, 63") {
      const halo = ctx.createRadialGradient(x, y, 1, x, y, spread);
      halo.addColorStop(0, "rgba(" + color + ", " + opacity + ")");
      halo.addColorStop(1, "rgba(" + color + ", 0)");
      box(x - spread, y - spread, spread * 2, spread * 2, halo);
    }

    function candelabra(x, y, time, seed) {
      const stand = art.castleCandles;
      const left = Math.round(x - stand.width / 2);
      const top = Math.round(y - stand.height);
      light(x, top + 6, 40, .52 + Math.sin(time * 21 + seed) * .055);
      ctx.drawImage(stand, left, top);
      for (const [i, offset] of [-7,-3,3,7].entries()) {
        const flameY = top + (i % 2 ? 0 : 2);
        const sway = Math.round(Math.sin(time * 27 + seed + i));
        shape([[x + offset - 1,flameY + 6],[x + offset+sway,flameY - 2],
          [x + offset + 2,flameY + 3],[x + offset + 1,flameY + 6]], "#de8653");
        box(x + offset, flameY + 2, 1, 3, "#ffdb96");
      }
    }

    function castle(time) {
      const travel = time - 42;
      const ridgeOffset = Math.round(travel * 5);
      ctx.drawImage(art.castleRidge, 0, 0, 576, 207, -ridgeOffset,-32,576,210);
      box(0,177,WIDTH,39,"#211c30");
      const moon = Math.round(264 - travel * 2);
      for (let y = -24; y <= 24; y++) {
        const radius = Math.floor(Math.sqrt(24 * 24 - y * y));
        box(moon-radius,38+y,radius*2+1,1,"#e6ccaa");
      }
      for (const [x,y,w] of [[-15,-9,6],[-11,-12,4],[-17,-6,4],[10,7,5],[6,9,7],[5,12,3]]) {
        box(moon+x,38+y,w,2,"#d5bba6");
      }
      // The distant keep occupies one crag, visible through successive open bays.
      ctx.save();
      ctx.translate(Math.round(232 - travel * 9), 0);
      shape([[-94,147],[-62,118],[-45,119],[-28,103],[7,104],[23,94],[45,99],
        [57,117],[93,134],[114,165],[-94,165]], "#36364f");
      box(-32,78,66,31,"#38354e");
      shape([[-40,80],[-18,64],[10,79]],"#454057");
      for (const [x, roof, width] of [[-42,55,12],[-22,40,16],[-4,55,10],[6,27,16],[29,49,12]]) {
        box(x,roof+15,width,94-roof,"#353449");
        box(x+1,roof+17,2,82-roof,"#544a61");
        shape([[x-3,roof+17],[x+width/2,roof],[x+width+3,roof+17]],"#302f45");
        box(x+width/2,roof-5,1,6,"#302f45");
        box(x+width/2,roof+24,2,5,"#b69b91");
      }
      ctx.restore();
      const haze = ctx.createLinearGradient(0, 104, 0, 207);
      haze.addColorStop(0,"rgba(36,33,51,0)");
      haze.addColorStop(1,"#181823");
      box(0,104,WIDTH,112,haze);

      box(0, 0, WIDTH, HEIGHT, "rgba(23,17,44,.24)");
      // A continuous vaulted gallery. Each pointed opening exposes the landscape.
      const piers = [-98, 35, 206, 350, 530, 677, 851];
      const scroll = Math.round(travel * 51);
      for (let i = 1; i < piers.length; i++) {
        const x = piers[i-1]-scroll, end = piers[i]-scroll, w = end-x;
        if (end < -20 || x > WIDTH+15) continue;
        // Enclosed chapels alternate with open arches. The staircase, altar and
        // reliefs belong to the far wall, one layer behind the playable gallery.
        if (i % 3 !== 1) {
          box(x, -2, w, 177, "#302938");
          if (i % 3 === 2) {
            ctx.drawImage(art.castleGallery, 17, 0, 158, 159, x + 2, -8, w - 4, 177);
          } else {
            ctx.drawImage(art.castleGallery, 369, 0, 94, 155, x + 1, 3, w - 2, 167);
            ctx.drawImage(art.castleAltar, x + Math.round(w * .27), 71, 73, 62);
          }
          const torchY = 74 + i % 2 * 7;
          for (const side of [.16, .86]) {
            const torchX = Math.round(x + w * side);
            box(torchX - 3, torchY + 3, 7, 3, "#755968");
            box(torchX, torchY + 4, 2, 6, "#9b7770");
            light(torchX, torchY, 27, .42 + .07 * Math.sin(time * 17 + i));
            box(torchX - 1, torchY - 3, 3, 6, "#e4955e");
            box(torchX, torchY - 3 - Math.round(Math.sin(time * 19)), 1, 5, "#ffe2a2");
          }
        }
        const peak = Math.round(x+w*.52);
        const inner = [[end-9,88],[end-13,66],[end-24,48],[peak+23,25],[peak,9],
          [peak-23,25],[x+23,49],[x+13,67],[x+8,89]];
        shape([[x,-2],[end,-2],...inner,[x,92]], "#252332");
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x,-2); ctx.lineTo(end,-2);
        for (const [px,py] of inner) ctx.lineTo(px,py);
        ctx.closePath(); ctx.clip();
        ctx.globalAlpha=.57;
        for(let bx=x;bx<end;bx+=54) ctx.drawImage(art.castleStone,48,31,42,64,bx,-1,54,85);
        ctx.restore();
        ctx.strokeStyle="#665268"; ctx.lineWidth=3;
        ctx.beginPath(); ctx.moveTo(...inner[0]);
        for(const point of inner.slice(1)) ctx.lineTo(...point);
        ctx.stroke();
        box(x-8,82,17,97,"#2c2939");
        box(x-7,82,3,93,"#725a70");
        box(x+1,82,3,94,"#4c4156");
        for(const yy of [78,82,124,164]) box(x-11,yy,22,3,"#5d4e60");
        // Attach the sculpted capitals to real piers, keeping a clear sightline through each bay.
        ctx.drawImage(art.castlePillar,x-24,17,50,126);
        if (i===2 || i===5) {
          ctx.drawImage(art.castleGallery,289,4,78,142,x+6,53,50,90);
          ctx.drawImage(art.castleWindow,x+8,12,47,54);
        } else if (i===3 || i===6) {
          ctx.drawImage(art.castleGallery,17,2,158,154,x+5,64,62,73);
          ctx.drawImage(art.castleGallery,56,3,62,55,x+50,0,37,33);
        }
        if(i%2===1) {
          const tip = 63+(i%3)*8;
          shape([[x-7,13],[x+8,13],[x+8,tip],[x+2,tip-5],[x-7,tip+5]],"#69384c");
          box(x-5,15,2,tip-15,"#9b5862");
        }
      }
      castleSpecters(time);
    }

    function castleSpecters(time) {
      const { castleStairs } = root.FirstLevel;
      const coffinX = 147 + (43.75 - time) * 117;
      const coffinY = castleStairs.top - 48 + Math.round(Math.sin((time - 42) * 5) * 8);
      if (coffinX > -40 && coffinX < WIDTH + 40) {
        const yaw = Math.floor((time - 42) * 4) % 8;
        const lid = Math.round(ease((time - 43.48) / .49) * 7);
        light(coffinX, coffinY + 2, 30, .30, "166, 109, 164");
        ctx.save();
        ctx.filter = "hue-rotate(334deg) saturate(.56) brightness(1.17)";
        ctx.drawImage(art.castleCoffin, lid * 48, yaw * 48, 48, 48,
          Math.round(coffinX) - 36, coffinY - 36, 72, 72);
        ctx.restore();
        for (let i = 0; i < 6; i++) {
          const drift = ((time - 42) * 21 + i * 7) % 35;
          box(coffinX + 7 + drift, coffinY + Math.sin(drift / 7 + i) * 8, 2, 1, "#9c798e");
        }
      }
    }

    function fireSkull(x, y, time, object) {
      // The sprite's bottom padding is two pixels at game scale. Anchor its jaw to the collision height.
      const frame = (Math.floor(time * 13) + object.variant * 3) % 8;
      light(x, y - 14, 21, .46);
      for (let i = 0; i < 5; i++) {
        const drift = (time * 41 + i * 6 + object.variant * 9) % 27;
        box(x + 6 + drift, y - 13 + Math.sin(drift * .24 + i) * 5, i % 2 + 1, 1,
          i % 2 ? "#ed9c68" : "#ad624d");
      }
      ctx.drawImage(art.castleSkull, frame * 96, 0, 96, 112, Math.round(x) - 15, Math.round(y) - 33, 30, 35);
    }

    function castleFloor(time, chart, actorX) {
      const { castleStairs } = root.FirstLevel;
      const screenAt = mark => actorX + (mark - time) * SPEED;
      const boundaries = [time + (-48 - actorX) / SPEED, time + (WIDTH + 48 - actorX) / SPEED];
      const marks = [castleStairs.start, castleStairs.end, 46.98, 47.8];
      const step = (castleStairs.end - castleStairs.start) / castleStairs.steps;
      for (let i = 1; i < castleStairs.steps; i++) marks.push(castleStairs.start + i * step);
      const gaps = chart.gaps.filter(gap => gap.kind === "castle");
      for (const gap of gaps) marks.push(gap.start, gap.end);
      const spans = [boundaries[0], ...marks.filter(mark => mark > boundaries[0] && mark < boundaries[1]), boundaries[1]]
        .sort((a, b) => a - b);
      for (let i = 1; i < spans.length; i++) {
        const left = spans[i-1], right = spans[i], middle = (left + right) / 2;
        const x1 = screenAt(left), x2 = screenAt(right);
        const y = Math.round(streetHeight(chart.terrain, middle));
        const onStairs = middle >= castleStairs.start && middle < castleStairs.end;
        const cut = gaps.some(gap => gap.start <= middle && middle < gap.end);
        if (cut) {
          box(x1, y + 49, x2 - x1, HEIGHT - y, "#171521");
          box(x1, y + 53, x2 - x1, 2, "#3a2b43");
          continue;
        }

        const yLeft = onStairs ? y : streetHeight(chart.terrain, left);
        const yRight = onStairs ? y : streetHeight(chart.terrain, right);
        shape([[x1,yLeft],[x2,yRight],[x2,yRight+31],[x1,yLeft+31]],"#30293c");
        // Buttresses and stone corbels are anchored in song space.
        const spacing = 53;
        const worldLeft = left * SPEED, worldRight = right * SPEED;
        for(let pillar = Math.ceil((worldLeft-13)/spacing)*spacing; pillar<worldRight+13; pillar+=spacing) {
          const px = actorX + pillar-time*SPEED;
          ctx.save();
          ctx.beginPath(); ctx.rect(x1,0,Math.max(0,x2-x1),HEIGHT); ctx.clip();
          shape([[px-25,y+23],[px+25,y+23],[px+22,y+29],[px+14,y+33],
            [px+7,y+43],[px+5,y+56],[px+5,HEIGHT],[px-6,HEIGHT],[px-6,y+53],
            [px-10,y+39],[px-16,y+32],[px-24,y+28]],"#383043");
          box(px-5,y+44,2,HEIGHT-y,"#645063");
          box(px-10,y+39,19,3,"#6d5668");
          ctx.drawImage(art.castleCarved,96,112,16,60,Math.round(px-6),Math.round(y+43),12,62);
          ctx.restore();
        }
        shape([[x1,yLeft],[x2,yRight],[x2,yRight+15],[x1,yLeft+15]],"#514255");
        shape([[x1,yLeft+14],[x2,yRight+14],[x2,yRight+18],[x1,yLeft+18]],"#695168");
        if (!onStairs) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(x1, Math.min(yLeft, yRight), x2 - x1 + .2, HEIGHT);
          ctx.clip();
          const slab = 23;
          for(let row = 0; row < 2; row++) {
            const offset = row * 11;
            for(let stone = Math.floor((worldLeft-offset)/slab); stone*slab+offset<worldRight; stone++) {
              const px = actorX+(stone*slab+offset)-time*SPEED;
              const near = yLeft+(yRight-yLeft)*(px-x1)/(x2-x1);
              const far = yLeft+(yRight-yLeft)*(px+slab-x1)/(x2-x1);
              const h = 5+row*9;
              const shade = ["#514052","#5a4657","#483c50"][Math.abs(stone+row)%3];
              shape([[px+1,near+h],[px+slab-1,far+h],[px+slab-2,far+h+7],[px+1,near+h+7]],shade);
              shape([[px+2,near+h],[px+slab-3,far+h],[px+slab-4,far+h+1],[px+2,near+h+1]],"#79606e");
            }
          }
          ctx.restore();
        } else {
          ctx.drawImage(art.castleCarved,32,32,32,25,Math.round(x1),Math.round(yLeft+2),Math.max(1,Math.round(x2)-Math.round(x1)),19);
          box(x2-2, yLeft + 4, 2, 16, "#8a6277");
        }
        shape([[x1,yLeft-3],[x2,yRight-3],[x2,yRight],[x1,yLeft]],"#a27584");
      }
      repeated(time, SPEED, 169, (x, i) => {
        const mark = time + (x - actorX) / SPEED;
        if (gaps.some(gap => mark > gap.start - .06 && mark < gap.end + .06)) return;
        candelabra(x, streetHeight(chart.terrain, mark) - 3, time, i);
      }, actorX);
    }

    function bridgeWater(time, actorX, from, shore) {
      if (shore <= 0 || from >= WIDTH) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(from, 154, shore - from, HEIGHT - 154);
      ctx.clip();
      box(0, 154, WIDTH, HEIGHT - 154, "#252e3d");
      repeated(sceneryTime(time), 37, 87, (x, i) => {
        for (let n = 0; n < 7; n++) {
          const y = 164 + n * 8 + i % 3;
          const ripple = x + n * 13 + Math.sin(time * 3 + n) * 5;
          box(ripple, y, 11 + (n % 3) * 5, 1, n % 3 ? "#3b485b" : "#4c5868");
          box(ripple + 8, y + 2, 9, 1, "#303b4d");
        }
      }, actorX);
      ctx.restore();
    }

    function bridgeFire(time, start, end, y, seed, heat) {
      // Tongues and cinders cling to this slab, including during its fall.
      if (heat <= 0 || end <= start) return;
      const count = Math.ceil((end - start) / 7);
      for (let i = 0; i < count; i++) {
        const x = end - 3 - i * 7;
        if (x < start) break;
        const flicker = .5 + .5 * Math.sin(time * 24 + seed * 1.9 - i * 1.7);
        const h = (7 + 15 * flicker) * heat;
        const base = y + i % 3;
        shape([[x-4,base],[x-3,base-h*.53],[x,base-h],[x+1,base-h*.54],
          [x+4,base-h*.69],[x+5,base]], i % 3 ? "#c26b50" : "#a1554d");
        shape([[x-2,base],[x-1,base-h*.64],[x+2,base-h*.30],[x+3,base]], "#ffc183");
        const lift = (time * 34 + seed * 7 + i * 9) % 34;
        box(x - lift * .30, base - h * .55 - lift, 2, 1, "#e9a572");
      }
    }

    function roadsidePanorama(panorama, left, time, chart, actorX) {
      const from = Math.max(0, -left), to = Math.min(panorama.width, WIDTH - left);
      if (from >= to) return;

      const upper = 95;
      ctx.drawImage(panorama, from, 0, to - from, upper, left + from, 0, to - from, upper);
      // Keep the horizon level and plant the frontage along the back of the playable road.
      for (let source = from; source < to; source += 16) {
        const width = Math.min(16, to - source);
        const x = left + source;
        const center = x + width / 2;
        const flatMark = time + (center - actorX) / SPEED;
        const depth = 36 * (1 - .51 * roadMix(flatMark));
        const projection = depth * .0033;
        const roadX = (center - (WIDTH + 124) * projection) / (1 - projection);
        const mark = time + (roadX - actorX) / SPEED;
        const ground = streetHeight(chart.terrain, mark) - 36 * (1 - .51 * roadMix(mark));
        ctx.drawImage(panorama, source, upper, width, panorama.height - upper,
          x, upper, width, Math.round(ground) + 7 - upper);
      }
    }

    function countryside(time, chart, actorX) {
      const backdrop = time < bridge.exit ? sceneryTime(time) : time;
      const valley = art.countryValley;
      // The skies, wooded ridge and fields share a horizon, but travel at different depths.
      function strip(speed, sourceY, height, top) {
        repeated(backdrop, speed, valley.width, x => {
          if (x < WIDTH && x + valley.width > 0) {
            ctx.drawImage(valley, 0, sourceY, valley.width, height, x, top, valley.width, height);
          }
        }, actorX);
      }
      strip(7, 0, 116, 0);
      const moonlight = Math.min(ease((time - 65.8) / 2), ease((77.25 - time) / 2));
      if (moonlight > 0) {
        ctx.save();
        ctx.globalAlpha *= moonlight;
        const cloudX = Math.round(217 - (time - monumentCue.arrival) * 5);
        ctx.drawImage(art.villageMoon, cloudX, 3);
        ctx.restore();
      }
      strip(17, 116, 65, 52);
      strip(38, 181, 88, 76);
      box(0, 163, WIDTH, HEIGHT - 163, "#555f57");

      const spacing = 112;
      const bankY = region => {
        const roadY = streetHeight(chart.terrain, region);
        const backDepth = 36 * (1 - .51 * roadMix(region));
        return Math.round(roadY - backDepth - 8);
      };
      repeated(backdrop, roadsideSpeed, spacing, (x, index) => {
        const region = (index * spacing - HERO_X) / roadsideSpeed;
        const left = bankY(region), right = bankY(region + spacing / roadsideSpeed);
        shape([[x,left-1],[x+spacing,right-1],[x+spacing,HEIGHT],[x,HEIGHT]], "#50584f");
        shape([[x,left+2],[x+spacing,right+2],[x+spacing,right+4],[x,left+4]], "#696c5d");
        for (const offset of [17, 48, 82]) {
          const y = Math.round(left + (right - left) * offset / spacing);
          box(x + offset, y + 6, 7, 1, "#626457");
          box(x + offset + 5, y + 7, 3, 1, "#424b47");
        }
      }, actorX);
      // The stop and the old village share one roadside speed and overlapping verges.
      const stopLeft = Math.round(HERO_X - 550 + (roadStart - time + (actorX - HERO_X) / SPEED) * roadsideSpeed);
      roadsidePanorama(art.settlementApproach, stopLeft, time, chart, actorX);
      const left = villageLeft(time, actorX);
      roadsidePanorama(art.villageMonument, left, time, chart, actorX);
      roadsidePanorama(art.villageLastStreet, left + 742, time, chart, actorX);
      transformedMonument(time, left);
    }

    function rightFacingMonument(left) {
      const { width, height } = art.villageMonumentFace;
      ctx.drawImage(art.villageMonument, portraitLeft, portraitTop, width, height,
        left + portraitLeft, portraitTop, width, height);
      // Reuse the stone bust and turn the close-shaven head over the original neckline.
      ctx.save();
      ctx.translate(left, 0);
      shape([[575,48],[580,37],[591,31],[608,29],[623,30],[635,35],[642,43],
        [649,44],[647,49],[653,53],[647,55],[651,60],[647,64],[654,69],[651,74],
        [637,78],[625,77],[620,88],[606,91],[592,83],[590,73],[582,65]], "#665764");
      shape([[578,47],[583,38],[596,32],[613,31],[628,33],[636,38],[640,44],[630,44],
        [621,49],[611,52],[599,55],[590,60],[582,57]], "#9a807d");
      shape([[584,44],[594,36],[607,33],[621,34],[632,38],[625,41],[611,40],
        [603,44],[595,50],[586,51]], "#aa9087");
      shape([[585,51],[590,45],[598,43],[605,44],[606,53],[601,61],[594,67],
        [592,73],[585,65]], "#806a6e");
      shape([[597,51],[604,51],[608,54],[603,59],[598,64],[594,62]], "#ad9187");
      shape([[598,54],[603,53],[604,56],[599,59],[597,58]], "#675660");
      shape([[606,53],[617,49],[629,47],[638,47],[642,50],[647,49],
        [651,53],[644,56],[646,60],[637,63],[629,61],[622,64],[612,64]], "#a78a82");
      shape([[619,53],[628,49],[637,49],[639,52],[631,54],[625,55]], "#594a55");
      shape([[639,47],[644,47],[646,49],[641,51]], "#544653");
      shape([[618,65],[632,63],[641,62],[647,63],[646,66],[653,69],[649,73],
        [638,76],[625,74],[615,77],[610,72]], "#947971");
      shape([[635,64],[647,63],[648,65],[641,67],[635,67],[630,69],[624,68]], "#554850");
      shape([[592,73],[606,69],[613,75],[626,76],[623,84],[614,87],[607,89],[594,82]], "#796368");
      box(607, 33, 12, 1, "#b49a90");
      box(616, 38, 9, 1, "#a68a84");
      box(580, 48, 4, 3, "#937b77");
      box(642, 54, 6, 1, "#c29e8d");
      box(636, 71, 13, 1, "#ab8c80");
      ctx.restore();
    }

    function eyePosition(index, turn) {
      const [oldX, oldY] = frontEyes[index], [x, y] = rightEyes[index];
      return [oldX + (x - oldX) * turn, oldY + (y - oldY) * turn];
    }

    function monumentTurn(time) {
      return ease((time - monumentTurnAt) / .16);
    }

    function transformedMonument(time, left) {
      const age = time - monumentCue.change;
      const head = left + monumentHeadX;
      if (age < 0 || head < -75 || head > WIDTH + 75) return;
      const turn = monumentTurn(time);
      if (turn < 1) ctx.drawImage(art.villageMonumentFace, left + portraitLeft, portraitTop);
      if (turn > 0) {
        ctx.save();
        ctx.globalAlpha *= turn;
        rightFacingMonument(left);
        ctx.restore();
      }

      const glow = .27 + .73 * ease(age / .24);
      const pulse = reducedMotion.matches ? 1 : .90 + .10 * Math.sin(age * 5);
      light(head, 58, 60, .53 * glow * pulse, "225, 28, 53");
      light(head, 60, 35, .29 * glow, "245, 34, 58");

      ctx.save();
      ctx.globalAlpha *= ease((age - .12) / .48);
      for (let i = 0; i < frontEyes.length; i++) {
        const [x, y] = eyePosition(i, turn);
        const size = i === 1 && turn > .5 ? 2 : 3;
        light(left + x, y, 7, .64, "255, 31, 54");
        box(left + x - size, y, size * 2, 2, "#ce233b");
        box(left + x - 1, y, 2, 1, "#ff9f91");
      }
      ctx.restore();

      if (!reducedMotion.matches && age < .24) {
        for (const [x, y, width] of [[-45, 37, 19], [21, 54, 25], [-38, 77, 12]]) {
          const drift = Math.floor(age * 48);
          box(head + x + drift, y, width, 1, "#a42c49");
          box(head + x + drift + 4, y, 6, 1, "#ff6d79");
        }
      }
    }

    function villageLaser(time, chart, actorX) {
      const attack = chart.villageAttack;
      if (!attack) return;
      const left = villageLeft(time, actorX);
      const turn = monumentTurn(time);
      for (const strike of attack.strikes) {
        const age = time - strike.at;
        if (age < 0 || age > .36) continue;
        const target = strike.target;
        const x = actorX + (target - time) * SPEED;
        const y = streetHeight(chart.terrain, target);
        const alpha = clamp(1 - age / .36);
        light(x, y, 25, .48 * alpha, "233, 47, 41");
        box(x - 9, y, 18, 2, "#a64045");
        for (let i = 0; i < 7; i++) {
          const dx = (i - 3) * age * 32;
          const dy = (34 + i % 3 * 20) * age - age ** 2 * 148;
          box(x + dx, y - dy, i % 3 === 0 ? 2 : 1, 1, i % 2 ? "#fdc087" : "#df6655");
        }
        if (age > .18) continue;

        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.lineCap = "butt";
        for (let i = 0; i < rightEyes.length; i++) {
          const [eyeX, eyeY] = eyePosition(i, turn);
          const groundX = x + (i ? 4 : -4);
          ctx.beginPath();
          ctx.moveTo(left + eyeX, eyeY + .5);
          ctx.lineTo(groundX, y);
          ctx.strokeStyle = "#9c2440";
          ctx.lineWidth = i ? 3 : 5;
          ctx.stroke();
          ctx.strokeStyle = "#f24752";
          ctx.lineWidth = 2;
          ctx.stroke();
          if (age < .095) {
            ctx.strokeStyle = "#ffb59b";
            ctx.lineWidth = .8;
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    function villageDistortion(time, motionReduced) {
      if (motionReduced || time < bridge.exit + .16 || time >= blastAt) return;
      const beat = Math.floor((time - bridge.firstBeat) / bridge.beat + 1e-8);
      const age = time - (bridge.firstBeat + beat * bridge.beat);
      if (age > .16) return;
      const pulse = (1 - clamp(age / .16)) ** 1.6;
      if (pulse < .08) return;
      if (!distortionSource) {
        const buffer = ctx.canvas.ownerDocument.createElement("canvas");
        buffer.width = WIDTH;
        buffer.height = HEIGHT;
        distortionSource = buffer.getContext("2d", { alpha: false });
      }
      distortionSource.drawImage(ctx.canvas, 0, 0);
      const source = distortionSource.canvas;
      // Bend the outskirts of the image while keeping the runner and horizon readable.
      const cellW = 48, cellH = 36;
      for (let y = 0; y < HEIGHT; y += cellH) {
        const ny = (y + cellH / 2 - HEIGHT / 2) / (HEIGHT / 2);
        for (let x = 0; x < WIDTH; x += cellW) {
          const nx = (x + cellW / 2 - WIDTH / 2) / (WIDTH / 2);
          const bend = .012 * pulse * (nx * nx + ny * ny);
          const offsetX = Math.round(-nx * bend * WIDTH / 2);
          const offsetY = Math.round(-ny * bend * HEIGHT / 2);
          ctx.drawImage(source, x + offsetX, y + offsetY, cellW, cellH, x, y, cellW, cellH);
        }
      }
      ctx.save();
      const slices = [14 + beat % 9 * 7, 86 + beat % 4 * 13, 185 + beat % 4 * 5];
      for (const [index, y] of slices.entries()) {
        const offset = (index % 2 ? 1 : -1) * (1 + Math.round(3 * pulse));
        const h = index === 1 ? 2 : 3;
        ctx.globalAlpha = .35 * pulse;
        ctx.drawImage(source, 0, y, WIDTH, h, offset, y, WIDTH, h);
        ctx.globalAlpha = .22 * pulse;
        box(0, y, WIDTH, 1, index % 2 ? "#74b4a1" : "#c56e96");
      }
      ctx.restore();
    }

    // Atlas rectangles are at native resolution. Each promenade prop is planted by its bottom row.
    const promenade = {
      cypress: [0, 0, 23, 91], youngCypress: [25, 0, 18, 70], lantern: [46, 0, 32, 62],
      railing: [80, 0, 40, 18], boat: [123, 0, 37, 15], bench: [164, 0, 32, 17],
      flowers: [199, 0, 32, 24], grass: [0, 96, 72, 27], road: [125, 65, 128, 79],
    };

    function promenadeProp(rect, x, foot) {
      const [sx, sy, w, h] = rect;
      if (x > -w && x < WIDTH) ctx.drawImage(art.southPromenade, sx, sy, w, h, Math.round(x), Math.round(foot) - h, w, h);
    }

    function south(time) {
      const age = time - root.FirstLevel.southStart;
      const horizon = art.southHorizon;
      ctx.drawImage(horizon, 0, 0, 448, 108, -Math.round(age * 2), 0, 448, 108);
      const sunX = 112 - Math.round(age);
      ctx.drawImage(horizon, 338, 281, 62, 62, sunX - 31, 5, 62, 62);
      ctx.drawImage(horizon, 0, 108, 448, 76, -Math.round(age * 8), 35, 448, 76);
      repeated(age, 16, 448, x => {
        ctx.drawImage(horizon, 0, 184, 448, 34, x, 75, 448, 34);
      });
      repeated(age, 22, 232, x => {
        ctx.drawImage(horizon, 0, 220, 232, 60, x, 109, 232, 60);
      });
      const shimmer = reducedMotion.matches ? 0 : Math.floor(age * 4) % 3;
      ctx.drawImage(horizon, 238, 220, 88, 53, sunX - 44 + shimmer - 1, 109, 88, 53);
      const boatX = Math.round(315 - age * 16);
      const bob = reducedMotion.matches ? 0 : Math.round(Math.sin(age * 2.4));
      promenadeProp(promenade.boat, boatX, 122 + bob);
      box(boatX + 5, 123 + bob, 22, 1, "#8c8090");

      const terraceSpeed = 31;
      const travel = Math.floor(age * terraceSpeed);
      box(0, 155, WIDTH, HEIGHT - 155, "#ad8980");
      box(0, 156, WIDTH, 1, "#d0aa8c");
      repeated(age, terraceSpeed, 40, x => {
        promenadeProp(promenade.railing, x, 156);
        box(x + 14, 161, 21, 1, "#ba9786");
        box(x + 28, 158, 8, 1, "#b99685");
        box(x + 8, 165, 4, 1, "#987b77");
      });
      // Keep the two arches open onto the water as the café passes the runner.
      repeated(age, terraceSpeed, 392, x => {
        promenadeProp(promenade.cypress, x + 9, 158);
        promenadeProp(promenade.lantern, x + 72, 158);
        promenadeProp(promenade.youngCypress, x + 344, 157);
      });
      // A held rest, lift and sip. The other table answers on its own count.
      const poses = [0, 0, 1, 2, 2, 1];
      const cafeFrame = reducedMotion.matches ? 0 : poses[Math.floor(age * 3.6) % poses.length];
      ctx.drawImage(art.southGuests, cafeFrame * 178, 0, 178, 113, 143 - travel, 47, 178, 113);
      repeated(age, terraceSpeed, 392, x => {
        promenadeProp(promenade.bench, x + 99, 160);
        promenadeProp(promenade.flowers, x + 40, 160);
      });
      const nagaFrame = reducedMotion.matches ? 0 : poses[(Math.floor(age * 3) + 2) % poses.length];
      ctx.drawImage(art.southGuests, nagaFrame * 85, 113, 85, 35, 327 - travel, 125, 85, 35);
    }

    function southRoad(chart, time, actorX) {
      const [sx, sy, width, height] = promenade.road;
      const top = x => Math.round(streetHeight(chart.terrain, time + (x - actorX) / SPEED)) - 10;
      repeated(time, SPEED, width, x => {
        if (x >= WIDTH || x + width <= 0) return;
        const y = top(x);
        if (y === top(x + width)) {
          ctx.drawImage(art.southPromenade, sx, sy, width, height, x, y, width, height);
        } else {
          for (let i = 0; i < width; i += 4) {
            ctx.drawImage(art.southPromenade, sx + i, sy, 4, height, x + i, top(x + i), 4, height);
          }
        }
      }, actorX);
      repeated(time, SPEED + 15, 137, (x, i) => {
        promenadeProp(promenade.grass, x, HEIGHT + (i % 3) * 2 + 1);
      }, actorX);
    }

    function fighter(stage, x, y, time, fallen = false, floorY = y) {
      if (stage === "south") {
        const airborne = floorY - y > 3;
        const frame = fallen ? 0 : airborne ? 3 : Math.floor(time * 10) % 6;
        const left = Math.round(x) - 22, foot = Math.round(y);
        if (!fallen) {
          box(x - 6, Math.round(floorY) - 1, 12, 2, "rgba(72, 52, 63, .32)");
          for (let i = 0; i < 3; i++) {
            const age = (time * 12 + i * 4) % 13;
            box(x - 6 - age, y - 19 - age * .4, 1 + Math.round(age / 9), 1, i ? "#b39b95" : "#d5baab");
          }
        }
        ctx.drawImage(art.southFighter, frame * 40, 0, 40, 32, left, foot - 31, 40, 32);
        return;
      }
      const frame = fallen ? 0 : Math.floor(time * 8) % 6;
      const lean = frame < 3 ? 0 : 1;
      const cane = [-13, -12, -10, -8, -9, -11][frame];
      box(x - 9, y - 1, 18, 2, "rgba(57,46,46,.32)");
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(art.gopnik, frame * 32, 49, 32, 14, -16, -13, 32, 14);
      ctx.scale(-1, 1);
      shape([[-6, -20], [1, -21], [6, -18], [8, -8], [-7, -8], [-9, -13]], "#363b3d");
      shape([[-5, -19], [1, -19], [5, -16], [6, -9], [-6, -10]], "#72665c");
      box(-5, -16, 2, 6, "#9a8770");
      box(2, -15, 3, 3, "#574b4a");
      box(-9, -13, 5, 3, "#63554f");
      box(-12, -12, 4, 2, "#a08575");
      box(cane, -12 + lean, 4, 2, "#a78360");
      box(cane + 1, -11 + lean, 1, 11 - lean, "#675040");
      box(cane, -1, 3, 1, "#423a3c");
      box(-8 - lean, -26, 9, 7, "#b18d77");
      box(-10 - lean, -23, 3, 2, "#c7a185");
      box(-8 - lean, -21, 7, 2, "#a6a2a1");
      box(-9 - lean, -28, 12, 4, "#534955");
      box(-8 - lean, -28, 9, 1, "#84727a");
      box(-12 - lean, -25, 16, 2, "#48414b");
      box(-8 - lean, -23, 1, 1, "#413642");
      ctx.restore();
    }

    function firecracker(time,chart,actorX) {
      const x=actorX+(blastAt-time)*SPEED;
      const y=streetHeight(chart.terrain,blastAt);
      const age=time-blastAt;
      if(age<0 && age> -2 && x<WIDTH+20){
        box(x - 10, y - 1, 21, 2, "rgba(53,42,46,.45)");
        shape([[x-9,y-7],[x+5,y-9],[x+9,y-7],[x+8,y-2],[x-8,y]], "#4d333d");
        shape([[x-8,y-7],[x+5,y-8],[x+8,y-6],[x+7,y-3],[x-8,y-1]], "#a04947");
        box(x - 7, y - 7, 13, 1, "#da8065");
        box(x - 5, y - 6, 2, 4, "#d5b098");
        box(x - 2, y - 6, 1, 3, "#db886d");
        box(x + 5, y - 7, 3, 4, "#77404a");
        box(x + 7, y - 9, 3, 2, "#51434a");
        box(x + 9, y - 12, 2, 4, "#bc9a71");
        box(x + 10, y - 13, 2, 2, "#f5c888");
        const ember = Math.floor(time * 18) % 4;
        if (ember < 3) box(x + 11 + ember, y - 15 - ember, 1, 1, "#fff0bc");
      }
      if(age>=0&&age<.57){
        for(let i=0;i<22;i++){
          const angle=i*Math.PI*2/22;
          const spread=age*(80+(i%4)*30);
          const dx=Math.cos(angle)*spread;
          const dy=Math.sin(angle)*spread*.68 + age*age*73;
          box(x+dx,y-8+dy,2+i%3,2,i%3?"#deb587":"#ac6c68");
        }
        if(age<.14){
          shape([[x-18,y],[x-10,y-9],[x-5,y-29],[x+2,y-12],[x+12,y-21],
            [x+13,y-6],[x+19,y]],"#eeb68b");
          box(x-4,y-10,8,12,"#fbdca9");
        }
      }
    }

    return { castle, castleFloor, fireSkull, bridgeWater, bridgeFire, countryside, south, southRoad, fighter,
      firecracker, villageLaser, villageDistortion };
  }

  root.ChorusScenes = { create, imageFiles, cameraX, monumentStrikeX: (time, actorX) => villageLeft(time, actorX) + monumentHeadX, sceneryTime, bridgeSurface, bridgeSpans, bridgeRunout, bridgeOpenings, bridgeCollapseCues, bridgeFireFront, bridgeStrikeTarget, bridgeRunnerContact, roadMix, roadStart, roadEnd, mobileFighter: stage => ["castle", "village", "south"].includes(stage) };
})(globalThis);
