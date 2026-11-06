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
    if (data.user_id === context.userId) {
      return { ok: false as const, error: "لحذف حسابك الشخصي، استخدم زر 'حذف حسابي نهائياً' في بطاقتك" };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // التحقق من ألا يتم حذف المدير الوحيد للنظام
    const { data: allAdmins } = await supabaseAdmin
      .from("user_roles")
      .select("id, user_id")
      .eq("role", "admin");

    const isTargetAdmin = allAdmins?.some((a) => a.user_id === data.user_id);
    if (isTargetAdmin && (allAdmins?.length ?? 0) <= 1) {
      return { ok: false as const, error: "لا يمكن حذف هذا الحساب لأنه المدير الوحيد للنظام" };
    }

    const { data: s } = await supabaseAdmin.from("staff").select("email").eq("user_id", data.user_id).maybeSingle();

    // حذف الصلاحيات وسجل الموظف والدور
    await supabaseAdmin.from("staff_permissions").delete().eq("user_id", data.user_id);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.user_id);
    const { error } = await supabaseAdmin.from("staff").delete().eq("user_id", data.user_id);
    if (error) return { ok: false as const, error: "تعذر حذف الموظف من قاعدة البيانات" };

    // حذف الحساب نهائياً من نظام المصادقة Supabase Auth
    try {
      await supabaseAdmin.auth.admin.deleteUser(data.user_id);
    } catch {
      // الاستمرار في حال كان الحساب محذوفاً بالفعل من Auth
    }

    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId, actor_email: (context.claims as any)?.email ?? null,
      action: "حذف موظف نهائياً", entity: "staff", entity_id: data.user_id, details: { email: s?.email ?? null },
    });
    return { ok: true as const };
  });

/** حذف الحساب الشخصي للمستخدم الحالي نهائياً من النظام ومن Supabase Auth */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;

    // منع الحذف إذا كان هو المدير الوحيد للنظام للحفاظ على عمل لوحة التحكم
    const { data: allAdmins } = await supabaseAdmin
      .from("user_roles")
      .select("id, user_id")
      .eq("role", "admin");

    const isCurrentAdmin = allAdmins?.some((a) => a.user_id === userId);
    if (isCurrentAdmin && (allAdmins?.length ?? 0) <= 1) {
      return {
        ok: false as const,
        error: "لا يمكن حذف حسابك لأنه حساب المدير الوحيد للنظام. قم بتعيين مدير آخر أولاً قبل حذف هذا الحساب.",
      };
    }

    // تنظيف السجلات المرتبطة بالحساب
    await supabaseAdmin.from("staff_permissions").delete().eq("user_id", userId);
    await supabaseAdmin.from("staff").delete().eq("user_id", userId);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", userId);

    // حذف المستخدم نهائياً من Supabase Auth
    const { error: authErr } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (authErr) {
      return { ok: false as const, error: authErr.message || "تعذر حذف الحساب من نظام تسجيل الدخول" };
    }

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

/** استرجاع كود انضمام الموظفين الحالي */
export const getStaffInviteCode = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await must(context, "staff");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("activity_log")
      .select("details")
      .eq("entity", "settings")
      .eq("entity_id", "staff_invite_code")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const code = (data?.details as any)?.code || "CLOUD10";
    return { ok: true as const, code };
  });

/** تحديث كود انضمام الموظفين الجديد */
export const updateStaffInviteCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      code: z.string().trim().min(3, "الكود يجب أن يتكون من 3 أحرف على الأقل").max(30),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await must(context, "staff");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cleanCode = data.code.trim().toUpperCase();

    const { error } = await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      actor_email: (context.claims as any)?.email ?? null,
      action: "تغيير كود انضمام الموظفين",
      entity: "settings",
      entity_id: "staff_invite_code",
      details: { code: cleanCode },
    });

    if (error) return { ok: false as const, error: "تعذر حفظ الكود الجديد" };
    return { ok: true as const, code: cleanCode };
  });

/** تسجيل موظف جديد وتفعيله تلقائياً باستخدام كود الدعوة المعتمد */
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
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: codeLog } = await supabaseAdmin
      .from("activity_log")
      .select("details")
      .eq("entity", "settings")
      .eq("entity_id", "staff_invite_code")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const validCode = ((codeLog?.details as any)?.code || "CLOUD10").toUpperCase();

    if (data.code.trim().toUpperCase() !== validCode) {
      return { ok: false as const, error: "رمز التفعيل غير صحيح، يرجى مراجعة إدارة الكافيه للحصول على الرمز الحالي" };
    }

    let userId: string | null = null;
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) break;
      userId = list.users.find((u) => u.email?.toLowerCase() === data.email.toLowerCase())?.id ?? null;
      if (list.users.length < 200) break;
    }

     // حماية أمنية قاطعة: إذا كان البريد مسجلاً مسبقاً، نمنع تعديل كلمة المرور أو مس الصلاحيات نهائياً
    if (userId) {
      return {
        ok: false as const,
        error: "هذا البريد الإلكتروني مسجل مسبقاً في النظام. إذا نسيت كلمة المرور، يرجى استخدام خيار (نسيت كلمة المرور) في شاشة الدخول.",
      };
    }

    // إنشاء حساب الموظف الجديد فقط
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

    const defaultRole = "order_manager";
    const defaultPerms = ["orders", "kitchen"];

    const { error: staffErr } = await supabaseAdmin.from("staff").upsert({
      user_id: userId,
      email: data.email,
      display_name: data.display_name || data.email.split("@")[0] || "موظف",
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
      action: `انضمام موظف جديد بكود ${validCode}`,
      entity: "staff",
      entity_id: userId,
      details: { role: defaultRole, permissions: defaultPerms },
    });

    return { ok: true as const };
  });
