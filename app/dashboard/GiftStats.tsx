"use client";

import { useMemo } from "react";
import type { GuestItem } from "../lib/db";
import { formatShortVND, formatVND, parseMoneyToVND } from "./money";

type Row = { label: string; count: number; sum: number };

const AMOUNT_BUCKETS: { label: string; max: number }[] = [
  { label: "Dưới 300k", max: 300_000 },
  { label: "300k – dưới 500k", max: 500_000 },
  { label: "500k – dưới 1tr", max: 1_000_000 },
  { label: "1tr – dưới 2tr", max: 2_000_000 },
  { label: "Từ 2tr trở lên", max: Infinity },
];

export const GIFT_METHODS = [
  { value: "Tiền mặt", icon: "💵", short: "TM" },
  { value: "Chuyển khoản", icon: "🏦", short: "CK" },
];

/** Hai nút nhỏ dưới ô số tiền: bấm để ghi hình thức, bấm lại để bỏ. */
export function GiftMethodPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="gm-picker" role="group" aria-label="Hình thức gửi phong bì">
      {GIFT_METHODS.map((m) => {
        const active = value === m.value;
        return (
          <button
            key={m.value}
            type="button"
            aria-pressed={active}
            className={`gm-chip${active ? " active" : ""}${m.short === "CK" ? " bank" : ""}`}
            onClick={() => onChange(active ? "" : m.value)}
          >
            {m.icon} {m.value}
          </button>
        );
      })}
    </div>
  );
}

const hasGift = (g: GuestItem) => Boolean(g.giftAmount && g.giftAmount.trim() !== "");
const needsReturn = (g: GuestItem) => hasGift(g) && (g.returnGift || "Chưa đi lại") === "Chưa đi lại";

function groupBy(list: GuestItem[], key: (g: GuestItem) => string, order: string[] = []): Row[] {
  const map = new Map<string, Row>();
  for (const label of order) map.set(label, { label, count: 0, sum: 0 });
  for (const g of list) {
    const label = key(g) || "Khác";
    const row = map.get(label) ?? { label, count: 0, sum: 0 };
    row.count++;
    row.sum += parseMoneyToVND(g.giftAmount);
    map.set(label, row);
  }
  return [...map.values()].filter((r) => r.count > 0);
}

export function computeGiftStats(guests: GuestItem[], categories: string[], statuses: string[]) {
  const gifted = guests.filter(hasGift);
  const amounts = gifted.map((g) => parseMoneyToVND(g.giftAmount));
  const money = amounts.filter((a) => a > 0);
  const total = money.reduce((a, b) => a + b, 0);

  let top: GuestItem | null = null;
  let topAmount = 0;
  gifted.forEach((g, i) => {
    if (amounts[i] > topAmount) {
      topAmount = amounts[i];
      top = g;
    }
  });

  const freq = new Map<number, number>();
  for (const a of money) freq.set(a, (freq.get(a) ?? 0) + 1);
  let mode = 0;
  let modeCount = 0;
  for (const [a, c] of freq) if (c > modeCount || (c === modeCount && a > mode)) [mode, modeCount] = [a, c];

  const buckets: Row[] = AMOUNT_BUCKETS.map((b) => ({ label: b.label, count: 0, sum: 0 }));
  for (const a of money) {
    const i = AMOUNT_BUCKETS.findIndex((b) => a < b.max);
    buckets[i].count++;
    buckets[i].sum += a;
  }

  const pending = gifted.filter(needsReturn);

  return {
    count: gifted.length,
    total,
    average: money.length ? Math.round(total / money.length) : 0,
    nonCash: gifted.length - money.length,
    top: top as GuestItem | null,
    topAmount,
    mode,
    modeCount,
    buckets: buckets.filter((b) => b.count > 0),
    byCategory: groupBy(gifted, (g) => g.category, categories).sort((a, b) => b.sum - a.sum),
    byReturn: groupBy(gifted, (g) => g.returnGift || "Chưa đi lại", statuses),
    byMethod: groupBy(gifted, (g) => g.giftMethod || "Chưa ghi", ["Chuyển khoản", "Tiền mặt", "Chưa ghi"]),
    bank: gifted.filter((g) => g.giftMethod === "Chuyển khoản"),
    pendingCount: pending.length,
    pendingSum: pending.reduce((s, g) => s + parseMoneyToVND(g.giftAmount), 0),
  };
}

function Bars({ title, rows, by }: { title: string; rows: Row[]; by: "sum" | "count" }) {
  const max = Math.max(1, ...rows.map((r) => r[by]));
  return (
    <div className="gs-block">
      <h3 className="gs-block-title">{title}</h3>
      {rows.length === 0 ? (
        <p className="gs-empty">Chưa có dữ liệu</p>
      ) : (
        rows.map((r) => (
          <div key={r.label} className="gs-bar-row">
            <div className="gs-bar-head">
              <span className="gs-bar-label">{r.label}</span>
              <span className="gs-bar-value">
                <strong>{r.count}</strong> người{r.sum > 0 && <> · {formatShortVND(r.sum)}</>}
              </span>
            </div>
            <div className="gs-bar-track">
              <div className="gs-bar-fill" style={{ width: `${Math.max(3, (r[by] / max) * 100)}%` }} />
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export default function GiftStats({
  guests,
  exportGuests,
  ownerLabel,
  categories,
  statuses,
  filtered,
}: {
  guests: GuestItem[];
  exportGuests: GuestItem[];
  ownerLabel: string;
  categories: string[];
  statuses: string[];
  filtered: boolean;
}) {
  const s = useMemo(() => computeGiftStats(guests, categories, statuses), [guests, categories, statuses]);
  const exportCount = exportGuests.filter(hasGift).length;

  return (
    <section className="db-card">
      <div className="db-card-header">
        <h2 className="db-card-title">
          <span>📊</span> Thống Kê Phong Bì
        </h2>
        <button
          type="button"
          className="db-btn db-btn-sm"
          style={{ backgroundColor: "#7f0606", color: "#ffffff" }}
          disabled={exportCount === 0}
          onClick={() => exportGiftPdf(exportGuests, ownerLabel, categories, filtered)}
          title={filtered ? "Xuất theo bộ lọc đang chọn ở danh sách bên dưới" : "Xuất toàn bộ khách đã có phong bì"}
        >
          🖨️ Xuất PDF phong bì ({exportCount}
          {filtered ? " · theo bộ lọc" : ""})
        </button>
      </div>

      <div className="db-card-body">
        {s.count === 0 ? (
          <p className="gs-empty">Chưa nhập phong bì nào. Nhập số tiền ở cột Phong bì để xem thống kê.</p>
        ) : (
          <>
            <div className="gs-kpis">
              <div className="gs-kpi">
                <span className="gs-kpi-label">Trung bình / phong bì</span>
                <strong>{formatVND(s.average)}</strong>
                {s.nonCash > 0 && <span className="gs-kpi-sub">{s.nonCash} quà không ghi tiền</span>}
              </div>
              <div className="gs-kpi">
                <span className="gs-kpi-label">Mức phổ biến nhất</span>
                <strong>{s.mode ? formatVND(s.mode) : "—"}</strong>
                {s.modeCount > 0 && <span className="gs-kpi-sub">{s.modeCount} người mừng mức này</span>}
              </div>
              <div className="gs-kpi">
                <span className="gs-kpi-label">Phong bì lớn nhất</span>
                <strong>{s.topAmount ? formatVND(s.topAmount) : "—"}</strong>
                {s.top && <span className="gs-kpi-sub">{s.top.name}</span>}
              </div>
              <div className="gs-kpi gs-kpi-warn">
                <span className="gs-kpi-label">Cần đi lại</span>
                <strong>{s.pendingCount} người</strong>
                <span className="gs-kpi-sub">Tổng {formatVND(s.pendingSum)}</span>
              </div>
            </div>

            <div className="gs-grid">
              <Bars title="Theo mức tiền" rows={s.buckets} by="count" />
              <Bars title="Theo nhóm khách" rows={s.byCategory} by="sum" />
              <Bars title="Theo trạng thái đi lại" rows={s.byReturn} by="count" />
              <Bars title="Theo hình thức gửi" rows={s.byMethod} by="count" />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

/* ============================== PDF EXPORT ============================== */

const esc = (v: string) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function shortReturn(status: string): string {
  if (!status || status === "Chưa đi lại") return "Chưa";
  if (status.startsWith("Đã đi lại")) return "Đã đi";
  if (status.startsWith("Mừng trước")) return "Mừng trước";
  if (status.startsWith("Không cần")) return "Không cần";
  return status;
}

/**
 * Mở bản in gọn (A4, ~50 người/trang, chia theo nhóm khách) rồi gọi hộp thoại in,
 * chọn "Lưu thành PDF". Dùng font hệ thống nên tiếng Việt hiển thị chuẩn, không cần thư viện.
 */
export function exportGiftPdf(guests: GuestItem[], ownerLabel: string, categories: string[], filtered: boolean) {
  const list = guests.filter(hasGift);
  const s = computeGiftStats(list, categories, []);
  const rank = (c: string) => {
    const i = categories.indexOf(c);
    return i === -1 ? categories.length : i;
  };
  const groups = new Map<string, GuestItem[]>();
  [...list]
    .sort((a, b) => rank(a.category) - rank(b.category) || a.name.localeCompare(b.name, "vi"))
    .forEach((g) => {
      const key = g.category || "Khác";
      groups.set(key, [...(groups.get(key) ?? []), g]);
    });

  let stt = 0;
  const body = [...groups.entries()]
    .map(([cat, rows]) => {
      const sum = rows.reduce((t, g) => t + parseMoneyToVND(g.giftAmount), 0);
      const head = `<tr class="grp"><td colspan="7">${esc(cat)} <span>· ${rows.length} người · ${esc(formatVND(sum))}</span></td></tr>`;
      const items = rows
        .map((g) => {
          stt++;
          const amount = parseMoneyToVND(g.giftAmount);
          const ret = shortReturn(g.returnGift);
          return `<tr><td class="c">${stt}</td><td class="name">${esc(g.name)}</td><td>${esc(g.relationship)}</td><td class="r">${
            amount ? esc(formatVND(amount)) : esc(g.giftAmount)
          }</td><td class="c${g.giftMethod === "Chuyển khoản" ? " bank" : ""}">${esc(
            GIFT_METHODS.find((m) => m.value === g.giftMethod)?.short ?? ""
          )}</td><td class="c${ret === "Chưa" ? " todo" : ""}">${esc(ret)}</td><td class="note">${esc(g.notes)}</td></tr>`;
        })
        .join("");
      return head + items;
    })
    .join("");

  const now = new Date();
  const stamp = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()} ${String(
    now.getHours()
  ).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const fileTitle = `So-phong-bi-${ownerLabel.replace(/[^\p{L}\p{N}]+/gu, "-")}`;

  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(fileTitle)}</title>
<style>
  @page { size: A4; margin: 9mm 9mm 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 8pt/1.15 Arial, "Helvetica Neue", Helvetica, sans-serif; color: #1f1512; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .bar { position: sticky; top: 0; display: flex; gap: 10px; align-items: center; padding: 10px 14px; background: #7f0606; color: #fff; font-size: 13px; }
  .bar button { padding: 7px 14px; border: 0; border-radius: 6px; background: #fff; color: #7f0606; font-weight: 700; cursor: pointer; }
  .sheet { padding: 12px 14px; max-width: 210mm; margin: 0 auto; }
  h1 { margin: 0; font-size: 13pt; color: #7f0606; }
  .meta { margin: 2px 0 6px; color: #6b5a54; font-size: 8pt; }
  .sum { display: flex; flex-wrap: wrap; gap: 2px 14px; padding: 4px 8px; margin-bottom: 6px; border: 1px solid #e3cfc7; background: #fbf5f2; font-size: 8.4pt; }
  .sum b { color: #7f0606; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead { display: table-header-group; }
  th { background: #7f0606; color: #fff; font-weight: 700; text-align: left; padding: 2px 4px; font-size: 7.8pt; }
  td { padding: 0.9px 4px; border-bottom: 0.5px solid #e9dcd6; vertical-align: top; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  tbody tr:nth-child(even):not(.grp) td { background: #fcf8f6; }
  tr.grp td { background: #f1e3dd !important; font-weight: 700; color: #7f0606; padding-top: 2px; border-bottom: 0.5px solid #d9bfb5; }
  tr.grp span { font-weight: 400; color: #5b4943; }
  .c { text-align: center; } .r { text-align: right; font-variant-numeric: tabular-nums; font-weight: 700; }
  .name { font-weight: 600; } .note { color: #5b4943; white-space: normal; }
  .todo { color: #b45309; font-weight: 700; }
  .bank { color: #1d4ed8; font-weight: 700; }
  tr.total td { font-weight: 700; border-top: 1px solid #7f0606; border-bottom: 0; padding-top: 3px; color: #7f0606; background: none !important; }
  @media print { .bar { display: none; } .sheet { padding: 0; max-width: none; } }
</style></head><body>
<div class="bar"><button onclick="window.print()">🖨️ In / Lưu PDF</button><span>Ở hộp thoại in, chọn máy in <b>“Lưu thành PDF”</b> (Save as PDF).</span></div>
<div class="sheet">
  <h1>Sổ phong bì · ${esc(ownerLabel)}</h1>
  <div class="meta">Quang Thắng &amp; Tường Lan · 28.11.2026 · Xuất lúc ${stamp}${filtered ? " · Theo bộ lọc đang chọn" : ""} · HT: TM tiền mặt, CK chuyển khoản</div>
  <div class="sum">
    <span>Số phong bì: <b>${s.count}</b></span>
    <span>Tổng tiền: <b>${esc(formatVND(s.total))}</b></span>
    <span>Trung bình: <b>${esc(formatVND(s.average))}</b></span>
    <span>Cần đi lại: <b>${s.pendingCount} người · ${esc(formatVND(s.pendingSum))}</b></span>
    <span>Chuyển khoản: <b>${s.bank.length} người · ${esc(
      formatVND(s.bank.reduce((t, g) => t + parseMoneyToVND(g.giftAmount), 0))
    )}</b></span>
  </div>
  <table>
    <colgroup><col style="width:6%"><col style="width:26%"><col style="width:15%"><col style="width:14%"><col style="width:5%"><col style="width:10%"><col style="width:24%"></colgroup>
    <thead><tr><th class="c">STT</th><th>Họ và tên</th><th>Quan hệ</th><th style="text-align:right">Số tiền</th><th class="c" title="TM: tiền mặt · CK: chuyển khoản">HT</th><th class="c">Đi lại</th><th>Ghi chú</th></tr></thead>
    <tbody>${body}<tr class="total"><td colspan="3">Tổng cộng: ${s.count} phong bì</td><td class="r">${esc(formatVND(s.total))}</td><td colspan="3"></td></tr></tbody>
  </table>
</div>
<script>window.addEventListener("load",function(){setTimeout(function(){window.print()},350)});</script>
</body></html>`;

  const win = window.open("", "_blank");
  if (!win) {
    alert("Trình duyệt đã chặn cửa sổ mới. Hãy cho phép pop-up cho trang này rồi bấm Xuất PDF lại.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
