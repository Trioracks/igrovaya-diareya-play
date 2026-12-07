const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const context = { window: { Level3RunnerSprites: {} } };
runInNewContext(readFileSync(require.resolve('./runner-world.js'), 'utf8'), context);
const { project, fireProject, valleyLampPose, mineRidge, clipMineRidge, mineRing, tunnelTriangle, roofUv, crossbeamOpacity, mineLightAt, mineEntranceLamps, mineLampSwing } = context.window.Level3RunnerWorld;

test('turning at the flower keeps the road under the same world foot point', () => {
  const {swampTrack,runnerFoot}=context.window.Level3RunnerWorld;
  const approach=swampTrack(416.154);
  const reverse=swampTrack(416.154,true);
  assert.ok(Math.abs(reverse.worldAt(runnerFoot)-approach.worldAt(runnerFoot))<1e-9);
  assert.ok(Math.abs(reverse.depthAt(approach.worldAt(runnerFoot-2.67))-(runnerFoot+2.67))<1e-9);
  assert.ok(Math.abs(approach.worldAt(runnerFoot+2.67)-reverse.worldAt(runnerFoot-2.67))<1e-9);
});

test('red valley lamp pads stay inside the road and disappear beyond its ends', () => {
  for (const [index, side] of [[0, 1], [1, -1]]) {
    const lamp = valleyLampPose(index, 4, 5);
    assert.equal(Math.sign(lamp.lane), side);
    assert.ok(Math.max(Math.abs(lamp.pad.inner), Math.abs(lamp.pad.outer)) < 1.53);
    assert.ok(lamp.pad.far < 5);
    assert.equal(valleyLampPose(index, 4, 4.2), null);
    assert.equal(valleyLampPose(index, -.6), null);
    assert.equal(valleyLampPose(index, mineRidge(lamp.pad.inner)), null);
  }
});

test('the red valley and elevated fireball seats share the opening mine sphere', () => {
  for (const z of [1, 4, 8, 15, 25]) for (const lane of [-1.53, 0, 1.53]) {
    for (const height of [0, 56]) assert.deepEqual(fireProject(z, lane, height), project(z, lane, height, 0, 1));
  }
  const crest = mineRidge(0);
  assert.ok(fireProject(crest, 1.53, 0)[1] > fireProject(crest, 0, 0)[1]);
  assert.ok(fireProject(crest + 2, 0, 0)[1] > fireProject(crest, 0, 0)[1]);
});

test('the track and both sides of the mine turn down beyond their tangent', () => {
  for (const lane of [0, 1.52, 2.2]) {
    const crest = mineRidge(lane);
    const [x, y] = project(crest, lane, 0, 0, 1);
    const [leftX, leftY] = project(crest, -lane, 0, 0, 1);
    assert.ok(Math.abs((x + leftX) - 384) < 1e-8);
    assert.equal(y, leftY);
    assert.ok(project(crest - 2, lane, 0, 0, 1)[1] > y);
    assert.ok(project(crest + 2, lane, 0, 0, 1)[1] > y);
  }
  assert.ok(mineRidge(2.2) > mineRidge(0));
});

test('a set piece grows approaching the camera and its base is hidden only beyond the crest', () => {
  const edges = [1.71, 2.46];
  let width = 0;
  for (const z of [22, 18, 14, 11, 8, 5, 2]) {
    const [a, b] = edges.map(lane => project(z, lane, 0, 0, 1)[0]);
    assert.ok(b - a > width, 'the right wall sprite grows with depth');
    width = b - a;
  }

  let clips = 0;
  const path = {
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
    clip() { clips++; },
  };
  clipMineRidge(path, 8, 0, 1, ...edges);
  assert.equal(clips, 0);
  clipMineRidge(path, 14, 0, 1, ...edges);
  assert.equal(clips, 1);
});

test('roof and wall vertices share the same world ring and travel together', () => {
  const ring = mineRing(8, 25);
  const ahead = mineRing(8, 26.25);
  assert.equal(ring.z - ahead.z, 1.25);
  assert.deepEqual(ring.vertices, ahead.vertices);
  assert.notDeepEqual(ring.vertices, mineRing(9, 25).vertices);

  const roof = ring.vertices[6];
  const wall = ring.vertices[2];
  for (const vertex of [roof, wall]) {
    const from = project(ring.z, ...vertex, 0, 1);
    const to = project(ahead.z, ...vertex, 0, 1);
    assert.ok(to[2] > from[2], 'the entire ring grows towards the player');
    assert.notEqual(to[1], from[1]);
  }
});

test('tunnel pixels interpolate material coordinates with camera depth', () => {
  const target = { color: new Uint8ClampedArray(384 * 216 * 4), depth: new Float32Array(384 * 216) };
  const texture = {
    width: 4, height: 1,
    data: new Uint8ClampedArray([10,0,0,255, 70,0,0,255, 130,0,0,255, 190,0,0,255]),
  };
  tunnelTriangle(target, [0,0,1,0,0,1], [6,0,.25,1,0,1], [0,6,1,0,1,1], texture);
  // Affine sampling gives material column 2 here. Perspective sampling gives column 1.
  assert.equal(target.color[(1 * 384 + 3) * 4],70);
});

test('clipped tunnel scanlines preserve the mixed stone and checker pixels', () => {
  const target = { color: new Uint8ClampedArray(384 * 216 * 4), depth: new Float32Array(384 * 216) };
  const stone = { width: 2, height: 1, data: new Uint8ClampedArray([80,20,10,255,140,80,40,255]) };
  const checker = { width: 2, height: 1, repeat: true, data: new Uint8ClampedArray([20,88,154,255,180,102,40,255]) };
  tunnelTriangle(target, [-3.5,.5,.75,-.4,0,.8,-.4,0,.8,.2],
    [9.5,3.5,.5,1.15,0,.55,1.5,0,.8,.85], [.5,9.5,1,.6,0,1,.6,0,.8,.35], stone, checker);
  const row = (y, start, end) => [...target.color.slice((y * 384 + start) * 4, (y * 384 + end) * 4)];
  assert.deepEqual(row(1,0,2), [45,34,48,255, 0,0,0,0]);
  assert.deepEqual(row(3,5,10), [124,71,30,255, 126,72,30,255, 38,65,94,255, 31,65,100,255, 0,0,0,0]);
  assert.deepEqual(row(9,0,2), [141,81,37,255, 0,0,0,0]);
});

test('the ceiling material stays fixed as a section approaches and joins across bands', () => {
  assert.deepEqual(roofUv(4,.25,8,2),roofUv(4,.25,3,7));
  assert.deepEqual(roofUv(4,1,6,4),roofUv(5,0,6,4));
});

test('the outside of the tunnel cannot cover the material seen from inside', () => {
  const target = { color: new Uint8ClampedArray(384 * 216 * 4), depth: new Float32Array(384 * 216) };
  const texture = { width: 1, height: 1, data: new Uint8ClampedArray([80,30,10,255]) };
  tunnelTriangle(target, [0,0,1,0,0,1], [0,6,1,0,1,1], [6,0,1,1,0,1], texture);
  assert.equal(target.color[(1 * 384 + 1) * 4 + 3],0);
});

test('the nearest tunnel surface is chosen consistently as faces overlap on screen', () => {
  const size=384*216;
  const target={color:new Uint8ClampedArray(size*4),depth:new Float32Array(size)};
  const stone=red=>({width:1,height:1,data:new Uint8ClampedArray([red,0,0,255])});
  const draw=(z,red)=>tunnelTriangle(target,[0,0,z,0,0,1],[6,0,z,1,0,1],[0,6,z,0,1,1],stone(red));
  draw(.35,60);
  draw(.70,150);
  draw(.42,80);
  assert.equal(target.color[(1*384+1)*4],150);
});

test('the overhead timber fades smoothly before passing the camera', () => {
  const approach=[4,2.9,2.4,1.6,.8,.36,0,-1.7,-3.3].map(crossbeamOpacity);
  assert.equal(approach[0],1);
  assert.equal(approach[1],1);
  assert.ok(approach[2]>approach[3] && approach[3]>approach[4] && approach[4]>0);
  assert.deepEqual(approach.slice(5),[0,0,0,0]);
});

test('mine lamps light separate stretches and cast shadows away along the route', () => {
  const first = 41.3, second = 63.7;
  const light = at => mineLightAt(at,0);
  assert.ok(light(first).strength > .99);
  assert.ok(light(second).strength > .99);
  assert.ok(light((first + second) / 2).strength < .08);
  assert.ok(light(first + 3.5).shadowDepth > 3);
  assert.ok(light(second - 3.5).shadowDepth < -3);
  assert.deepEqual(light(first + 3.5),mineLightAt(first,3.5));
});

test('the entrance lights sit on both jambs and fade behind the camera', () => {
  const lamps = mineEntranceLamps(3.05,0,1);
  assert.equal(lamps.length,2);
  assert.ok(lamps[0].lamp[0] < 96 && lamps[1].lamp[0] > 288);
  assert.ok(lamps[0].floor[0] > lamps[0].lamp[0] && lamps[1].floor[0] < lamps[1].lamp[0]);
  assert.ok(mineEntranceLamps(.8,0,1)[0].strength < lamps[0].strength);
  assert.equal(mineEntranceLamps(-1.3,0,1).length,0);
});

test('the beam lantern and its light travel together over eight beats', () => {
  const beat = 60/140;
  const rest = mineLampSwing(3,0);
  const right = mineLampSwing(3,2*beat), left = mineLampSwing(3,6*beat);
  assert.ok(right.lightLane > right.lanternLane && right.lanternLane > rest.lanternLane);
  assert.ok(left.lightLane < left.lanternLane && left.lanternLane < rest.lanternLane);
  assert.ok(Math.abs(mineLampSwing(3,8*beat).lanternLane - rest.lanternLane) < 1e-8);
  assert.notEqual(mineLightAt(38,1.42,2*beat).shadowLane,mineLightAt(38,1.42,6*beat).shadowLane);
});


test('the guardian holds the raised hammer clear of the floor before a separate downstroke', () => {
  const sprites = { window: { Level3RunnerSprites: {} } };
  runInNewContext(readFileSync(require.resolve('./guard-sprites.js'), 'utf8'), sprites);
  const { hammerPose } = sprites.window.Level3GuardSprites;
  const impact = 18.86;
  assert.equal(hammerPose(18.34, impact).raise, 0);
  assert.equal(hammerPose(18.62, impact).raise, 1);
  assert.equal(hammerPose(18.72, impact).drop, 0);
  assert.ok(hammerPose(18.80, impact).drop > 0 && hammerPose(18.80, impact).drop < 1);
  assert.equal(hammerPose(impact, impact).drop, 1);
});

test('the rolling log has depth, a cut end, and a bark rotation independent of its ground contact', () => {
  const { rollingLogMesh } = context.window.Level3RunnerWorld;
  const shot = { z: 5, lane: 0, leftHeight: 23, rightHeight: 23, skew: -1.7, spin: 0 };
  const mesh = rollingLogMesh(shot, 0, 1);
  const turned = rollingLogMesh({ ...shot, spin: Math.PI / 3 }, 0, 1);
  const close = rollingLogMesh({ ...shot, z: 2 }, 0, 1);
  assert.ok(mesh.surfaces.length >= 5);
  assert.ok(mesh.caps.length >= 1);
  assert.deepEqual(turned.surfaces.map(face => face.points), mesh.surfaces.map(face => face.points));
  assert.notEqual(turned.surfaces[0].grain, mesh.surfaces[0].grain);
  const span = ({ surfaces }) => {
    const xs = surfaces.flatMap(face => face.points.map(point => point[0]));
    return Math.max(...xs) - Math.min(...xs);
  };
  assert.ok(span(close) > span(mesh));
});

test('the approaching tunnel keeps its width and follows a continuous left-facing camera path', () => {
  const { mineCornerPose, mineCornerTrack } = context.window.Level3RunnerWorld;
  const before=mineCornerPose(-8);
  const bending=mineCornerPose(5.1);
  const after=mineCornerPose(15);
  assert.equal(before.yaw,0);
  const sample=Array.from({length:161},(_,i)=>mineCornerPose(i*.075));
  const speeds=sample.slice(1).map((view,i)=>view.yaw-sample[i].yaw);
  assert.ok(speeds.every((speed,i)=>i===0 || Math.abs(speed-speeds[i-1])<.006));
  assert.ok(Math.max(...speeds)/.075 < .13);
  assert.ok(sample.every((view,i)=>i===0 || Math.abs(Math.hypot(view.x-sample[i-1].x,view.z-sample[i-1].z)-.075)<.002));
  assert.ok(bending.yaw>0 && bending.yaw<Math.PI/2);
  assert.equal(after.yaw,Math.PI/2);
  assert.ok(after.x<bending.x && bending.x<before.x);
  assert.ok(after.z>=bending.z && bending.z>before.z);
  for (const lane of [-1.52,0,1.52]) {
    const incoming=mineCornerTrack(-.001,lane,0);
    const outgoing=mineCornerTrack(.001,lane,0);
    assert.ok(Math.hypot(incoming[0]-outgoing[0],incoming[1]-outgoing[1])<.0037);
  }
  for (let station=-10;station<16;station+=.10) {
    const left=mineCornerTrack(station,-2,0), right=mineCornerTrack(station,2,0);
    const ahead=mineCornerTrack(station+.10,0,0), behind=mineCornerTrack(station-.10,0,0);
    const lateral=[right[0]-left[0],right[1]-left[1]];
    const forward=[ahead[0]-behind[0],ahead[1]-behind[1]];
    assert.ok(Math.abs(Math.hypot(...lateral)-13.72)<.002,'wall spacing is constant through the bend');
    assert.ok(Math.abs(lateral[0]*forward[0]+lateral[1]*forward[1])<.018,'the walls stay normal to the camera path');
    const innerAhead=mineCornerTrack(station+.10,-2,0);
    assert.ok((innerAhead[0]-left[0])*forward[0]+(innerAhead[1]-left[1])*forward[1]>.001,
      'the inner wall keeps going forward through the corner');
  }
  const exit=mineCornerTrack(16,0,0);
  const farther=mineCornerTrack(19,0,0);
  assert.ok(farther[0]<exit[0] && farther[1]===exit[1]);
});
