export const download = (name, text, type = "text/csv") => {
  const isCsv = type.startsWith("text/csv");
  const a = document.createElement("a");
  // CSV files get a BOM so Excel shows Urdu correctly
  a.href = URL.createObjectURL(new Blob([isCsv ? "\uFEFF" + text : text], { type: `${type};charset=utf-8` }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

export const toCsv = (rows) =>
  rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
