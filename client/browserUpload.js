// Only the local app may send bytes to its own loopback Express process.
// This also covers a hosted build previewed over a local port forward.
export async function useBrowserChecks() {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname))
    return true;
  const response = await fetch("/api/status", {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("Status unavailable");
  return (await response.json()).browserOnly === true;
}

const maxPixels = 24000000;

// Read only the dimensions before asking the browser to allocate a bitmap.
// The decoder must still accept the file and agree with the pixel limit.
function validImageHeader(data, type) {
  if (type === "image/png") {
    if (
      data.getUint32(0) !== 0x89504e47 ||
      data.getUint32(4) !== 0x0d0a1a0a ||
      data.getUint32(16) * data.getUint32(20) > maxPixels
    )
      return false;
    for (let p = 8; p + 8 <= data.byteLength; p += 12 + data.getUint32(p)) {
      const chunk = data.getUint32(p + 4);
      if (chunk === 0x6163544c) return false; // acTL, animated PNG
      if (chunk === 0x49444154) return true; // IDAT, first image data
    }
    return false;
  }
  if (type !== "image/jpeg" || data.getUint16(0) !== 0xffd8) return false;
  // JPEG metadata segments can precede the start-of-frame marker.
  let p = 2;
  while (p < data.byteLength && data.getUint8(p) === 0xff) {
    while (data.getUint8(p) === 0xff) p++;
    const marker = data.getUint8(p++);
    if (marker === 0xda || marker === 0xd9) break;
    const length = data.getUint16(p);
    if (length < 2 || p + length > data.byteLength) return false;
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      ![0xc4, 0xc8, 0xcc].includes(marker)
    )
      return (
        length >= 8 &&
        data.getUint16(p + 3) * data.getUint16(p + 5) <= maxPixels
      );
    p += length;
  }
  return false;
}

export async function inspectInBrowser(file) {
  if (file.type === "application/pdf") {
    const { inspectPdf } = await import("./pdfFields.js");
    try {
      return await inspectPdf(
        new Uint8Array(await file.arrayBuffer()),
        "filled",
      );
    } catch {
      return false;
    }
  }

  try {
    if (!validImageHeader(new DataView(await file.arrayBuffer()), file.type))
      return false;
    const image = await createImageBitmap(file);
    const pixels = image.width * image.height;
    image.close();
    return pixels > 0 && pixels <= maxPixels ? {} : false;
  } catch {
    return false;
  }
}
