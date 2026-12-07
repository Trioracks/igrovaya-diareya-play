(() => {
  const files = [
    'filya', 'rival', 'facade-panel', 'facade-balconies', 'facade-brick', 'gable',
    'asphalt', 'snow', 'paving', 'water', 'skyline', 'lamp', 'tree', 'bench', 'utility', 'getaway-cabin',
    'getaway-barrier', 'getaway-barrier-shards',
    'south-sky', 'south-blue', 'south-red', 'south-green', 'south-cypress',
    'south-road', 'south-cobbles', 'south-earth', 'south-gable',
    'ball', 'splash', 'foam', 'car', 'crash-car', 'crash-bike', 'filya-vault', 'filya-tumble', 'filya-fall', 'filya-slide',
    'filya-drift-atlas', 'filya-drift-smoke',
    'forest-crash-rider', 'forest-crash-bike',
    'metro-skyline', 'metro-glass', 'metro-steel', 'metro-concrete',
    'patrol-car-front', 'patrol-car-rear', 'patrol-spike-strip',
    'filya-fall-and-rise', 'filya-run-forward', 'filya-crash-bike',
    'river-steamer', 'goblin-bike-front', 'goblin-bike-side', 'goblin-bike-rear', 'goblin-bike-pillion',
    'police-bike-front', 'police-bike-rear', 'police-bike-skeleton', 'getaway-shock-atlas', 'getaway-duck-atlas', 'filya-bike-guitar',
    'goblin-getaway-tumble', 'goblin-getaway-hop', 'goblin-bike-empty', 'filya-surrender',
    'slam-charge', 'slam-plant-arm', 'slam-plume',
    'filya-stunt-bike', 'filya-stunt-push', 'filya-stunt-tuck', 'filya-stunt-land',
    'pothole-1', 'pothole-2', 'pothole-3',
    'rival-ride', 'rival-windup', 'rival-strike', 'rival-recover', 'rival-bike-front', 'rival-bike-aim',
    'kick-prep-left', 'kick-left', 'kick-prep-right', 'kick-right', 'rival-vault', 'rival-tumble', 'rival-wall', 'rival-skid',
    'club-stage-shell', 'club-floor', 'club-bar-table', 'club-bar-booth', 'club-amber-post', 'club-side-speakers', 'club-violet-post',
    'club-drum-kit', 'club-bass-torn', 'club-cymbal', 'club-drummer-fall', 'club-toms', 'club-drum-debris',
    'club-drum-kit-down', 'club-bassist-a', 'club-bassist-b', 'club-guitarist-a', 'club-guitarist-b',
    'club-singer-a', 'club-singer-b', 'club-singer-fall', 'club-singer-debris', 'club-mic-stand',
    'club-round-table', 'club-square-table', 'club-low-table', 'club-empty-table', 'club-side-bench', 'club-floor-monitor',
    'club-rapper-a', 'club-rapper-b', 'club-mohawk-a', 'club-mohawk-b', 'club-plaid-a', 'club-plaid-b',
    'club-goth-a', 'club-goth-b', 'club-bomber-a', 'club-bomber-b', 'club-track-jacket-a', 'club-track-jacket-b',
    'club-table', 'club-table-break', 'club-guest', 'club-punk', 'club-rapper-target', 'club-punk-hit',
  ];
  const images = {};
  const ready = Promise.all(files.map(name => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => { images[name] = image; resolve(); };
    image.onerror = () => reject(new Error(`Не загрузился файл ${name}.png`));
    image.src = `assets/${name}.png`;
  })));
  const lighting = new WeakMap();

  function litSprite(art, brightness, saturation = 1) {
    const light = Math.round(brightness * 32) / 32;
    const color = Math.round(saturation * 32) / 32;
    if (light === 1 && color === 1) return art;
    if (!lighting.has(art)) lighting.set(art, new Map());
    const variants = lighting.get(art);
    const filter = `brightness(${light}) saturate(${color})`;
    if (!variants.has(filter)) {
      const sprite = document.createElement('canvas');
      sprite.width = art.width;
      sprite.height = art.height;
      const ink = sprite.getContext('2d');
      ink.filter = filter;
      ink.drawImage(art, 0, 0);
      variants.set(filter, sprite);
    }
    return variants.get(filter);
  }

  window.Level4Art = { images, ready, litSprite };
})();
