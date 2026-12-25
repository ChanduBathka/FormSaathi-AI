import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";

test(
  "development server starts on loopback, exposes no adapter and handles a port conflict",
  { timeout: 30000 },
  async (t) => {
    function launch(port) {
      const child = spawn(process.execPath, ["server.js", "--dev"], {
        windowsHide: true,
        env: {
          ...process.env,
          HOST: "0.0.0.0",
          PORT: port,
          PATRAM_ADAPTER: "",
        },
      });
      t.after(() => {
        if (child.exitCode === null) child.kill();
      });
      return child;
    }
    const child = launch("0");
    let url;
    for await (const chunk of child.stdout.iterator({
      destroyOnReturn: false,
    })) {
      const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) {
        url = match[0];
        break;
      }
    }
    assert.ok(url);
    const page = await fetch(url);
    assert.match(await page.text(), /main.jsx/);
    const status = await fetch(url + "/api/status");
    assert.deepEqual(await status.json(), { connected: false });
    assert.equal(status.headers.get("cache-control"), "no-store");
    const other = launch(new URL(url).port);
    let error = "";
    other.stderr.on("data", (d) => (error += d));
    const [code] = await once(other, "close");
    assert.equal(code, 1);
    assert.match(error, /Port in use/);
  },
);
