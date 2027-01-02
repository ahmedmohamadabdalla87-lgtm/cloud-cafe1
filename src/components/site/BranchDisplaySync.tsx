import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useBranch } from "@/lib/branch";
import {
  DEFAULT_SETTINGS,
  branchSettingsQuery,
  mergeBranchSettings,
  settingsQuery,
} from "@/lib/site";
import { saveBranchDisplay, type BranchDisplay } from "@/lib/branch-display";

// يحفظ ما يراه الزبون فعلياً في الفرع الحالي، حتى يُعاد رسمه فوراً في الزيارة التالية
// دون انتظار رد الخادم.
export function BranchDisplaySync() {
  const { branch, branchId, setDisplay } = useBranch();
  const { data: base = DEFAULT_SETTINGS, isPending: basePending } = useQuery(settingsQuery);
  const { data: bs, isPending: bsPending } = useQuery(branchSettingsQuery(branchId));
  const lastSaved = useRef<string>("");

  useEffect(() => {
    if (!branchId || !branch || basePending || bsPending) return;

    const s = mergeBranchSettings(base, bs, branch);
    const snap: BranchDisplay = {
      branch_id: branchId,
      name: s.name_ar,
      hero_title: s.hero_title,
      hero_description: s.hero_description,
      address: s.address,
      phone: s.phone,
      plus_code: s.plus_code,
      maps_url: s.maps_url,
      rating: Number(s.rating),
      reviews_count: Number(s.reviews_count),
      currency: s.currency,
      hero_image_url: branch.hero_image_url ?? null,
      logo_url: s.logo_url ?? null,
    };

    const key = JSON.stringify(snap);
    if (key !== lastSaved.current) {
      lastSaved.current = key;
      saveBranchDisplay(snap);
    }
    setDisplay(snap);
  }, [branch, branchId, base, bs, basePending, bsPending, setDisplay]);

  return null;
}
