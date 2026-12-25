import { validateRows } from "./validation.js";
export const keys = [
  "name",
  "birth",
  "phone",
  "email",
  "confirm",
  "address",
  "pin",
];

const exampleLabels = {
  name: "Full name",
  birth: "Date of birth (YYYY-MM-DD)",
  phone: "Mobile number (+91)",
  email: "Email",
  confirm: "Confirm email",
  address: "Residential address",
  pin: "PIN code",
};
export function sampleRows(values, fields = keys) {
  return validateRows(
    fields.map((key) => ({
      key,
      label: exampleLabels[key],
      value: values[key] ?? "",
      required: true,
      sample: true,
      indian: true,
    })),
  );
}
// Preserve the original error-map interface for callers using the sample schema.
export function check(values, fields = keys) {
  return Object.fromEntries(
    sampleRows(values, fields)
      .filter((r) => r.status !== "completed")
      .map((r) => [r.key, r.problem || r.status]),
  );
}
