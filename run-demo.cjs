const { spawnSync } = require("node:child_process");
const env = { ...process.env, MM_MODE: "demo" };
function run(...args) {
  const child = spawnSync(process.execPath, args, { env, stdio: "inherit" });
  if (child.status !== 0) process.exit(child.status || 1);
}
run("--import", "tsx", "setup.ts", "seed");
run(
  require.resolve("next/dist/bin/next"),
  "dev",
  "--webpack",
  "-H",
  "127.0.0.1",
);
