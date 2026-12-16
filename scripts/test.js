import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Every top-level test script is a separate process. This isolates the shared
// catalog singleton and environment variables used by persistence tests.
const root = fileURLToPath(new URL("../", import.meta.url));
const tests = readdirSync(root).filter(file => /^test-[a-z0-9-]+\.js$/.test(file)).sort();
const failed = [];
for (const test of tests) {
  console.log("\n" + test);
  const child = spawnSync(process.execPath, [test], { cwd: root, stdio: "inherit" });
  if (child.error) throw child.error;
  if (child.status !== 0) failed.push(test);
}
if (!tests.length || failed.length) {
  console.error(failed.length ? "Failed tests · " + failed.join(", ") : "No test scripts found");
  process.exitCode = 1;
} else console.log("\nAll " + tests.length + " test scripts passed.");
