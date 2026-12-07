const test = require('node:test');
const assert = require('node:assert/strict');
const { create, actionWindows } = require('./chuma-perfect.js');
const { toStory, toMusic, street, branches } = require('./chuma-koba-cues.js');

function at(open, interactive=true) {
  const game=create(1,0,{interactive});
  game.advance(toStory(open),{assist:true});
  game.takeEvents();
  return game;
}

test('window jump, crowbar and ladder remain automatic without scored prompts', () => {
  for (const [open, end, event] of [[70.9,71.5,'jump'],[74.8,75.5,'crowbar-pickup'],[100.8,101.4,'rope-grab']]) {
    const game=at(open);
    assert.equal(game.snapshot().pending,false);
    assert.equal(game.tap(toStory(open)),false);
    game.advance(toStory(end));
    assert(game.takeEvents().some(cue=>cue.type===event));
    assert.equal(game.snapshot().missedCount,0);
  }
});

test('a successful dodge is recorded and the three street misses have their own consequences', () => {
  const dodge=at(77.0);
  assert(dodge.tap(toStory(77.1)));
  dodge.advance(toStory(77.66));
  assert.equal(dodge.snapshot().chapter.blastDodged,true);
  assert.equal(dodge.snapshot().health,100);
  for (const [open, hit, flag] of [[73.1,73.61,'cockpitCut'],[street.hit,branches.bladeHitAt,'bladeHit'],[81.0,81.67,'hatchHit']]) {
    const game=at(open);
    game.advance(toStory(hit+.005));
    assert.equal(game.snapshot().health,75,flag);
    assert.equal(game.snapshot().chapter[flag],true,flag);
  }
});

test('the rotor crossing opens after touchdown and accepts a tap while the bridge is visible', () => {
  const crossing=actionWindows.find(mark=>mark.tapId==='bladeHit');
  const opened=toMusic(crossing.open), closed=toMusic(crossing.close);
  assert.ok(opened>=street.touchdown && closed-opened>=.39);
  const enoughTime=opened+.15;
  const game=at(street.hit-.02);
  game.advance(toStory(street.hit+.05));
  assert.equal(game.snapshot().pending,false);
  game.advance(toStory(enoughTime));
  assert.equal(game.snapshot().tapId,'bladeHit');
  assert.equal(game.tap(toStory(enoughTime)),true);
  game.advance(toStory(street.farSide+.003));
  assert.equal(game.snapshot().chapter.farSideReached,true);
  assert.equal(game.snapshot().health,100);
});

test('the pursuit can hurt Koba and a missed pickup delays the rifle until the retaliation', () => {
  const chase=at(91.30);
  chase.advance(toStory(92.02));
  assert.equal(chase.snapshot().chapter.pursuitHit,true);
  assert.equal(chase.snapshot().health,75);
  const pickup=at(93.7);
  pickup.advance(toStory(94.14));
  assert.equal(pickup.snapshot().chapter.riflePickupHit,true);
  assert.equal(pickup.snapshot().weapon,'crowbar');
  pickup.advance(toStory(94.4));
  assert.equal(pickup.snapshot().health,80);
  pickup.advance(toStory(94.88));
  assert.equal(pickup.snapshot().weapon,'rifle');
  assert.equal(pickup.snapshot().rounds,6);
});

test('missing the tunnel shot is fatal at the spider attack and never fires the rifle', () => {
  const game=at(95.95);
  game.advance(toStory(96.8));
  assert.equal(game.snapshot().chapter.spiderShotMissed,true);
  assert.equal(game.snapshot().health,100);
  game.advance(toStory(99));
  const result=game.snapshot();
  assert.equal(result.health,0);
  assert(Math.abs(toMusic(result.time)-97.31)<1e-6);
  assert.equal(result.chapter.bigSpiderDead,undefined);
  assert(!game.takeEvents().some(event=>event.type==='shoot'));
});

test('a missed interception lets the rocket through while a missed shot at the wolf ends the run', () => {
  const rocket=at(108);
  rocket.advance(toStory(108.76));
  assert.equal(rocket.snapshot().chapter.rocketInterceptMissed,true);
  assert.equal(rocket.snapshot().chapter.roofRocketIntercepted,undefined);
  assert.equal(rocket.snapshot().health,75);
  assert(!rocket.takeEvents().some(event=>event.type==='shoot'));
  const wolf=at(110.2);
  wolf.advance(toStory(111.1));
  assert.equal(wolf.snapshot().chapter.wolfShotMissed,true);
  assert.equal(wolf.snapshot().health,100);
  assert(wolf.takeEvents().some(event=>event.type==='rocket'));
  wolf.advance(toStory(114));
  assert.equal(wolf.snapshot().health,0);
  assert(Math.abs(toMusic(wolf.snapshot().time)-111.44)<1e-6);
  assert.equal(wolf.snapshot().chapter.roofWolfDown,undefined);
  assert(!wolf.takeEvents().some(event=>event.type==='shoot'));
});

test('correct shots and the Watch route preserve the successful staging', () => {
  const cases=[['Стрелять в глаз',97.5,'bigSpiderDead'],['Перехватить ракету',109,'roofRocketIntercepted'],['Стрелять в волка',111.6,'roofWolfDown']];
  for (const [label, end, flag] of cases) {
    const mark=actionWindows.find(window=>window.label===label);
    const open=toMusic(mark.open);
    for (const interactive of [true,false]) {
      const game=at(open-.02,interactive);
      if(interactive)assert(game.tap((mark.open+mark.close)/2));
      game.advance(toStory(end));
      assert.equal(game.snapshot().chapter[flag],true);
      assert.equal(game.snapshot().health,100);
      assert(game.takeEvents().some(event=>event.type==='shoot'));
    }
  }
});