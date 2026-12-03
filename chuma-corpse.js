(function () {
  "use strict";

  const sliceHeight = .018;
  const layerCount = 23;
  const shadowPadding = 7;

  // Center, radii, and peak height of each body mass in the source silhouette.
  const demon = [
    [.40, .23, .15, .16, .414],
    [.48, .48, .29, .22, .378],
    [.50, .64, .21, .15, .288],
    [.24, .77, .12, .17, .180],
    [.71, .78, .12, .18, .198],
  ];
  const neighbor = [
    [.60, .254, .22, .14, .342],
    [.62, .53, .36, .20, .378],
    [.58, .73, .32, .16, .270],
    [.43, .91, .12, .10, .144],
    [.70, .91, .12, .09, .144],
  ];
  const boar = [
    [.50,.14,.12,.143,.368],
    [.49,.35,.30,.23,.414],
    [.50,.54,.23,.22,.387],
    [.28,.75,.16,.21,.272],
    [.73,.75,.16,.21,.272],
    [.24,.92,.17,.10,.229],
    [.77,.92,.17,.10,.229],
    [.12,.51,.12,.17,.179],
    [.88,.51,.12,.17,.179],
  ];
  const wolf = [
    [.12,.66,.16,.23,.234],
    [.33,.45,.24,.31,.378],
    [.56,.38,.26,.36,.414],
    [.79,.59,.19,.28,.342],
    [.91,.70,.13,.17,.187],
  ];
  const wolfFalling = [
    [.39,.16,.17,.15,.320],
    [.46,.34,.29,.26,.414],
    [.52,.60,.25,.23,.365],
    [.35,.81,.19,.19,.280],
    [.70,.80,.19,.23,.270],
  ];
  const bodyProfiles = { boar, wolf, wolfFalling };

  function canvasFromPixels(width, height, paint) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    const pixels = context.createImageData(width, height);
    if (!paint(pixels.data)) return null;
    context.putImageData(pixels, 0, 0);
    return canvas;
  }

  function buildProfile(source, masses) {
    const { width, height } = source;
    const { data } = source.getContext("2d").getImageData(0, 0, width, height);
    const top = new Uint8Array(width * height);
    const bottom = new Uint8Array(width * height);
    const isSolid = (x, y) => x >= 0 && x < width && y >= 0 && y < height
      && data[(y * width + x) * 4 + 3] >= 100;
    let left = width, right = 0, front = height, back = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!isSolid(x, y)) continue;
        left = Math.min(left, x);
        right = Math.max(right, x);
        front = Math.min(front, y);
        back = Math.max(back, y);
      }
    }

    for (let y = front; y <= back; y++) {
      for (let x = left; x <= right; x++) {
        if (!isSolid(x, y)) continue;
        const u = (x - left) / Math.max(1, right - left);
        const v = (y - front) / Math.max(1, back - front);
        let edge = 0;
        for (let step = 1; step <= 5; step++) {
          if (!isSolid(x - step, y) || !isSolid(x + step, y)
              || !isSolid(x, y - step) || !isSolid(x, y + step)) break;
          edge = step;
        }
        let rise = .054 + .011 * edge;
        for (const [cx, cy, rx, ry, peak] of masses) {
          const bowl = 1 - ((u - cx) / rx) ** 2 - ((v - cy) / ry) ** 2;
          if (bowl > 0) rise = Math.max(rise, peak * Math.sqrt(bowl) * (.78 + .044 * edge));
        }
        const index = y * width + x;
        bottom[index] = edge < 2 ? 1 : 0;
        top[index] = Math.round(rise / sliceHeight);
      }
    }
    return { data, top, bottom, left, right, front, back };
  }

  function ink(output, to, source, from, shade) {
    output[to] = source[from] * shade;
    output[to + 1] = source[from + 1] * shade;
    output[to + 2] = source[from + 2] * shade;
    output[to + 3] = 255;
  }

  function bodyLayers(width, height, { data, top, bottom }) {
    return Array.from({ length: layerCount }, (_, index) => {
      const level = index + 1;
      const image = canvasFromPixels(width, height, output => {
        let painted = false;
        for (let pixel = 0; pixel < top.length; pixel++) {
          if (level > top[pixel] || level <= bottom[pixel]) continue;
          const shade = level === top[pixel] ? 1 : .55 + .31 * level / top[pixel];
          ink(output, pixel * 4, data, pixel * 4, shade);
          painted = true;
        }
        return painted;
      });
      return { image, lift:level * sliceHeight };
    }).filter(({ image }) => image);
  }

  function sideCuts(width, height, profile, alongLength) {
    const { data, top, bottom, left, right, front, back } = profile;
    const from = alongLength ? left : front, to = alongLength ? right : back;
    const size = alongLength ? height : width;
    const fractions = alongLength ? [.12,.26,.39,.50,.61,.74,.87] : [.19,.33,.46,.58,.68,.78,.89];
    return fractions.map(fraction => {
      const position = Math.round(from + (to - from) * fraction);
      const image = canvasFromPixels(size, layerCount, output => {
        let painted = false;
        for (let column = 0; column < size; column++) {
          const sample = alongLength ? (height - 1 - column) * width + position : position * width + column;
          for (let level = bottom[sample]; level < top[sample]; level++) {
            const row = layerCount - 1 - level;
            const shade = .59 + .26 * (level + 1) / top[sample];
            ink(output, (row * size + column) * 4, data, sample * 4, shade);
            painted = true;
          }
        }
        return painted;
      });
      return { image, offset:(position + .5) / (alongLength ? width : height) };
    }).filter(({ image }) => image);
  }

  function floorShadow(width, height, top) {
    const pad = shadowPadding;
    return canvasFromPixels(width + 2 * pad, height + 2 * pad, output => {
      const stride = width + 2 * pad;
      for (let y = 0; y < height + 2 * pad; y++) {
        for (let x = 0; x < stride; x++) {
          const sampleX = x - pad, sampleY = y - pad;
          let distance = pad * pad + 1;
          for (let dy = -pad; dy <= pad; dy++) {
            const sy = sampleY + dy;
            if (sy < 0 || sy >= height) continue;
            for (let dx = -pad; dx <= pad; dx++) {
              const sx = sampleX + dx, squared = dx * dx + dy * dy;
              if (squared >= distance || sx < 0 || sx >= width) continue;
              if (top[sy * width + sx]) distance = squared;
            }
          }
          if (distance > pad * pad) continue;
          const at = (y * stride + x) * 4;
          output[at] = 14;
          output[at + 1] = 8;
          output[at + 2] = 15;
          output[at + 3] = distance <= 2 ? 152 : distance <= 12 ? 103 : distance <= 26 ? 65 : 35;
        }
      }
      return true;
    });
  }

  function create(image, { neighbor: isNeighbor = false, profile: bodyType, thicknessScale = 1 } = {}) {
    const pixelWidth = image.width, pixelLength = image.height;
    const profile = buildProfile(image, bodyProfiles[bodyType] ?? (isNeighbor ? neighbor : demon));
    const layers = bodyLayers(pixelWidth, pixelLength, profile);
    const along = sideCuts(pixelWidth, pixelLength, profile, true);
    const across = sideCuts(pixelWidth, pixelLength, profile, false);
    const shadow = floorShadow(pixelWidth, pixelLength, profile.top);
    const footprint=Array.from({length:pixelLength},(_,row)=>{
      let left=0,right=pixelWidth-1;
      while (left<pixelWidth && !profile.top[row*pixelWidth+left]) left++;
      while (right>=left && !profile.top[row*pixelWidth+right]) right--;
      let base=2;
      for (let x=left;x<=right;x++) {
        const index=row*pixelWidth+x;
        if (profile.top[index]) base=Math.min(base,profile.bottom[index]);
      }
      let peak=0;
      for (let x=left;x<=right;x++) peak=Math.max(peak,profile.top[row*pixelWidth+x]);
      return {left,right,along:1-row/pixelLength,base,peak};
    }).filter(row=>row.left<=row.right);
    const thickness=sliceHeight*layerCount*thicknessScale;

    function normalOf({sideX,sideZ,rise}) {
      const direction=sideZ*rise.x-sideX*rise.z<0 ? -1 : 1;
      return {x:-sideZ*rise.y*direction,y:(sideZ*rise.x-sideX*rise.z)*direction,z:sideX*rise.y*direction};
    }

    function horizontalBounds(pose) {
      const {width,height,sideX,sideZ,rise}=pose;
      const normal=normalOf(pose);
      let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
      for (const {left,right,along,peak} of footprint) {
        const a=width*(left/pixelWidth-.5), b=width*((right+1)/pixelWidth-.5);
        const reachA=height*along, reachB=height*(along-1/pixelLength);
        const depth=peak*sliceHeight*thicknessScale;
        const x1=sideX*a, x2=sideX*b, x3=rise.x*reachA, x4=rise.x*reachB;
        const z1=sideZ*a, z2=sideZ*b, z3=rise.z*reachA, z4=rise.z*reachB;
        minX=Math.min(minX,Math.min(x1,x2)+Math.min(x3,x4)+Math.min(0,normal.x*depth));
        maxX=Math.max(maxX,Math.max(x1,x2)+Math.max(x3,x4)+Math.max(0,normal.x*depth));
        minZ=Math.min(minZ,Math.min(z1,z2)+Math.min(z3,z4)+Math.min(0,normal.z*depth));
        maxZ=Math.max(maxZ,Math.max(z1,z2)+Math.max(z3,z4)+Math.max(0,normal.z*depth));
      }
      return {minX,maxX,minZ,maxZ};
    }

    function keepInside(pose, room) {
      const body=horizontalBounds(pose);
      const fit=(center,near,far,min,max)=>{
        const lo=near-min, hi=far-max;
        return lo<=hi ? Math.max(lo,Math.min(hi,center)) : (lo+hi)/2;
      };
      return {...pose,x:fit(pose.x,room.minX,room.maxX,body.minX,body.maxX),
        z:fit(pose.z,room.minZ,room.maxZ,body.minZ,body.maxZ)};
    }

    return {
      horizontalBounds,
      keepInside,
      forwardExtent(pose) {
        const {width,height,sideZ,rise}=pose;
        const normal=normalOf(pose);
        const edge=Math.max(...footprint.map(({left,right,along})=>
          sideZ*width*((sideZ<0 ? left : right+1)/pixelWidth-.5)+rise.z*height*along));
        return edge+Math.max(0,normal.z*thickness);
      },
      draw(subjects, pose) {
        const { x, z, width, height, sideX, sideZ, rise, shade = 1, groundShadow = true, groundY } = pose;
        const floorLength = Math.hypot(rise.x, rise.z);
        const normal=normalOf(pose);
        const sole = groundY===undefined ? 0 : Math.min(...footprint.map(({along,base})=>
          Math.max(0,along-1/pixelLength)*height*rise.y + base*sliceHeight*thicknessScale*normal.y));
        const y = groundY===undefined ? pose.y : groundY-sole+.008;
        if (groundShadow && floorLength > .1) {
          const extra = height * shadowPadding / pixelLength;
          subjects.push({
            image:shadow, x:x - rise.x * extra, y:(groundY ?? y) + .005, z:z - rise.z * extra,
            width:width * (1 + 2 * shadowPadding / pixelWidth), height:(height + 2 * extra) * floorLength,
            sideX, sideZ, rise:{ x:rise.x / floorLength, y:0, z:rise.z / floorLength },
          });
        }
        for (const { image, lift } of layers) {
          const depth = lift * thicknessScale;
          subjects.push({
            image, x:x + normal.x * depth, y:y + normal.y * depth, z:z + normal.z * depth,
            width, height, sideX, sideZ, rise, shade,
          });
        }

        // Two sets of depth-tested sections close the gaps between slices at grazing angles.
        for (const { image, offset } of across) {
          const at = height * (1 - offset);
          subjects.push({
            image, x:x + rise.x * at, y:y + rise.y * at, z:z + rise.z * at,
            width, height:thickness, sideX, sideZ, rise:normal, shade,
          });
        }
        for (const { image, offset } of along) {
          const at = width * (offset - .5);
          subjects.push({
            image, x:x + sideX * at + rise.x * height / 2,y:y + rise.y * height / 2,
            z:z + sideZ * at + rise.z * height / 2,
            width:height,height:thickness,sideX:rise.x,sideY:rise.y,sideZ:rise.z,rise:normal,shade,
          });
        }
      },
    };
  }

  globalThis.ChumaCorpse = { create };
})();
