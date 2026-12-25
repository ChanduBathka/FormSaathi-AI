# FormSaathi AI bug fixes

## Field detection and editing

| Symptom | Cause and correction | Regression evidence |
| --- | --- | --- |
| Only two dates appeared when other labels had no punctuation | Older parsing depended on a delimiter. The existing layout pass already handles bare prompts, aligned columns and values on subsequent lines. The audit reproduced all ten fields from that layout and added coverage for the same failure through a different PDF path. | `layout.test.js`, `smoke.js` and `audit-browser.js` check the admission layout, including two separate attachments. |
| A PDF with a scan and selectable dates on the same page returned two fields out of five | Finding any native field bypassed recognition of that page's image. `client/recognize.js` now reads both layers. `mergePageLayers` in `client/ocrFields.js` pairs occurrences, retains native spelling and keeps uncertainty for image-only entries. | The new `mixed-page.pdf` test failed with only two dates before the fix. It checks all five labels, values, counts and downloaded entries. `audit.test.js` covers repeated labels, low confidence and absent layers. |
| Overprinted text created an extra field and changed the name value | PDF text runs at identical coordinates were concatenated. `client/recognize.js` ignores exact duplicate runs on the same page. | `audit-browser.js` draws two identical runs at one position and a third at a different position. Two unchanged entries must remain. |
| Study notes produced spurious fields. An availability prompt became a name. | Prefix words in sentences could establish form context. `client/ocrFields.js` looks for printed prompts, distinguishes explicitly titled notes with definitions and recognizes the adjacent availability label. | `audit.test.js` checks prose with and without a heading, definitions, real forms and stacked prompts. `audit-browser.js` checks that the notes PDF has no checklist. |
| Editing an unfamiliar field could remove it or change its required flag | Rules for diagram arrows, instructions and asterisks examined user-entered values. `client/ocrFields.js` separates corrections from printed markers and allows labels such as Entry note. `client/OcrReview.jsx` reads edits relative to the label. | `audit.test.js` and `audit-browser.js` exercise arrows, a literal star, requirement-like text, navigation and repeated edits. |
| A time label disappeared or the displayed input included part of its format | The colon inside `(HH:MM)` was treated as the field separator. The parser now keeps parenthesized hints together. The guide uses the parsed value. | The healthcare PDF checks the original time, an invalid edit and a midnight correction in the guide and download. |

## Validation and accessibility

| Symptom | Cause and correction | Regression evidence |
| --- | --- | --- |
| Placeholders and implausible entries appeared completed | Generic text and identifier checks accepted strings such as `asdf`, `X` and zero-filled codes. `client/validation.js` requests review for suspicious text, codes, ages and very old birth dates. A time with an explicit `(HH:MM)` hint gets a clock range check. | `audit.test.js` checks 21 field types or printed formats through the parser, guide, totals and export. Calendar, name, mobile, study and consistency checks also run in the existing suites. |
| Required omissions lacked guidance in the export. The sample inputs lacked programmatic links to help and status. | `client/checklist.js` now includes a missing-field hint for filled reviews. `client/lang.js` supplies instructions in all three interface languages. `client/fieldReview.js` retains field-specific guidance. `client/main.jsx` associates sample inputs, required state, live status and help. | `audit.test.js` checks localized text, optional blanks and blank-mode wording. `smoke.js` checks the sample labels and descriptions. Browser downloads are compared with the visible report. |

## Test infrastructure

- `audit-fixtures.js` generates the 14 synthetic files under [samples/audit](samples/audit/). The application does not import those examples.
- `audit.test.js` adds parser, validation, checklist and local HTTP tests. `audit-browser.js` adds production browser tests. An initial privacy assertion matched the fixed email-format example. It now excludes that exact instruction and still checks for fixture values in the export.
- `package.json` exposes fixture generation and runs the new browser cases after the existing smoke and voice checks. [README.md](README.md) documents the commands and hybrid PDF handling.
- [Final results](FINAL_TEST_REPORT.md) and [remaining work](REMAINING_TASKS.md) document the scope of verification. The design, routes, speech controls and manual Patram importer are retained.
