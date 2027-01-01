import { toast } from "sonner";
import { BranchPicker } from "./BranchPicker";
import { fetchBranchReport } from "@/lib/branch-report";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, TrendingUp, AlertCircle, ShoppingBag, DollarSign, Percent } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice, DEFAULT_SETTINGS, settingsQuery } from "@/lib/site";
import { AdminCard } from "./shared";
import { Button } from "@/components/ui/button";

type DateRange = "today" | "week" | "month" | "all";

export function AdminAnalytics() {
  const [branchId, setBranchId] = useState("");
  const [exporting, setExporting] = useState(false);
  const [range, setRange] = useState<DateRange>("week");
  const { data: settings = DEFAULT_SETTINGS } = useQuery(settingsQuery);

  function rangeStart() {
    const since = new Date();
    if (range === "today") since.setHours(0, 0, 0, 0);
    else if (range === "week") since.setDate(since.getDate() - 7);
    else if (range === "month") since.setDate(since.getDate() - 30);
    else since.setTime(0);
    return since.toISOString();
  }
  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin", "analytics", branchId, range],
    enabled: Boolean(branchId),
    queryFn: () => fetchBranchReport(branchId, rangeStart()),
  });

  async function exportCSV() {
    if (!branchId || exporting) return;
    setExporting(true);
    try {
      const rows: string[] = [];
      const since = rangeStart();
      let offset = 0;
      while (true) {
        let q = supabase.from("orders")
          .select("id,order_number,total,subtotal,discount,created_at")
          .gte("created_at", since).neq("status", "cancelled")
          .or("payment_status.eq.confirmed,status.eq.completed")
          .order("created_at", { ascending: false }).order("id", { ascending: false })
          .range(offset, offset + 199);
        q = branchId === "legacy" ? q.is("branch_id", null) : q.eq("branch_id", branchId);
        const { data: page, error } = await q;
        if (error) throw error;
        if (!page?.length) break;
        for (const o of page) rows.push([o.order_number, o.subtotal || o.total, o.discount || 0, o.total, new Date(o.created_at).toLocaleString("ar-SA")].map(v => `"${String(v).replaceAll('"', '""')}"`).join(","));
        offset += page.length;
      }
      const csv = "\uFEFFرقم الطلب,المجموع الفرعي,الخصم,الصافي الإجمالي,التاريخ والوقت\n" + rows.join("\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `sales-report-${branchId}-${range}-${new Date().toISOString().slice(0,10)}.csv`;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch { toast.error("تعذر تصدير التقرير؛ لم يتم تنزيل تقرير ناقص"); }
    finally { setExporting(false); }
  }

  return (
    <div className="space-y-6">
      <BranchPicker value={branchId} onChange={setBranchId} includeLegacy />
      {isError && <p className="text-destructive">تعذر تحميل تقرير الفرع</p>}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* فلاتر الفترة الزمنية */}
        <div className="flex rounded-full border border-border bg-card p-1 text-xs">
          {(
            [
              { id: "today", label: "اليوم" },
              { id: "week", label: "آخر 7 أيام" },
              { id: "month", label: "آخر 30 يوماً" },
              { id: "all", label: "الكل" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setRange(t.id)}
              className={`rounded-full px-4 py-1.5 transition font-medium ${
                range === t.id ? "bg-deep text-deep-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Button onClick={exportCSV} variant="outline" size="sm" disabled={!data?.completedCount || exporting}>
          <Download className="ml-2 h-4 w-4" /> تصدير تقرير المبيعات (CSV)
        </Button>
      </div>

      {isLoading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-deep" />
        </div>
      ) : (
        <>
          {/* بطاقات المؤشرات المالية الرئيسية */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
              <div className="flex items-center justify-between text-muted-foreground text-sm">
                <span>إجمالي المبيعات (Net)</span>
                <DollarSign className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-deep dark:text-foreground">
                {formatPrice(data?.netSales ?? 0, settings.currency)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                المبيعات الإجمالية قبل الخصم: {formatPrice(data?.grossSales ?? 0, settings.currency)}
              </p>
            </div>

            <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
              <div className="flex items-center justify-between text-muted-foreground text-sm">
                <span>الطلبات المكتملة</span>
                <ShoppingBag className="h-5 w-5 text-blue-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-deep dark:text-foreground">
                {data?.completedCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                الطلبات الملغاة: {data?.cancelledCount ?? 0} طلب
              </p>
            </div>

            <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
              <div className="flex items-center justify-between text-muted-foreground text-sm">
                <span>إجمالي الخصومات الممنوحة</span>
                <Percent className="h-5 w-5 text-amber-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-coffee">
                {formatPrice(data?.totalDiscounts ?? 0, settings.currency)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">من الكوبونات والعروض الترويجية</p>
            </div>

            <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
              <div className="flex items-center justify-between text-muted-foreground text-sm">
                <span>متوسط قيمة الطلب (AOV)</span>
                <TrendingUp className="h-5 w-5 text-sky" />
              </div>
              <p className="mt-2 text-3xl font-bold text-deep dark:text-foreground">
                {formatPrice(data?.avgOrderValue ?? 0, settings.currency)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">معدل إنفاق العميل للطلب الواحد</p>
            </div>
          </div>

          {/* تنبيه احتساب التكلفة وصافي الأرباح */}
          <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
            <span>
              <strong>ملاحظة الأرباح:</strong> يتم احتساب الإيرادات وصافي المبيعات بدقة بناءً على الطلبات المؤكدة فقط واستبعاد الطلبات الملغاة. لمعرفة صافي الأرباح الدقيق، يلزم إضافة حقل تكلفة التوريد للمنتجات.
            </span>
          </div>

          {/* قائمة المنتجات الأكثر طلباً ومبيعاً */}
          <AdminCard title="المنتجات الأكثر مبيعاً وإيراداً">
            {!data?.bestSellers.length ? (
              <p className="py-6 text-center text-muted-foreground text-sm">لا توجد بيانات مبيعات في الفترة المحددة.</p>
            ) : (
              <div className="space-y-4">
                {data.bestSellers.map((item, idx) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex justify-between text-sm font-semibold">
                      <span>
                        <span className="text-muted-foreground ml-2">#{idx + 1}</span>
                        {item.name}
                      </span>
                      <span>
                        {formatPrice(item.revenue, settings.currency)}{" "}
                        <span className="text-xs text-muted-foreground font-normal">({item.qty} قطعة)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full bg-coffee transition-all"
                        style={{
                          width: `${(item.revenue / (data.bestSellers[0]?.revenue || 1)) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </AdminCard>
        </>
      )}
    </div>
  );
}
