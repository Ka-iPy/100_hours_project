import assert from "node:assert/strict";

import { fitRect, frame, transform } from "./public/js/dm/map_view.js";

const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + " != " + y);
for (const [width, height] of [[2400, 1600], [1000, 3000], [3300, 720]]) {
  const canvas = { width, height };
  const view = { x: 0, y: 0, zoom: 1 };
  const start = frame(view, 600, 420, canvas);
  assert.deepEqual(start, fitRect(600, 420, width, height));
  near(start.width / start.height, width / height);
  assert.ok(start.x >= 0 && start.y >= 0);
  const center = { x: 300, y: 210 };
  transform(view, start, center, center, 4);
  const zoomed = frame(view, 600, 420, canvas);
  near(zoomed.width, start.width * 4);
  transform(view, zoomed, center, { x: 270, y: 190 }, 1);
  const moved = frame(view, 600, 420, canvas);
  const cursor = { x: 325, y: 245 };
  transform(view, moved, cursor, cursor, 1.25);
  const next = frame(view, 600, 420, canvas);
  for (const [axis, span, size] of [["x", "width", 600], ["y", "height", 420]]) {
    if (moved[span] > size) near((cursor[axis] - moved[axis]) / moved[span], (cursor[axis] - next[axis]) / next[span]);
  }
  transform(view, next, cursor, { x: 30000, y: 30000 }, 100);
  assert.equal(view.zoom, 8);
  const edge = frame(view, 600, 420, canvas);
  assert.ok(edge.x <= 0 && edge.y <= 0);
  transform(view, edge, center, center, .001);
  assert.deepEqual(frame(view, 600, 420, canvas), start);
}
console.log("Landscape, portrait and wide maps fit, pan and zoom around the cursor.");
