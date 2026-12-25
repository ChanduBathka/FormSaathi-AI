# FormSaathi AI

## Submission summary

Applicants often have to interpret unfamiliar labels, check dates and gather supporting documents without assistance. FormSaathi AI lets students, families and other applicants review a form alongside its original, correct recognition errors and take a checklist away. Guidance is available in English, Hindi and Telugu. The original file stays unchanged.

The app runs on a local Node.js and Express server with a React and Vite interface. PDF.js reads text and renders pages. Tesseract.js reads printed English from scanned pages and images. Shared rules produce the guide, counts and downloadable checklist. Optional browser speech can use a browser provider. No live Patram connection is included. The separate importer accepts existing Playground responses.

## Two-minute walkthrough

Before presenting, use Node.js 24, run `npm ci`, `npm run build` and `npm start`, then open http://127.0.0.1:3000. Use only the [fictional scholarship form](../samples/scholarship.pdf).

1. **0–20 seconds** Select Filled form and upload the PDF. Explain that the file is checked locally. Turn to page two and point out the supporting documents.
2. **20–55 seconds** Follow the incorrect birth date from the checklist. Enter 29/02/2004, enter 9000000000 for the mobile number and choose Arts. Show how the totals change.
3. **55–80 seconds** Switch to Hindi and back. Show the microphone draft and privacy notice. Close the draft to demonstrate that no entry changes. Use typing if speech is unavailable.
4. **80–105 seconds** Show seven completed fields and one needing review. The form does not say whether annual family income is required. Show the separate optional city and two supporting documents. Download and compare the text checklist.
5. **105–120 seconds** Explain that the user still checks the original and submits separately. If asked about Patram, open /?mode=developer and show the manual importer. Only paste an existing genuine response with fictional data. Do not claim a live API call.

## Evidence and boundaries

[Landing page](home.png) · [Desktop review](review.png) · [Mobile view](mobile.png) · [Corrected checklist](checklist.png)

Run `npm test`, `npm run lint`, `npm run build` and `npm run test:browser`. The browser suite uses Microsoft Edge, generated images and PDFs, and simulated speech events. After building, run `node screenshots.js` to reproduce the screenshots with Edge.

Recognition is designed for printed English. Complex layouts and handwriting require manual checking. The app cannot authenticate signatures, establish identity, verify attachments or submit applications. Keep the server on loopback. A live Patram requirement would need separate verification before entry.
