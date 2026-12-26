import express from "express";
import { createServer } from "node:http";
import multer from "multer";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { existsSync } from "node:fs";
import sharp from "sharp";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { keys } from "./client/check.js";
import { acceptsUpload } from "./client/fileType.js";
import { inspectPdf } from "./client/pdfFields.js";

if (existsSync(".env")) process.loadEnvFile();
const dev = process.argv.includes("--dev");
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter(_req, file, accept) {
    accept(null, acceptsUpload(file.originalname, file.mimetype));
  },
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0, parts: 2 },
});
async function inspect({ buffer: b, mimetype: type }, mode, adapter) {
  try {
    if (type === "application/pdf") return await inspectPdf(b, mode, !!adapter);
    if (!["image/png", "image/jpeg"].includes(type)) return false;
    const img = sharp(b, { limitInputPixels: 24000000, failOn: "warning" });
    const m = await img.metadata();
    if (type !== "image/" + m.format || m.pages > 1) return false;
    await img.resize(32, 32).toBuffer();
    return {};
  } catch {
    return false;
  }
}
export function createApp(adapter, { hosted = false } = {}) {
  const app = express();
  app.use(
    helmet({
      contentSecurityPolicy: dev
        ? false
        : {
            directives: {
              "script-src": ["'self'", "'wasm-unsafe-eval'"],
              "img-src": ["'self'", "blob:", "data:"],
              "worker-src": ["'self'", "blob:"],
              "upgrade-insecure-requests": null,
            },
          },
      strictTransportSecurity: false,
    }),
  );
  const assets = {
    "worker.min.js": "tesseract.js/dist/worker.min.js",
    "eng.traineddata.gz":
      "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  };
  for (const variant of ["", "simd-", "relaxedsimd-"]) {
    const name = "tesseract-core-" + variant + "lstm.wasm.js";
    assets[name] = "tesseract.js-core/" + name;
  }
  for (const [name, path] of Object.entries(assets)) {
    app.get("/ocr/" + name, (_req, res) =>
      res.sendFile(resolve("node_modules", path)),
    );
  }
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  if (hosted) {
    // A public server only serves the application and OCR resources. Never
    // mount the multipart parser or the optional offline adapter here.
    app.get("/api/status", (_req, res) =>
      res.json({ connected: false, browserOnly: true }),
    );
    app.post("/api/review", (_req, res) => res.sendStatus(403));
    app.use(express.static("dist"));
    return app;
  }
  app.get("/api/status", (_req, res) =>
    res.json({ connected: typeof adapter === "function" }),
  );
  let busy = 0;
  app.post(
    "/api/review",
    rateLimit({ windowMs: 60000, limit: 20 }),
    (req, res, next) => {
      if (
        req.get("X-FormSaathi") !== "local" ||
        req.get("Sec-Fetch-Site") === "cross-site"
      )
        return res.sendStatus(403);
      if (!["blank", "filled"].includes(req.query.mode))
        return res.sendStatus(400);
      if (busy >= 3) return res.sendStatus(429);
      busy++;
      res.once("close", () => busy--);
      next();
    },
    upload.single("document"),
    async (req, res) => {
      const useAdapter = req.query.local === "1" ? null : adapter;
      const fields =
        req.file &&
        (await inspect(
          req.file,
          req.query.local === "1" ? "filled" : req.query.mode,
          useAdapter,
        ));
      if (!fields) return res.sendStatus(422);
      if (useAdapter) {
        try {
          const data = await useAdapter({
            bytes: req.file.buffer,
            mimeType: req.file.mimetype,
            mode: req.query.mode,
          });
          if (!data || typeof data !== "object" || Array.isArray(data))
            throw Error();
          for (const k of keys)
            if (typeof data[k] === "string") fields[k] = data[k].slice(0, 500);
        } catch {
          return res.sendStatus(502);
        }
      }
      res.json({ fields, connected: !!useAdapter });
    },
  );
  app.use("/api", (err, req, res, next) =>
    res.sendStatus(err.code === "LIMIT_FILE_SIZE" ? 413 : 400),
  );
  if (!dev) app.use(express.static("dist"));
  return app;
}

export function listenOptions(env, development = false) {
  // Render supplies PORT even when a service was created without render.yaml.
  // Keep a configured offline adapter local unless hosting is explicit.
  const configuredHost =
    env.HOST || (env.PATRAM_ADAPTER ? "127.0.0.1" : "0.0.0.0");
  const local =
    development || (env.RENDER !== "true" && configuredHost !== "0.0.0.0");
  return {
    host: local ? "127.0.0.1" : "0.0.0.0",
    port: Number(env.PORT || 3000),
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const address = listenOptions(process.env, dev);
  const hosted = address.host === "0.0.0.0";
  if (hosted && !existsSync("dist/index.html"))
    throw Error("Run npm run build before starting the hosted application.");
  const adapter =
    !hosted && process.env.PATRAM_ADAPTER
      ? (await import(pathToFileURL(process.env.PATRAM_ADAPTER))).default
      : null;
  if (adapter && typeof adapter !== "function")
    throw Error("Invalid Patram adapter");
  const app = createApp(adapter, { hosted });
  const server = createServer(app);
  if (dev)
    app.use(
      (
        await (
          await import("vite")
        ).createServer({ server: { middlewareMode: true, hmr: { server } } })
      ).middlewares,
    );

  server.listen(address);
  server.once("listening", () => {
    const { address, port } = server.address();
    console.log("http://" + address + ":" + port);
  });
  server.on("error", (err) => {
    console.error(
      err.code === "EADDRINUSE"
        ? "Port in use. Close the running instance or change PORT in .env."
        : "Unable to start the server.",
    );
    process.exit(1);
  });
}
