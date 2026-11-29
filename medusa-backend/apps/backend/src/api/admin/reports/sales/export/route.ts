import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { salesReport } from "../../../../../lib/reports";
import { csvCell as cell } from "../../../../../lib/csv";

// GET /admin/reports/sales/export?from=&to=&type=daily|category|product|summary
// CSV export of a sales-report section (spec A-26). Guarded by reports.read.

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const from = (req.query.from as string) || undefined;
  const to = (req.query.to as string) || undefined;
  const type = (req.query.type as string) || "daily";
  const r = await salesReport(req.scope, from, to);

  let header: string[] = [];
  let rows: any[][] = [];
  if (type === "category") {
    header = ["category", "revenue_mnt", "qty"];
    rows = r.byCategory.map((x) => [x.name, x.revenue, x.qty]);
  } else if (type === "product") {
    header = ["product", "revenue_mnt", "qty"];
    rows = r.byProduct.map((x) => [x.name, x.revenue, x.qty]);
  } else if (type === "summary") {
    // The whole bridge, not just the gross: what promotions gave away and what
    // was refunded, so the takings can be reconciled against the bank.
    header = ["metric", "metric_mn", "amount_mnt"];
    rows = [
      ["period_from", "Эхлэх огноо", r.from || "—"],
      ["period_to", "Дуусах огноо", r.to || "—"],
      ["orders", "Захиалгын тоо", r.totals.orders],
      ["discounts", "Хөнгөлөлт (хасагдсан)", r.totals.discounts],
      ["refunds", "Буцаалт (хасагдсан)", r.totals.refunds],
      ["shipping_incl", "Үүнээс хүргэлт", r.totals.shipping],
      ["revenue", "Нийт орлого", r.totals.revenue],
    ];
  } else {
    header = ["date", "revenue_mnt", "orders"];
    rows = r.daily.map((x) => [x.date, x.revenue, x.orders]);
  }

  const csv = "﻿" + [header.join(","), ...rows.map((row) => row.map(cell).join(","))].join("\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="xmas-sales-${type}.csv"`);
  res.send(csv);
}
