import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// Printed examples only. Nothing in the application imports these fixtures.
export const forms = {
  admission: [
    [
      "College Admission Form",
      "Full Name",
      "Date of Birth (DD/MM/YYYY):",
      "Gender",
      "Mobile Number",
      "Email Address",
      "Address",
      "Course",
      "Admission Type",
      "Supporting Documents",
      "Birth certificate",
      "Passport photo",
      "Date:",
      "Signature",
    ],
  ],
  scholarship: [
    [
      "Scholarship application",
      "Full Name *: Mira Example",
      "Email Address *:",
      "Previous Qualification *: B.Tech",
      "Annual Family Income:",
      "City (optional):",
    ],
    [
      "Year of Passing *: 2024",
      "Percentage *: 87.5",
      "Supporting documents:",
      "1. Mark sheet",
      "2. Income certificate",
      "Applicant signature *: signed",
    ],
  ],
  job: [
    [
      "Job application",
      "Job title *: Archive Assistant",
      "Full Name *: Robin Example",
      "Years of Experience: 0",
      "Email *: robin@example.org",
      "Application Date *: 29/02/2024",
      "Current Employer: Example Studio",
      "Preferred location: Pune",
    ],
  ],
  internship: [
    [
      "Internship application",
      "Course *: Computer Science",
      "Start Date *: 15/01/2025",
      "End Date *: 01/01/2025",
      "Previous Qualification: SSC",
      "Work mode (Remote / Office): Remote",
      "Portfolio title (optional):",
    ],
  ],
  government: [
    [
      "Public services application",
      "Registration Number *: X",
      "Identification Number (8 digits) *: 1234",
      "Address *: abc",
      "Postal Code *: 000000",
      "Application Date *: 29/02/2025",
      "Email address *: sample@.org",
      "Mobile Number (+91) *: 7687687",
      "Full Name *:",
      "Supporting documents: Photo, Photo",
      "Signature *: typed",
    ],
  ],
  bank: [
    [
      "Bank account application",
      "Full Name *: Sana Example",
      "Account Type *: [ ] Current [x] Savings",
      "Identification Number: TEST-271",
      "Branch code (4 digits): 0241",
      "Postal Code: SW1A 1AA",
      "Email: bank@example.org",
      "Nominee (optional):",
    ],
  ],
  registration: [
    [
      "Community registration form",
      "Full Name * | City | Registration number",
      "Alex Example | Chennai | REG-42",
      "Quiet room (optional):",
      "Badge caption *: Morning",
      "Access zone: [x] East [ ] West",
      "Route description: Gate A to Lobby",
    ],
  ],
  healthcare: [
    [
      "Healthcare appointment form",
      "Patient Name *: Lee Example",
      "Appointment Date *: 20/12/2027",
      "Appointment Time (HH:MM) *: 14:30",
      "Department *: Cardiology",
      "Email: clinic@example.org",
      "Interpreter (optional):",
    ],
  ],
  notes: [
    [
      "Computer Science Study Notes",
      "Email protocols carry messages.",
      "Address resolution maps addresses.",
      "Date formatting uses calendars.",
      "Gender is a database attribute.",
      "Mobile networks use radio signals.",
    ],
  ],
};

export async function pdfBuffer(pages) {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  for (const lines of pages) {
    const page = pdf.addPage([595, 842]);
    lines.forEach((line, i) =>
      page.drawText(line, { x: 38, y: 785 - i * 49, size: i ? 15 : 19 }),
    );
  }
  return Buffer.from(await pdf.save());
}

export async function auditFiles() {
  const files = {};
  for (const [name, pages] of Object.entries(forms))
    files[name + ".pdf"] = await pdfBuffer(pages);
  // Generate a raster-only scan with a fixed, high-contrast type sample.
  const words = ["Full Name: Mira Example", "City: London", "Email: broken"];
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="420">' +
    '<rect width="1200" height="420" fill="white"/>' +
    words
      .map(
        (word, i) =>
          '<text x="50" y="' +
          (100 + i * 100) +
          '" font-family="Arial" font-size="48">' +
          word +
          "</text>",
      )
      .join("") +
    "</svg>";
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  files["scan.png"] = png;
  files["scan.jpg"] = await sharp(png).jpeg({ quality: 90 }).toBuffer();
  files["rotated.jpg"] = await sharp(png)
    .rotate(90)
    .resize({ height: 600 })
    .jpeg({ quality: 45 })
    .toBuffer();
  const scan = await PDFDocument.create({ updateMetadata: false });
  scan
    .addPage([600, 210])
    .drawImage(await scan.embedPng(png), { width: 600, height: 210 });
  files["scan.pdf"] = Buffer.from(await scan.save());
  const mixed = await PDFDocument.create({ updateMetadata: false });
  const sheet = mixed.addPage([600, 320]);
  sheet.drawImage(await mixed.embedPng(png), {
    y: 110,
    width: 600,
    height: 210,
  });
  sheet.drawText("Date of Birth: 29/02/2000", { x: 25, y: 86, size: 22 });
  sheet.drawText("Date: 01/01/2024", { x: 25, y: 36, size: 22 });
  files["mixed-page.pdf"] = Buffer.from(await mixed.save());
  return files;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await mkdir("samples/audit", { recursive: true });
  for (const [name, bytes] of Object.entries(await auditFiles()))
    await writeFile("samples/audit/" + name, bytes);
}
