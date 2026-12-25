# FormSaathi AI voice test report

## Results

The full Node suite passed **103 tests with 0 failures and 0 skipped**. This includes 25 tests in `voice.test.js`. The original production browser suite and the new voice browser suite both passed in headless Microsoft Edge. The V01–V40 identifiers below are requirements covered across those runs, not additional test counts.

| Command | Result | Scope |
|---|---|---|
| `npm test` | PASS | Shared field and checklist logic, speech text, privacy, validation, parsing, uploads and other regressions |
| `npm run lint` | PASS | Formatting and configured syntax checks |
| `npm run build` | PASS | Vite production build. Two nonblocking warnings about the Lucide React package's “use client” directives |
| `npm run test:browser` | PASS | `smoke.js` and `voice-smoke.js` against the production app on loopback |

The speech tests inspect utterance text and simulated browser events. They do not capture or play real audio. The fixtures are fictional. Browser HTTP requests outside loopback were blocked. No Patram or paid service calls were made.

## Voice coverage

| Cases | Automated evidence | Result |
|---|---|---|
| V01–V04 | Names, edits with the same status, required blanks and short names | PASS |
| V05–V07 | Localized date, format order, impossible dates and leap years | PASS |
| V08–V14 | Email, Indian mobile and address statuses with default privacy | PASS |
| V15–V18 | Qualification, unusual year, signature guidance and optional blanks | PASS |
| V19–V20 | Dynamic fields, printed choices and supporting documents with explicit requirements | PASS |
| V21–V23 | Revalidation on click, cancellation on edits, linked email checks, current badges and checklist groups | PASS |
| V24–V25 | Simulated transcription goes to an editable draft. Only explicit confirmation changes the selected field | PASS |
| V26–V30 | Simulated denial, unsupported recognition, typing, stop, late callbacks, page exit, unavailable hardware, network and recognition errors, and no automatic submission | PASS |
| V31–V33 | Stop, exclusive playback, unavailable voice and unsupported recognition language | PASS |
| V34–V36 | Hindi and Telugu instructions, locale settings, keyboard controls and narrow layout | PASS |
| V37–V38 | One-time sensitive value playback, credential suppression and no secret reveal controls | PASS |
| V39–V40 | Step navigation, replacement with a different generated PDF, readback and confirmed dictation on its new field | PASS |

## Manual browser verification remaining

| Check | Status | Device procedure using fictional entries |
|---|---|---|
| Microphone permissions and hardware | NOT TESTED | In a supported browser, allow and deny the real microphone prompt separately. Check the missing-device response and typing fallback. |
| Real speech recognition | NOT TESTED | Dictate into two fields in each available language. Compare transcripts with what was said. Check that closing the draft, stopping or switching away releases the physical microphone. |
| Voice availability, pronunciation and playback | NOT TESTED | Listen using installed English, Hindi and Telugu voices where available. Check date pronunciation, local phrasing, interruption, volume and one-time private playback in a private setting. |
| Real mobile and assistive devices | NOT TESTED | Check touch interaction, physical screen reader announcements and modal focus on the target devices. Automated tests used desktop Edge with simulated viewport sizes. |

Recognition and synthesis can have different language support. Unrecognized source labels retain the document wording. Privacy classification depends on correctly read labels and recognizable patterns. Keep credentials out of the app. A browser may use an online speech provider. The manual Patram import is independent of these browser controls.
