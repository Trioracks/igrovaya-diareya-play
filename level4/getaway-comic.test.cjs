const test = require('node:test');
const assert = require('node:assert/strict');
const { sequence, sample, shouldStart, rampFade, jumpPosition, cameraZoom, pastoralRide, dialogueBox, arrivalTime } = require('./getaway-comic.js');

test('only a successful ramp jump starts the film', () => {
  assert.equal(shouldStart(null), false);
  assert.equal(shouldStart({ vaulted: false, flight: .45, crash: {} }), false);
  assert.equal(shouldStart({ vaulted: true, flight: .04 }), false);
  assert.equal(shouldStart({ vaulted: true, flight: .20 }), false);
  assert.equal(rampFade({ vaulted: true, flight: .04 }), 0);
  assert.equal(rampFade({ vaulted: false, flight: .99, crash: {} }), 0);
  const fades = [.20, .45, .70].map(flight => rampFade({ vaulted: true, flight }));
  assert.ok(fades[0] > 0 && fades[0] < fades[1] && fades[1] < fades[2] && fades[2] < 1);
  assert.equal(rampFade({ vaulted: true, flight: .94 }), 1);
  assert.equal(shouldStart({ vaulted: true, flight: .94 }), true);
});

test('the film establishes the target, shows the action in order and gives the arrival a minute under the credits', () => {
  assert.deepEqual(sequence.map(shot => shot.id), [
    'black', 'runway', 'pleased', 'noise', 'shock', 'leap', 'flash', 'impact', 'crawl', 'windup', 'strike', 'plane', 'plea', 'flights-closed', 'curse', 'behind',
    'take', 'reply-gap', 'answer', 'waiting', 'release', 'wait-reply', 'nobody', 'credits', 'arrival', 'fade', 'end',
  ]);
  assert.equal(sample(-1).id, 'black');
  const credits = sequence.find(shot => shot.id === 'credits');
  assert.equal(sample(credits.start - .05).canSkip, false);
  assert.equal(sample(credits.start + .05).canSkip, true);
  assert.ok(credits.duration >= 60 && credits.duration <= 65);
  assert.ok(sequence.find(shot => shot.id === 'runway').duration <= 3.3);
  assert.ok(sequence.find(shot => shot.id === 'leap').duration <= 2.425);
  assert.ok(sequence.find(shot => shot.id === 'crawl').duration <= 1.5);
  assert.equal(sample(sequence.at(-1).end + .02).finished, true);
});

test('the credits begin during Tyoma’s line and finish when Pastoral arrives', () => {
  const tyoma = sequence.find(shot => shot.id === 'nobody');
  const credits = sequence.find(shot => shot.id === 'credits');
  assert.equal(sample(tyoma.start).creditsProgress, null);
  const firstTitle = sample(credits.start - 2);
  assert.equal(firstTitle.id, 'nobody');
  assert.ok(firstTitle.creditsProgress > 0);
  assert.equal(firstTitle.canSkip, false);
  assert.equal(firstTitle.pastoral, null);
  assert.ok(sample(credits.start + 1).creditsProgress > firstTitle.creditsProgress);
  assert.equal(sample(arrivalTime - .5).creditsProgress, 1);
  assert.equal(sample(arrivalTime).creditsProgress, null);
  assert.equal(sample(arrivalTime).pastoral.stopped, true);
});

test('the motorcycle travels forward, clears the fence and descends on the far side', () => {
  const approach = jumpPosition(.10);
  const ascent = jumpPosition(.32);
  const crest = jumpPosition(.52);
  const descent = jumpPosition(.77);
  const far = jumpPosition(.98);
  assert.ok(approach.x < ascent.x && ascent.x < crest.x && crest.x < descent.x && descent.x < far.x);
  assert.ok(crest.x > 150 && crest.x < 235 && crest.y < 115);
  assert.ok(crest.y < ascent.y && crest.y < descent.y && descent.y < far.y);
});

test('the rear view keeps pulling out through dialogue and credits', () => {
  const rear = sequence.find(shot => shot.id === 'behind');
  const lastLine = sequence.find(shot => shot.id === 'nobody');
  const credits = sequence.find(shot => shot.id === 'credits');
  assert.ok(cameraZoom(rear.start) > cameraZoom(lastLine.start));
  assert.ok(cameraZoom(lastLine.start) > cameraZoom(credits.start + 9));
  assert.equal(cameraZoom(credits.end), 1.16);
});

test('the early accent still lands on the flash with the music starting at zero', () => {
  const flash = sequence.find(shot => shot.id === 'flash');
  assert.ok(Math.abs(flash.start - 6.01) < .02);
});

test('Pastoral rides in from the horizon, slows down and stops beside the group before the fade', () => {
  const early = pastoralRide(1);
  const mid = pastoralRide(30);
  const late = pastoralRide(55);
  const stopped = pastoralRide(60);
  assert.ok(early.scale < mid.scale && mid.scale < late.scale && late.scale < stopped.scale);
  assert.ok(early.y < mid.y && mid.y < late.y && late.y < stopped.y);
  assert.equal(early.stopped, false);
  assert.equal(stopped.stopped, true);
  assert.deepEqual(pastoralRide(62), stopped);
});

test('one question and one answer lead into the wait and a last line from Pastoral', () => {
  const spoken = sequence.filter(shot => shot.line);
  assert.deepEqual(spoken.map(shot => shot.line), [
    'Стоооой! Мой самолёт!', 'На сегодня рейсы закрыты.', 'Твою мать!',
    'Ну чё, ты заберёшь Макаревича?', 'Не в этом году. За ним приедет Пастораль.',
    'Отпустите.', 'Да тебя никто не держит.', 'Пастораль прибыл за Макаревичем.',
  ]);
  assert.deepEqual(spoken.slice(0, 3).map(shot => [shot.speaker, Boolean(shot.departure)]), [
    ['Макаревич', true], ['Гоблин', true], ['Макаревич', false],
  ]);
  assert.equal(sample(arrivalTime).speaker, 'Пастораль');
  assert.equal(sample(arrivalTime).pastoral.stopped, true);
  assert.equal(sample(arrivalTime).canSkip, false);
  assert.equal(sample(arrivalTime - .2).canSkip, true);
  assert.ok(sequence.find(shot => shot.id === 'reply-gap').duration >= .4);
  const credits = sequence.find(shot => shot.id === 'credits');
  assert.equal(sample(credits.start + 14.6).line, 'Отпустите.');
  assert.equal(sample(credits.start + 33.6).speaker, 'Макаревич');
  assert.equal(sample(credits.start + 20).line, undefined);
  for (const shot of spoken) {
    assert.equal(sample(shot.start + .05).visibleText, '');
    assert.equal(sample(shot.end - 1).visibleText, shot.line);
  }
});

test('the dialogue boxes lean inward and their tails stay pointed at their speakers', () => {
  for (const x of [18, 123, 191, 261, 355]) {
    const box = dialogueBox({ x, y: 120 }, 'Да тебя никто не держит.');
    assert.ok(box.x - box.w / 2 >= 8 && box.x + box.w / 2 <= 376);
    assert.ok((box.x - x) * (192 - x) >= 0);
    assert.ok(Math.abs((box.x - box.w / 2 + box.tail) - x) <= 8);
    assert.ok(box.y < 120);
  }
});
