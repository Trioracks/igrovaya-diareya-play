(function () {
  'use strict';

  const NEAR = 0.045;
  const FAR = 180;
  const DEFAULT_FOV = 64;
  const CELL = 64;
  const COLUMNS = 8;
  const ROWS = 6;
  const STRIDE = 7;
  const LIGHTS = 4;
  const SPRITE_CACHE_SIZE = 144;

  // One tile in the atlas covers the indicated number of world metres.
  const materials = {
    plaster:       [0, 3.4, [161, 145, 123]],
    paint:         [1, 3.4, [73, 87, 63]],
    concrete:      [2, 3.8, [138, 126, 125]],
    tile:          [3, 3.6, [141, 124, 121]],
    wood:          [4, 2.4, [105, 72, 50]],
    brick:         [5, 2.8, [123, 75, 58]],
    metal:         [6, 2.8, [91, 83, 92]],
    grate:         [7, 2.4, [106, 96, 105]],
    carpet:        [8, 3.2, [92, 48, 57]],
    road:          [9, 5.8, [81, 74, 81]],
    seat:         [10, 1.4, [91, 43, 49]],
    glass:        [11, 1.8, [51, 52, 60]],
    roof:         [12, 3.2, [95, 63, 53]],
    box:          [13, 1.6, [148, 112, 72]],
    skyline:      [14, 5.4, [27, 25, 30]],
    dark:         [15, 2.6, [45, 40, 42]],
    lamp:         [16, 1.5, [250, 210, 105]],
    screen:       [17, 3.6, [166, 147, 132]],
    green:        [18, 2.8, [78, 91, 62]],
    burgundy:     [19, 2.8, [97, 45, 53]],
    vestibuleDoor: [20, 2.6, [64, 81, 49]],
    apartmentDoor: [21, 2.6, [106, 72, 45]],
    rail:         [22, 3.4, [95, 85, 94]],
    puddle:       [23, 4.0, [67, 70, 81]],
    auditorium:   [24, 3.8, [56, 49, 56]],
    foyer:        [25, 3.6, [87, 47, 51]],
    arena:        [26, 4.2, [140, 124, 124]],
    taxi:         [27, 2.4, [190, 149, 54]],
    taxiVinyl:    [28, 1.4, [69, 64, 69]],
    windowGlow:   [29, 1.4, [177, 108, 72]],
    paving:       [30, 2.6, [118, 108, 110]],
    entryDoor:    [31, 2.4, [59, 74, 52]],
    hallPlaster:  [32, 1.75, [138, 124, 119]],
    hallPaint:    [33, 1.75, [133, 34, 27]],
    liftRed:      [34, 1.8, [133, 24, 18]],
    liftLamp:     [35, 1.5, [255, 74, 38]],
    hallCeiling:  [36, 1.85, [78, 68, 68]],
    hallFloor:    [37, 2.20, [142, 119, 106]],
    hallRiser:    [38, 1.80, [100, 84, 78]],
    diffuser:     [39, 1.50, [255, 228, 172]],
    foyerWood:    [40, 1.35, [103, 58, 35]],
    crtPlastic:   [41, 1.10, [161, 133, 98]],
    cabSteel:     [42, .94, [76, 58, 53]],
    cabRed:       [43, 1.17, [118, 44, 37]],
    cabSide:      [44, 1.05, [65, 58, 56]],
    hallGreen:    [45, 1.75, [65, 78, 53]],
    hallOldPlaster: [46, 1.75, [142, 116, 100]],
    streetAsphalt: [47, 2.45, [102, 89, 84]],
  };

  function makeCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function color(rgb, change = 0) {
    return `rgb(${rgb.map(value => Math.min(255, Math.max(0, value + change))).join(',')})`;
  }

  function paintMaterial(ctx, name, [index, , base]) {
    let seed = 798523 + index * 127443;
    const random = maximum => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor(seed / 4294967296 * maximum);
    };
    const rect = (x, y, w, h, value) => {
      ctx.fillStyle = typeof value === 'string' ? value : color(base, value);
      ctx.fillRect(x, y, w, h);
    };
    const crack = (points, value) => {
      ctx.fillStyle = value;
      for (let i = 1; i < points.length; i++) {
        const [xa, ya] = points[i - 1];
        const [xb, yb] = points[i];
        const length = Math.max(Math.abs(xb - xa), Math.abs(yb - ya));
        for (let step = 0; step < length; step++) {
          ctx.fillRect(Math.round(xa + (xb - xa) * step / length), Math.round(ya + (yb - ya) * step / length), 1, 1);
        }
      }
    };

    rect(0, 0, CELL, CELL, 0);
    switch (name) {
      case 'cabSteel':
      case 'cabSide':
      case 'cabRed': {
        for (let x=0; x<CELL; x++) rect(x,0,1,CELL,random(11)-5);
        for (let i=0; i<680; i++) {
          const x=random(64), y=random(64);
          rect(x,y,1+random(2),1+random(3),random(21)-10);
        }
        break;
      }
      case 'plaster':
        rect(41, 31, 16, 13, -2);
        break;
      case 'hallPlaster':
      case 'hallOldPlaster':
      case 'hallPaint':
      case 'hallRiser': {
        const range = 29;
        for (let i = 0; i < 230; i++) {
          rect(random(63), random(63), 1 + random(5), 1 + random(6), random(range) - range / 2);
        }
        if (name==='hallOldPlaster') {
          for (let i=0;i<30;i++) {
            const x=random(CELL), y=random(CELL);
            rect(x,y,1+random(2),3+random(18),-10-random(9));
          }
          for (let i=0;i<14;i++) {
            let x=random(CELL), y=random(CELL);
            for(let step=0;step<3+random(6);step++) {
              rect(x,y,1+random(3),1+random(2),step%3===0 ? -31 : -19);
              x+=random(3)-1;
              y+=1+random(3);
            }
          }
        }
        break;
      }
      case 'liftRed':
        for (let y = 0; y < 64; y++) rect(0, y, 64, 1, 21 - Math.floor(y / 2));
        for (let i = 0; i < 215; i++) {
          const x = random(62), y = random(63);
          rect(x, y, 2 + random(3), 1 + random(6), 13 - Math.floor(y / 2) + random(18));
        }
        rect(0, 0, 2, 64, -11);
        rect(62, 0, 2, 64, -11);
        break;
      case 'foyerWood':
        for (let i = 0; i < 104; i++) {
          rect(random(64), random(64), 1 + random(3), 3 + random(23), random(31) - 16);
        }
        break;
      case 'crtPlastic':
        for (let i = 0; i < 100; i++) rect(random(64), random(64), 2, 2, random(19)-9);
        break;
      case 'concrete':
        for (let i = 0; i < 7; i++) {
          rect(3 + random(49), 3 + random(49), 2 + random(5), 2 + random(7), i < 3 ? 5 : -5);
        }
        break;
      case 'tile':
      case 'arena':
        rect(16, 32, 16, 16, 3);
        rect(32, 0, 16, 16, -3);
        rect(48, 48, 16, 16, -3);
        for (const line of [0, 16, 32, 48]) {
          rect(line, 0, 1, 64, -13);
          rect(0, line, 64, 1, -13);
        }
        break;
      case 'hallFloor':
      case 'hallCeiling':
        for (let row = 0; row < 64; row += 16) {
          for (let column = 0; column < 64; column += 16) {
            const tone = random(17) - 8;
            rect(column, row, 16, 16, tone);
            for (let i = 0; i < 32; i++) {
              rect(column + 1 + random(13), row + 1 + random(13), 1 + random(2), 1 + random(2), tone + random(21) - 11);
            }
            rect(column, row, 16, 1, tone - 24);
            rect(column, row, 1, 16, tone - 22);
            rect(column + 1, row + 1, 14, 1, tone + 6);
          }
        }
        break;
      case 'wood':
        rect(2, 0, 18, 64, 3);
        rect(31, 0, 11, 64, -3);
        break;
      case 'roof':
        for (let x = 0; x < 64; x += 8) {
          const tone = (random(3) - 1) * 5;
          rect(x, 0, 8, 64, tone);
          rect(x, 0, 1, 64, -30);
          rect(x + 3, random(45), 1, 6 + random(15), tone + 5);
          rect(x + 6, random(40), 1, 9 + random(18), tone - 6);
        }
        break;
      case 'brick':
        rect(0, 0, 64, 64, '#65584d');
        for (let row = 0; row < 8; row++) {
          for (let column = 0; column < 4; column++) {
            const x = column * 16 + (row % 2) * 8;
            const tone = (random(3) - 1) * 5;
            rect(x + 1, row * 8 + 1, 15, 7, tone);
            if (x + 16 > CELL) rect(x + 1 - CELL, row * 8 + 1, 15, 7, tone);
          }
        }
        break;
      case 'metal':
        rect(0, 0, 64, 2, -15);
        rect(0, 0, 2, 64, -15);
        rect(32, 2, 32, 62, -3);
        rect(0, 2, 64, 1, 6);
        break;
      case 'taxi':
        rect(0, 14, 64, 2, 13);
        rect(0, 56, 64, 8, -8);
        break;
      case 'taxiVinyl':
        for (let x = 0; x < 64; x += 16) {
          rect(x, 0, 1, 64, -17);
          rect(x + 1, 0, 1, 64, 8);
          for (let y=2; y<64; y+=6) rect(x+2,y,1,3,10);
        }
        for (let i = 0; i < 80; i++) rect(random(64), random(64), 1, 1, random(13) - 6);
        break;
      case 'windowGlow':
        rect(0, 0, 64, 15, '#75626c');
        rect(0, 15, 64, 13, '#95676a');
        rect(0, 34, 64, 30, '#c38756');
        rect(8, 39, 29, 24, '#d2945c');
        rect(0, 0, 5, 64, '#695a59');
        break;
      case 'paving':
        rect(33, 0, 31, 32, -4);
        rect(0, 34, 32, 30, 3);
        rect(0, 32, 64, 1, -12);
        rect(32, 0, 1, 64, -11);
        rect(0, 0, 64, 1, -10);
        rect(0, 0, 1, 64, -10);
        break;
      case 'entryDoor':
        rect(0, 0, 64, 64, -13);
        rect(4, 3, 56, 60, 0);
        rect(5, 4, 54, 1, 7);
        rect(13, 30, 5, 13, '#42413b');
        rect(13, 31, 3, 11, '#7b776c');
        break;
      case 'grate':
        ctx.clearRect(0, 0, 64, 64);
        for (let x = -64; x < 128; x += 8) {
          crack([[x, 0], [x + 64, 64]], color(base, 8));
          crack([[x, 0], [x - 64, 64]], color(base, -2));
        }
        rect(0, 0, 64, 2, 10);
        rect(0, 62, 64, 2, -12);
        break;
      case 'rail':
        ctx.clearRect(0, 0, 64, 64);
        for (let x = 0; x < 64; x += 8) rect(x, 0, 2, 64, -2);
        rect(0, 0, 64, 3, 5);
        rect(0, 48, 64, 2, 2);
        rect(0, 61, 64, 3, -13);
        rect(61, 0, 3, 64, -8);
        break;
      case 'road':
        crack([[0, 37], [14, 33], [23, 37], [27, 42], [39, 43], [48, 48], [64, 37]], color(base, -15));
        crack([[23, 37], [28, 29], [28, 23], [37, 18], [39, 11], [35, 0]], color(base, -15));
        crack([[35, 64], [38, 54], [47, 48]], color(base, -15));
        break;
      case 'streetAsphalt':
        for(let i=0;i<1300;i++) {
          const x=random(64),y=random(64),grain=random(28)-15;
          rect(x,y,1+random(2),1,grain);
        }
        for(let i=0;i<46;i++) {
          const x=random(64),y=random(64),grain=random(18);
          rect(x,y,1,1+random(2),6+grain);
          rect(x+1,y+1,1,1,-17-grain*.4);
        }
        crack([[0,25],[8,29],[17,28],[23,33],[36,32],[44,34],[54,31],[64,37]],color(base,-28));
        crack([[23,33],[27,38],[26,47],[33,51],[32,60],[37,64]],color(base,-23));
        crack([[9,29],[15,20],[13,13],[15,5],[12,0]],color(base,-22));
        crack([[44,34],[45,39],[50,42],[55,41],[58,49],[64,50]],color(base,-18));
        break;
      case 'glass':
        rect(6, 5, 26, 20, 10);
        rect(6, 25, 16, 7, 5);
        break;
      case 'box':
        rect(0, 0, 64, 2, -12);
        rect(29, 0, 7, 64, 16);
        break;
      case 'skyline':
        for (let y = 6; y < 62; y += 10) {
          for (let x = 5; x < 62; x += 10) {
            if (random(4) === 0) rect(x, y, 3, 4, random(2) ? '#c1a14a' : '#876d39');
          }
        }
        break;
      case 'lamp':
        rect(0, 0, 64, 3, -18);
        break;
      case 'vestibuleDoor':
      case 'apartmentDoor':
        rect(0, 0, 64, 64, -15);
        rect(2, 2, 60, 60, 0);
        rect(3, 3, 1, 58, 5);
        rect(51, 32, 4, 10, '#544846');
        rect(51, 31, 4, 8, '#91817a');
        if (name === 'apartmentDoor') {
          const number = ['.#..###', '##..#.#', '.#..###', '.#..#.#', '###.###'];
          for (let y = 0; y < number.length; y++) {
            for (let x = 0; x < number[y].length; x++) {
              if (number[y][x] === '#') rect(19 + x * 2, 12 + y * 2, 2, 2, '#c6b096');
            }
          }
        }
        break;
      default:
        break;
    }
  }

  function makeAtlas() {
    const canvas = makeCanvas(CELL * COLUMNS, CELL * ROWS);
    const ctx = canvas.getContext('2d');
    for (const [name, material] of Object.entries(materials)) {
      const index = material[0];
      ctx.save();
      ctx.translate(index % COLUMNS * CELL, Math.floor(index / COLUMNS) * CELL);
      ctx.beginPath();
      ctx.rect(0, 0, CELL, CELL);
      ctx.clip();
      paintMaterial(ctx, name, material);
      ctx.restore();
    }
    const [paintIndex,,paintBase]=materials.hallPaint;
    const [greenIndex,,greenBase]=materials.hallGreen;
    const painted=ctx.getImageData(paintIndex%COLUMNS*CELL,Math.floor(paintIndex/COLUMNS)*CELL,CELL,CELL);
    for (let i=0;i<painted.data.length;i+=4) {
      const tone=(painted.data[i]-paintBase[0])*.42+(painted.data[i+1]-paintBase[1])*.58;
      for (let channel=0;channel<3;channel++) painted.data[i+channel]=greenBase[channel]+tone;
    }
    ctx.putImageData(painted,greenIndex%COLUMNS*CELL,Math.floor(greenIndex/COLUMNS)*CELL);
    ctx.save();
    ctx.translate(greenIndex%COLUMNS*CELL,Math.floor(greenIndex/COLUMNS)*CELL);
    ctx.beginPath();
    ctx.rect(0,0,CELL,CELL);
    ctx.clip();
    let paintSeed=81453;
    const pick=limit=>{
      paintSeed=(Math.imul(paintSeed,1664525)+1013904223)>>>0;
      return Math.floor(paintSeed/4294967296*limit);
    };
    for(let i=0;i<24;i++) {
      let x=pick(CELL), y=pick(CELL);
      const tone=i%3, length=3+pick(10);
      for(let j=0;j<length;j++) {
        const w=Math.max(1,Math.round((1+pick(3))*Math.sin(Math.PI*(j+1)/(length+1))));
        ctx.fillStyle=["#3c4032","#655444","#85705b"][tone];
        ctx.fillRect(x,y,w,1+pick(3));
        if(j>2 && j%3===0) {
          ctx.fillStyle="#a0866f";
          ctx.fillRect(x-1,y,1,1);
        }
        x+=pick(3)-1;
        y+=1+pick(3);
      }
    }
    ctx.restore();
    return canvas;
  }

  function makeOpeningAtlas(base, tiles) {
    const canvas = makeCanvas(base.width, base.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(base, 0, 0);
    const openingMaterials = [[2, 'concrete'], [3, 'tile'], [4, 'wood'], [6, 'metal'],
      [8, 'box'], [9, 'glass'], [10, 'green'], [11, 'burgundy'], [12, 'vestibuleDoor'], [13, 'apartmentDoor']];
    for (const [source, name] of openingMaterials) {
      const [tile] = materials[name];
      const x = tile % COLUMNS * CELL, y = Math.floor(tile / COLUMNS) * CELL;
      ctx.drawImage(tiles, source % 4 * CELL, Math.floor(source / 4) * CELL, CELL, CELL, x, y, CELL, CELL);
      if (name === 'apartmentDoor' || name === 'vestibuleDoor') {
        ctx.fillStyle = '#211c18';
        ctx.fillRect(x + 49, y + 34, 6, 14);
        ctx.fillStyle = '#a59472';
        ctx.fillRect(x + 49, y + 35, 4, 9);
      }
      if (name === 'apartmentDoor') {
        ctx.fillStyle = '#d7bb80';
        for (const [row, line] of ['.#..###', '##..#.#', '.#..###', '.#..#.#', '###.###'].entries()) {
          for (let col = 0; col < line.length; col++) {
            if (line[col] === '#') ctx.fillRect(x + 22 + col * 2, y + 13 + row * 2, 2, 2);
          }
        }
      }
    }
    return canvas;
  }

  function makeSign({text, width, height, style}) {
    const canvas = makeCanvas(192, Math.max(24, Math.min(144, Math.round(192 * height / width))));
    const ctx = canvas.getContext('2d');
    const {width: w, height: h} = canvas;
    if (style === 'calendar') {
      ctx.fillStyle = '#4f3730';
      ctx.fillRect(0,0,w,h);
      ctx.fillStyle = '#b59276';
      ctx.fillRect(7,6,w-14,h-12);
      ctx.fillStyle = '#93604b';
      ctx.fillRect(13,11,w-26,47);
      ctx.fillStyle = '#50332d';
      for (let i = 0; i < 13; i++) {
        const roof = 3 + (i*13)%23 + (i === 6 ? 14 : 0);
        ctx.fillRect(16+i*12,56-roof,9+i%3,roof);
      }
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(text,w/2,74);
      ctx.font = '9px monospace';
      for (let day = 0; day < 31; day++) {
        const x = 14+(day%7)*24;
        const y = 81+Math.floor(day/7)*11;
        ctx.strokeStyle = day%7 > 4 ? '#89362e' : '#765446';
        ctx.strokeRect(x,y,24,11);
        ctx.fillText(String(day+1),x+12,y+9);
      }
      return canvas;
    }
    const cinemaMarquee = style === 'marquee' && width >= 3;
    const theme = {
      marquee: cinemaMarquee ? ['#e7b45b', '#805739', '#652c30'] : ['#6b3035', '#ba9161', '#e7cc94'],
      poster: ['#c5ad8b', '#582f33', '#572d30'],
      notice: ['#b2a080', '#695442', '#452e2c'],
      warning: ['#af7832', '#302922', '#241e1b'],
      exit: ['#344934', '#cecf97', '#ede2af'],
      screen: ['#222827', '#818371', '#d2d598'],
      market: ['#ae9a83', '#5d4b4d', '#a4483e'],
    }[style] || ['#373033', '#938269', '#e7d5b4'];
    ctx.fillStyle = theme[0];
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = theme[1];
    for (const y of [2, h - 4]) ctx.fillRect(2, y, w - 4, 2);
    for (const x of [2, w - 4]) ctx.fillRect(x, 2, 2, h - 4);
    if (style === 'marquee') {
      ctx.fillStyle = '#fff3ae';
      for (let x = 7; x < w - 7; x += 9) {
        ctx.fillRect(x, 3, 3, 3);
        ctx.fillRect(x, h - 6, 3, 3);
      }
    }
    const lines = String(text).split('\n');
    const size = Math.min(46, Math.floor((h - (h > 40 ? 12 : 8)) / lines.length));
    ctx.fillStyle = theme[2];
    ctx.font = `bold ${Math.max(8, size)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (cinemaMarquee && lines.length === 1) {
      const naturalWidth = Math.max(1, ctx.measureText(lines[0]).width);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(w * 0.62 / naturalWidth, 1);
      ctx.fillText(lines[0], 0, 0);
      ctx.restore();
    } else if (style === 'market') {
      ctx.lineWidth = 3;
      ctx.strokeStyle = theme[2];
      ctx.beginPath();
      ctx.moveTo(12, h * 0.46);
      ctx.lineTo(32, h * 0.62);
      ctx.lineTo(49, h * 0.54);
      ctx.lineTo(66, h * 0.73);
      ctx.lineTo(81, h * 0.69);
      ctx.lineTo(95, h * 0.86);
      ctx.stroke();
      ctx.fillText(lines[0], w / 2, h * 0.25, w - 16);
      ctx.fillText(lines[1] || '', w * 0.74, h * 0.67, w * 0.44);
    } else {
      lines.forEach((line, i) => ctx.fillText(line, Math.floor(w / 2), Math.floor(h / 2 + (i - (lines.length - 1) / 2) * size), w - 14));
    }
    const pixels = ctx.getImageData(0, 0, w, h);
    // Keep letter edges hard even when the browser antialiases the system font.
    const palette = [...new Set([...theme, '#fff3ae'])].map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
    for (let i = 0; i < pixels.data.length; i += 4) {
      let closest = palette[0];
      let distance = Infinity;
      for (const candidate of palette) {
        const difference = (candidate[0] - pixels.data[i]) ** 2 + (candidate[1] - pixels.data[i + 1]) ** 2 + (candidate[2] - pixels.data[i + 2]) ** 2;
        if (difference < distance) {
          distance = difference;
          closest = candidate;
        }
      }
      pixels.data.set(closest, i);
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas;
  }

  const viewTransform = `
    uniform vec3 u_eye;
    uniform vec4 u_angles;
    uniform vec2 u_scale;
    uniform vec2 u_roll;
    uniform vec2 u_planes;
    vec4 clipFromWorld(vec3 point) {
      vec3 offset = point - u_eye;
      float straight = dot(offset.xz, u_angles.yx);
      float horizontal = dot(offset.xz, vec2(u_angles.x, -u_angles.y));
      float vertical = offset.y * u_angles.z - straight * u_angles.w;
      float depth = offset.y * u_angles.w + straight * u_angles.z;
      vec2 rotated = vec2(horizontal * u_roll.x - vertical * u_roll.y,
                          horizontal * u_roll.y + vertical * u_roll.x);
      return vec4(rotated * u_scale, depth * u_planes.x - u_planes.y, depth);
    }
  `;

  const worldVertex = `
    ${viewTransform}
    attribute vec3 a_point;
    attribute vec2 a_uv;
    attribute float a_tile;
    attribute float a_shade;
    varying vec2 v_uv;
    varying float v_tile;
    varying float v_shade;
    varying float v_depth;
    varying vec3 v_world;
    void main() {
      gl_Position = clipFromWorld(a_point);
      v_uv = a_uv;
      v_tile = a_tile;
      v_shade = a_shade;
      v_depth = gl_Position.w;
      v_world = a_point;
    }
  `;

  const worldFragment = `
    precision mediump float;
    uniform sampler2D u_texture;
    uniform vec4 u_lights[${LIGHTS}];
    uniform bool u_opening;
    uniform bool u_glazing;
    uniform float u_alarm;
    varying vec2 v_uv;
    varying float v_tile;
    varying float v_shade;
    varying float v_depth;
    varying vec3 v_world;
    void main() {
      if (u_glazing) {
        float slant = fract(v_world.x * .58 + v_world.y * .77 - v_world.z * .52);
        float streak = step(.87, slant) - step(.91, slant);
        float dusk = clamp((v_world.y - 1.0) * 1.36, 0.0, 1.0);
        vec3 tint = mix(vec3(.25, .31, .39), vec3(.55, .51, .49), streak * .38 + dusk * .08);
        gl_FragColor = vec4(tint, .13 + dusk * .06 + streak * .15);
        return;
      }
      float tile = floor(v_tile + 0.5);
      vec2 index = vec2(mod(tile, ${COLUMNS}.0), floor(tile / ${COLUMNS}.0));
      bool originalWall = tile == ${materials.plaster[0]}.0 || tile == ${materials.paint[0]}.0 || tile == ${materials.brick[0]}.0;
      float repeatScale = u_opening && tile == ${materials.concrete[0]}.0 ? 1.49 : 1.0;
      vec2 texel = floor(fract(v_uv * repeatScale) * ${CELL}.0) + 0.5;
      vec2 uv = (index * ${CELL}.0 + texel) / vec2(${CELL * COLUMNS}.0, ${CELL * ROWS}.0);
      vec4 texelColor = texture2D(u_texture, uv);
      if (texelColor.a < 0.5) discard;
      vec3 surface = texelColor.rgb * v_shade;
      if (tile != 16.0 && tile != 17.0 && tile != 14.0 &&
          tile != ${materials.liftLamp[0]}.0 && tile != ${materials.diffuser[0]}.0) {
        float light = 0.0;
        for (int i = 0; i < ${LIGHTS}; i++) {
          vec3 fromLamp = v_world - u_lights[i].xyz;
          fromLamp.y *= 1.48;
          float distanceSquared = dot(fromLamp, fromLamp);
          light = max(light, clamp(1.0 - distanceSquared * u_lights[i].w, 0.0, 1.0));
        }
        float warmth = light * light;
        bool hallSurface = tile >= ${materials.hallPlaster[0]}.0;
        if (tile == ${materials.cabSteel[0]}.0 || tile == ${materials.cabRed[0]}.0 || tile == ${materials.cabSide[0]}.0) {
          surface *= vec3(.47,.44,.43) + light * light * vec3(.71,.61,.52);
          surface += texelColor.rgb * vec3(.54,.31,.16) * pow(light, 7.0);
          surface = mix(surface,surface*vec3(1.33,.60,.49)+vec3(.11,.011,.008)*light,u_alarm);
        } else if (hallSurface) {
          float depthShade = 1.0 - smoothstep(2.0, 13.0, v_depth) * .26;
          if (tile == ${materials.hallOldPlaster[0]}.0 || tile == ${materials.hallGreen[0]}.0) {
            surface *= depthShade * (vec3(.49, .49, .51) + warmth * vec3(.66, .48, .33));
          } else {
            surface *= depthShade * (vec3(.69, .66, .64) + warmth * vec3(.38, .32, .25));
          }
        } else if (u_opening && !originalWall) {
          float band = floor(clamp((v_depth - .8) * .53, 0.0, 7.0));
          float lightLevel = .87 - band * .041 + floor(warmth * 5.0) * .042;
          surface *= lightLevel * vec3(1.035, 1.0, .96);
          surface = floor(surface * 47.0 + .5) / 47.0;
        } else {
          surface *= vec3(0.95, 0.95, 0.97) + warmth * vec3(0.09, 0.05, 0.00);
        }
      }
      vec3 haze = vec3(0.135, 0.127, 0.163);
      float fog = smoothstep(23.0, 124.0, v_depth) * 0.68;
      gl_FragColor = vec4(mix(surface, haze, fog), 1.0);
    }
  `;

  const spriteVertex = `
    ${viewTransform}
    attribute vec2 a_corner;
    uniform vec3 u_anchor;
    uniform vec3 u_side;
    uniform vec3 u_up;
    uniform vec2 u_size;
    uniform mediump vec2 u_style;
    varying vec2 v_uv;
    varying mediump float v_spriteDepth;
    void main() {
      vec3 side = a_corner.x * u_size.x * u_side;
      vec3 rise = a_corner.y * u_size.y * u_up;
      vec3 position = u_anchor + side + rise;
      gl_Position = clipFromWorld(position);
      v_uv = vec2(a_corner.x * u_style.x + 0.5, 1.0 - a_corner.y);
      v_spriteDepth = gl_Position.w;
    }
  `;

  const spriteFragment = `
    precision mediump float;
    uniform sampler2D u_texture;
    uniform mediump vec2 u_style;
    varying vec2 v_uv;
    varying mediump float v_spriteDepth;
    void main() {
      vec4 texel = texture2D(u_texture, v_uv);
      if (texel.a < 0.08) discard;
      float distanceShade = 1.0 - floor(clamp((v_spriteDepth - 5.0) / 4.0, 0.0, 4.0)) * 0.035;
      gl_FragColor = vec4(texel.rgb * (u_style.y * distanceShade), texel.a);
    }
  `;

  const skyVertex = `
    attribute vec2 a_corner;
    varying vec2 v_screen;
    void main() {
      gl_Position = vec4(a_corner, 1.0, 1.0);
      v_screen = a_corner;
    }
  `;

  const skyFragment = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif
    varying vec2 v_screen;
    uniform vec4 u_angles;
    uniform vec2 u_scale;
    uniform vec3 u_eye;
    uniform float u_dusk;
    float random(float n) {
      return fract((n + 4.0) * (n + 19.0) * 0.037341);
    }
    void main() {
      vec2 plane = v_screen / u_scale;
      float ahead = u_angles.z - plane.y * u_angles.w;
      vec3 ray = vec3(ahead * u_angles.y + plane.x * u_angles.x,
                      u_angles.w + plane.y * u_angles.z,
                      ahead * u_angles.x - plane.x * u_angles.y);
      float angle = (atan(ray.x, ray.z) + 3.14159265) * 0.15915494;
      float vertical = ray.y / max(0.01, length(ray.xz));
      vec3 color = mix(vec3(0.173, 0.162, 0.225), vec3(0.150, 0.151, 0.207), step(0.2, vertical));
      float band = floor(clamp((vertical + .04) * 28.0, 0.0, 12.0)) / 12.0;
      color = mix(color, mix(vec3(.79, .41, .31), vec3(.34, .27, .39), band), u_dusk);
      float farGrid = angle * 84.0;
      float farNumber = floor(farGrid);
      if (vertical < 0.04 + random(farNumber) * 0.13 - u_eye.y * 0.003) {
        color = vec3(0.100, 0.092, 0.128) + step(0.53, random(farNumber + 24.0)) * 0.022;
        color += u_dusk * vec3(.13, .095, .111);
      }
      float grid = angle * 48.0 + 0.21;
      float number = floor(grid);
      float panel = fract(grid);
      float elevation = vertical + u_eye.y * 0.007;
      float height = -0.02 + random(number + 65.0) * 0.26;
      float setback = step(0.77, panel) * 0.026;
      if (panel < 0.98 && elevation < height - setback) {
        color = vec3(0.086, 0.078, 0.087) + step(0.54, random(number + 45.0)) * 0.026;
        color += u_dusk * vec3(.06, .048, .073);
        vec2 windows = vec2(panel * 4.0, elevation * 40.0);
        vec2 cell = fract(windows);
        float lit = random(number * 13.0 + floor(windows.x) * 7.0 + floor(windows.y) * 11.0 + 71.0);
        if (cell.x > 0.15 && cell.x < 0.61 && cell.y > 0.14 && cell.y < 0.62 && lit > 0.79) {
          color = vec3(0.62, 0.48, 0.21) + step(0.89, lit) * 0.14;
        }
      }
      gl_FragColor = vec4(color, 1.0);
    }
  `;

  function compileProgram(gl, vertexSource, fragmentSource, names, attributes) {
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const error = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(error);
      }
      return shader;
    }

    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const error = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(error);
    }
    const uniforms = Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, `u_${name}`)]));
    const inputs = Object.fromEntries(attributes.map(name => [name, gl.getAttribLocation(program, `a_${name}`)]));
    return {program, uniforms, inputs};
  }

  function uploadTexture(gl, image, target) {
    const texture = target || gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (!target) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    return texture;
  }

  function toBuffer(gl, data, usage = gl.STATIC_DRAW) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return buffer;
  }

  function addFace(vertices, {points, material, shade = 1}) {
    const a = points[0];
    const b = points[1];
    const c = points[2];
    const vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const nx = Math.abs(vy * wz - vz * wy);
    const ny = Math.abs(vz * wx - vx * wz);
    const nz = Math.abs(vx * wy - vy * wx);
    const horizontal = ny >= nx && ny >= nz;
    const sideways = nx > nz;
    const surface = material === 'arena' && !horizontal ? materials.concrete : materials[material === 'facade' ? 'plaster' : material];
    const [tile, scale] = surface || materials.plaster;
    const light = tile === 16 || tile === 17 ? 1 : horizontal ? 0.95 : sideways ? 0.88 : 0.98;
    const brightness = Math.max(0.1, Math.min(1.34, light * shade));
    const uAxis = horizontal || !sideways ? 0 : 2;
    const door = material === 'entryDoor' || material === 'vestibuleDoor' || material === 'apartmentDoor'
      || material === 'rail' || material === 'liftRed';
    let offsetU = 0;
    let offsetV = 0;
    let repeatU = 1 / scale;
    let repeatV = repeatU;
    if (door) {
      const along = points.map(point => point[uAxis]);
      const down = points.map(point => -point[1]);
      const minU = Math.min(...along);
      const minV = Math.min(...down);
      const spanU = Math.max(...along) - minU;
      const spanV = Math.max(...down) - minV;
      if (!horizontal && spanU > 0.35 && spanV > 0.35) {
        repeatU = 1 / spanU;
        repeatV = 1 / spanV;
        offsetU = -minU * repeatU;
        offsetV = -minV * repeatV;
      } else {
        repeatU = repeatV = 0;
        offsetU = material === 'rail' ? 0.01 : 0.5;
        offsetV = 0.68;
      }
    }
    function addPoint(point) {
      const v = horizontal ? point[2] : -point[1];
      vertices.push(point[0], point[1], point[2], point[uAxis] * repeatU + offsetU, v * repeatV + offsetV, tile, brightness);
    }
    for (let i = 1; i < points.length - 1; i++) {
      addPoint(a);
      addPoint(points[i]);
      addPoint(points[i + 1]);
    }
  }

  const squareTop = [0, 0, 0, 0];

  function addBox(vertices, {x, y, z, w, h, d, material, shade = 1, yaw = 0, hingeX = x, hingeZ = z,
    topInset = squareTop, tiltX = 0, pivotY = y, pivotZ = z}) {
    if (!(w > 0 && h > 0 && d > 0)) return;
    const first = vertices.length;
    const right = x + w, top = y + h, back = z + d;
    const [leftInset, rightInset, nearInset, farInset] = topInset;
    const topLeft = x + leftInset, topRight = right - rightInset;
    const topNear = z + nearInset, topFar = back - farInset;
    const a = [x, y, z], b = [right, y, z], c = [topRight, top, topNear], e = [topLeft, top, topNear];
    const f = [x, y, back], g = [right, y, back], j = [topRight, top, topFar], k = [topLeft, top, topFar];
    addFace(vertices, {points: [a, b, c, e], material, shade});
    addFace(vertices, {points: [f, g, j, k], material, shade});
    addFace(vertices, {points: [a, f, k, e], material, shade});
    addFace(vertices, {points: [b, g, j, c], material, shade});
    addFace(vertices, {points: [e, c, j, k], material, shade: shade * 1.08});
    addFace(vertices, {points: [a, b, g, f], material, shade: shade * (material === 'lamp' ? 1 : 0.76)});
    if (yaw) {
      const sine = Math.sin(yaw), cosine = Math.cos(yaw);
      for (let i = first; i < vertices.length; i += STRIDE) {
        const dx = vertices[i] - hingeX, dz = vertices[i + 2] - hingeZ;
        vertices[i] = hingeX + dx * cosine - dz * sine;
        vertices[i + 2] = hingeZ + dx * sine + dz * cosine;
      }
    }
    if (tiltX) {
      const sine = Math.sin(tiltX), cosine = Math.cos(tiltX);
      for (let i = first; i < vertices.length; i += STRIDE) {
        const dy = vertices[i + 1] - pivotY, dz = vertices[i + 2] - pivotZ;
        vertices[i + 1] = pivotY + dy * cosine - dz * sine;
        vertices[i + 2] = pivotZ + dy * sine + dz * cosine;
      }
    }
  }

  function basis(camera, canvas) {
    const yaw = camera.yaw || 0;
    const pitch = camera.pitch || 0;
    const roll = camera.roll || 0;
    const vertical = Math.min(120, Math.max(25, camera.fov || DEFAULT_FOV));
    const scaleY = 1 / Math.tan(vertical * Math.PI / 360);
    return {
      cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch),
      cr: Math.cos(roll), sr: Math.sin(roll), scaleX: scaleY * canvas.height / canvas.width, scaleY,
    };
  }

  function create(canvas, map) {
    const gl = canvas.getContext('webgl', {alpha: false, antialias: false, depth: true, stencil: false}) ||
      canvas.getContext('experimental-webgl', {alpha: false, antialias: false, depth: true, stencil: false});
    if (!gl) throw new Error('Для отрисовки уровня нужен WebGL.');

    const cameraUniforms = ['eye', 'angles', 'scale', 'roll', 'planes'];
    const worldProgram = compileProgram(gl, worldVertex, worldFragment, [...cameraUniforms, 'lights[0]', 'opening', 'glazing', 'alarm'], ['point', 'uv', 'tile', 'shade']);
    const spriteProgram = compileProgram(gl, spriteVertex, spriteFragment, [...cameraUniforms, 'anchor', 'side', 'up', 'size', 'style'], ['corner']);
    const skyProgram = compileProgram(gl, skyVertex, skyFragment, ['eye', 'angles', 'scale', 'dusk'], ['corner']);
    const baseAtlas = makeAtlas();
    const atlas = uploadTexture(gl, baseAtlas);
    let openingAtlas;
    const vertices = [];
    for (const face of map.faces || []) addFace(vertices, face);
    for (const box of map.boxes || []) addBox(vertices, box);
    const vertexCount = vertices.length / STRIDE;
    const worldBuffer = toBuffer(gl, new Float32Array(vertices));
    const skyBuffer = toBuffer(gl, new Float32Array([-1, -1, 3, -1, -1, 3]));
    const spriteBuffer = toBuffer(gl, new Float32Array([-0.5, 0, 0.5, 0, -0.5, 1, 0.5, 1]));
    const movingBuffer = toBuffer(gl, 0, gl.DYNAMIC_DRAW);
    const movingVertices = [];
    const previousBoxes = [];
    const previousGlass = [];
    const repeatedMeshes = new WeakMap();
    const staticGeometry = new Map();
    let movingData = new Float32Array(0);
    const spriteTextures = new Map();
    const ownedTextures = new Set([atlas]);
    const lamps = (map.boxes || [])
      .filter(box => box.material === 'lamp' && box.h <= 0.18)
      .map(box => ({x: box.x + box.w / 2, y: box.y - 0.04, z: box.z + box.d / 2, distance: 0}));
    const lightData = new Float32Array(LIGHTS * 4);
    const signs = [];
    for (const sign of map.signs || []) {
      if (!(sign.width > 0 && sign.height > 0)) continue;
      const yaw = sign.yaw || 0;
      const signX = Math.sin(yaw);
      const signZ = Math.cos(yaw);
      const texture = uploadTexture(gl, makeSign(sign));
      ownedTextures.add(texture);
      signs.push({
        ...sign, x: sign.x + signX * 0.005, z: sign.z + signZ * 0.005, y: sign.y - sign.height / 2,
        signX, signZ, texture,
      });
    }

    const enabled = new Set();
    let disposed = false;
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0.09, 0.09, 0.13, 1);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    function bindInputs(buffer, attributes) {
      for (const input of enabled) gl.disableVertexAttribArray(input);
      enabled.clear();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (const [input, size, stride, offset] of attributes) {
        gl.enableVertexAttribArray(input);
        gl.vertexAttribPointer(input, size, gl.FLOAT, false, stride, offset);
        enabled.add(input);
      }
    }

    function setCamera({program, uniforms}, camera, direction) {
      const {cy, sy, cp, sp, cr, sr, scaleX, scaleY} = direction;
      gl.useProgram(program);
      gl.uniform3f(uniforms.eye, camera.x, camera.y, camera.z);
      gl.uniform4f(uniforms.angles, cy, sy, cp, sp);
      gl.uniform2f(uniforms.scale, scaleX, scaleY);
      if (uniforms.roll) gl.uniform2f(uniforms.roll, cr, sr);
      if (uniforms.planes) gl.uniform2f(uniforms.planes, (FAR + NEAR) / (FAR - NEAR), 2 * FAR * NEAR / (FAR - NEAR));
    }

    function project(x, y, z, camera) {
      const {cy, sy, cp, sp, cr, sr, scaleX, scaleY} = basis(camera, canvas);
      const ox = x - camera.x, oy = y - camera.y, oz = z - camera.z;
      const straight = ox * sy + oz * cy;
      const depth = oy * sp + straight * cp;
      if (depth < NEAR || depth > FAR) return null;
      const horizontal = ox * cy - oz * sy;
      const vertical = oy * cp - straight * sp;
      return {
        x: (1 + (horizontal * cr - vertical * sr) * scaleX / depth) * canvas.width / 2,
        y: (1 - (horizontal * sr + vertical * cr) * scaleY / depth) * canvas.height / 2,
        depth,
      };
    }

    function drawSprite(sprite, texture, xSide, zSide) {
      const uniforms = spriteProgram.uniforms;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform3f(uniforms.anchor, sprite.x, sprite.y, sprite.z);
      gl.uniform3f(uniforms.side, xSide, sprite.sideY ?? 0, zSide);
      const tilt = sprite.tiltX ?? 0;
      const rise = sprite.rise;
      gl.uniform3f(uniforms.up, rise?.x ?? 0, rise?.y ?? Math.cos(tilt), rise?.z ?? Math.sin(tilt));
      gl.uniform2f(uniforms.size, sprite.width, sprite.height);
      gl.uniform2f(uniforms.style, sprite.flip ? -1 : 1, sprite.shade ?? 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function spriteTexture({image, dynamic, version}) {
      const cached = spriteTextures.get(image);
      if (cached) {
        if (dynamic || cached.version !== version) {
          uploadTexture(gl, image, cached.texture);
          cached.version = version;
        }
        spriteTextures.delete(image);
        spriteTextures.set(image, cached);
        return cached.texture;
      }
      if (spriteTextures.size >= SPRITE_CACHE_SIZE) {
        const oldest = spriteTextures.keys().next().value;
        const {texture} = spriteTextures.get(oldest);
        gl.deleteTexture(texture);
        ownedTextures.delete(texture);
        spriteTextures.delete(oldest);
      }
      const texture = uploadTexture(gl, image);
      ownedTextures.add(texture);
      spriteTextures.set(image, {texture, version});
      return texture;
    }

    function setLights(camera) {
      for (const lamp of lamps) {
        lamp.distance = (lamp.x - camera.x) ** 2 + ((lamp.y - camera.y) * 2.4) ** 2 + (lamp.z - camera.z) ** 2;
      }
      lamps.sort((a, b) => a.distance - b.distance);
      for (let i = 0; i < LIGHTS; i++) {
        const lamp = camera.lamps ? camera.lamps[i] : lamps[i];
        const at = i * 4;
        lightData[at] = lamp ? lamp.x : 300;
        lightData[at + 1] = lamp ? lamp.y : 300;
        lightData[at + 2] = lamp ? lamp.z : 300;
        lightData[at + 3] = lamp?.falloff ?? .045;
      }
      gl.uniform4fv(worldProgram.uniforms['lights[0]'], lightData);
    }

    const worldInputs = [
      [worldProgram.inputs.point, 3, STRIDE * 4, 0],
      [worldProgram.inputs.uv, 2, STRIDE * 4, 12],
      [worldProgram.inputs.tile, 1, STRIDE * 4, 20],
      [worldProgram.inputs.shade, 1, STRIDE * 4, 24],
    ];
    const skyInputs = [[skyProgram.inputs.corner, 2, 0, 0]];
    const spriteInputs = [[spriteProgram.inputs.corner, 2, 0, 0]];
    const sortedSprites = [];

    function setOpeningTiles(tiles) {
      if (disposed || openingAtlas) return;
      openingAtlas = uploadTexture(gl, makeOpeningAtlas(baseAtlas, tiles));
      ownedTextures.add(openingAtlas);
    }

    function uploadMoving(vertices) {
      if (!vertices.length) return;
      bindInputs(movingBuffer, worldInputs);
      if (movingData.length < vertices.length) {
        movingData = new Float32Array(vertices.length * 2);
        gl.bufferData(gl.ARRAY_BUFFER, movingData.byteLength, gl.DYNAMIC_DRAW);
      }
      movingData.set(vertices);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, movingData.subarray(0, vertices.length));
    }

    function drawMoving(vertices) {
      if (!vertices.length) return;
      uploadMoving(vertices);
      gl.drawArrays(gl.TRIANGLES, 0, vertices.length / STRIDE);
    }

    function meshBounds(values, first = 0) {
      const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
      for (let i=first;i<values.length;i+=STRIDE) {
        for (let axis=0;axis<3;axis++) {
          min[axis]=Math.min(min[axis],values[i+axis]);
          max[axis]=Math.max(max[axis],values[i+axis]);
        }
      }
      return {center:min.map((n,axis)=>(n+max[axis])*.5),
        radius:Math.hypot(...min.map((n,axis)=>(max[axis]-n)*.5))};
    }

    function inView({center, radius}, camera, direction) {
      const [x,y,z]=center;
      const {cy,sy,cp,sp,cr,sr,scaleX,scaleY}=direction;
      const ox=x-camera.x,oy=y-camera.y,oz=z-camera.z;
      const straight=ox*sy+oz*cy,depth=oy*sp+straight*cp;
      if (depth+radius<NEAR || depth-radius>FAR) return false;
      const horizontal=ox*cy-oz*sy,vertical=oy*cp-straight*sp;
      return Math.abs(horizontal*cr-vertical*sr)*scaleX<=depth+radius*Math.hypot(1,scaleX) &&
        Math.abs(horizontal*sr+vertical*cr)*scaleY<=depth+radius*Math.hypot(1,scaleY);
    }

    function prepareStaticGeometry(shapes) {
      if (disposed || staticGeometry.has(shapes)) return;
      // Keep neighboring shapes and their draw order in a single GPU buffer.
      const shapesPerChunk = 48;
      const values = [];
      const chunks = [];
      for (let i=0;i<shapes.length;i+=shapesPerChunk) {
        const first=values.length;
        const end=Math.min(i+shapesPerChunk,shapes.length);
        for (let j=i;j<end;j++) {
          const shape=shapes[j];
          if (shape.points) addFace(values,shape);
          else addBox(values,shape);
        }
        if (values.length>first) {
          chunks.push({...meshBounds(values,first),first:first/STRIDE,count:(values.length-first)/STRIDE});
        }
      }
      staticGeometry.set(shapes,{buffer:toBuffer(gl,new Float32Array(values)),chunks});
    }

    function drawStaticGeometry(shapes, camera, direction) {
      prepareStaticGeometry(shapes);
      const {buffer,chunks}=staticGeometry.get(shapes);
      bindInputs(buffer,worldInputs);
      for (const chunk of chunks) {
        if (inView(chunk,camera,direction)) gl.drawArrays(gl.TRIANGLES,chunk.first,chunk.count);
      }
    }

    function appendVisible(vertices, shape, camera, direction, repeated) {
      let mesh=repeatedMeshes.get(shape);
      if (!mesh) {
        // Most moving shapes are freshly allocated. Cache only geometry reused across frames.
        if (!repeated) {
          if (shape.points) addFace(vertices,shape);
          else addBox(vertices,shape);
          return;
        }
        const values=[];
        if (shape.points) addFace(values,shape);
        else addBox(values,shape);
        mesh={values,...meshBounds(values)};
        repeatedMeshes.set(shape,mesh);
      }
      if (mesh.values.length && inView(mesh,camera,direction)) vertices.push(...mesh.values);
    }

    function draw(camera, billboards = [], movingBoxes = [], opening = false, staticLayers) {
      if (disposed || gl.isContextLost()) return;
      const direction = basis(camera, canvas);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.depthFunc(gl.LESS);
      setCamera(worldProgram, camera, direction);
      setLights(camera);
      gl.uniform1i(worldProgram.uniforms.opening, opening && openingAtlas ? 1 : 0);
      gl.uniform1i(worldProgram.uniforms.glazing, 0);
      gl.uniform1f(worldProgram.uniforms.alarm,camera.alarm ?? 0);
      gl.bindTexture(gl.TEXTURE_2D, opening && openingAtlas ? openingAtlas : atlas);
      bindInputs(worldBuffer, worldInputs);
      gl.drawArrays(gl.TRIANGLES, 0, vertexCount);

      const glass = [];
      movingVertices.length = 0;
      const layerOffsets = [];
      function finishLayers(index) {
        while (staticLayers?.[layerOffsets.length]?.after===index) layerOffsets.push(movingVertices.length/STRIDE);
      }
      for (let i=0;i<movingBoxes.length;i++) {
        finishLayers(i);
        const box=movingBoxes[i];
        if (box.glazing) glass.push(box);
        else appendVisible(movingVertices,box,camera,direction,previousBoxes[i]===box);
        previousBoxes[i]=box;
      }
      previousBoxes.length=movingBoxes.length;
      if (staticLayers?.length) {
        finishLayers(movingBoxes.length);
        const count=movingVertices.length/STRIDE;
        uploadMoving(movingVertices);
        let first=0;
        for (const [i,layer] of staticLayers.entries()) {
          const end=layerOffsets[i];
          if (end>first) {
            if (i) bindInputs(movingBuffer,worldInputs);
            gl.drawArrays(gl.TRIANGLES,first,end-first);
          }
          drawStaticGeometry(layer.shapes,camera,direction);
          first=end;
        }
        if (first<count) {
          bindInputs(movingBuffer,worldInputs);
          gl.drawArrays(gl.TRIANGLES,first,count-first);
        }
      } else {
        drawMoving(movingVertices);
      }

      gl.depthFunc(gl.LEQUAL);
      setCamera(skyProgram, camera, direction);
      gl.uniform1f(skyProgram.uniforms.dusk, camera.dusk ?? 0);
      bindInputs(skyBuffer, skyInputs);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthFunc(gl.LESS);

      setCamera(spriteProgram, camera, direction);
      bindInputs(spriteBuffer, spriteInputs);
      for (const sign of signs) {
        if ((camera.x - sign.x) * sign.signX + (camera.z - sign.z) * sign.signZ <= 0) continue;
        drawSprite(sign, sign.texture, -sign.signZ, sign.signX);
      }
      sortedSprites.length = 0;
      for (const sprite of billboards) {
        if (sprite.image && sprite.width > 0 && sprite.height > 0) sortedSprites.push(sprite);
      }
      const {cy, sy} = direction;
      sortedSprites.sort((a, b) => (b.x - a.x) * sy + (b.z - a.z) * cy);
      gl.enable(gl.BLEND);
      for (const sprite of sortedSprites) {
        drawSprite(sprite, spriteTexture(sprite), sprite.sideX ?? cy, sprite.sideZ ?? -sy);
      }
      if (glass.length) {
        setCamera(worldProgram, camera, direction);
        gl.bindTexture(gl.TEXTURE_2D, opening && openingAtlas ? openingAtlas : atlas);
        gl.uniform1i(worldProgram.uniforms.glazing, 1);
        gl.depthMask(false);
        movingVertices.length = 0;
        for (let i=0;i<glass.length;i++) {
          const pane=glass[i];
          appendVisible(movingVertices,pane,camera,direction,previousGlass[i]===pane);
          previousGlass[i]=pane;
        }
        drawMoving(movingVertices);
        gl.depthMask(true);
      }
      previousGlass.length=glass.length;
      gl.disable(gl.BLEND);
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      for (const texture of ownedTextures) gl.deleteTexture(texture);
      ownedTextures.clear();
      spriteTextures.clear();
      previousBoxes.length=previousGlass.length=0;
      for (const buffer of [worldBuffer, skyBuffer, spriteBuffer, movingBuffer]) gl.deleteBuffer(buffer);
      for (const {buffer} of staticGeometry.values()) gl.deleteBuffer(buffer);
      staticGeometry.clear();
      for (const {program} of [worldProgram, spriteProgram, skyProgram]) gl.deleteProgram(program);
    }

    return {draw, project, dispose, setOpeningTiles, prepareStaticGeometry};
  }

  globalThis.ChumaView = {create};
})();
