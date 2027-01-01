import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
const reportSchema = z.object({
  totalOrdersCount: z.number(), completedCount: z.number(), cancelledCount: z.number(),
  grossSales: z.number(), totalDiscounts: z.number(), netSales: z.number(), avgOrderValue: z.number(),
  todayRevenue: z.number(), active: z.number(), pending: z.number(), counts: z.record(z.number()),
  latest: z.array(z.object({ id: z.string(), order_number: z.string(), customer_name: z.string(), total: z.number(), status: z.enum(["new","awaiting_payment","awaiting_verification","payment_confirmed","preparing","ready","completed","cancelled"]), created_at: z.string() })),
  bestSellers: z.array(z.object({ name: z.string(), qty: z.number(), revenue: z.number() })),
});
export async function fetchBranchReport(branchId: string, since: string) {
  const { data, error } = await supabase.rpc("admin_branch_report", { _branch_id: branchId === "legacy" ? null! : branchId, _since: since });
  if (error) throw error;
  return reportSchema.parse(data);
}
