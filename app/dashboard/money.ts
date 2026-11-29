// "500k", "1tr2", "1.5 triệu", "500" (= 500k), "1.000.000" -> số đồng
export function parseMoneyToVND(raw: string): number {
  if (!raw) return 0;
  const s = raw.toLowerCase().trim();
  if (!s) return 0;
  // Quà không phải tiền mặt ("1 chỉ vàng", "100 USD") — không cộng vào tổng tiền
  if (/vàng|chỉ|cây|lượng|usd|\$|đô/.test(s)) return 0;

  const trMatch = s.match(/^(\d+)(?:[.,](\d+))?\s*(?:tr|trieu|triệu|củ|cu)(\d*)$/);
  if (trMatch) {
    const main = parseInt(trMatch[1], 10);
    const dec = trMatch[2] || trMatch[3] || "";
    const decVal = dec ? parseInt(dec, 10) / Math.pow(10, dec.length) : 0;
    return Math.round((main + decVal) * 1_000_000);
  }

  const kMatch = s.match(/^(\d+)(?:[.,](\d+))?\s*(?:k|nghin|nghìn|ngàn|n)$/);
  if (kMatch) {
    const main = parseInt(kMatch[1], 10);
    const dec = kMatch[2] || "";
    const decVal = dec ? parseInt(dec, 10) / Math.pow(10, dec.length) : 0;
    return Math.round((main + decVal) * 1_000);
  }

  const digitsOnly = s.replace(/[^\d]/g, "");
  if (!digitsOnly) return 0;
  const num = parseInt(digitsOnly, 10);
  if (isNaN(num)) return 0;

  if (num > 0 && num < 50_000) {
    return num * 1_000;
  }
  return num;
}

export function formatVND(amount: number): string {
  if (!amount || amount <= 0) return "0 đ";
  return amount.toLocaleString("vi-VN") + " đ";
}

// 500000 -> "500k", 1500000 -> "1,5tr"
export function formatShortVND(amount: number): string {
  if (amount >= 1_000_000) {
    const tr = amount / 1_000_000;
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1).replace(".", ",")}tr`;
  }
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}k`;
  return `${amount}đ`;
}
