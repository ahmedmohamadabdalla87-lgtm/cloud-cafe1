import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ORDERS_PAUSED_MESSAGE } from "@/lib/order-availability";
import { resolveServingType, type ServingType } from "@/lib/order-serving";
import {
  DUPLICATE_RECEIPT_MESSAGE,
  normalizeTransactionReference,
  validTransactionReference,
  receiptFingerprint,
} from "@/lib/receipt-identity";

const phoneRe = /^[+\d][\d\s-]{6,19}$/;

const createOrderSchema = z.object({
  customer_name: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(phoneRe),
  order_type: z.enum(["dine_in", "takeaway"]),
  notes: z.string().trim().max(500).optional().default(""),
  table_number: z.string().trim().max(20).nullable().optional(),
  promo_code: z.string().trim().toUpperCase().nullable().optional(),
  branch_id: z.string().uuid().nullable().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        optionId: z.string().uuid().nullable().optional(),
        quantity: z.number().int().min(1).max(50),
        servingType: z.enum(["dine_in", "takeaway"]).optional(),
      }),
    )
    .min(1)
    .max(80),
});

export const createOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => createOrderSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let resolvedBranchId: string | null = null;
    let branchOrdersEnabled = false;

    if (data.branch_id) {
      const { data: chosenBranch } = await supabaseAdmin
        .from("branches")
        .select("id, is_active, orders_enabled")
        .eq("id", data.branch_id)
        .maybeSingle();
      if (!chosenBranch || !chosenBranch.is_active) {
        return { ok: false as const, error: "الفرع المختار غير متاح حالياً" };
      }
      resolvedBranchId = chosenBranch.id;
      branchOrdersEnabled = Boolean((chosenBranch as any).orders_enabled);
    } else {
      const { data: mainBranch } = await supabaseAdmin
        .from("branches")
        .select("id, is_active, orders_enabled")
        .eq("is_main", true)
        .maybeSingle();
      if (!mainBranch || !mainBranch.is_active) {
        return { ok: false as const, error: "الفرع الرئيسي غير متاح حالياً" };
      }
      resolvedBranchId = mainBranch.id;
      branchOrdersEnabled = Boolean((mainBranch as any).orders_enabled);
    }

    if (!branchOrdersEnabled) {
      return { ok: false as const, error: ORDERS_PAUSED_MESSAGE };
    }

    const since = new Date(Date.now() - 10 * 60_000).toISOString();
    const { count } = await supabaseAdmin
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("phone", data.phone)
      .gte("created_at", since);
    if ((count ?? 0) >= 5) return { ok: false as const, error: "عدد كبير من الطلبات، حاول لاحقاً" };

    const ids = [...new Set(data.items.map((i) => i.productId))];
    const { data: products, error: pErr } = await (supabaseAdmin.from("products") as any)
      .select("id,name,price,is_active,is_available,branch_id")
      .in("id", ids)
      .eq("branch_id", resolvedBranchId);
    if (pErr) {
      console.error(pErr);
      return { ok: false as const, error: "تعذر إنشاء الطلب" };
    }
    const map = new Map((products ?? []).map((p: any) => [p.id, p]));
    const { data: opts } = await (supabaseAdmin.from("product_options") as any)
      .select("id,product_id,name,price,is_active,branch_id")
      .in("product_id", ids)
      .eq("branch_id", resolvedBranchId);

    const lines: {
      product_id: string;
      product_name: string;
      unit_price: number;
      quantity: number;
      option_id: string | null;
      option_name: string | null;
      serving_type: ServingType;
    }[] = [];

    for (const it of data.items) {
      const p: any = map.get(it.productId);
      if (!p || !p.is_active || !p.is_available) {
        return { ok: false as const, error: "بعض المنتجات غير متاحة في هذا الفرع، يرجى تحديث السلة" };
      }
      const pOpts = (opts ?? []).filter((o: any) => o.product_id === p.id && o.is_active);
      if (pOpts.length > 0) {
        const o = pOpts.find((x: any) => x.id === it.optionId);
        if (!o) return { ok: false as const, error: `يرجى اختيار الحجم لـ ${p.name} (حدّث السلة)` };
        lines.push({
          product_id: p.id,
          product_name: p.name,
          unit_price: Number(o.price),
          quantity: it.quantity,
          option_id: o.id,
          option_name: o.name,
          serving_type: resolveServingType(data.order_type, it.servingType),
        });
      } else {
        if (it.optionId) return { ok: false as const, error: "بعض الخيارات لم تعد متاحة، يرجى تحديث السلة" };
        lines.push({
          product_id: p.id,
          product_name: p.name,
          unit_price: Number(p.price),
          quantity: it.quantity,
          option_id: null,
          option_name: null,
          serving_type: resolveServingType(data.order_type, it.servingType),
        });
      }
    }

    const subtotal = lines.reduce((s, l) => s + l.unit_price * l.quantity, 0);

    let discountAmount = 0;
    let verifiedPromoCode: string | null = null;
    let promoIdToIncrement: string | null = null;

    if (data.promo_code) {
      const { data: promoData, error: promoErr } = await (supabaseAdmin.from("promo_codes") as any)
        .select("*")
        .eq("code", data.promo_code)
        .eq("branch_id", resolvedBranchId)
        .eq("is_active", true)
        .maybeSingle();

      if (promoErr || !promoData) {
        return { ok: false as const, error: "كود الخصم غير صحيح أو غير مفعّل لهذا الفرع" };
      }
      if (promoData.expires_at && new Date(promoData.expires_at) < new Date()) {
        return { ok: false as const, error: "كود الخصم منتهي الصلاحية" };
      }
      if (promoData.max_uses && promoData.uses >= promoData.max_uses) {
        return { ok: false as const, error: "تم استنفاد الحد الأقصى لاستخدام كود الخصم" };
      }

      discountAmount =
        promoData.kind === "percent"
          ? Math.round((subtotal * Number(promoData.value)) / 100)
          : Math.min(Number(promoData.value), subtotal);

      verifiedPromoCode = promoData.code;
      promoIdToIncrement = promoData.id;
    }

    const finalTotal = Math.max(0, subtotal - discountAmount);

    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .insert({
        customer_name: data.customer_name,
        phone: data.phone,
        order_type: data.order_type,
        table_number: data.table_number || null,
        notes: data.notes || null,
        subtotal,
        promo_code: verifiedPromoCode,
        discount: discountAmount,
        total: finalTotal,
        branch_id: resolvedBranchId,
      })
      .select("id,order_number,total,discount,table_number,access_token")
      .single();

    if (error || !order) {
      console.error(error);
      if (error?.message.includes("متوقف")) return { ok: false as const, error: ORDERS_PAUSED_MESSAGE };
      return { ok: false as const, error: "تعذر إنشاء الطلب" };
    }

    const { error: iErr } = await supabaseAdmin
      .from("order_items")
      .insert(lines.map((l) => ({ ...l, order_id: order.id })));

    if (iErr) {
      console.error(iErr);
      await supabaseAdmin.from("orders").delete().eq("id", order.id);
      return { ok: false as const, error: "تعذر إنشاء الطلب" };
    }

    if (promoIdToIncrement) {
      const { data: p } = await supabaseAdmin
        .from("promo_codes")
        .select("uses")
        .eq("id", promoIdToIncrement)
        .single();
      if (p) {
        await supabaseAdmin
          .from("promo_codes")
          .update({ uses: p.uses + 1 })
          .eq("id", promoIdToIncrement);
      }
    }

    return {
      ok: true as const,
      order_number: order.order_number,
      total: Number(order.total),
      discount: Number(order.discount),
      token: order.access_token,
    };
  });

const trackSchema = z.object({
  order_number: z.string().trim().toUpperCase().regex(/^CLD-\d{1,10}$/),
  phone: z.string().trim().regex(phoneRe),
  token: z.string().regex(/^[a-f0-9]{48}$/),
});

export const trackOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => trackSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("orders")
      .select(
        "id,order_number,customer_name,phone,access_token,order_type,table_number,subtotal,promo_code,discount,total,status,payment_status,rejection_reason,created_at,branch_id",
      )
      .eq("order_number", data.order_number)
      .maybeSingle();

    const norm = (s: string) => s.replace(/[^\d]/g, "").slice(-9);
    if (!order || order.access_token !== data.token || norm(order.phone) !== norm(data.phone)) return { ok: false as const };

    const { data: items } = await supabaseAdmin
      .from("order_items")
      .select("product_name,option_name,unit_price,quantity,serving_type")
      .eq("order_id", order.id);

    const { id: _id, phone: _p, access_token: _t, ...safe } = order;
    return {
      ok: true as const,
      order: {
        ...safe,
        total: Number(safe.total),
        discount: Number(safe.discount ?? 0),
        subtotal: safe.subtotal ? Number(safe.subtotal) : Number(safe.total),
      },
      items: items ?? [],
    };
  });

const ALLOWED = ["image/jpeg", "image/png", "application/pdf"];
const MAX = 5 * 1024 * 1024;

export const submitReceipt = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!(d instanceof FormData)) throw new Error("Invalid form");
    const file = d.get("file");
    if (!(file instanceof File)) throw new Error("الملف مطلوب");
    const fields = z
      .object({
        order_number: z.string().trim().toUpperCase().regex(/^CLD-\d{1,10}$/),
        payer_name: z.string().trim().min(2).max(80),
        phone: z.string().trim().regex(phoneRe),
        amount: z.coerce.number().positive().max(100_000_000),
        bank_account_id: z.string().uuid(),
        transaction_reference: z
          .string()
          .transform(normalizeTransactionReference)
          .refine(validTransactionReference, "رقم العملية غير صحيح"),
        token: z.string().regex(/^[a-f0-9]{48}$/),
      })
      .parse(
        Object.fromEntries(
          ["order_number", "payer_name", "phone", "amount", "bank_account_id", "token", "transaction_reference"].map(
            (k) => [k, d.get(k)],
          ),
        ),
      );
    return { ...fields, file };
  })
  .handler(async ({ data }) => {
    const { file } = data;
    if (!ALLOWED.includes(file.type)) return { ok: false as const, error: "نوع الملف غير مسموح. المسموح: JPG, PNG, PDF" };
    if (file.size > MAX) return { ok: false as const, error: "حجم الملف يتجاوز 5 ميجابايت" };
    const buf = new Uint8Array(await file.arrayBuffer());
    const isJpg = buf[0] === 0xff && buf[1] === 0xd8;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isPdf = buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46;
    if (!(isJpg || isPng || isPdf)) return { ok: false as const, error: "الملف تالف أو غير صالح" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("id,phone,status,payment_status,access_token,branch_id")
      .eq("order_number", data.order_number)
      .maybeSingle();
    const norm = (s: string) => s.replace(/[^\d]/g, "").slice(-9);
    if (!order || order.access_token !== data.token || norm(order.phone) !== norm(data.phone))
      return { ok: false as const, error: "رقم الطلب غير صحيح" };
    if (order.status === "cancelled" || order.status === "completed" || order.payment_status === "confirmed")
      return { ok: false as const, error: "لا يمكن رفع إيصال لهذا الطلب" };

    const { count } = await supabaseAdmin
      .from("payment_receipts")
      .select("id", { count: "exact", head: true })
      .eq("order_id", order.id);
    if ((count ?? 0) >= 5) return { ok: false as const, error: "تم تجاوز الحد المسموح من الإيصالات لهذا الطلب" };

    let bankQ = (supabaseAdmin.from("bank_accounts") as any)
      .select("id,bank_name,is_active,branch_id")
      .eq("id", data.bank_account_id);
    if (order.branch_id) bankQ = bankQ.eq("branch_id", order.branch_id);
    const { data: bank } = await bankQ.maybeSingle();
    if (!bank || !bank.is_active) return { ok: false as const, error: "يرجى اختيار حساب دفع تابع لنفس فرع الطلب" };

    const fingerprint = await receiptFingerprint(buf);
    const { data: duplicate, error: duplicateError } = await supabaseAdmin
      .from("payment_receipts")
      .select("id")
      .or(`transaction_reference.eq.${data.transaction_reference},file_sha256.eq.${fingerprint}`)
      .limit(1);
    if (duplicateError) return { ok: false as const, error: "تعذر فحص الإيصال، حاول لاحقاً" };
    if (duplicate?.length) return { ok: false as const, error: DUPLICATE_RECEIPT_MESSAGE };

    const ext = isPdf ? "pdf" : isPng ? "png" : "jpg";
    const path = `${order.id}/${crypto.randomUUID()}.${ext}`;
    const mime = isPdf ? "application/pdf" : isPng ? "image/png" : "image/jpeg";
    const { error: upErr } = await supabaseAdmin.storage
      .from("receipts")
      .upload(path, buf, { contentType: mime, upsert: false });
    if (upErr) {
      console.error(upErr);
      return { ok: false as const, error: "تعذر رفع الملف، حاول مرة أخرى" };
    }
    const { error } = await supabaseAdmin.from("payment_receipts").insert({
      order_id: order.id,
      payer_name: data.payer_name,
      phone: data.phone,
      amount: data.amount,
      bank_account_id: bank.id,
      payment_method: bank.bank_name,
      file_path: path,
      file_type: mime,
      transaction_reference: data.transaction_reference,
      file_sha256: fingerprint,
    });
    if (error) {
      console.error(error);
      await supabaseAdmin.storage.from("receipts").remove([path]);
      return { ok: false as const, error: error.code === "23505" ? DUPLICATE_RECEIPT_MESSAGE : "تعذر حفظ الإيصال" };
    }
    return { ok: true as const };
  });
