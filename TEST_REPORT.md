# FormSaathi AI final QA report

**61 passed · 0 failed · 4 not tested** across the 65 requested cases. Status reflects the last run after fixes. The four live speech cases remain unverified.

## Environment and execution

React and Vite provide the interface. Express handles in-memory uploads. PDF.js and Tesseract.js run in the browser. Shared validation feeds the field guide, checklist and text export. The manual Patram importer is separate.

- `npm test` ran Node's test runner with 78 passed, 0 failed and 0 skipped. These are automated assertions grouped into tests, separate from the acceptance case count.
- `npm run lint` passed formatting and script syntax checks.
- **Production build passed** with `npm run build`.
- `npm run test:browser` passed using Playwright and headless Microsoft Edge on Windows against the production app on loopback. Browser HTTP requests outside loopback were blocked. Fixtures were fictional. No Patram or paid service calls were made.
- **Q** denotes `qa.test.js`. **B** denotes `smoke.js`. Browser voice tests replaced the speech interfaces with test doubles. A separate low-confidence scenario modified one OCR confidence score without changing recognized text.

## Acceptance results

| Test ID | Test case | PASS/FAIL/NOT TESTED | Evidence or reason |
|---|---|---|---|
| T01 | Valid PNG upload. | PASS | B read the generated PNG and found three fields. |
| T02 | Valid JPG/JPEG upload. | PASS | B recognized the JPEG produced by Sharp and checked the extracted name. |
| T03 | Valid PDF upload. | PASS | B previewed native, fillable and scan-only PDFs. |
| T04 | Multi-page PDF upload. | PASS | B checked two-page navigation and a mixed text and scan PDF. |
| T05 | Unsupported file extension rejected. | PASS | app.test.js rejected PNG bytes with .txt, .png.exe and .pdf names. B checked the client alert. |
| T06 | Oversized file rejected. | PASS | app.test.js sent 10 MiB plus one byte and received HTTP 413. |
| T07 | Corrupted PDF handled gracefully. | PASS | B replaced a file with a broken PDF and verified the alert and retained birth date. |
| T08 | Unreadable scan flagged for review. | PASS | B showed a no-text message on a white image. A separate injected low score exposed a review button. |
| T09 | Replacing an uploaded document resets or updates its fields correctly. | PASS | B replaced the mixed PDF with a permit and found only its two fields. |
| T10 | Different form types do not reuse hardcoded admission fields. | PASS | B checked travel and permit fields and no fields on a Java diagram. dynamic.test.js covers other labels. |
| T11 | Blank required field → Missing. | PASS | Q required name empty, one missing. |
| T12 | Valid full name → Completed. | PASS | Q Rahul Example. |
| T13 | Single-letter name → Needs review. | PASS | Q single R. |
| T14 | Valid date 20/12/2007 → Completed. | PASS | Q valid day-first birth date. |
| T15 | Impossible date 20/35/2007 → Invalid. | PASS | Q month 35. |
| T16 | Invalid leap date 29/02/2025 → Invalid. | PASS | Q non-leap February. |
| T17 | Valid email rahul@example.com → Completed. | PASS | Q fictional example.com address. |
| T18 | Invalid email rahul@.com → Invalid. | PASS | Q rejected empty domain label. |
| T19 | Blank email → Missing. | PASS | Q required blank email. |
| T20 | Valid Indian mobile 9876543210 → Completed. | PASS | Q domestic admission number. |
| T21 | Invalid mobile 7687687 → Invalid. | PASS | Q and B rejected seven digits while typing. |
| T22 | Invalid mobile 12345 → Invalid. | PASS | Q and B rejected five digits. |
| T23 | Mobile containing letters → Invalid. | PASS | Q rejected 987654321A. |
| T24 | Mobile with +91 country code → Completed when applicable. | PASS | Q accepted +91 with spaces. |
| T25 | Short or unclear address → Needs review. | PASS | Q reviewed sxc. |
| T26 | Clear address → Completed when applicable. | PASS | Q accepted 42 Example Street. |
| T27 | Suspicious course name → Needs review. | PASS | Q reviewed xz. |
| T28 | Valid qualification name → Completed when applicable. | PASS | Q accepted B.Tech. |
| T29 | Valid year of passing → Completed. | PASS | Q accepted 2024. |
| T30 | Implausible year 1223 → Invalid or Needs review. | PASS | Q reviewed 1223. |
| T31 | Future passing year → Needs review unless explicitly allowed. | PASS | Q tested next year. field-validation.test.js also checked an expected graduation year. |
| T32 | Typed text must not automatically verify a signature. | PASS | Q reviewed Signed. B checked explicit confirmation, report wording and reset on note edit. |
| T33 | Optional blank field must not count as Missing. | PASS | Q optional city remained outside the required group. |
| T34 | Form-specific rules must override generic assumptions. | PASS | Q tested a +65 label and printed course options. field-validation.test.js checked an eight-digit override. |
| T35 | Field status updates immediately after editing. | PASS | B typed mobile digits and checked the badge before focus moved. |
| T36 | Final checklist uses the same status as each field. | PASS | B compared mobile badges with their section after each edit. |
| T37 | Completed + Missing + Invalid + Needs review equals applicable field count. | PASS | Q asserted four applicable fields with one in each group. final-review.test.js checks transitions. |
| T38 | Fixing an invalid value updates all counts. | PASS | B corrected the invalid birth date and verified updated totals and export. |
| T39 | Supporting documents are listed separately from application fields. | PASS | Q checked the document group. B verified two attachments in the download. |
| T40 | Downloaded checklist matches visible results. | PASS | B compared visible entries and totals against downloaded UTF-8 text after edits. |
| T41 | No duplicate fields or checklist entries. | PASS | Q checked five unique linked entries. ocr.test.js checked merging a PDF control with extracted text. |
| T42 | Navigation between steps preserves user edits. | PASS | B retained course and phone through step, page and language changes. |
| T43 | Microphone button requests permission correctly. | NOT TESTED | No live permission prompt. B used a speech stub and checked Start microphone. |
| T44 | Speech-to-text inserts recognised text into the selected field. | NOT TESTED | No real microphone input. B injected a transcript, corrected it and applied it to sample and uploaded fields. |
| T45 | Denied microphone permission shows a helpful message. | NOT TESTED | No OS permission denial. B injected not-allowed and verified the helpful message. |
| T46 | Unsupported speech recognition falls back to typing. | PASS | B disabled recognition, typed and applied a draft, and checked cancel. |
| T47 | Speaker button reads the relevant instruction aloud. | NOT TESTED | No audible verification. B checked the instruction text and locale passed to a synthesis stub. |
| T48 | Language selection behaves correctly for supported languages. | PASS | B checked document language and en-IN, hi-IN and te-IN speech parameters. |
| T49 | Voice input never automatically submits the form. | PASS | B checked unchanged input until explicit confirmation and zero POST requests during sample dictation. |
| T50 | Keyboard navigation and visible focus indicators work. | PASS | B checked Tab focus with a visible computed outline, Escape, Space and checklist focus targets. |
| T51 | Manual Patram response import accepts valid input. | PASS | B grouped four synthetic response categories and downloaded the manual report. patram.test.js covers JSON. |
| T52 | Invalid or empty imported response is handled safely. | PASS | Q checked empty and malformed input. B checked disabled empty import and escaped raw text. |
| T53 | Local OCR is never misrepresented as Patram AI analysis. | PASS | B checked the visible Local form check label and local=1 on uploads. |
| T54 | The website does not claim live Patram integration without a working API. | PASS | B checked normal UI and unverified manual source. startup.test.js checked connected false. |
| T55 | Patram Playground workflow JSON remains separate from user-facing results. | PASS | Q rejected a synthetic workflow containing an example completed output. No live provider used. |
| T56 | Missing network/API availability does not crash the website. | PASS | B intercepted a 503 and checked the recovery message and no fabricated results. |
| T57 | No sensitive user data is unnecessarily logged or stored. | PASS | app.test.js verified no-store. B checked storage, cookies, console markers and loopback requests. Reviewed memory storage and server logs. |
| T58 | Refreshing or restarting behaves according to the documented data-handling policy. | PASS | B reloaded after editing and found the upload screen with no checklist. |
| T59 | Development server starts successfully. | PASS | startup.test.js launched Node in dev mode, retrieved the Vite entry and checked port collision handling. |
| T60 | Production build succeeds. | PASS | Vite completed npm run build successfully. B ran against that output. |
| T61 | No critical browser console errors. | PASS | B asserted no page exceptions or unexpected console errors. Expected resource errors for 422 and 503 were allowlisted. |
| T62 | Mobile layout works without horizontal overflow. | PASS | B checked scroll width at 320, 375, 768 and 1280 CSS pixels in three languages on home and review. |
| T63 | All buttons and navigation links perform their intended actions. | PASS | B exercised help, mode, picker, replace, pages, steps, all scholarship links, correction, confirmation, download, import, clear and reset. Speech controls used stubs. |
| T64 | README accurately describes implemented features and limitations. | PASS | Reviewed README against scripts, limits, speech, upload, validation and import behavior. Corrected the admission assumption and file checks. |
| T65 | No fake success messages, fabricated AI results or placeholder functionality presented as working. | PASS | B checked fictional sample labels, unsupported inputs, explicit local results and unverified imports. Reviewed result rendering. |

## Bugs fixed

- A PNG disguised with an unsupported extension returned HTTP 200. Shared filename and MIME checks now reject mismatches before processing. The server still parses the content and accepts the browser's anonymized extensionless upload name.
- The manual importer treated example output in a workflow definition as analysis. Recognized workflow containers now remain unclassified for manual review.
- The local processing badge was hidden at phone width. Restored it using the existing wrapped badge layout and reran mobile checks.

## Remaining issues and submission readiness

**Ready for a local hackathon demonstration with the disclosed limitations.** This run does not certify public hosting or competition eligibility. The app has no verified live Patram connection. A genuine API requirement would remain unmet. Browser microphone prompts, actual speech recognition, real denial behavior and audible output require a suitable device, user permission and language support. The browser may use its own online speech provider.

Checks cover the fixtures and browser above. They do not establish universal OCR accuracy, a full accessibility audit or secure erasure. Handwriting, complex layouts, unlabeled country formats and ambiguous fields can require manual correction. An unprefixed mobile on a recognized admission form defaults to Indian formatting unless another supported format is indicated. Downloaded reports stay on disk and manual exports contain the pasted response.
