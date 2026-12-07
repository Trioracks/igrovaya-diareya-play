const test = require("node:test");
const assert = require("node:assert/strict");
const { statSync } = require("node:fs");
const path = require("node:path");
const stages = require("./game-downloads.json");

test("the background download catalog contains existing, unique game files", () => {
  for (const [stage, files] of Object.entries(stages)) {
    assert.equal(new Set(files).size, files.length, stage);
    for (const file of files) {
      const resolved = path.resolve(__dirname, file);
      assert(!path.relative(__dirname, resolved).startsWith(".."), file);
      assert(statSync(resolved).isFile(), file);
    }
  }
});

test("the launch screen, cutscene and music tracks are listed in their own stages", () => {
  assert(stages.intro.includes("assets/opening-intro.mp3"));
  assert(stages.intro.includes("assets/opening-menu.mp3"));
  assert(!stages.intro.includes("assets/opening-scene.mp3"));
  assert(stages.scene.includes("assets/opening-scene.mp3"));
  const tracks = ["assets/track.mp3", "assets/chuma-track.mp3", "level3/assets/dungeon-rap.mp3", "level4/ride-track.wav"];
  for (const [index, track] of tracks.entries()) {
    assert(stages[String(index + 1)].includes(track), track);
    assert(!stages.intro.includes(track));
    assert(!stages.scene.includes(track));
  }
});
