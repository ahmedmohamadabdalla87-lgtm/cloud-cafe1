import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PERMS = ["orders", "payments", "products", "banks", "content", "settings", "staff", "logs"] as const;

async function must(ctx: { supabase: any; userId: string }, perm: string) {
  const { data } = await ctx.supabase.rpc("has_permission", { _uid: ctx.userId, _perm: perm });
  if (!data) throw new Error("غير مصرح");
}

const staffSchema = z.object({
  email: z.string().trim().email().max(200),
  display_name: z.string().trim().max(80).default(""),
  role: z.string().trim().min(1).max(40),
  permissions: z.array(z.enum(PERMS)).max(PERMS.length),
});

export const addStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => staffSchema.parse(d))
  .handler(async ({ data, context }) => {
    await must(context, "staff");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let userId: string | null = null;
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) return { ok: false as const, error: "تعذر البحث عن المستخدم" };
      userId = list.users.find((u) => u.email?.toLowerCase() === data.email.toLowerCase())?.id ?? null;
      if (list.users.length < 200) break;
    }
    if (!userId) return { ok: false as const, error: "لا يوجد حساب بهذا البريد. اطلب من الموظف إنشاء حساب من صفحة الإدارة أولاً." };
    const { error } = await supabaseAdmin.from("staff").upsert({
      user_id: userId, email: data.email, display_name: data.display_name, role: data.role, is_active: true,
    });
    if (error) return { ok: false as const, error: "تعذر حفظ الموظف" };
    await supabaseAdmin.from("staff_permissions").delete().eq("user_id", userId);
    if (data.permissions.length)
      await supabaseAdmin.from("staff_permissions").insert(data.permissions.map((p) => ({ user_id: userId!, permission: p })));
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId, actor_email: (context.claims as any)?.email ?? null,
      action: "إضافة/تعديل موظف", entity: "staff", entity_id: userId,
      details: { email: data.email, role: data.role, permissions: data.permissions },
    });
    return { ok: true as const };
  });

export const updateStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      user_id: z.string().uuid(),
      is_active: z.boolean(),
      role: z.string().trim().min(1).max(40),
      permissions: z.array(z.enum(PERMS)),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await must(context, "staff");
    if (data.user_id === context.userId) return { ok: false as const, error: "لا يمكنك تعديل حسابك" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("staff").update({ is_active: data.is_active, role: data.role }).eq("user_id", data.user_id);
    if (error) return { ok: false as const, error: "تعذر الحفظ" };
    await supabaseAdmin.from("staff_permissions").delete().eq("user_id", data.user_id);
    if (data.permissions.length)
      await supabaseAdmin.from("staff_permissions").insert(data.permissions.map((p) => ({ user_id: data.user_id, permission: p })));
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId, actor_email: (context.claims as any)?.email ?? null,
      action: data.is_active ? "تعديل صلاحيات موظف" : "إيقاف موظف", entity: "staff", entity_id: data.user_id,
      details: { role: data.role, permissions: data.permissions, active: data.is_active },
    });
    return { ok: true as const };
  });

export const deleteOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await must(context, "orders");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: o } = await supabaseAdmin.from("orders").select("id,status,order_number").eq("id", data.id).maybeSingle();
    if (!o) return { ok: false as const, error: "الطلب غير موجود" };
    if (o.status !== "completed" && o.status !== "cancelled")
      return { ok: false as const, error: "يمكن حذف الطلبات المكتملة أو الملغاة فقط" };
    const { data: recs } = await supabaseAdmin.from("payment_receipts").select("file_path").eq("order_id", o.id);
    if (recs?.length) await supabaseAdmin.storage.from("receipts").remove(recs.map((r) => r.file_path));
    await supabaseAdmin.from("payment_receipts").delete().eq("order_id", o.id);
    await supabaseAdmin.from("order_items").delete().eq("order_id", o.id);
    const { error } = await supabaseAdmin.from("orders").delete().eq("id", o.id);
    if (error) return { ok: false as const, error: "تعذر حذف الطلب" };
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId, actor_email: (context.claims as any)?.email ?? null,
      action: "حذف طلب", entity: "orders", entity_id: o.id, details: { order: o.order_number },
    });
    return { ok: true as const };
  });
