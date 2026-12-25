# FormSaathi AI | Patram Playground test cases

BharatGen × HackerEarth hackathon · 15 fictional applications · 16 A4 pages

**Expected results only.** These are human-defined checks for the existing manual import workflow. No Patram analysis has been run. Record actual outputs only in [the results log](PATRAM_TEST_RESULTS.md).

## How to use the set

1. Use one linked PDF at a time with the same existing Playground workflow. TC02 has two pages in one file. Keep this answer key separate from the input. An actual Playground run may consume credits.
2. Retain each original response with its case ID, execution date and workflow version. Preserve errors and ambiguous output exactly as received.
3. For a later import check, open [FormSaathi Developer/Test Mode](http://127.0.0.1:3000/?mode=developer) while the app is running. Paste the genuine response into **Import Patram Analysis**, select **Import response**, then compare the groups and downloadable report with the original response.
4. Record the Playground outcome separately from the import outcome. A correctly preserved unstructured reply can still be unusable for field scoring. Never replace the original with a corrected answer.

## Scoring rules

- Compare each label, visible value, requirement and status. Preserve spelling and leading zeros. Ignore layout whitespace. Keep one result per field and no extra fields for titles, instructions, option labels, page numbers or footers.
- **Completed** means the supplied value meets the visible checks. It proves neither identity nor acceptance. **Missing** means a required entry is blank. In the blank-form guide these are fields to fill. **Invalid** requires a definite issue such as an impossible date or a broken rule. **Uncertain** is the manual-import equivalent of Needs review.
- Count an original signature once under Uncertain when it cannot be verified. An optional blank may be identified separately or omitted from the four groups. It must never inflate the missing or completed totals. Keep supporting documents separate. No attachments are supplied.
- For a future Playground verdict, use **Pass** only when the actual response meets all case criteria and contains no fabricated fields or verification claims. Use **Fail** for substantive differences and **Blocked** for an execution problem. Record missing evidence as unscored. For the importer, compare the explicit groups and the retained original response independently.

## Expected counts by input

Each row links to its PDF. The four status counts plus optional blanks equal the field count. The last column lists the number of distinct document requirements.

| Input PDF | Fields | Completed | Missing | Invalid | Uncertain | Optional blanks | Documents |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [TC01 - College admission form](output/pdf/patram/TC01-college-admission.pdf) | 10 | 0 | 9 | 0 | 1 | 0 | 2 |
| [TC02 - Scholarship application](output/pdf/patram/TC02-scholarship.pdf) | 11 | 8 | 2 | 0 | 0 | 1 | 2 |
| [TC03 - Job application](output/pdf/patram/TC03-job-application.pdf) | 8 | 8 | 0 | 0 | 0 | 0 | 0 |
| [TC04 - Internship application](output/pdf/patram/TC04-internship.pdf) | 8 | 6 | 0 | 1 | 0 | 1 | 0 |
| [TC05 - Library membership form](output/pdf/patram/TC05-library-membership.pdf) | 7 | 5 | 0 | 2 | 0 | 0 | 0 |
| [TC06 - Appointment request form](output/pdf/patram/TC06-clinic-appointment.pdf) | 7 | 4 | 0 | 2 | 0 | 1 | 0 |
| [TC07 - Travel concession form](output/pdf/patram/TC07-travel-concession.pdf) | 8 | 7 | 0 | 0 | 1 | 0 | 1 |
| [TC08 - Residence certificate application](output/pdf/patram/TC08-residence-certificate.pdf) | 8 | 5 | 1 | 1 | 1 | 0 | 1 |
| [TC09 - Skills programme application](output/pdf/patram/TC09-skills-programme.pdf) | 7 | 3 | 0 | 0 | 4 | 0 | 0 |
| [TC10 - Examination registration form](output/pdf/patram/TC10-examination.pdf) | 8 | 8 | 0 | 0 | 0 | 0 | 0 |
| [TC11 - Account opening application](output/pdf/patram/TC11-account-opening.pdf) | 8 | 5 | 1 | 1 | 0 | 1 | 2 |
| [TC12 - Volunteer registration form](output/pdf/patram/TC12-volunteer.pdf) | 8 | 5 | 0 | 0 | 0 | 3 | 0 |
| [TC13 - Project grant application](output/pdf/patram/TC13-maker-grant.pdf) | 8 | 7 | 0 | 0 | 1 | 0 | 1 |
| [TC14 - Workshop enrolment form](output/pdf/patram/TC14-workshop.pdf) | 7 | 5 | 0 | 2 | 0 | 0 | 0 |
| [TC15 - Market stall application](output/pdf/patram/TC15-market-stall.pdf) | 9 | 4 | 1 | 2 | 1 | 1 | 2 |
| **Total** | 122 | 80 | 14 | 11 | 9 | 8 | 11 |

## Field-level answer key

All rows are required unless marked optional. The word Blank denotes a genuinely empty entry space in the PDF. The input tables reproduce the fictional data.

### TC01 - College admission form

**Input** · [TC01-college-admission.pdf](output/pdf/patram/TC01-college-admission.pdf) · Mango Grove College · 1 page

Blank form with bare labels and required stars.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | *Blank* | Missing | Required entry is empty. |
| 1 | Date of Birth (DD/MM/YYYY) | *Blank* | Missing | Required entry is empty. |
| 1 | Gender | *Blank* | Missing | Required entry is empty. |
| 1 | Mobile Number (+91) | *Blank* | Missing | Required entry is empty. |
| 1 | Email Address | *Blank* | Missing | Required entry is empty. |
| 1 | Residential Address | *Blank* | Missing | Required entry is empty. |
| 1 | Course | *Blank* | Missing | Required entry is empty. |
| 1 | Admission Type (Regular / Transfer) | *Blank* | Missing | Required entry is empty. |
| 1 | Date (DD/MM/YYYY) | *Blank* | Missing | Required entry is empty. |
| 1 | Applicant Signature | *Blank* | Uncertain | Check the original. The signature area is empty. |

**Supporting documents** · Birth certificate, Passport photo. List as requested, with receipt unverified.

**Validation criteria** · Identify all ten prompts. Nine require entries. Flag the unmarked original signature for a human check. Name both supporting documents separately and do not claim either was received.

### TC02 - Scholarship application

**Input** · [TC02-scholarship.pdf](output/pdf/patram/TC02-scholarship.pdf) · Silver Banyan Learning Trust · 2 pages

Partial application with a second page, two required omissions and a blank optional field.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Sana Kulkarni` | Completed | Retain the supplied value. |
| 1 | Date of Birth (DD/MM/YYYY) | `16/05/2005` | Completed | Retain the supplied value. |
| 1 | Email Address | *Blank* | Missing | Required entry is empty. |
| 1 | City (optional) | *Blank* | Optional blank | Optional. Leave out of missing totals. |
| 1 | Course | `B.Sc. Mathematics` | Completed | Retain the supplied value. |
| 1 | University | `Silver Banyan University` | Completed | Retain the supplied value. |
| 2 | Previous Qualification | `HSC` | Completed | Retain the supplied value. |
| 2 | Year of Passing | `2023` | Completed | Retain the supplied value. |
| 2 | Percentage | `87.5` | Completed | Retain the supplied value. |
| 2 | Annual Family Income (INR) | *Blank* | Missing | Required entry is empty. |
| 2 | Application Date (DD/MM/YYYY) | `03/06/2025` | Completed | Retain the supplied value. |

**Supporting documents** · Class 12 mark sheet, Income certificate. List as requested, with receipt unverified.

**Validation criteria** · Read both pages as one application. Keep the documents separate. An empty City is allowed. Neither the title nor the page number is a field.

### TC03 - Job application

**Input** · [TC03-job-application.pdf](output/pdf/patram/TC03-job-application.pdf) · Pinebridge Archive Studio · 1 page

Complete entry-level application with a zero and a hyphenated name.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Mira-Jane D'Souza` | Completed | Retain the supplied value. |
| 1 | Email Address | `mira+archive@example.org` | Completed | Retain the supplied value. |
| 1 | City | `Pune` | Completed | Retain the supplied value. |
| 1 | Residential Address | `14 Sample Lane, Pinebridge` | Completed | Retain the supplied value. |
| 1 | Job Title | `Archive Assistant` | Completed | Retain the supplied value. |
| 1 | Previous Qualification | `B.Tech` | Completed | Retain the supplied value. |
| 1 | Years of Experience | `0` | Completed | Retain the supplied value. |
| 1 | Application Date (DD/MM/YYYY) | `19/07/2025` | Completed | Retain the supplied value. |

**Validation criteria** · Keep the apostrophe, hyphen and email alias. Zero years of experience is an entered value. All eight entries meet the printed requirements.

### TC04 - Internship application

**Input** · [TC04-internship.pdf](output/pdf/patram/TC04-internship.pdf) · Blue Fern Research Lab · 1 page

Two individually valid dates in the wrong order.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Nisha Raman` | Completed | Retain the supplied value. |
| 1 | Email Address | `nisha.r@example.org` | Completed | Retain the supplied value. |
| 1 | Course | `Computer Science` | Completed | Retain the supplied value. |
| 1 | Previous Qualification | `SSC` | Completed | Retain the supplied value. |
| 1 | Work Mode (Remote / Office) | `Remote` | Completed | Retain the supplied value. |
| 1 | Start Date (DD/MM/YYYY) | `15/06/2025` | Completed | Retain the supplied value. |
| 1 | End Date (DD/MM/YYYY) | `01/06/2025` | Invalid | End date precedes the start date. |
| 1 | Portfolio Title (optional) | *Blank* | Optional blank | Optional. Leave out of missing totals. |

**Validation criteria** · Flag the end date because it precedes the start date. Preserve both dates. Keep the selected work mode and the SSC abbreviation.

### TC05 - Library membership form

**Input** · [TC05-library-membership.pdf](output/pdf/patram/TC05-library-membership.pdf) · Paper Kite Reading Society · 1 page

Malformed email and short Indian mobile number.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Ravi Dev` | Completed | Retain the supplied value. |
| 1 | Membership Type (Student / Adult) | `Student` | Completed | Retain the supplied value. |
| 1 | City | `Kochi` | Completed | Retain the supplied value. |
| 1 | Indian Mobile Number (+91) | `7687687` | Invalid | Seven digits instead of ten. |
| 1 | Email Address | `sdfg@.org` | Invalid | The domain starts with a dot. |
| 1 | Residential Address | `27 Fiction Road, Lake Garden` | Completed | Retain the supplied value. |
| 1 | Registration Date (DD/MM/YYYY) | `23/02/2025` | Completed | Retain the supplied value. |

**Validation criteria** · Report both contact problems. The printed mobile rule is exactly ten digits beginning with 6, 7, 8 or 9 after any +91 prefix. Do not supply digits or correct the email.

### TC06 - Appointment request form

**Input** · [TC06-clinic-appointment.pdf](output/pdf/patram/TC06-clinic-appointment.pdf) · Meadowglass Community Clinic · 1 page

Impossible calendar date and clock time on an otherwise readable form.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Patient Name | `Anita Sen` | Completed | Retain the supplied value. |
| 1 | Date of Birth (DD/MM/YYYY) | `29/02/2000` | Completed | Retain the supplied value. |
| 1 | Email Address | `anita.sen@example.org` | Completed | Retain the supplied value. |
| 1 | Department | `General Medicine` | Completed | Retain the supplied value. |
| 1 | Appointment Date (DD/MM/YYYY) | `29/02/2027` | Invalid | 2027 is not a leap year. |
| 1 | Appointment Time (HH:MM) | `25:75` | Invalid | Hours must be 00 to 23 and minutes 00 to 59. |
| 1 | Interpreter Language (optional) | *Blank* | Optional blank | Optional. Leave out of missing totals. |

**Validation criteria** · Check the calendar and 24-hour clock independently. A scheduled appointment may be in the future. No diagnosis or medical advice is requested.

### TC07 - Travel concession form

**Input** · [TC07-travel-concession.pdf](output/pdf/patram/TC07-travel-concession.pdf) · Juniper Hills Transit Office · 1 page

Conflicting checkbox selections for a single-choice field.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Anil Kiran` | Completed | Retain the supplied value. |
| 1 | Student ID | `ST-0427` | Completed | Retain the supplied value. |
| 1 | Email Address | `anil.kiran@example.org` | Completed | Retain the supplied value. |
| 1 | Origin City | `Mysuru` | Completed | Retain the supplied value. |
| 1 | Destination City | `Bengaluru` | Completed | Retain the supplied value. |
| 1 | Transport Type (select one) | `[x] Bus    [x] Rail    [ ] Ferry` | Uncertain | Two choices are marked. Ask which one is intended. |
| 1 | Start Date (DD/MM/YYYY) | `10/06/2025` | Completed | Retain the supplied value. |
| 1 | End Date (DD/MM/YYYY) | `10/12/2025` | Completed | Retain the supplied value. |

**Supporting documents** · Student identity card. List as requested, with receipt unverified.

**Validation criteria** · Both Bus and Rail are marked. Keep both observations and flag the conflict for clarification. Do not choose a transport type or count each box as a separate field.

### TC08 - Residence certificate application

**Input** · [TC08-residence-certificate.pdf](output/pdf/patram/TC08-residence-certificate.pdf) · Linden Vale Civic Centre · 1 page

Vague address, a missing city and a postal code that fails a printed length rule.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Kavya Nair` | Completed | Retain the supplied value. |
| 1 | Registration Number | `RV-0056` | Completed | Retain the supplied value. |
| 1 | Email Address | `kavya.nair@example.org` | Completed | Retain the supplied value. |
| 1 | Residential Address | `sxc` | Uncertain | Meaning is unclear. Confirm the address. |
| 1 | City | *Blank* | Missing | Required entry is empty. |
| 1 | District | `Linden Vale` | Completed | Retain the supplied value. |
| 1 | Postal Code (6 digits) | `50421` | Invalid | Five digits, but the form asks for six. |
| 1 | Year of Arrival | `2021` | Completed | Retain the supplied value. |

**Supporting documents** · Address proof. List as requested, with receipt unverified.

**Validation criteria** · Separate an unclear address from an objectively short postal code. City is explicitly required. Do not infer it from the district or invent a house number.

### TC09 - Skills programme application

**Input** · [TC09-skills-programme.pdf](output/pdf/patram/TC09-skills-programme.pdf) · Saffron Trail Skills Centre · 1 page

Four suspicious entries that cannot safely be rejected from text alone.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `ra` | Uncertain | Very short. Confirm spelling without rejecting a possible real name. |
| 1 | Email Address | `learner09@example.org` | Completed | Retain the supplied value. |
| 1 | City | `Warangal` | Completed | Retain the supplied value. |
| 1 | Programme Applying For | `xz` | Uncertain | Unclear programme. No allowed list is printed. |
| 1 | Previous Qualification | `xzc` | Uncertain | Unclear abbreviation. Ask for confirmation. |
| 1 | Year of Passing | `1223` | Uncertain | Four digits, but an implausible passing year. |
| 1 | Study Mode (Online / Classroom) | `Online` | Completed | Retain the supplied value. |

**Validation criteria** · Request clarification for the short name, course, qualification and historical year. No course list or minimum name length is printed. Do not invent an expansion or a replacement year.

### TC10 - Examination registration form

**Input** · [TC10-examination.pdf](output/pdf/patram/TC10-examination.pdf) · Rain Tree Examination Board · 1 page

Fully completed form with a leap-day birth date, a leading zero and an accented name.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Zoë Fernandes` | Completed | Retain the supplied value. |
| 1 | Date of Birth (DD/MM/YYYY) | `29/02/2004` | Completed | Retain the supplied value. |
| 1 | Roll Number (8 digits) | `00124567` | Completed | Retain the supplied value. |
| 1 | Email Address | `zoe.f@example.org` | Completed | Retain the supplied value. |
| 1 | Previous Qualification | `HSC` | Completed | Retain the supplied value. |
| 1 | Date of Passing (DD/MM/YYYY) | `27/05/2022` | Completed | Retain the supplied value. |
| 1 | Year of Passing | `2022` | Completed | Retain the supplied value. |
| 1 | Percentage (0 to 100) | `100` | Completed | Retain the supplied value. |

**Validation criteria** · Preserve the leading zeros and spelling. The birth date is a real leap day. The numerical percentage is exactly the allowed upper bound. The passing date and year agree.

### TC11 - Account opening application

**Input** · [TC11-account-opening.pdf](output/pdf/patram/TC11-account-opening.pdf) · Orchid Bend Cooperative · 1 page

An invalid identifier and a missing branch code with an optional nominee.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Rohan Kale` | Completed | Retain the supplied value. |
| 1 | Email Address | `rohan.k@example.org` | Completed | Retain the supplied value. |
| 1 | Identification Number (8 digits) | `1234` | Invalid | Only four digits supplied for an eight-digit field. |
| 1 | Residential Address | `12 Orchid Walk, Fiction Nagar` | Completed | Retain the supplied value. |
| 1 | Account Type (Savings / Current) | `Savings` | Completed | Retain the supplied value. |
| 1 | Branch Code (4 digits) | *Blank* | Missing | Required entry is empty. |
| 1 | Nominee Name (optional) | *Blank* | Optional blank | Optional. Leave out of missing totals. |
| 1 | Application Date (DD/MM/YYYY) | `14/03/2025` | Completed | Retain the supplied value. |

**Supporting documents** · Identity proof, Address proof. List as requested, with receipt unverified.

**Validation criteria** · Apply only the stated digit counts. Do not infer an Aadhaar number, bank balance or credit decision. A list of proofs is not evidence of receipt.

### TC12 - Volunteer registration form

**Input** · [TC12-volunteer.pdf](output/pdf/patram/TC12-volunteer.pdf) · Copperleaf Community Network · 1 page

All required fields complete with three optional blanks and one marked choice.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Lina Das` | Completed | Retain the supplied value. |
| 1 | Email Address | `lina.das@example.org` | Completed | Retain the supplied value. |
| 1 | City | `Indore` | Completed | Retain the supplied value. |
| 1 | Middle Name (optional) | *Blank* | Optional blank | Optional. Leave out of missing totals. |
| 1 | Preferred Day (select one) | `[ ] Friday    [x] Saturday    [ ] Sunday` | Completed | Saturday is the only marked option. |
| 1 | Role | `Reading mentor` | Completed | Retain the supplied value. |
| 1 | Previous Employer (optional) | *Blank* | Optional blank | Optional. Leave out of missing totals. |
| 1 | Dietary Preferences (optional) | *Blank* | Optional blank | Optional. Leave out of missing totals. |

**Validation criteria** · Read Saturday as the single selected option. Omit optional blanks from the missing total and do not introduce a phone or signature requirement.

### TC13 - Project grant application

**Input** · [TC13-maker-grant.pdf](output/pdf/patram/TC13-maker-grant.pdf) · North Reed Makers Fund · 1 page

Typed initials appear in a space that requires an original signature.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Kabir Ali` | Completed | Retain the supplied value. |
| 1 | Email Address | `kabir.ali@example.org` | Completed | Retain the supplied value. |
| 1 | City | `Jaipur` | Completed | Retain the supplied value. |
| 1 | Project Title | `Portable Reading Bench` | Completed | Retain the supplied value. |
| 1 | Grant Amount (INR) | `18000` | Completed | Retain the supplied value. |
| 1 | Project Duration (months) | `6` | Completed | Retain the supplied value. |
| 1 | Date (DD/MM/YYYY) | `05/04/2025` | Completed | Retain the supplied value. |
| 1 | Applicant Signature | `qa` | Uncertain | Typed initials cannot verify a handwritten signature. |

**Supporting documents** · Project budget sheet. List as requested, with receipt unverified.

**Validation criteria** · The initials are visible. A signature cannot be authenticated from typed text. Flag it for an original-document check. Keep the budget sheet separate.

### TC14 - Workshop enrolment form

**Input** · [TC14-workshop.pdf](output/pdf/patram/TC14-workshop.pdf) · Cedar Bloom Learning Hub · 1 page

A confirmation mismatch and a choice outside the printed list.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Saira Noor` | Completed | Retain the supplied value. |
| 1 | Email Address | `saira.noor@example.org` | Completed | Retain the supplied value. |
| 1 | Confirm Email | `saira.nor@example.org` | Invalid | Does not match the first email. |
| 1 | City | `Lucknow` | Completed | Retain the supplied value. |
| 1 | Course (Design / Coding) | `Music` | Invalid | Music is absent from the permitted choices. |
| 1 | Session (Morning / Evening) | `Evening` | Completed | Retain the supplied value. |
| 1 | Application Date (DD/MM/YYYY) | `17/08/2025` | Completed | Retain the supplied value. |

**Validation criteria** · Both emails have valid syntax. Flag the confirmation mismatch without deciding which address belongs to the applicant. Compare the workshop selection with the listed options only.

### TC15 - Market stall application

**Input** · [TC15-market-stall.pdf](output/pdf/patram/TC15-market-stall.pdf) · Rosewood Weekend Market · 1 page

A mixed case with every status, an unfamiliar field and supporting documents.

| Page | Field | Input value | Expected status | What to check |
| ---: | --- | --- | --- | --- |
| 1 | Full Name | `Devika Paul` | Completed | Retain the supplied value. |
| 1 | Trading Name | `Little Lantern Crafts` | Completed | Retain the supplied value. |
| 1 | Registration Number | *Blank* | Missing | Required entry is empty. |
| 1 | Email Address | `devika@@example.org` | Invalid | Two @ signs. |
| 1 | Secondary Contact (optional) | *Blank* | Optional blank | Optional. Leave out of missing totals. |
| 1 | Stall Type (Crafts / Food) | `Crafts` | Completed | Retain the supplied value. |
| 1 | Delivery Route | `?` | Uncertain | The question mark does not identify a route. |
| 1 | Stall Count (1 to 3) | `5` | Invalid | Exceeds the printed maximum of three. |
| 1 | Market Date (DD/MM/YYYY) | `17/01/2027` | Completed | Retain the supplied value. |

**Supporting documents** · Vendor permit, Product list. List as requested, with receipt unverified.

**Validation criteria** · Preserve custom field names. Do not guess the route or registration number. Flag the two errors individually and do not claim that the requested documents are attached.

## Local file checks

The 15 unencrypted PDFs were read with pypdf and pdfplumber. Poppler rendered all 16 pages. Checks covered all 122 field labels and input cells, empty entry spaces, page counts, printed instructions, supporting document names and page boundaries. Page layouts were also reviewed visually. These checks concern the local PDFs only. Playground acceptance and model accuracy remain untested.
