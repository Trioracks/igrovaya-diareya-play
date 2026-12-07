
const assert=require('node:assert/strict');
const {test}=require('node:test');
const { create }=require('./game-level-loading.js');

test('level loading reports completed stages and waits for final preparation', async () => {
  const load=create();
  const values=[];
  load.watch(percent=>values.push(percent));
  const first=Promise.withResolvers(), last=Promise.withResolvers(), prepare=Promise.withResolvers();
  load.run([()=>first.promise,()=>last.promise],()=>prepare.promise);
  assert.equal(load.started,true);
  assert.equal(load.pending,true);
  first.resolve();
  await new Promise(setImmediate);
  assert.deepEqual(values,[0,50]);
  last.resolve();
  await new Promise(setImmediate);
  assert.deepEqual(values,[0,50,99]);
  assert.equal(load.pending,true);
  prepare.resolve();
  await load.ready;
  assert.equal(load.pending,false);
  assert.deepEqual(values,[0,50,99,100]);
});

test('a failed asset or a frame that cannot start releases the title wait', async () => {
  for (const fail of [load=>load.run([()=>Promise.reject(new Error('texture'))]),load=>load.fail(new Error('texture'))]) {
    const load=create();
    fail(load);
    await assert.rejects(load.ready,/texture/);
    assert.equal(load.pending,false);
  }
});
