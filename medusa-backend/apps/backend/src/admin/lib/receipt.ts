import { toast } from "@medusajs/ui";
import { receiptHtml, type Receipt } from "./receipt-html";

// Printing side of the receipt; the markup itself lives in receipt-html.ts.
// Re-exported here so the existing POS and day-report imports keep working.
export { tug, PAY_LABEL, receiptHtml } from "./receipt-html";
export type { Receipt } from "./receipt-html";

/** Render the receipt and send it to the printer. */
export async function printReceipt(r: Receipt, logoUrl?: string) {
  const w = window.open("", "_blank", "width=380,height=680");
  if (!w) { toast.error("Хэвлэх цонх нээгдсэнгүй (popup-ыг зөвшөөрнө үү)."); return; }
  w.document.write(receiptHtml(r, logoUrl)); w.document.close();
}
