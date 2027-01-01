import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { staffTargetError, inviteCodeMatches } from "./staff-security";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const PERMS = ["orders", "payments", "kitchen", "products", "discounts", "banks", "content", "settings", "staff", "logs"] as const;

async function must(ctx: { supabase: any; userId: string }, perm: string) {
  const { data } = await ctx.supabase.rpc("has_permission", { _uid: ctx.userId, _perm: perm });
  if (!data) throw new Error("غير مصرح");
}

async function getActorScope(ctx: { supabase: any; userId: string }) {
  const { data: owner } = await ctx.supabase.rpc("is_owner", { _uid: ctx.userId });
  if (owner) return { isOwner: true, branchId: null as string | null };
  const { data: me } = await ctx.supabase
    .from("staff")
    .select("branch_id, is_active")
    .eq("user_id", ctx.userId)
    .maybeSingle();
  return { isOwner: false, branchId: me?.is_active ? (me.branch_id as string | null) : null };
}

const staffSchema = z.object({
  email: z.string().trim().email().max(200),
  display_name: z.string().trim().max(80).default(""),
  role: z.string().trim().min(1).max(40),
  permissions: z.array(z.enum(PERMS)).max(PERMS.length),
  branch_id: z.string().uuid().nullable().optional(),
  job_title: z.string().trim().max(80).nullable().optional(),
});

export const addStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => staffSchema.parse(d))
  .handler(async ({ data, context }) => {
    await must(context, "staff");
    const scope = await getActorScope(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let targetBranchId = data.branch_id ?? null;
    if (!scope.isOwner) {
      if (!scope.branchId) return { ok: false as const, error: "حسابك غير مرتبط بفرع" };
      if (targetBranchId && targetBranchId !== scope.branchId) {
        return { ok: false as const, error: "غير مصرح بإضافة موظف لفرع آخر" };
      }
      if (data.role === "branch_manager" || data.permissions.includes("staff")) {
        return { ok: false as const, error: "تعيين مدير فرع أو منح صلاحية إدارة الموظفين متاح للمالك فقط" };
      }
      targetBranchId = scope.branchId;
    } else if (!targetBranchId) {
      const { data: mainBranch } = await supabaseAdmin
        .from("branches")
        .select("id")
        .eq("is_main", true)
        .maybeSingle();
      targetBranchId = mainBranch?.id ?? null;
    }

    let userId: string | null = null;
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) return { ok: false as const, error: "تعذر البحث عن المستخدم" };
      userId = list.users.find((u) => u.email?.toLowerCase() === data.email.toLowerCase())?.id ?? null;
      if (list.users.length < 200) break;
    }
    if (!userId) return { ok: false as const, error: "لا يوجد حساب بهذا البريد. اطلب من الموظف إنشاء حساب من صفحة الإدارة أولاً." };
    const selfError = staffTargetError("edit", context.userId, userId, true, false);
    if (selfError) return { ok: false as const, error: selfError };

    if (!scope.isOwner) {
      const { data: existing, error: existingError } = await supabaseAdmin.from("staff").select("branch_id,role").eq("user_id", userId).maybeSingle();
      const { data: ownerTarget, error: ownerError } = await supabaseAdmin.from("user_roles").select("id").eq("user_id", userId).eq("role", "admin");
      if (existingError || ownerError) return { ok: false as const, error: "تعذر التحقق من الموظف" };
      if (ownerTarget?.length || (existing && (existing.branch_id !== scope.branchId || existing.role === "branch_manager"))) return { ok: false as const, error: "لا يمكنك تعديل مدير أو نقل موظف من فرع آخر" };
    }

    const { error } = await supabaseAdmin.from("staff").upsert({
      user_id: userId,
      email: data.email,
      display_name: data.display_name,
      role: data.role,
      branch_id: targetBranchId,
      job_title: data.job_title ?? null,
      is_active: true,
    });
    if (error) return { ok: false as const, error: "تعذر حفظ الموظف" };
    await supabaseAdmin.from("staff_permissions").delete().eq("user_id", userId);
    if (data.permissions.length)
      await supabaseAdmin.from("staff_permissions").insert(data.permissions.map((p) => ({ user_id: userId!, permission: p })));
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      actor_email: (context.claims as any)?.email ?? null,
      action: "إضافة/تعديل موظف",
      entity: "staff",
      entity_id: userId,
      details: { email: data.email, role: data.role, branch_id: targetBranchId, permissions: data.permissions },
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
      branch_id: z.string().uuid().nullable().optional(),
      job_title: z.string().trim().max(80).nullable().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await must(context, "staff");
    if (data.user_id === context.userId) return { ok: false as const, error: "لا يمكنك تعديل حسابك" };
    const scope = await getActorScope(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: target } = await supabaseAdmin
      .from("staff")
      .select("branch_id, role")
      .eq("user_id", data.user_id)
      .maybeSingle();
    if (!target) return { ok: false as const, error: "الموظف غير موجود" };

    if (!scope.isOwner) {
      if (!scope.branchId || target.branch_id !== scope.branchId) {
        return { ok: false as const, error: "غير مصرح بتعديل موظف في فرع آخر" };
      }
      if (data.branch_id && data.branch_id !== scope.branchId) {
        return { ok: false as const, error: "نقل الموظف لفرع آخر متاح للمالك فقط" };
      }
      if (
        target.role === "branch_manager" ||
        data.role === "branch_manager" ||
        data.permissions.includes("staff")
      ) {
        return { ok: false as const, error: "إدارة أدوار مدراء الفروع وصلاحية الموظفين متاحة للمالك فقط" };
      }
    }

    const patch: { is_active: boolean; role: string; branch_id?: string | null; job_title?: string | null } = {
      is_active: data.is_active,
      role: data.role,
    };
    if (scope.isOwner && data.branch_id !== undefined) {
      patch.branch_id = data.branch_id;
    }
    if (data.job_title !== undefined) {
      patch.job_title = data.job_title;
    }

    const { error } = await supabaseAdmin.from("staff").update(patch).eq("user_id", data.user_id);
    if (error) return { ok: false as const, error: "تعذر الحفظ" };

    const nextBranchId = patch.branch_id !== undefined ? patch.branch_id : target.branch_id;
    const lostManagerStatus = !data.is_active || data.role !== "branch_manager";
    if (lostManagerStatus || nextBranchId !== target.branch_id) {
      await supabaseAdmin
        .from("branches")
        .update({ manager_user_id: null, updated_at: new Date().toISOString() })
        .eq("manager_user_id", data.user_id)
        .neq(
          "id",
          lostManagerStatus
            ? "00000000-0000-0000-0000-000000000000"
            : (nextBranchId ?? "00000000-0000-0000-0000-000000000000"),
        );
    }

    await supabaseAdmin.from("staff_permissions").delete().eq("user_id", data.user_id);
    if (data.permissions.length)
      await supabaseAdmin.from("staff_permissions").insert(data.permissions.map((p) => ({ user_id: data.user_id, permission: p })));
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      actor_email: (context.claims as any)?.email ?? null,
      action: data.is_active ? "تعديل صلاحيات موظف" : "إيقاف موظف",
      entity: "staff",
      entity_id: data.user_id,
      details: { role: data.role, branch_id: nextBranchId, permissions: data.permissions, active: data.is_active },
    });
    return { ok: true as const };
  });

export const deleteOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await must(context, "orders");
    const scope = await getActorScope(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: o } = await supabaseAdmin
      .from("orders")
      .select("id,status,order_number,branch_id")
      .eq("id", data.id)
      .maybeSingle();
    if (!o) return { ok: false as const, error: "الطلب غير موجود" };
    if (!scope.isOwner && (!scope.branchId || o.branch_id !== scope.branchId)) {
      return { ok: false as const, error: "غير مصرح بحذف طلب من فرع آخر" };
    }
    if (o.status !== "completed" && o.status !== "cancelled")
      return { ok: false as const, error: "يمكن حذف الطلبات المكتملة أو الملغاة فقط" };
    const { data: recs } = await supabaseAdmin.from("payment_receipts").select("file_path").eq("order_id", o.id);
    if (recs?.length) await supabaseAdmin.storage.from("receipts").remove(recs.map((r) => r.file_path));
    await supabaseAdmin.from("payment_receipts").delete().eq("order_id", o.id);
    await supabaseAdmin.from("order_items").delete().eq("order_id", o.id);
    const { error } = await supabaseAdmin.from("orders").delete().eq("id", o.id);
    if (error) return { ok: false as const, error: "تعذر حذف الطلب" };
    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      actor_email: (context.claims as any)?.email ?? null,
      action: "حذف طلب",
      entity: "orders",
      entity_id: o.id,
      details: { order: o.order_number },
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
    const scope = await getActorScope(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: s, error: staffError } = await supabaseAdmin
      .from("staff")
      .select("email, branch_id, role")
      .eq("user_id", data.user_id)
      .maybeSingle();
    const { data: targetAdmins, error: roleError } = await supabaseAdmin
      .from("user_roles")
      .select("id")
      .eq("user_id", data.user_id)
      .eq("role", "admin");
    if (staffError || roleError) return { ok: false as const, error: "تعذر التحقق من حساب الموظف" };
    if (!scope.isOwner && (!scope.branchId || s?.branch_id !== scope.branchId)) {
      return { ok: false as const, error: "غير مصرح بحذف موظف من فرع آخر" };
    }
    if (!scope.isOwner && s?.role === "branch_manager") {
      return { ok: false as const, error: "حذف مدير فرع متاح للمالك فقط" };
    }
    const targetError = staffTargetError("delete", context.userId, data.user_id, !!s, !!targetAdmins?.length);
    if (targetError) return { ok: false as const, error: targetError };

    await supabaseAdmin
      .from("branches")
      .update({ manager_user_id: null, updated_at: new Date().toISOString() })
      .eq("manager_user_id", data.user_id);

    await supabaseAdmin.from("staff_permissions").delete().eq("user_id", data.user_id);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", data.user_id);
    const { error } = await supabaseAdmin.from("staff").delete().eq("user_id", data.user_id);
    if (error) return { ok: false as const, error: "تعذر حذف الموظف من قاعدة البيانات" };

    try {
      await supabaseAdmin.auth.admin.deleteUser(data.user_id);
    } catch {
      // الاستمرار في حال كان الحساب محذوفاً بالفعل من Auth
    }

    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      actor_email: (context.claims as any)?.email ?? null,
      action: "حذف موظف نهائياً",
      entity: "staff",
      entity_id: data.user_id,
      details: { email: s?.email ?? null },
    });
    return { ok: true as const };
  });

export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;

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

    await supabaseAdmin.from("staff_permissions").delete().eq("user_id", userId);
    await supabaseAdmin.from("staff").delete().eq("user_id", userId);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", userId);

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
    const scope = await getActorScope(context);
    if (!scope.isOwner) return { removed: 0 };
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

export const getStaffInviteCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      branch_id: z.string().uuid().optional(),
    }).optional().parse(d),
  )
  .handler(async ({ data, context }) => {
    await must(context, "staff");
    const scope = await getActorScope(context);
    const targetBranchId = scope.isOwner ? data?.branch_id : scope.branchId;
    if (!targetBranchId) return { ok: true as const, code: "", branch_id: null as string | null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("branch_invite_codes")
      .select("code, branch_id")
      .eq("branch_id", targetBranchId)
      .maybeSingle();
    if (error) throw new Error("تعذر تحميل رمز الانضمام");
    return { ok: true as const, code: row?.code ?? "", branch_id: targetBranchId };
  });

export const updateStaffInviteCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      branch_id: z.string().uuid(),
      code: z.string().trim().min(3, "الكود يجب أن يتكون من 3 أحرف على الأقل").max(30),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await must(context, "staff");
    const scope = await getActorScope(context);
    if (!scope.isOwner && scope.branchId !== data.branch_id) {
      return { ok: false as const, error: "لا يمكنك تعديل رمز فرع آخر" };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const cleanCode = data.code.trim().toUpperCase();
    const { error } = await supabaseAdmin
      .from("branch_invite_codes")
      .upsert({ branch_id: data.branch_id, code: cleanCode, updated_at: new Date().toISOString() });
    if (error) {
      if (error.code === "23505") {
        return { ok: false as const, error: "هذا الرمز مستخدم لفرع آخر بالفعل، اختر رمزاً مختلفاً" };
      }
      return { ok: false as const, error: "تعذر حفظ الكود الجديد" };
    }
    return { ok: true as const, code: cleanCode, branch_id: data.branch_id };
  });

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
    const cleanCode = data.code.trim().toUpperCase();
    if (!cleanCode) {
      return { ok: false as const, error: "رمز التفعيل مطلوب" };
    }

    const { data: inviteRows, error: inviteError } = await supabaseAdmin
      .from("branch_invite_codes")
      .select("branch_id, code");
    const matchedInvite = (inviteRows ?? []).find((r) => inviteCodeMatches(r.code, cleanCode));
    if (inviteError || !matchedInvite) {
      return { ok: false as const, error: "رمز التفعيل غير صحيح، يرجى مراجعة إدارة الفرع للحصول على الرمز الحالي" };
    }

    const { data: targetBranch } = await supabaseAdmin
      .from("branches")
      .select("id, name, is_active")
      .eq("id", matchedInvite.branch_id)
      .maybeSingle();

    if (!targetBranch || !targetBranch.is_active) {
      return { ok: false as const, error: "الفرع المرتبط بهذا الرمز موقوف حالياً" };
    }

    let userId: string | null = null;
    for (let page = 1; page <= 20 && !userId; page++) {
      const { data: list, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
      if (error) break;
      userId = list.users.find((u) => u.email?.toLowerCase() === data.email.toLowerCase())?.id ?? null;
      if (list.users.length < 200) break;
    }

    if (userId) {
      return {
        ok: false as const,
        error: "هذا البريد الإلكتروني مسجل مسبقاً في النظام. إذا نسيت كلمة المرور، يرجى استخدام خيار (نسيت كلمة المرور) في شاشة الدخول.",
      };
    }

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
      branch_id: targetBranch.id,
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
      action: "انضمام موظف جديد بكود دعوة الفرع",
      entity: "staff",
      entity_id: userId,
      branch_id: targetBranch.id,
      details: { role: defaultRole, branch_id: targetBranch.id, branch_name: targetBranch.name, permissions: defaultPerms },
    });

    return { ok: true as const };
  });
