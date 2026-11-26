// Noto Naskh Arabic (Urdu) + Noto Sans (Latin), SIL Open Font License. Embedded in every PDF that needs them.
const toBytes = (b64) => {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
let cache;
// ~140 KB of font data: loaded only when a PDF is made, so it is not part of the main bundle
export const loadFontBytes = async () => {
  if (!cache) {
    const f = await import("../../assets/fonts/fontData");
    cache = {
      ar: toBytes(f.naskh400),
      arB: toBytes(f.naskh700),
      lat: toBytes(f.sans400),
      latB: toBytes(f.sans700),
    };
  }
  return cache;
};
