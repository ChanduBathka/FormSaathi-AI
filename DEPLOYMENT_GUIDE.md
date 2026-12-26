# Deploying FormSaathi AI

**Prepared for a single Render Free Web Service.** Nothing has been published. The steps that push code or create a service are for a future, authorized deployment.

## What to host

Run Node.js 24 from the project root. Express serves the Vite build from `dist/`, the health route at `/api/status` and Tesseract's worker, WebAssembly and English language data under `/ocr/`. Keep the installed dependencies at runtime. The React client loads these resources from the same origin. Serve the app at the root of an HTTPS domain. A static-only copy of `dist/` leaves out the OCR resources and API.

The hosted app checks PDF and image files in the user's browser, including PDF form controls, OCR, validation and checklist generation. Express rejects document POSTs in hosted mode. A database, upload directory, persistent disk, separate frontend host, CORS configuration and Patram credentials are unnecessary.

## Free hosting limits

Render supports a single Node web service with managed HTTPS. Its free tier suits a hackathon or preview. Render advises against relying on free instances for production. The service can sleep after 15 idle minutes and take about a minute to wake. A workspace shares 750 free instance hours per month. Files on the service are temporary. [Render free service limits](https://render.com/docs/free) and [web service hosting](https://render.com/docs/web-services).

Bandwidth and build minutes have separate allowances. OCR assets use several megabytes per first visit, and document recognition uses the visitor's CPU and memory. Watch the dashboard's usage and billing settings. Render can charge overages if a payment method is present. For a zero-spend demo use a free workspace without a payment method, keep the service on **Free**, and stop if the provider requires payment. Limits can suspend service or prevent builds. [Render usage rules](https://render.com/docs/free#monthly-usage-limits).

## Local verification

From the folder containing `server.js` and `package-lock.json`, use Node 24, npm and Microsoft Edge for the browser tests. On Windows PowerShell use `npm.cmd` if the shell blocks `npm.ps1`. Run `npm ci` on a fresh checkout or when refreshing dependencies. Stop existing dev processes before reinstalling dependencies.

```sh
npm ci --include=dev --include=optional
npm test
npm run lint
npm run build
npm run test:browser
```

Run `npm run dev` for loopback-only Vite development or `npm start` after building for the production UI. Use one at a time at [http://127.0.0.1:3000](http://127.0.0.1:3000). Stop with Ctrl+C. Production listens on all IPv4 interfaces by default. Set `HOST=127.0.0.1` locally to restrict the built app to loopback and enable the local in-memory upload check.

To test only the hosted profile after building, run `node --test deployment-browser.js`. It uses a loopback server and intercepts a simulated HTTPS origin. It checks the browser's requests, OCR, edits, downloads, invalid replacements, PDF password controls and server rejection of file POSTs. It does not create a public service.

## Exact service settings

The included [render.yaml](render.yaml) specifies these values. The same settings work for a manually configured **Web Service**. [Blueprint reference](https://render.com/docs/blueprint-spec), [Node versions](https://render.com/docs/node-version) and [port binding](https://render.com/docs/web-services#port-binding).

| Setting | Value |
| --- | --- |
| Type, runtime, plan | Web Service, Node, **Free** |
| Name | `formsaathi-ai` or an available unique name |
| Branch | `main` for a new repository, or your reviewed branch |
| Root directory | Leave blank when this folder is the repository root |
| Build command | `npm ci --include=optional && npm run build` |
| Start command | `npm start` |
| Health check | `/api/status` |
| Auto-deploy | Off |
| Persistent disk | None |

| Environment variable | Hosted setting | Local behavior |
| --- | --- | --- |
| `NODE_VERSION` | `24.x` | Install Node 24 locally. Render uses this variable to select the runtime. |
| `NODE_ENV` | `production` | Leave unset during development. |
| `HOST` | Optional on Render. Production defaults to `0.0.0.0`. | Set `127.0.0.1` for local-only use outside Render. Development always uses loopback. |
| `PORT` | Use Render's assigned value. Leave unset in the dashboard. | Defaults to `3000`. |
| `PATRAM_ADAPTER` | Leave unset. Hosted mode ignores it. | Optional trusted offline module for local use only. |

Local environment files are excluded from Git. The optional `.env` defaults are shown below. Never commit a provider key or an offline adapter. No `VITE_*` configuration is needed. Keep optional npm dependencies enabled for platform-specific binaries. A Linux host should install from the lockfile instead of copying Windows `node_modules`.

```dotenv
PORT=3000
HOST=127.0.0.1
PATRAM_ADAPTER=
```

## When deployment is authorized

1. Put the reviewed project in a private GitHub repository. This folder has no Git metadata at preparation time. For a new repository, create an empty private repo and run the following from the project root. Replace `YOUR_ACCOUNT` with the owner. Review the staged list before committing. Include only synthetic fixtures and approved screenshots.

   ```sh
   git init -b main
   git add -- .gitignore package.json package-lock.json vite.config.js server.js render.yaml client
   git add -- "*.js" "*.md" samples/audit samples/scholarship.pdf submission
   git diff --cached --name-only
   git diff --cached --stat
   ```

   Exclude private files, credentials, real submissions, archives, `node_modules/` and `dist/`. Once the list is safe and publishing is authorized, run the following.

   ```sh
   git commit -m "Prepare FormSaathi AI for hosted browser processing"
   git remote add origin https://github.com/YOUR_ACCOUNT/FormSaathi-AI.git
   git push -u origin main
   ```

2. In the [Render dashboard](https://dashboard.render.com/), select **New → Blueprint**. Connect the reviewed repository, select the branch and use `render.yaml` at its root. Keep Blueprint auto-sync off for manual control. The service's auto-deploy setting controls code pushes separately. [Render Blueprint workflow](https://render.com/docs/infrastructure-as-code).
3. Review the proposed resources. Expect exactly one **Free** web service, no disk, no database and no paid add-ons. Select **Deploy Blueprint** only when ready to make the site public. The initial deployment starts immediately. Save the HTTPS URL Render assigns. A private source repository still produces a public website.
4. Alternatively, create one service through **New → Web Service** with the table above and select **Deploy Web Service**. Use only one creation method. [Render Express instructions](https://render.com/docs/deploy-node-express-app).

## Verify the live service after deployment

- Check the HTTPS home page. Open `/api/status` on the same domain. Expect HTTP 200 and `{"connected":false,"browserOnly":true}`. The false flag means no Patram adapter. If the browser-only flag is missing, stop and check `HOST` and the start command.
- Use [the synthetic mixed PDF](samples/audit/mixed-page.pdf) in **Filled form**. Expect five fields, with one invalid email. Correct the email, check the five completed entries and download the checklist. Repeat with [the PNG scan](samples/audit/scan.png) and [the two-page PDF](samples/audit/scholarship.pdf).
- In the browser's Network panel confirm OCR assets load from the site's `/ocr/` path. Selecting a document should cause no document POST. A deliberate POST to `/api/review` would return 403 in hosted mode. Do not enable that endpoint to fix missing assets.
- Use fictional text for microphone permission, recognition, read-aloud and typing checks in English, Hindi and Telugu. Use HTTPS and allow the microphone only if desired. Browser support and installed voices vary. Browser voice services may send audio or spoken text to their own provider. Avoid dictating or playing sensitive values. [Microphone access](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) and [speech recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition).
- Use `/?mode=developer` only for manual import. Its report includes the original pasted response. Keep downloaded reports private. Files and corrections stay in the current review until replacement, reset or refresh. Printed text and flattened scans can contain sensitive information even when interactive password fields are hidden.

## Recovery

- For a failed build, check Node 24, the lockfile, optional dependencies and the project root. For a failed health check, check the build produced `dist/index.html`, use `npm start`, and confirm `HOST=0.0.0.0` with the platform's `PORT`.
- If scans fail after a cold start, check that the worker, model and WebAssembly files return successfully before retrying. Keep Express serving the site. If a release fails verification, stop sharing the URL and roll back to the last verified hosted release or suspend the service. Keep the local demo available.
