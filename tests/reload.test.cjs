const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const {
  mkdtemp,
  mkdir,
  copyFile,
  writeFile,
  rename,
  rm,
} = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

test(
  "the reload stream distinguishes CSS from page changes across saves and reconnects",
  { timeout: 10000 },
  async (t) => {
    const cwd = await mkdtemp(join(tmpdir(), "habla-test-"));
    const file = (name) => join(cwd, name);
    await mkdir(file("assets"));
    for (const name of [
      "index.html",
      "live.js",
      "server.mjs",
      "style.css",
      "fonts.css",
      "ui.js",
      "app.js",
      "assets/yo.svg",
    ])
      await copyFile(join(__dirname, "..", name), file(name));
    const processHandle = spawn(process.execPath, ["server.mjs"], {
      cwd,
      env: { ...process.env, PORT: "0", SPEECH_REPORTS_DIR: file("reports") },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const controller = new AbortController();
    t.after(async () => {
      controller.abort();
      processHandle.kill();
      await rm(cwd, { recursive: true, force: true });
    });
    const [log] = await once(processHandle.stdout, "data");
    const url = String(log).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    const page = await (await fetch(url)).text();
    const initial = JSON.parse(page.match(/data-version='([^']+)'/)[1]);
    async function subscribe() {
      const response = await fetch(url + "/api/updates", {
        signal: controller.signal,
      });
      assert.equal(response.headers.get("content-type"), "text/event-stream");
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let pending = "";
      return async () => {
        while (!pending.includes("\n\n")) {
          const { done, value } = await reader.read();
          assert.ok(!done);
          pending += value;
        }
        const end = pending.indexOf("\n\n");
        const message = pending.slice(0, end);
        pending = pending.slice(end + 2);
        return JSON.parse(message.match(/data: (.+)/)[1]);
      };
    }
    const next = await subscribe();
    assert.deepEqual(await next(), initial);
    for (let i = 1; i <= 2; i++) {
      await writeFile(file("temp"), "/* " + i + " */");
      await rename(file("temp"), file("style.css"));
      assert.deepEqual(await next(), { page: initial.page, css: i });
    }
    await writeFile(file("app.js"), "// new script");
    const update = await next();
    assert.ok(update.page > initial.page);
    const reconnected = await subscribe();
    assert.deepEqual(await reconnected(), update);
    await writeFile(file("assets/yo.svg"), "<svg/>");
    assert.ok((await reconnected()).page > update.page);
  },
);
