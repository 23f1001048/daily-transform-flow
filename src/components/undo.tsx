import type { ReactNode } from "react";
import { toast } from "sonner";
import type { QueryClient } from "@tanstack/react-query";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { db, type TableName } from "@/lib/data";

export function ConfirmDelete({ trigger, title, description, onConfirm }: { trigger: ReactNode; title: string; description: string; onConfirm: () => void }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onConfirm}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type Snapshot = { table: TableName; rows: Record<string, unknown>[] };

/**
 * Deletes rows (children first) and shows an Undo toast that re-inserts the exact rows,
 * ids included. `groups` must be ordered parent → children; deletion runs in reverse.
 */
export async function deleteWithUndo(qc: QueryClient, label: string, groups: Snapshot[]) {
  const refresh = () => groups.forEach((g) => qc.invalidateQueries({ queryKey: [g.table] }));
  try {
    for (const g of [...groups].reverse()) {
      const ids = g.rows.map((r) => r["id"] as string);
      if (!ids.length) continue;
      const { error } = await db.from(g.table).delete().in("id", ids);
      if (error) throw error;
    }
  } catch (e) {
    refresh();
    toast.error((e as { message?: string }).message ?? "Could not delete");
    return;
  }
  refresh();
  toast.success(`${label} deleted`, {
    duration: 8000,
    action: {
      label: "Undo",
      onClick: async () => {
        for (const g of groups) {
          if (!g.rows.length) continue;
          const { error } = await db.from(g.table).insert(g.rows);
          if (error) { toast.error(`Undo failed: ${error.message}`); refresh(); return; }
        }
        refresh();
        toast.success(`${label} restored`);
      },
    },
  });
}
