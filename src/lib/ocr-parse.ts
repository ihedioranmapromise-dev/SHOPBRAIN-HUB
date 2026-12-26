/** Parse OCR / pasted stock list text into product line suggestions */
export type OcrLine = {
  name: string;
  quantity: number;
  unit: string;
  cost_price: number;
  unit_price: number;
};

export function parseStockListText(text: string): OcrLine[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  const out: OcrLine[] = [];

  for (const line of lines) {
    // Skip headers
    if (/^(name|item|product|s\/n|sn|#)/i.test(line) && line.length < 40) continue;

    // Patterns: Name 10 500 800 | Name - 10pcs @500/800 | Name, 10, 500, 800
    const nums = line.match(/(\d+(?:[.,]\d+)?)/g)?.map((n) =>
      Number(n.replace(/,/g, ""))
    );
    if (!nums || nums.length === 0) {
      // name only
      const nameOnly = line.replace(/[^\w\s&./'-]/gi, " ").trim();
      if (nameOnly.length >= 2) {
        out.push({
          name: nameOnly.slice(0, 120),
          quantity: 0,
          unit: "pcs",
          cost_price: 0,
          unit_price: 0,
        });
      }
      continue;
    }

    let name = line
      .replace(/(\d+(?:[.,]\d+)?)/g, " ")
      .replace(/[|@×x]/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    name = name.replace(/^(pcs|yards?|yrds?|bags?|sets?)\s*/i, "").trim();
    if (name.length < 2) name = line.slice(0, 40);

    const quantity = nums[0] ?? 0;
    const cost_price = nums.length >= 3 ? nums[1] : nums.length === 2 ? 0 : 0;
    const unit_price =
      nums.length >= 3 ? nums[2] : nums.length === 2 ? nums[1] : 0;

    let unit = "pcs";
    if (/yard|yrd/i.test(line)) unit = "yards";
    else if (/bag/i.test(line)) unit = "bags";
    else if (/set/i.test(line)) unit = "sets";

    out.push({
      name: name.slice(0, 120),
      quantity: Number.isFinite(quantity) ? quantity : 0,
      unit,
      cost_price: Number.isFinite(cost_price) ? cost_price : 0,
      unit_price: Number.isFinite(unit_price) ? unit_price : 0,
    });
  }

  return out.slice(0, 80);
}
