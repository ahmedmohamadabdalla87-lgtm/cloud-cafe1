import { supabase } from "@/integrations/supabase/client";
import { ORDER_TYPE_LABELS, formatPrice } from "@/lib/site";
import { servingLabel } from "@/lib/order-serving";

type Item = { product_name: string; option_name: string | null; quantity: number; unit_price: number | string; serving_type?: string | null };
export type PrintOrder = {
  order_number: string; customer_name: string; phone: string; order_type: keyof typeof ORDER_TYPE_LABELS;
  table_number?: string | null; notes: string | null; total: number | string; discount?: number | string | null;
  promo_code?: string | null; created_at: string; order_items: Item[];
};

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

export function printOrder(o: PrintOrder, kind: "customer" | "kitchen", logo?: string) {
  const w = window.open("", "_blank", "width=380,height=640");
  if (!w) return alert("اسمح بالنوافذ المنبثقة للطباعة");
  const type = ORDER_TYPE_LABELS[o.order_type] + (o.table_number ? ` — طاولة ${esc(o.table_number)}` : "");
  const date = new Date(o.created_at).toLocaleString("ar-EG");
  const disc = Number(o.discount ?? 0);
  const rows = o.order_items.map((it) => kind === "kitchen"
    ? `<tr><td class="q">${it.quantity}×</td><td>${esc(it.product_name)}${it.option_name ? ` <b>(${esc(it.option_name)})</b>` : ""} <b>— ${servingLabel(it.serving_type, o.order_type)}</b></td></tr>`
    : `<tr><td>${esc(it.product_name)}${it.option_name ? ` (${esc(it.option_name)})` : ""} × ${it.quantity} <b>— ${servingLabel(it.serving_type, o.order_type)}</b></td><td class="l">${formatPrice(Number(it.unit_price) * it.quantity)}</td></tr>`).join("");
  const body = kind === "kitchen"
    ? `<h1 class="big">${esc(o.order_number)}</h1><p class="c"><b>${type}</b><br>${date}</p><hr><table>${rows}</table>${o.notes ? `<hr><p><b>ملاحظات:</b> ${esc(o.notes)}</p>` : ""}`
    : `${logo ? `<img src="${esc(logo)}" class="logo">` : ""}<h2 class="c">Cloud Café — كلاود كافيه</h2><p class="c s">أم درمان - شارع النيل | 0912620934</p><hr>
       <p>رقم الطلب: <b>${esc(o.order_number)}</b><br>التاريخ: ${date}<br>النوع: ${type}<br>العميل: ${esc(o.customer_name)} — <span dir="ltr">${esc(o.phone)}</span></p><hr>
       <table>${rows}</table><hr>
       ${disc > 0 ? `<p class="row"><span>الخصم ${o.promo_code ? `(${esc(o.promo_code)})` : ""}</span><span>-${formatPrice(disc)}</span></p>` : ""}
       <p class="row tot"><span>الإجمالي</span><span>${formatPrice(Number(o.total))}</span></p>
       <p class="c">الدفع: تحويل بنكي (مؤكد)</p>${o.notes ? `<p><b>ملاحظات:</b> ${esc(o.notes)}</p>` : ""}<hr><p class="c">شكراً لزيارتكم ☁️</p>`;
  w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(o.order_number)}</title><style>
    @page{size:80mm auto;margin:3mm}body{font-family:Tahoma,Arial,sans-serif;width:74mm;margin:0 auto;font-size:13px;color:#000}
    .c{text-align:center}.s{font-size:11px}.big{font-size:34px;text-align:center;margin:6px 0}.logo{display:block;margin:0 auto;width:60px}
    table{width:100%;border-collapse:collapse}td{padding:3px 0;vertical-align:top}.l{text-align:left;white-space:nowrap}.q{font-size:18px;font-weight:bold;width:36px}
    .row{display:flex;justify-content:space-between;margin:4px 0}.tot{font-size:16px;font-weight:bold}hr{border:0;border-top:1px dashed #000}
  </style></head><body>${body}<script>window.onload=()=>{window.print();setTimeout(()=>window.close(),500)}</script></body></html>`);
  w.document.close();
}

export async function printOrderById(orderId: string, kind: "customer" | "kitchen", logo?: string) {
  const { data } = await supabase.from("orders").select("*, order_items(product_name,option_name,quantity,unit_price,serving_type)").eq("id", orderId).single();
  if (data) printOrder(data as PrintOrder, kind, logo);
}
