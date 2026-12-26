# FormSaathi AI

**Understand. Fill. Verify.**

[Hackathon brief and demo](submission/DEMO.md) · [Home](submission/home.png) · [Field guide](submission/review.png) · [Mobile](submission/mobile.png) · [Checklist](submission/checklist.png)

[Deployment guide](DEPLOYMENT_GUIDE.md) · [Final test report](FINAL_TEST_REPORT.md) · [Bug fixes](BUG_FIX_SUMMARY.md) · [Remaining work](REMAINING_TASKS.md)

FormSaathi AI helps applicants review English forms on their own device. It shows the original beside an editable guide, flags common mistakes and exports a checklist. Edits stay separate from the original. It cannot submit a form, approve an application or verify a person's identity.

## Install and run

Use Node.js 24 and npm from the project directory. The Vite entry point is client/index.html.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000. The server listens on loopback. Configuration is optional. To change the port or configure a trusted offline module, create a local `.env` using the [environment settings](DEPLOYMENT_GUIDE.md#exact-service-settings).

## Production and verification

```sh
npm test
npm run lint
npm run build
npm run test:browser
npm start
```

The [14 synthetic audit files](samples/audit/) are ready to upload. Run `npm run fixtures` to regenerate them locally. The browser suite uses the production build and these files. It includes a PDF with selectable dates and scanned fields together on one page. The voice tests use simulated browser speech events.

Use one server at a time. Stop it with Ctrl+C. If the port is taken, use the existing instance or set PORT in .env. After building, run `npm run test:browser` with Microsoft Edge installed. The test starts the production app on a temporary loopback port. It covers three interface languages, phone/tablet/desktop layouts, previews, OCR, native PDF text, page navigation, edits, downloads, import, replacement and failure recovery. Deliberate bad uploads and simulated outages generate expected 422 and 503 responses. Node tests also exercise development startup and a port conflict.

## Two-minute demonstration

1. Select **Filled form**. Browse to [the fictional scholarship application](samples/scholarship.pdf). Run `npm run sample` to regenerate this fixture.
2. Use Next page to view education and attachments. Compare the preview with the nine application fields. The two supporting documents are listed separately.
3. Follow the invalid birth date from the checklist. Replace 31/02/2004 with 29/02/2004 and watch the totals change.
4. Enter 9000000000 in the fictional mobile field and choose Arts. Leave the optional city blank. Review fields whose requirements are unclear, then download the checklist.
5. Open the developer URL below. Paste an existing genuine Patram response produced with fictional data and compare the grouped items with the original text. If you do not have one, show the importer without claiming a live result.

## Problem and solution

Applicants can miss a date format, mistake optional details for required information, or overlook a supporting document. The field guide pairs each detected label with its original preview, an editable control and a plain-language hint. Checklist links lead back to the relevant entries. The download reflects the current checks and omits the entered field values. Neither an email address nor a phone number is verified with a third party.

## Technology and architecture

React and Vite provide the interface. Node.js and Express serve the application and OCR assets. Development uses the same HTTP server for Vite's WebSocket connection. No database, cloud OCR or key is needed. The lint command checks formatting with the installed Prettier and syntax with Node. Browser checks require Edge.

The React client uses one same-origin Express service. Local Express checks files with Sharp or pdf-lib. In hosted mode the browser checks the selected file and reads PDF controls on the device. PDF.js reads embedded text page by page and renders the preview. The browser starts a local Tesseract worker on demand for images and scanned pages. The parser and validators run on editable text. Checklist rendering and the UTF-8 export share one model.

## Known limitations

English, Hindi and Telugu are interface languages. Original labels stay in the document language. Recognition targets printed English. Mixed scans and text, tables, handwriting, arbitrary controls, and multi-column layouts can cause omissions or incorrect readings. Check the preview before relying on the checklist. Refreshing clears the review. Save the checklist first. If the browser blocks the download, expand **Copy as text**.

## How fields are detected

The Field Guide and checklist use the same detected rows. In a form, a recognizable label can appear on its own, beside its entry, above it or in a row of column headings. Wide spaces, tabs and table separators help match columns. When a table loses a value cell, check the extracted text and enter the value in the correct card. Inspect unfamiliar layouts against the preview before relying on the totals.

For pages containing both text and images, FormSaathi compares the selectable text with a local reading of the rendered page. It pairs matching field labels once per occurrence. Some pages with logos may take longer to read. Compare repeated labels, stamps and image-only entries with the preview.

An unmarked blank prompts review unless a printed instruction identifies it as required or optional. Optional blanks and supporting documents stay outside the applicable-field count. A supporting documents heading alone does not add any named attachments. Use **Review the text we found** to correct recognition errors, with one label and value per line.

The parser recognizes common labels across forms and uses clues such as a form title, required marks, optional labels, blank lines made of underscores and printed choices to find unfamiliar fields. For example, a travel reimbursement form can include **Trip purpose**, **Destination city** and **Transport type (Rail / Bus)**. A generic text check cannot establish whether the destination is correct. Compare the guide with the original before submission.

Moving between steps, changing language and turning PDF pages keep edits in memory. Starting over, successfully replacing a file or refreshing discards the current edits. Review the extracted text for personal information that may have been misread as a label before sharing a report.

## Using the app

### Optional browser voice controls

Select the speaker beside a field to hear its name, current entry, status and guidance. **Stop** ends playback. Editing that field or starting another reading cancels the old one. The supporting documents section has its own speaker. The app cannot verify attachments or authenticate a signature.

Names and dates can be spoken aloud. Recognized sensitive entries such as phone numbers, addresses, email and identifiers are hidden by default. **Hear value** includes that entry for one reading. Recognized passwords, security PINs, OTPs and other secret fields have no reveal or dictation action. Check OCR labels before using voice. Do not enter credentials in the app.

Use the microphone on a text field to open a draft. Choose **Start microphone**, allow microphone access, then speak. **Stop** ends recording. Correct the draft and choose **Use this text** to replace that field. Close or press Escape to discard. No voice action submits a form. Printed choices still use the selection list.

English, Hindi and Telugu use separate browser recognition and playback capabilities. Common labels and guidance are localized. Unfamiliar labels and entered text retain the source wording. Use localhost or HTTPS and allow microphone access in site settings. If speech is unavailable, read the guide and type instead.

FormSaathi prefers a matching local voice. The browser may send speech text or audio to its own service. Use typing and avoid playback for private details in shared spaces. FormSaathi does not retain microphone audio or send voice data to Patram. See the [voice test report](VOICE_TEST_REPORT.md) for automated coverage and device checks.

- Select Filled form and Try a sample form to see client/sample.json. The fictional example contains a missing address, an invalid mobile number and an email mismatch. Change the entries to update the report.
- Choose Blank form or Filled form. Edit the field cards alongside the preview and select View final checklist. Switch languages at any time. The checklist does not modify the original.
- Browse or drop a JPEG, PNG or unlocked PDF. Blank mode waits for View final checklist to show the summary. The seven-field demo appears only through Try a sample form.
- Open Review the text we found to fix misread labels. Recognized admission fields can be starred without a colon or a value, such as Full Name * or Course Applied For *. Check the meaning of stars against the printed instructions. For corrections, use one label and value per line separated by a colon. Unsupported text stays editable. Complex layouts, handwriting, non-English text and faint scans may be missed. No fields are added from the demo.
- In Blank form mode, an empty form shows **To fill** for required fields. Once entries are present the checklist separates missing required fields from optional blanks and fields with unclear requirements. Completed, missing or to fill, invalid and needs review add up to the applicable total. Optional blanks and supporting documents are separate.
- Local checks use visible labels, required and optional instructions, printed options and explicit digit counts. Conflicts, recognition confidence below 75, suspiciously short entries and unusual years prompt review. A short name or historical year may still be legitimate. A nonempty value alone cannot establish accuracy.
- A signature note remains unverified. Check the original, then explicitly confirm signing if appropriate. The checklist records your confirmation. Editing the note or raw transcript clears that confirmation. No digital signature is made.
- The local Express app serves the OCR worker, WebAssembly engine and English model from installed npm packages at /ocr/. Use npm start or npm run dev. Hosting dist alone will not provide the upload or OCR routes. The browser sends local=1 on upload to bypass any optional adapter. Run node smoke.js after building to exercise real PNG, JPEG and scanned PDF recognition with generated fixtures.
- Checks cover calendar validity, future birth dates, start/end order, years, email syntax and confirmation, numeric amounts, percentages, names, printed digit counts and telephone syntax. Indian mobile rules apply to the fictional sample, explicit Indian labels and +91 mobile numbers. On recognized admission forms the app also assumes an unprefixed domestic mobile number is Indian unless the label indicates international use, another calling code or a different length. This assumption may be wrong for other countries. Printed numeric date formats take precedence. Otherwise day-first and ISO dates are supported. Review ambiguous dates manually.
- Recognized supporting documents are listed separately and excluded from application field counts. The app cannot verify attachments. Download checklist saves the same sections and totals in UTF-8 text without entered field values. Start over clears the active form.

## Upload handling

Both modes limit files to 10 MiB, images to 24 million pixels and PDFs to 50 pages. The browser renders PDF pages on a canvas. Complex fonts or interactive PDFs may display differently.

On loopback, `POST /api/review?mode=blank` or `mode=filled` accepts one multipart document with the X-FormSaathi header set to local. The browser sends a generic filename. Local uploads are buffered in memory and subject to rate and concurrency limits.

After building, `npm start` listens on `0.0.0.0` using `PORT` or the default `3000`. This enables browser-only document handling and disables the server's upload and adapter paths. For local-only use outside Render, set `HOST=127.0.0.1` or run `npm run dev`. Use HTTPS for hosting and follow the [deployment guide](DEPLOYMENT_GUIDE.md).

## Developer/Test Mode

Workflow settings alone do not establish a provider connection. No live Patram API was verified or invoked.

Open http://127.0.0.1:3000/?mode=developer to access Import Patram Analysis. Remove the query parameter to return to the normal interface. This switch is for UI separation only, not access control.

Patram API integration is unavailable. Uploads do not request Patram analysis. Paste an existing Patram Playground response into **Import Patram Analysis** on the landing page or below a document preview, then select **Import response**. This separate browser-only feature never sends the pasted response to the server or combines it with upload checks or sample data.

The importer recognizes explicit English Completed, Missing, Invalid and Uncertain labels in grouped JSON, field/status records, labelled lists and Markdown tables with Field and Status columns. It does not verify the source or infer statuses from prose. Check the original response for ambiguous or omitted content. The separate manual report includes the complete pasted text, which may be sensitive. Clear removes the paste and result from the interface.

## Optional offline extension

No endpoint, provider request schema, key or paid call is included. Leave PATRAM_ADAPTER empty for manual review and fictional demo. GET /api/status reports whether a module was loaded.

For an authorized offline Patram installation, set PATRAM_ADAPTER to the path of a trusted local ES module relative to the project root, for example ./patram.local.js, and restart. The following contract belongs to FormSaathi only.

- Default export an async function receiving an object with bytes (Buffer), mimeType and mode (blank or filled).
- Map documented local model results to a plain object with string keys name, birth, phone, email, confirm, address and pin. Dates use YYYY-MM-DD. Return only identified fields. Use an empty string for a known blank field and an empty object for unsupported documents. Unknown keys are discarded.
- The server calls the module only for validated uploads. Demo data bypasses the backend. An adapter error returns HTTP 502. Clear the setting and restart for manual review.
- The module runs with server privileges and receives document bytes. Review its implementation, prevent network access and avoid logging or storing documents. Never configure an external or billable service. The repository includes no live provider implementation. See app.test.js for the synthetic adapter test.

