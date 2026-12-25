import { buildChecklist } from "./checklist.js";

const tips = {
  name: "nameTip",
  birth: "date",
  phone: "mobile",
  email: "mail",
  confirm: "match",
  address: "addressTip",
  pin: "postal",
};

function fieldHelp(row, t) {
  if (row.signatureConfirmed && !row.problem) return t.signedNote;
  if (row.problem && row.problem !== "unspecified") return t[row.problem];
  if (row.key.includes("signature") && !row.key.includes("date"))
    return t.signatureReview;
  if (row.status === "uncertain") return t.low;
  if (row.status === "invalid" && /digits?/i.test(row.label))
    return t.digitsHelp;
  const key = row.key || row.label.toLowerCase();
  if (/phone|mobile|contact/.test(key)) return t.phoneHelp;
  if (/email|e-mail/.test(key)) return t.mail;
  if (key === "confirm") return t.match;
  if (/birth/.test(key)) return t.birthHelp;
  if (/date/.test(key)) return t.dateHelp;
  if (/\btime\b/.test(key) && /\(hh:mm\)/i.test(row.label)) return t.timeHelp;
  if (/year\b/.test(key) && key !== "academic year") return t.yearHelp;
  if (/education|qualification|degree|marks/.test(key)) return t.educationHelp;
  if (/income|salary/.test(key)) return t.incomeHelp;
  if (/position|job title/.test(key)) return t.jobHelp;
  if (/percentage/.test(key)) return t.percentHelp;
  if (/course|program/.test(key)) return t.courseHelp;
  if (/school|college|university/.test(key)) return t.schoolHelp;
  if (/name/.test(key)) return t.nameHelp;
  if (/address/.test(key)) return t.addressTip;
  if (key === "pin") return t.pinHelp;
  return t.choiceHelp;
}

// Both the field guide and speech use the status displayed by the checklist.
// Raw entries stay outside the exported model.
export function fieldReview(rows, documents, t, mode, documentSection) {
  const model = buildChecklist(rows, documents, t, mode, documentSection);
  const fields = rows.map((row, i) => {
    const item = model.items[i];
    const help = row.sample
      ? (row.problem && item.hint) || t[tips[row.key]]
      : fieldHelp(row, t);
    return { row, item, help };
  });
  return { model, fields };
}
