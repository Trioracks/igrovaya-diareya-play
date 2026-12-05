(() => {
  const files = [
    'filya', 'rival', 'facade-panel', 'facade-balconies', 'facade-brick', 'gable',
    'asphalt', 'snow', 'paving', 'water', 'skyline', 'lamp', 'tree', 'bench', 'utility',
    'ball', 'splash', 'foam', 'car', 'crash-car', 'crash-bike', 'filya-vault', 'filya-tumble', 'filya-fall', 'filya-slide',
    'pothole-1', 'pothole-2', 'pothole-3',
    'rival-ride', 'rival-windup', 'rival-strike', 'rival-recover',
    'kick-prep-left', 'kick-left', 'kick-prep-right', 'kick-right', 'rival-vault', 'rival-tumble', 'rival-wall', 'rival-skid',
  ];
  const images = {};
  const ready = Promise.all(files.map(name => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => { images[name] = image; resolve(); };
    image.onerror = () => reject(new Error(`Не загрузился файл ${name}.png`));
    image.src = `assets/${name}.png`;
  })));
  window.Level4Art = { images, ready };
})();
