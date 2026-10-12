import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PERMS = ["orders", "payments", "kitchen", "products", "discounts", "banks", "content", "settings", "staff", "logs"] as const;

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

export const deleteStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ user_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await must(context, "staff");
    if (data.user_id === context.userId) return { ok: false as const, error: "لا يمكنك حذف حسابك" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: isOwner } = await supabaseAdmin.from("user_roles").select("id").eq("user_id", data.user_id).eq("role", "admin").maybeSingle();
    if (isOwner) return { ok: false as const, error: "لا يمكن حذف حساب المالك" };
    const { data: s } = await supabaseAdmin.from("staff").select("email").eq("user_id", data.user_id).maybeSingle();
    await supabaseAdmin.from("staff_permissions").delete().eq("user_id", data.user_id);
    const { error } = await supabaseAdmin.from("staff").delete().eq("user_id", data.user_id);
    if (error) return { ok: false as const, error: "تعذر حذف الموظف" };
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId, actor_email: (context.claims as any)?.email ?? null,
      action: "حذف موظف", entity: "staff", entity_id: data.user_id, details: { email: s?.email ?? null },
    });
    return { ok: true as const };
  });

export const autoCleanup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await must(context, "orders");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const { data: old } = await supabaseAdmin.from("orders").select("id").in("status", ["completed", "cancelled"]).lt("updated_at", cutoff).limit(200);
    const ids = (old ?? []).map((o) => o.id);
    if (!ids.length) return { removed: 0 };
    const { data: recs } = await supabaseAdmin.from("payment_receipts").select("file_path").in("order_id", ids);
    if (recs?.length) await supabaseAdmin.storage.from("receipts").remove(recs.map((r) => r.file_path));
    await supabaseAdmin.from("payment_receipts").delete().in("order_id", ids);
    await supabaseAdmin.from("order_items").delete().in("order_id", ids);
    await supabaseAdmin.from("orders").delete().in("id", ids);
    return { removed: ids.length };
  });

/** تسجيل موظف جديد وتفعيله تلقائياً باستخدام كود الدعوة CLOUD10 */
export const registerStaffWithInviteCode = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      email: z.string().trim().email().max(200),
      password: z.string().min(8),
      display_name: z.string().trim().max(80).optional().default(""),
      code: z.string().trim(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const VALID_CODE = "CLOUD10";
    if (data.code.trim().toUpperCase() !== VALID_CODE) {
      return { ok: false as const, error: "رمز التفعيل غير صحيح، يرجى مراجعة إدارة الكافيه" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let userId: string | null = null;
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) break;
      userId = list.users.find((u) => u.email?.toLowerCase() === data.email.toLowerCase())?.id ?? null;
      if (list.users.length < 200) break;
    }

    if (!userId) {
      const { data: newUser, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: data.email,
        password: data.password,
        email_confirm: true,
        user_metadata: { display_name: data.display_name },
      });
      if (createErr || !newUser?.user) {
        return { ok: false as const, error: createErr?.message || "تعذر إنشاء الحساب" };
      }
      userId = newUser.user.id;
    } else {
      await supabaseAdmin.auth.admin.updateUserById(userId, {
        password: data.password,
        email_confirm: true,
      });
    }

    const defaultRole = "order_manager";
    const defaultPerms = ["orders", "kitchen"];

    const { error: staffErr } = await supabaseAdmin.from("staff").upsert({
      user_id: userId,
      email: data.email,
      display_name: data.display_name || data.email.split("@")[0],
      role: defaultRole,
      is_active: true,
    });

    if (staffErr) {
      return { ok: false as const, error: "تعذر تسجيل بيانات الموظف" };
    }

    await supabaseAdmin.from("staff_permissions").delete().eq("user_id", userId);
    await supabaseAdmin
      .from("staff_permissions")
      .insert(defaultPerms.map((p) => ({ user_id: userId!, permission: p })));

    await supabaseAdmin.from("activity_log").insert({
      actor_id: userId,
      actor_email: data.email,
      action: "انضمام موظف جديد بكود CLOUD10",
      entity: "staff",
      entity_id: userId,
      details: { role: defaultRole, permissions: defaultPerms },
    });

    return { ok: true as const };
  });
