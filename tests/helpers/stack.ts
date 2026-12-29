import { spawn, type ChildProcess } from "node:child_process";
import { config } from "dotenv";

let child: ChildProcess | undefined;

/** Starts an isolated copy of the local stack (own ports, empty database). */
export async function setup() {
  child = spawn(process.execPath, ["scripts/local-stack/index.mjs"], { env: { ...process.env, XSKILL_STACK: "test" }, stdio: ["ignore", "pipe", "pipe", "ipc"] });
  await new Promise<void>((resolve, reject) => {
    let log = "";
    const timer = setTimeout(() => reject(new Error(`Stack did not start:\n${log}`)), 55_000);
    const read = (d: Buffer) => {
      log += d;
      if (log.includes("Local stack ready")) {
        clearTimeout(timer);
        resolve();
      }
    };
    child!.stdout!.on("data", read);
    child!.stderr!.on("data", read);
    child!.on("exit", (c) => reject(new Error(`Stack exited (${c}):\n${log}`)));
  });
  config({ path: ".env.test.local", quiet: true });
}

export async function teardown() {
  if (!child || child.exitCode !== null) return;
  const done = new Promise((r) => child!.once("exit", r));
  child.send("stop"); // signals do not run handlers on Windows
  await done;
}
