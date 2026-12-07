import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const pages = (await readdir(root)).filter(name => /\.(?:js|html|css)$/.test(name) &&
  name !== "offline-files.js" && name !== "offline-worker.js");
const levels = (await readdir(root, { withFileTypes: true }))
  .filter(entry => entry.isDirectory() && /^level\d+$/.test(entry.name)).map(entry => entry.name);
const media = /\.(?:mp3|wav|ogg|mp4|webm|png|jpe?g|webp|svg|ttf|woff2?)$/i;
async function mediaFiles(folder) {
  return (await readdir(join(root, folder), { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile() && media.test(entry.name))
    .map(entry => join(entry.parentPath, entry.name).slice(root.length).replaceAll("\\", "/"))
    .filter(path => path !== "assets/checkpoint.wav");
}
const files = [...pages, ...await mediaFiles("assets")];
for (const levelName of levels) {
  const levelPages = await readdir(join(root, levelName));
  files.push(...levelPages.filter(name => /\.(?:js|html|css)$/.test(name) || media.test(name))
    .map(name => levelName + "/" + name));
  if (levelPages.includes("assets")) files.push(...await mediaFiles(levelName + "/assets"));
}
function chapterOrder(path) {
  if (path.startsWith("level4/")) return 4;
  if (path.startsWith("level3/")) return 3;
  if (/^(?:assets\/)?chuma[-.]/.test(path)) return 2;
  return 1;
}
files.sort((a, b) => chapterOrder(a) - chapterOrder(b) || (a < b ? -1 : a > b ? 1 : 0));
const hash = createHash("sha256");
for (const name of [...files, "offline-worker.js"]) {
  hash.update(name).update(await readFile(join(root, name)));
}
const version = hash.digest("hex").slice(0, 16);
const paths = ["./", ...files.map(name => "./" + name.split("/").map(encodeURIComponent).join("/"))];
await writeFile(join(root, "offline-files.js"), "self.OFFLINE_BUNDLE = " + JSON.stringify({ version, paths }, null, 2) + ";\n");
console.log("Offline bundle:", version, files.length, "files");
