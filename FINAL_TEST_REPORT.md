# FormSaathi AI final test report

25 December 2026 · Local Windows run · Node.js 24.15.0 · npm 11.12.1 · Headless Microsoft Edge via Playwright

**Ready for a local demonstration of document review and manual import.** The final run passed 161 individually reported tests and two standalone browser suites. Live Patram analysis remains pending.

## Final run

| Automated checks | Executed | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Node unit, integration, startup and regression tests | 142 | 142 | 0 | 0 |
| Production browser cases in `audit-browser.js` | 19 | 19 | 0 | 0 |
| End-to-end workflow in `smoke.js` | 1 | 1 | 0 | 0 |
| Mocked voice workflow in `voice-smoke.js` | 1 | 1 | 0 | 0 |
| **Total including each standalone suite once** | **163** | **163** | **0** | **0** |

Both Node test runner summaries reported zero cancellations and zero pending tests. Each standalone script counts as one complete workflow. Individual assertions, development reruns, build checks and manual-only tasks are excluded from the total.

| Command | Verified result |
| --- | --- |
| `npm run fixtures` | Generated 14 synthetic test files in [samples/audit](samples/audit/). |
| `npm test` | Passed 142 cases, including 31 new cases in `audit.test.js`. |
| `npm run lint` | Prettier checks and the configured Node syntax checks passed. |
| `npm run build` | Vite built the production application. Two non-blocking warnings concern the `use client` directive in Lucide's Icon and context modules. |
| `npm run test:browser` | Both standalone scripts exited successfully and all 19 additional cases passed against the production build. |

The browser tests used temporary loopback servers. The existing [local server](http://127.0.0.1:3000) also returned HTTP 200 from its status route with `connected: false`. No deployment, submission, paid API call or Patram credit use occurred.

## Document results

These are the initial visible counts checked in the production browser. The four status columns sum to applicable fields. Optional blanks and supporting documents are separate. The tests compared the downloaded entries, headings, counts and totals with the displayed checklist.

| Synthetic PDF | Completed | Missing | Invalid | Needs review | Optional blanks | Documents |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Blank college admission | 0 | 0 | 0 | 10 | 0 | 2 |
| Partial scholarship, two pages | 4 | 1 | 0 | 2 | 1 | 2 |
| Completed job application | 7 | 0 | 0 | 0 | 0 | 0 |
| Internship with reversed dates | 4 | 0 | 1 | 0 | 1 | 0 |
| Government-style application | 0 | 1 | 4 | 4 | 0 | 1 |
| Bank account with checkboxes | 6 | 0 | 0 | 0 | 1 | 0 |
| Registration with a table and unfamiliar labels | 6 | 0 | 0 | 0 | 1 | 0 |
| Healthcare appointment | 5 | 0 | 0 | 0 | 1 | 0 |
| Scanned PDF | 2 | 0 | 1 | 0 | 0 | 0 |
| Scanned fields and selectable dates on a single page | 4 | 0 | 1 | 0 | 0 | 0 |

The blank admission fixture has no printed required marks. Its ten prompts were retained without inventing requirements. An unmarked blank requires review. Required blanks in blank mode show **To fill**. Missing required entries in a partial form have guidance. Typing a name does not verify a signature. User confirmation is labelled as such.

## Coverage by feature

| Area | Evidence and scope |
| --- | --- |
| Upload and recovery | Valid PDF, JPG and PNG files, previews, page changes, loading and disabled controls, zero-byte inputs, empty page, corrupt and spoofed data, unsupported formats, size and page limits, failed and successful replacement, start over and simulated processing or server failure. |
| OCR and detection | Local Tesseract read real generated PNG, JPG and raster PDF text. The admission PNG produced ten fields and two attachments. The hybrid PDF originally returned two dates. All five fields now appear once. Separate tests exercise overprinting, printed options, checkboxes, reordered columns, ambiguous cells, repeated labels and a forced low-confidence worker result. Study notes produced no checklist. A degraded sideways scan produced recovery guidance with no completed guesses. |
| Validation | Required, optional and unspecified entries, Unicode and short names, addresses, gender, course and qualification, passing years, age, percentages, income, email and confirmation, Indian mobiles, international context, dates and leap years, printed time formats, identifiers, postal codes, signature confirmation, unknown labels and conflicting instructions. The Indian sample mobile checks include blank, `7687687`, `12345` and `9876543210`. |
| Guide and checklist | Field values, live edits, corrections, status changes, grouped totals, one link per field, supporting documents, signature guidance, blank-mode wording, step and page navigation, file replacement and downloaded text after edits. The two-page scholarship test cleared its single missing field. The appointment test changed a valid time to an invalid time and back. |
| Voice | Mock browser APIs exercised dictation, correction before acceptance, cancellation, microphone errors, permission denial, absent APIs, language errors, typing fallback, latest values and validation guidance, stop, playback exclusivity, keyboard operation and sensitive-value controls. Simulated English, Hindi and Telugu speech paths and missing-language fallbacks passed. |
| Interface and accessibility | Edge viewport widths of 320, 375, 768 and 1280 CSS pixels in English, Hindi and Telugu, horizontal overflow checks, visible keyboard focus, dialog dismissal, navigation, checklist link targets, control labels and programmatic connections to status and help. |
| Security and privacy | Local HTTP tests covered cross-site rejection, duplicate uploads, password controls, no-store responses, safe errors, private server paths and bypass of the optional adapter. Browser checks exercised inert markup, monitored console output and page errors, blocked non-loopback web requests and checked local storage, session storage and cookies in the audit flows. Code inspection found in-memory multipart handling and local OCR assets. No provider secret was configured. |
| Manual import | Developer mode remains separate. Synthetic responses covered grouped JSON, field records, lists, tables, ambiguous content, original-text fallback, labelled downloads and clearing the paste. No provider-origin verification was attempted. |

## Manual-only and external checks

No physical-device or live-provider tests were executed. Actual microphone permissions, recognition accuracy, speaker output and installed language support depend on the device and browser. A missing voice or unavailable recognition service can affect any of the three languages. Real mobile interaction, screen-reader usability and visual readability need human assessment. Automated layout and focus checks cover only the conditions above.

**Patram status is pending.** Normal uploads use `local=1` and local processing. The importer accepts a pasted response. The server has an optional adapter interface, with no verified provider implementation installed. Live verification requires authorized access with official request, authentication and response documentation, or a licensed local installation with a trusted adapter. No endpoint or credential was invented.

## Limitations

- OCR targets printed English. Handwriting, rotation, faint scans, complex tables, conflicting layers and unusual layouts can still need correction. The rotated case demonstrated recovery guidance. Users may need to rotate the image before upload.
- Format checks cannot establish identity, signature authenticity, attachment presence or eligibility. Confidence and field matching are heuristic. Check the original before submitting.
- Reviews stay in memory. Refreshing, starting over or replacing a file clears edits. Downloads remain on the user's device. The separate import report includes the original pasted text. Browser voice services may process speech remotely when enabled by the user.
- This audit covers the local build and synthetic documents. It does not establish public deployment security or compatibility across every device.

See the [bug fixes and regression evidence](BUG_FIX_SUMMARY.md) and [remaining tasks](REMAINING_TASKS.md).
