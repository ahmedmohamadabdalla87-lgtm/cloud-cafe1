import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function getAccess(ctx: { supabase: any; userId: string }) {
  const { data: owner } = await ctx.supabase.rpc("is_owner", { _uid: ctx.userId });
  if (owner) return { isOwner: true, branchId: null as string | null, isBranchManager: false };

  const { data: me } = await ctx.supabase
    .from("staff")
    .select("branch_id, role, is_active")
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (!me || !me.is_active) throw new Error("غير مصرح");
  return {
    isOwner: false,
    branchId: me.branch_id as string | null,
    isBranchManager: me.role === "branch_manager",
  };
}

const optionalHex = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => {
    if (!v) return null;
    const normalized = v.toUpperCase();
    return /^#[0-9A-F]{6}$/.test(normalized) ? normalized : "__INVALID__";
  })
  .refine((v) => v !== "__INVALID__", { message: "صيغة اللون غير صحيحة" });

const branchFieldsSchema = z.object({
  name: z.string().trim().min(2, "اسم الفرع مطلوب").max(100),
  address: z.string().trim().max(250).default(""),
  phone: z.string().trim().max(40).default(""),
  whatsapp: z.string().trim().max(40).default(""),
  opening_hours: z.string().trim().max(120).default(""),
  theme_primary: optionalHex.default(null),
  theme_deep: optionalHex.default(null),
  theme_accent: optionalHex.default(null),
  theme_bg: optionalHex.default(null),
  hero_image_url: z.string().trim().max(600).optional().nullable().transform((v) => v || null),
});


export const listPublicBranches = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("branches")
    .select("id, name, code, address, phone, whatsapp, opening_hours, is_main, orders_enabled, theme_primary, theme_deep, theme_accent, theme_bg, hero_image_url")
    .eq("is_active", true)
    .order("is_main", { ascending: false })
    .order("created_at", { ascending: true });

  if (error) return [];
  return data ?? [];
});

export const listBranches = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const access = await getAccess(context);
    const q = context.supabase
      .from("branches")
      .select("*")
      .order("is_main", { ascending: false })
      .order("created_at", { ascending: true });

    const { data, error } = access.isOwner
      ? await q
      : await q.eq("id", access.branchId ?? "00000000-0000-0000-0000-000000000000");

    if (error) throw new Error("تعذر تحميل الفروع");
    return {
      ok: true as const,
      isOwner: access.isOwner,
      myBranchId: access.branchId,
      isBranchManager: access.isBranchManager,
      branches: data ?? [],
    };
  });

export const createBranch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    branchFieldsSchema
      .extend({
        code: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9_-]{2,20}$/, "الرمز يجب أن يكون حروفاً إنجليزية أو أرقاماً (2-20)"),
        copy_menu: z.boolean().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const access = await getAccess(context);
    if (!access.isOwner) return { ok: false as const, error: "إضافة الفروع متاحة للمالك فقط" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin
      .from("branches")
      .insert({
        name: data.name,
        code: data.code,
        address: data.address,
        phone: data.phone,
        whatsapp: data.whatsapp,
        opening_hours: data.opening_hours,
        theme_primary: data.theme_primary,
        theme_deep: data.theme_deep,
        theme_accent: data.theme_accent,
        is_main: false,
        is_active: true,
        orders_enabled: true,
        theme_bg: data.theme_bg,
        hero_image_url: data.hero_image_url,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") return { ok: false as const, error: "رمز الفرع مستخدم مسبقاً" };
      return { ok: false as const, error: "تعذر إنشاء الفرع" };
    }

    await supabaseAdmin.from("branch_settings").insert({ branch_id: created.id }).select("branch_id").maybeSingle();

    let copyResult: any = null;
    if (data.copy_menu) {
      const { data: res } = await supabaseAdmin.rpc("copy_menu_from_main_branch", {
        _target_branch_id: created.id,
      });
      copyResult = res;
    }

    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      actor_email: (context.claims as any)?.email ?? null,
      action: data.copy_menu ? "إضافة فرع جديد مع نسخ المنيو" : "إضافة فرع جديد",
      entity: "branches",
      entity_id: created.id,
      branch_id: created.id,
      details: { name: created.name, code: created.code, copy_menu: data.copy_menu, copied: copyResult },
    });

    return { ok: true as const, branch: created, copied: copyResult };
  });

export const copyMenuFromMain = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ branch_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await getAccess(context);
    if (!access.isOwner) return { ok: false as const, error: "نسخ المنيو متاح للمالك فقط" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: res, error } = await supabaseAdmin.rpc("copy_menu_from_main_branch", {
      _target_branch_id: data.branch_id,
    });
    if (error) return { ok: false as const, error: error.message || "تعذر نسخ المنيو" };
    if (!res?.ok) return { ok: false as const, error: res?.error || "تعذر نسخ المنيو" };
    return { ok: true as const, result: res };
  });

export const updateBranch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    branchFieldsSchema
      .extend({
        id: z.string().uuid(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const access = await getAccess(context);
    if (!access.isOwner && !(access.isBranchManager && access.branchId === data.id)) {
      return { ok: false as const, error: "غير مصرح بتعديل هذا الفرع" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("branches")
      .update({
        name: data.name,
        address: data.address,
        phone: data.phone,
        whatsapp: data.whatsapp,
        opening_hours: data.opening_hours,
        theme_primary: data.theme_primary,
        theme_deep: data.theme_deep,
        theme_accent: data.theme_accent,
        updated_at: new Date().toISOString(),   
        theme_bg: data.theme_bg,
        hero_image_url: data.hero_image_url,

      })
      .eq("id", data.id);

    if (error) return { ok: false as const, error: "تعذر حفظ بيانات الفرع" };

    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      actor_email: (context.claims as any)?.email ?? null,
      action: "تعديل بيانات فرع",
      entity: "branches",
      entity_id: data.id,
      branch_id: data.id,
      details: {
        name: data.name,
        theme_primary: data.theme_primary,
        theme_deep: data.theme_deep,
        theme_accent: data.theme_accent,
      },
    });

    return { ok: true as const };
  });

export const toggleBranchOrders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), orders_enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await getAccess(context);
    if (!access.isOwner && access.branchId !== data.id) {
      return { ok: false as const, error: "غير مصرح بتغيير حالة طلبات هذا الفرع" };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("branches")
      .update({ orders_enabled: data.orders_enabled, updated_at: new Date().toISOString() })
      .eq("id", data.id);

    if (error) return { ok: false as const, error: "تعذر تحديث حالة استقبال الطلبات" };
    return { ok: true as const };
  });

export const toggleBranchActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), is_active: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const access = await getAccess(context);
    if (!access.isOwner) return { ok: false as const, error: "تفعيل أو إيقاف الفروع متاح للمالك فقط" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: branch } = await supabaseAdmin
      .from("branches")
      .select("id, name, is_main")
      .eq("id", data.id)
      .maybeSingle();

    if (!branch) return { ok: false as const, error: "الفرع غير موجود" };
    if (branch.is_main && !data.is_active) {
      return { ok: false as const, error: "لا يمكن إيقاف الفرع الرئيسي" };
    }

    const { error } = await supabaseAdmin
      .from("branches")
      .update({ is_active: data.is_active, updated_at: new Date().toISOString() })
      .eq("id", data.id);

    if (error) return { ok: false as const, error: "تعذر تغيير حالة الفرع" };

    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      actor_email: (context.claims as any)?.email ?? null,
      action: data.is_active ? "تفعيل فرع" : "إيقاف فرع",
      entity: "branches",
      entity_id: data.id,
      branch_id: data.id,
      details: { name: branch.name, is_active: data.is_active },
    });

    return { ok: true as const };
  });

export const assignBranchManager = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ branch_id: z.string().uuid(), manager_user_id: z.string().uuid().nullable() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const access = await getAccess(context);
    if (!access.isOwner) return { ok: false as const, error: "تعيين مدير الفرع متاح للمالك فقط" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: branch } = await supabaseAdmin
      .from("branches")
      .select("id, name")
      .eq("id", data.branch_id)
      .maybeSingle();
    if (!branch) return { ok: false as const, error: "الفرع غير موجود" };

    if (data.manager_user_id) {
      const { data: st } = await supabaseAdmin
        .from("staff")
        .select("user_id, email, is_active")
        .eq("user_id", data.manager_user_id)
        .maybeSingle();
      if (!st || !st.is_active) {
        return { ok: false as const, error: "الموظف غير موجود أو غير مفعّل" };
      }

      const { error: staffErr } = await supabaseAdmin
        .from("staff")
        .update({ branch_id: data.branch_id, role: "branch_manager" })
        .eq("user_id", data.manager_user_id);
      if (staffErr) return { ok: false as const, error: "تعذر تحديث بيانات المدير" };

      const managerPerms = ["orders", "kitchen", "payments", "staff", "products", "discounts", "banks", "content", "settings", "logs"];
      await supabaseAdmin.from("staff_permissions").delete().eq("user_id", data.manager_user_id);
      await supabaseAdmin
        .from("staff_permissions")
        .insert(managerPerms.map((p) => ({ user_id: data.manager_user_id!, permission: p })));
    }

    const { error } = await supabaseAdmin
      .from("branches")
      .update({ manager_user_id: data.manager_user_id, updated_at: new Date().toISOString() })
      .eq("id", data.branch_id);

    if (error) return { ok: false as const, error: "تعذر تعيين مدير الفرع" };

    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      actor_email: (context.claims as any)?.email ?? null,
      action: "تعيين مدير فرع",
      entity: "branches",
      entity_id: data.branch_id,
      branch_id: data.branch_id,
      details: { branch: branch.name, manager_user_id: data.manager_user_id },
    });

    return { ok: true as const };
  });

export const getBranchDeleteInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await getAccess(context);
    if (!access.isOwner) return { ok: false as const, error: "حذف الفروع متاح للمالك فقط" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: branch } = await supabaseAdmin
      .from("branches")
      .select("id, name, is_main")
      .eq("id", data.id)
      .maybeSingle();

    if (!branch) return { ok: false as const, error: "الفرع غير موجود" };
    if (branch.is_main) return { ok: false as const, error: "لا يمكن حذف الفرع الرئيسي" };

    const [ordersRes, staffRes, productsRes] = await Promise.all([
      supabaseAdmin.from("orders").select("id", { count: "exact", head: true }).eq("branch_id", data.id),
      supabaseAdmin.from("staff").select("user_id", { count: "exact", head: true }).eq("branch_id", data.id),
      supabaseAdmin.from("products").select("id", { count: "exact", head: true }).eq("branch_id", data.id),
    ]);

    return {
      ok: true as const,
      orders: ordersRes.count ?? 0,
      staff: staffRes.count ?? 0,
      products: productsRes.count ?? 0,
    };
  });

export const deleteBranch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const access = await getAccess(context);
    if (!access.isOwner) return { ok: false as const, error: "حذف الفروع متاح للمالك فقط" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: branch } = await supabaseAdmin
      .from("branches")
      .select("id, name, code, is_main")
      .eq("id", data.id)
      .maybeSingle();

    if (!branch) return { ok: false as const, error: "الفرع غير موجود" };
    if (branch.is_main) return { ok: false as const, error: "لا يمكن حذف الفرع الرئيسي" };

    const [ordersRes, staffRes] = await Promise.all([
      supabaseAdmin.from("orders").select("id", { count: "exact", head: true }).eq("branch_id", data.id),
      supabaseAdmin.from("staff").select("user_id", { count: "exact", head: true }).eq("branch_id", data.id),
    ]);

    const ordersCount = ordersRes.count ?? 0;
    const staffCount = staffRes.count ?? 0;
    if (ordersCount > 0 || staffCount > 0) {
      return {
        ok: false as const,
        error: `لا يمكن حذف هذا الفرع لوجود ${ordersCount} طلب و ${staffCount} موظف مرتبطين به. أوقف الفرع أو انقل الموظفين أولاً.`,
      };
    }

    const { data: branchProducts } = await supabaseAdmin
      .from("products")
      .select("id")
      .eq("branch_id", data.id);
    const productIds = (branchProducts ?? []).map((p: { id: string }) => p.id);

    if (productIds.length > 0) {
      await supabaseAdmin.from("product_options").delete().in("product_id", productIds);
    }

    await supabaseAdmin.from("product_options").delete().eq("branch_id", data.id);
    await supabaseAdmin.from("products").delete().eq("branch_id", data.id);
    await supabaseAdmin.from("categories").delete().eq("branch_id", data.id);
    await supabaseAdmin.from("bank_accounts").delete().eq("branch_id", data.id);
    await supabaseAdmin.from("promo_codes").delete().eq("branch_id", data.id);
    await supabaseAdmin.from("cafe_tables").delete().eq("branch_id", data.id);
    await supabaseAdmin.from("gallery").delete().eq("branch_id", data.id);
    await supabaseAdmin.from("reviews").delete().eq("branch_id", data.id);
    await supabaseAdmin.from("branch_invite_codes").delete().eq("branch_id", data.id);
    await supabaseAdmin.from("branch_settings").delete().eq("branch_id", data.id);
    await supabaseAdmin.from("activity_log").update({ branch_id: null }).eq("branch_id", data.id);

    const { error } = await supabaseAdmin.from("branches").delete().eq("id", data.id);
    if (error) return { ok: false as const, error: "تعذر حذف الفرع" };

    await supabaseAdmin.from("activity_log").insert({
      actor_id: context.userId,
      actor_email: (context.claims as any)?.email ?? null,
      action: "حذف فرع",
      entity: "branches",
      entity_id: data.id,
      branch_id: null,
      details: { name: branch.name, code: branch.code },
    });

    return { ok: true as const };
  });
