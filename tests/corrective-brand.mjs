import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const patch = readFileSync("docs/android/jabzen-monochrome.patch", "utf8");
for (const [name, asset, rays] of [
  ["jabzen_twin", "jabzen-ai-logo", 75],
  ["jabzen_small", "favicon", 26],
  ["ic_launcher_foreground", "favicon", 26],
]) {
  test(`Android ${name} matches web vector paths and stroke weights`, () => {
    const svg = readFileSync(`public/brand/${asset}.svg`, "utf8");
    const xml = patch.split(`+++ b/app/src/main/res/drawable/${name}.xml\n`)[1].split("</vector>")[0];
    const paths = (s, attr, stroke) => Array.from(s.matchAll(/<path [^>]+>/g), ([tag]) => [
      tag.split(attr + '="')[1].split('"')[0].trim(),
      tag.split(stroke + '="')[1]?.split('"')[0] ?? "fill",
    ]);
    const expected = paths(svg, " d", "stroke-width");
    assert.equal(expected[0][0].split("M").length - 1, rays);
    assert.deepEqual(paths(xml, "android:pathData", "android:strokeWidth"), expected);
  });
}
