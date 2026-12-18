import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { mockApi } from "@/lib/mock";
import type { ParentChild } from "@/types";

const SELECTED_CHILD_KEY = "lighthouse.parent_selected_child";

interface ParentChildContextValue {
  children: ParentChild[];
  selectedChildId: string;
  selectedChild: ParentChild | null;
  setSelectedChildId: (id: string) => void;
  isLoading: boolean;
}

const ParentChildContext = createContext<ParentChildContextValue | null>(null);

/** Shares the chosen child across Parent Dashboard, Fees and Academics. */
export function ParentChildProvider({ children: node }: { children: ReactNode }) {
  const query = useQuery({
    queryKey: ["parent-children"],
    queryFn: () => mockApi.getParentChildren(),
    staleTime: 30_000,
  });
  const children = useMemo(() => query.data ?? [], [query.data]);

  const [selectedChildId, setSelectedId] = useState<string>(() => {
    const stored = localStorage.getItem(SELECTED_CHILD_KEY);
    return stored || "s-folake";
  });

  const setSelectedChildId = useCallback((id: string) => {
    localStorage.setItem(SELECTED_CHILD_KEY, id);
    setSelectedId(id);
  }, []);

  const selectedChild = useMemo(
    () => children.find((child) => child.studentId === selectedChildId) ?? children[0] ?? null,
    [children, selectedChildId],
  );

  const value = useMemo<ParentChildContextValue>(
    () => ({
      children,
      selectedChildId: selectedChild?.studentId ?? selectedChildId,
      selectedChild,
      setSelectedChildId,
      isLoading: query.isLoading,
    }),
    [children, selectedChild, selectedChildId, setSelectedChildId, query.isLoading],
  );

  return <ParentChildContext.Provider value={value}>{node}</ParentChildContext.Provider>;
}

export function useParentChild(): ParentChildContextValue {
  const context = useContext(ParentChildContext);
  if (!context) throw new Error("useParentChild must be used inside <ParentChildProvider>.");
  return context;
}
