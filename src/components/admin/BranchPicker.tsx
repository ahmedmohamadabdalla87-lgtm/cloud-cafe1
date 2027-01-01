import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { Building2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listBranches } from "@/lib/branches.functions";

export function useAdminBranch(selected: string, onChange: (id: string) => void) {
  const fetchBranches = useServerFn(listBranches);
  const { data } = useQuery({
    queryKey: ["admin", "branches"],
    queryFn: () => fetchBranches(),
  });
  const branches = (data?.branches ?? []) as { id: string; name: string; code: string; is_main: boolean; is_active: boolean }[];
  const isOwner = data?.isOwner ?? false;
  const myBranchId = data?.myBranchId ?? null;

  useEffect(() => {
    if (!isOwner && myBranchId && selected !== myBranchId) {
      onChange(myBranchId);
      return;
    }
    if (!selected && branches.length > 0) {
      const def = branches.find((b) => b.is_main) ?? branches[0];
      if (def) onChange(def.id);
    }
  }, [branches, isOwner, myBranchId, selected, onChange]);

  return { branches, isOwner, myBranchId };
}

export function BranchPicker({
  value,
  onChange,
  includeLegacy = false,
}: {
  value: string;
  onChange: (id: string) => void;
  includeLegacy?: boolean;
}) {
  const { branches, isOwner } = useAdminBranch(value, onChange);
  const current = branches.find((b) => b.id === value);

  if (branches.length === 0) return null;
  if (!isOwner) {
    return (
      <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-xs font-semibold text-deep">
        <Building2 className="h-3.5 w-3.5 text-sky" />
        <span>الفرع: {current?.name ?? "..."}</span>
      </div>
    );
  }

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-muted/40 p-3">
      <Building2 className="h-4 w-4 text-sky shrink-0" />
      <span className="text-xs font-semibold text-muted-foreground">عرض وإدارة فرع:</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label="عرض وإدارة فرع" className="w-60 max-w-full bg-card">
          <SelectValue placeholder="اختر الفرع" />
        </SelectTrigger>
        <SelectContent>
          {includeLegacy && <SelectItem value="legacy">طلبات قديمة (بلا فرع)</SelectItem>}
          {branches.map((b) => (
            <SelectItem key={b.id} value={b.id}>
              {b.name} ({b.code})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
