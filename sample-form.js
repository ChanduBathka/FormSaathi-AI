import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { writeFile, mkdir } from "node:fs/promises";
const doc = await PDFDocument.create();
const bold = await doc.embedFont(StandardFonts.HelveticaBold);
const blue = rgb(0.12, 0.3, 0.78),
  navy = rgb(0.09, 0.15, 0.28),
  grey = rgb(0.31, 0.38, 0.49);
doc.setTitle("Fictional scholarship application | FormSaathi AI");
for (const [index, lines] of [
  [
    "Full Name *: Mira Example",
    "Date of Birth (DD/MM/YYYY) *: 31/02/2004",
    "Email *: mira@example.org",
    "Mobile Number (+91) *:",
    "City (optional):",
    "Annual Family Income:",
  ],
  [
    "Course (Science / Arts / Commerce) *:",
    "Year of Passing *: 2024",
    "Percentage: 86",
    "Supporting documents:",
    "1. Class 12 mark sheet",
    "2. Income certificate",
  ],
].entries()) {
  const page = doc.addPage([595, 842]);
  page.drawRectangle({ x: 0, y: 829, width: 595, height: 13, color: blue });
  page.drawText("FICTIONAL SAMPLE    /    STUDENT SUPPORT FUND", {
    x: 48,
    y: 770,
    color: blue,
    font: bold,
    size: 12,
  });
  page.drawText("Scholarship application", {
    x: 48,
    y: 710,
    color: navy,
    font: bold,
    size: 30,
  });
  page.drawText(index ? "Education and attachments" : "Applicant details", {
    x: 48,
    y: 661,
    color: blue,
    font: bold,
    size: 18,
  });
  page.drawText("Fields marked * are required.", {
    x: 48,
    y: 625,
    color: grey,
    size: 12,
  });
  lines.forEach((line, i) => {
    const y = 558 - i * 70;
    page.drawText(line, { x: 48, y, color: navy, size: 16 });
    page.drawLine({
      start: { x: 48, y: y - 18 },
      end: { x: 545, y: y - 18 },
      color: rgb(0.82, 0.86, 0.94),
      thickness: 1,
    });
  });
  page.drawText(
    "FormSaathi AI    /    Demonstration only                                         " +
      (index + 1) +
      " of 2",
    { x: 48, y: 49, color: grey, size: 12 },
  );
}
await mkdir("samples", { recursive: true });
await writeFile("samples/scholarship.pdf", await doc.save());
