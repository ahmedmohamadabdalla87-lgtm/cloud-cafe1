import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { listPublicBranches } from "./branches.functions";

export type PublicBranch = {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  whatsapp: string;
  opening_hours: string;
  is_main: boolean;
  orders_enabled: boolean;
  theme_primary?: string | null;
  theme_deep?: string | null;
  theme_accent?: string | null;
    theme_bg?: string | null;
  hero_image_url?: string | null;
};

type BranchCtx = {
  branches: PublicBranch[];
  branch: PublicBranch | null;
  branchId: string | null;
  setBranchId: (id: string) => void;
  isLoading: boolean;
  needsChoice: boolean;
  dismissChoice: () => void;
};

const STORAGE_KEY = "cloud-selected-branch";
const Context = createContext<BranchCtx>({
  branches: [],
  branch: null,
  branchId: null,
  setBranchId: () => {},
  isLoading: true,
  needsChoice: false,
  dismissChoice: () => {},
});

export function BranchProvider({ children }: { children: ReactNode }) {
  const fetchBranches = useServerFn(listPublicBranches);
  const { data: branches = [], isLoading } = useQuery({
    queryKey: ["public", "branches"],
    queryFn: () => fetchBranches() as Promise<PublicBranch[]>,
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [needsChoice, setNeedsChoice] = useState(false);

  useEffect(() => {
    if (branches.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("branch");
    if (fromUrl) {
      const matched = branches.find((b) => b.id === fromUrl || b.code.toLowerCase() === fromUrl.toLowerCase());
      if (matched) {
        setSelectedId(matched.id);
        localStorage.setItem(STORAGE_KEY, matched.id);
        setNeedsChoice(false);
        return;
      }
    }
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && branches.some((b) => b.id === saved)) {
      setSelectedId(saved);
      setNeedsChoice(false);
      return;
    }
    const def = branches.find((b) => b.is_main) ?? branches[0];
    if (def) setSelectedId(def.id);
    if (branches.length > 1) {
      setNeedsChoice(true);
    }
  }, [branches]);

  function setBranchId(id: string) {
    if (!branches.some((b) => b.id === id)) return;
    setSelectedId(id);
    localStorage.setItem(STORAGE_KEY, id);
    setNeedsChoice(false);
  }

  function dismissChoice() {
    if (selectedId) localStorage.setItem(STORAGE_KEY, selectedId);
    setNeedsChoice(false);
  }

  const branch = useMemo(
    () => branches.find((b) => b.id === selectedId) ?? branches.find((b) => b.is_main) ?? branches[0] ?? null,
    [branches, selectedId],
  );

  return (
    <Context.Provider
      value={{
        branches,
        branch,
        branchId: branch?.id ?? null,
        setBranchId,
        isLoading,
        needsChoice,
        dismissChoice,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useBranch() {
  return useContext(Context);
}
