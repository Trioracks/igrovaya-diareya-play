(function (root) {
  "use strict";

  // Original indexed pixel art. Each row is one native game pixel.
  const colors = {
    k:"#181724", n:"#292336", m:"#45374e", v:"#63516a", l:"#99819a",
    r:"#59243e", c:"#943b55", s:"#c05265", b:"#70485b", p:"#b58c9c",
    i:"#ebcfcb", w:"#fbe9c8", g:"#526260", a:"#879586", h:"#b9b792",
    t:"#6a5656", d:"#423b49", o:"#d2a05c", e:"#f8cb72"
  };

  const countColors = {
    ...colors, n:"#443047", m:"#715673", v:"#9b7a99", l:"#dbb1cc",
    r:"#962d4c", c:"#ce4864", s:"#fa7b85", b:"#9b626e", p:"#ebbdba",
    i:"#ffe6cf", w:"#fff5da", o:"#edb463", e:"#ffe29b"
  };

  function sprite(pattern, palette = colors) {
    const rows = pattern.trim().split(/\s+/);
    const sheet = document.createElement("canvas");
    sheet.width = Math.max(...rows.map(row => row.length));
    sheet.height = rows.length;
    const pen = sheet.getContext("2d");
    rows.forEach((row, y) => [...row].forEach((pixel, x) => {
      if (pixel === ".") return;
      pen.fillStyle = palette[pixel];
      pen.fillRect(x, y, 1, 1);
    }));
    return sheet;
  }

  function create(ctx) {
    const torso = sprite(`
         ........kkk
         .....kkkgagkk
         ....kgahhhaggk
         ...kgahhaghggk
         ...kgggaghagdk
         ...kaekgaaggk
         ..khagkghggkk
         ...kggkggdkvk
         ....khhgdkrvvk
         ....kkgdrrmvvmk
         ....kdmmbcrvmvmk
         ...kvmvvmmcmmmmk
         ...kmvvvmmvvmdmk
         ...kkmvvmvvmvdmk
         ....kdmvbmmmvndk
         .....kbbobbbbdk
         .....kmmdvmvmmk
         ....kmmddvmmnmk
         ....kmdkmmdkkmk
         ....kk..kk...kk`);
    const arm = sprite(`
      ............kkkk
      .........kkkggmvk
      .kkk...kkagahgmvk
      khakkhhahggggdkk
      khhhggaagkkk
      .kaakkkk
      ..kgk
      ...kk`);
    const shin = sprite(`
      ...kmmmk
      ...kvmnk
      ..kmmdk
      ..kagtk
      ..kagtk
      ...kgtk
      ...kddk
      ..ktddk
      .kttddk
      kddddkk`);
    const mantle = sprite(`
      .................kk
      ...............knmk
      .............knmvvk
      .kk.........knmvvnk
      .krsk.....knmvvvnk
      ..kcsrkkkkrccrvnk
      ..krssccsccrrrnk
      ...krscsrrrrnnk
      ....krcrrkkmnmk
      ....krrnmmmvnmk
      ...knnmmvvmmnmmk
      ...knmrccrmvnnmk
      ..knmrccsrmmmnnmk
      ..knmrcscrmmmnnmk
      .knmrrccrrmvmmnnmk
      .knmrcscrrmvmmnnnk
      knmmrcscrrmvmmmnnmk
      knmrrcsrcrmvvmmnnnmk
      knrcrrcrccrmvmmmnnmk
      knrckrrrccrrmvmmnnnmk
      krck.krcrrcrrvvmmnnmk
      krk..krckrrrcrvmmnnnmk
      kk...kck.krckrrmmmnnmk
      .....kk..kck.krkknnmnk
      .........kk..kk..knmnk
      ..................knmk
      ...................knk
      ....................kk`, countColors);
    const count = sprite(`
      ........kkkkkk
      ......knmvvvmnk
      .....knlvmmnnnnk
      ....knvmnkkmmnnk
      ....kmmpppnmmnnk
      ....kpipsiipmnmk
      ...kipkckipppmk
      ..kiipipppkpbmk
      ...kppipbbkppk
      ...kwwbbkkipk
      ....wkkrpippk
      .......kipbkk
      ......kkwikmbk
      .....krkipwknmk
      .....kckpwkkmmk
      .....kckwkkmvmk
      .....kckokmvmnk
      ....krrkemvvnk
      ....krrkbvvvnk
      ...krrrkmmmnk`, countColors);
    const hand = sprite(`.........knmk
       ......kkmvvmk
       ....kkvmvvmk
       ..kipbvvmmk
       kiipppkkk
       kpkipk
       ...kk`, countColors);
    const ravenBody = sprite(`....kkkk
       ...kmmnnk
       .kkklnnnnkk....kk
       knnnknmmnnnkkknnk
       ...knnmvvmmnnnnk
       ....knnmmnnnnkk
       ......kkkkkkk`);
    const wings = [
      sprite(`............kkk ..........kkmmk .......kkkvvnk ......knvvmmk .....knmvmnk ....knmvnnk ...knmnnnk ..knmnnnk .knmnnkk knnnkk`),
      sprite(`..........kkkkkkk ......kkkkvvmmnk ...kkkmvvmmmnnk .kkmvvmmnnnnkk knmmnnnnkkkk knnnkkkk`),
      sprite(`knnnkk knmvmmkk .knmvvmmkk ..knmmvvmmkk ...knmmvvvmnk ....kkmmnnmmnk ......kknnnmnk .........kknnk ............kk`)
    ];

    function draw(image, x, y) {
      ctx.drawImage(image, Math.round(x), Math.round(y));
    }

    function zombie(x, y, time) {
      const phase = time * 7;
      const stride = Math.round(3 * Math.sin(phase));
      const bob = Math.round(1.5 * Math.abs(Math.sin(phase)));
      draw(shin, x - 4 - stride, y - 10);
      draw(shin, x - 1 + stride, y - 10 - Math.max(0, stride));
      draw(torso, x - 9, y - 27 + bob);
      draw(arm, x - 17, y - 16 + bob + Math.round(Math.sin(phase)));
    }

    function zombieFall(x, floorY, age) {
      const spin = Math.min(1, age / .34);
      const hop = 13 * Math.sin(Math.PI * spin);
      ctx.save();
      ctx.translate(Math.round(x), Math.round(floorY - hop - 9 * spin));
      ctx.rotate(spin * Math.PI / 2);
      zombie(0, 0, 0);
      ctx.restore();
    }

    function vampire(time, actorX, heroY) {
      const cue = root.FirstLevel.storyCues.vampire;
      if (time < root.FirstLevel.storyCues.crows.cut || time >= cue.cut) return;
      const attack = Math.min(1, Math.max(0, (time - cue.start) / (cue.impact - cue.start)));
      const dive = attack ** 2 * (3 - 2 * attack);
      const hoverX = 284 + Math.sin(time * 1.8) * 12;
      const hoverY = 40 + Math.sin(time * 3) * 5;
      // Coordinates follow the point of the front fang, including jumps.
      const x = hoverX + (actorX + 4 - hoverX) * dive;
      const y = hoverY + (heroY - 21 - hoverY) * dive - 12 * Math.sin(Math.PI * dive);
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      // Rotate around the fang, so the cape streams back during the lunge.
      ctx.rotate(-dive * .87);
      ctx.scale(2, 2);
      const flutter = Math.round(Math.sin(time * 8) * 2);
      draw(mantle, 0, -5 + flutter);
      draw(count, -4, -10);
      draw(hand, -7 - 3 * dive, 4 + flutter);
      ctx.restore();
    }

    function crows(time, actorX, heroY) {
      const cue = root.FirstLevel.storyCues.crows;
      if (time < cue.start || time >= cue.cut) return;
      const beat = (time - cue.start) / (cue.impact - cue.start);
      for (let bird = 0; bird < 70; bird++) {
        const seed = bird * 17;
        const flight = Math.min(1.18, Math.max(0, beat * 1.15 - (seed % 19) / 94));
        const fromX = 402 + seed % 148;
        const fromY = 8 + (seed * 13) % 178;
        const x = fromX + (actorX - 6 + seed % 35 - fromX) * flight;
        const y = fromY + (heroY - 34 + (seed * 7) % 37 - fromY) * flight +
          Math.sin(bird + flight * 5) * (11 - 6 * flight);
        const frame = [0,1,2,1][Math.floor(time * 18 + bird * .7) % 4];
        draw(ravenBody, x - 6, y);
        draw(wings[frame], x, frame === 2 ? y + 3 : y + 4 - wings[frame].height);
      }
    }
    return { crows, vampire, zombie, zombieFall };
  }
  root.CastleActors = { create };
})(globalThis);
