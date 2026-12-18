import { useId } from "react";
import { ChevronDown } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useParentChild } from "@/app/parent-child-context";
import { cn, initialsOf } from "@/lib/utils";

interface ChildSwitcherProps {
  className?: string;
  compact?: boolean;
}

/** Child Switcher shared by Parent Dashboard, Fees and Academics. */
export function ChildSwitcher({ className, compact = false }: ChildSwitcherProps) {
  const { children, selectedChild, selectedChildId, setSelectedChildId, isLoading } = useParentChild();
  const selectId = useId();

  if (isLoading || !selectedChild) {
    return (
      <div className={cn("h-[72px] w-full animate-pulse rounded-xl border border-border bg-muted/50 sm:w-72", className)} />
    );
  }

  return (
    <div className={cn("flex items-center gap-3 rounded-xl border border-border bg-white p-2.5 shadow-[var(--shadow-card)]", className)}>
      <Avatar className="size-10 shrink-0">
        <AvatarFallback className="bg-navy-soft text-navy">{initialsOf(selectedChild.label)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        {!compact ? (
          <Label htmlFor={selectId} className="mb-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            Child
          </Label>
        ) : null}
        <Select value={selectedChildId} onValueChange={setSelectedChildId}>
          <SelectTrigger
            id={selectId}
            aria-label="Switch child"
            className="h-11 min-h-11 border-0 bg-transparent px-0 py-0 text-sm font-semibold text-navy shadow-none focus-visible:ring-0 focus-visible:ring-offset-0 [&>svg]:ml-1 [&>svg]:text-navy"
          >
            <SelectValue placeholder="Choose child" />
          </SelectTrigger>
          <SelectContent>
            {children.map((child) => (
              <SelectItem key={child.studentId} value={child.studentId}>
                {child.label} — {child.className}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!compact ? (
          <p className="flex items-center gap-1 text-[12px] text-muted-foreground">
            {selectedChild.className} · {selectedChild.admissionNo}
            <ChevronDown className="hidden size-3" aria-hidden="true" />
          </p>
        ) : null}
      </div>
    </div>
  );
}
