const extensions = new Map([
  ["application/pdf", ["pdf"]],
  ["image/jpeg", ["jpg", "jpeg"]],
  ["image/png", ["png"]],
]);

export function acceptsUpload(name, type) {
  const allowed = extensions.get(type);
  // The browser strips the original filename before sending the multipart body.
  return Boolean(
    allowed &&
    (!name.includes(".") ||
      allowed.includes(name.split(".").pop().toLowerCase())),
  );
}
