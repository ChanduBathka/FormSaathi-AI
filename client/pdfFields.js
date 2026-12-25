import { PDFDocument, PDFTextField } from "pdf-lib";

const labels = new Map([
  ["fullname", "name"],
  ["applicantname", "name"],
  ["name", "name"],
  ["dateofbirth", "birth"],
  ["dob", "birth"],
  ["mobile", "phone"],
  ["mobilenumber", "phone"],
  ["phone", "phone"],
  ["phonenumber", "phone"],
  ["email", "email"],
  ["emailaddress", "email"],
  ["confirmemail", "confirm"],
  ["address", "address"],
  ["residentialaddress", "address"],
  ["pincode", "pin"],
  ["postalcode", "pin"],
]);

// The local server and hosted browser apply the same PDF limits and rules.
export async function inspectPdf(bytes, mode, validateOnly = false) {
  const text = new TextDecoder("latin1");
  if (
    text.decode(bytes.subarray(0, 5)) !== "%PDF-" ||
    !text.decode(bytes.subarray(-1024)).includes("%%EOF")
  )
    return false;
  const pdf = await PDFDocument.load(bytes, { throwOnInvalidObject: true });
  if (!pdf.getPageCount() || pdf.getPageCount() > 50) return false;
  if (validateOnly) return {};
  const fields = {};
  for (const field of pdf.getForm().getFields()) {
    if (!(field instanceof PDFTextField) || field.isPassword()) continue;
    const label = field
      .getName()
      .split(".")
      .pop()
      .toLowerCase()
      .replace(/[ _-]/g, "");
    const key = labels.get(label);
    if (key && !Object.hasOwn(fields, key)) {
      fields[key] =
        mode === "filled" ? (field.getText() ?? "").slice(0, 500) : "";
    }
  }
  return fields;
}
