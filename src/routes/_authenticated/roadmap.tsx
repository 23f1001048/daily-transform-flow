import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Check, Pencil, Plus, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { PageHeader, Panel, Empty } from "@/components/kit";
import { ConfirmDelete } from "@/components/undo";
import { db, useChallenge, useCrud, useRows, type FocusItem, type RoadmapPhase } from "@/lib/data";
import { pretty, shift, todayStr } from "@/lib/dates";
import { phaseForDay, rangeIssues, roadmapDay, ROADMAP_DAYS } from "@/lib/roadmap";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/roadmap")({
  head: () => ({ meta: [{ title: "Roadmap — 30-Day Transformation" }, { name: "description", content: "Your 30-day transformation roadmap, phase by phase." }, { property: "og:title", content: "Roadmap — 30-Day Transformation" }, { property: "og:description", content: "Your 30-day transformation roadmap, phase by phase." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

type Status = "past" | "current" | "upcoming";

function Page() {
  const qc = useQueryClient();
  const { challenge, isLoading: cLoading } = useChallenge();
  const phasesQ = useRows<RoadmapPhase>("roadmap_phases", (b) => b.order("start_day").order("sort"));
  const itemsQ = useRows<FocusItem>("roadmap_focus_items", (b) => b.order("sort"));
  const phases = phasesQ.data ?? [];
  const items = itemsQ.data ?? [];
  const seeded = useRef(false);
  const [edit, setEdit] = useState<Partial<RoadmapPhase> | null>(null);

  useEffect(() => {
    if (seeded.current || !phasesQ.isSuccess || phases.length) return;
    seeded.current = true;
    db.rpc("seed_roadmap", { _restore: false }).then(({ data }: { data: boolean | null }) => {
      if (data) { qc.invalidateQueries({ queryKey: ["roadmap_phases"] }); qc.invalidateQueries({ queryKey: ["roadmap_focus_items"] }); }
    });
  }, [phasesQ.isSuccess, phases.length, qc]);

  async function restore() {
    const { error } = await db.rpc("seed_roadmap", { _restore: true });
    if (error) { toast.error(error.message ?? "Couldn't restore the roadmap"); return; }
    qc.invalidateQueries({ queryKey: ["roadmap_phases"] }); qc.invalidateQueries({ queryKey: ["roadmap_focus_items"] });
    toast.success("Default roadmap restored");
  }

  if (cLoading || phasesQ.isLoading) return <Panel><p className="text-sm text-muted-foreground">Loading…</p></Panel>;

  const start = challenge?.start_date;
  const day = start ? roadmapDay(start, todayStr()) : null;
  const current = day != null ? phaseForDay(phases, day) : undefined;
  const status = (p: RoadmapPhase): Status => day == null || day < p.start_day ? "upcoming" : day > p.end_day ? "past" : "current";
  const issues = rangeIssues(phases);
  const ordered = [...phases].sort((a, b) => a.start_day - b.start_day || a.sort - b.sort);

  let subtitle: string;
  if (!start || day == null) subtitle = "Set a challenge start date to place the roadmap on your calendar.";
  else if (day < 1) subtitle = `Starts ${pretty(start)} — in ${1 - day} day${1 - day === 1 ? "" : "s"}.`;
  else if (day > ROADMAP_DAYS) subtitle = `Roadmap completed on ${pretty(shift(start, ROADMAP_DAYS - 1))}. Your challenge continues — look back over each phase below.`;
  else subtitle = `Roadmap day ${day} of ${ROADMAP_DAYS} · ${pretty(start)} – ${pretty(shift(start, ROADMAP_DAYS - 1))}`;

  return (
    <>
      <PageHeader title="Transformation Roadmap" subtitle={subtitle}>
        <Button variant="outline" size="sm" onClick={() => setEdit({ title: "", purpose: "", start_day: 1, end_day: ROADMAP_DAYS })}><Plus className="mr-1 h-4 w-4" />Add phase</Button>
        <AlertDialog>
          <AlertDialogTrigger asChild><Button variant="ghost" size="sm"><RotateCcw className="mr-1 h-4 w-4" />Restore default</Button></AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>Restore the default roadmap?</AlertDialogTitle>
              <AlertDialogDescription>This replaces your phases, focus areas, ticks and phase notes with the original 30-day roadmap. Your habits, workouts, study, journal and other records are not touched.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={restore}>Restore default</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </PageHeader>

      {!start && <Panel className="mb-4"><p className="text-sm">No challenge start date yet. <Link to="/settings" className="text-primary underline">Set it in Settings</Link> and the roadmap will follow it.</p></Panel>}

      {issues.length > 0 && (
        <div className="mb-4 flex gap-2 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <ul className="space-y-0.5">{issues.map((i) => <li key={i}>{i}</li>)}</ul>
        </div>
      )}

      {day != null && day >= 1 && day <= ROADMAP_DAYS && !current && phases.length > 0 && (
        <Panel className="mb-4"><p className="text-sm text-muted-foreground">No phase covers Day {day}. Adjust the day ranges to fill the gap.</p></Panel>
      )}

      {phases.length === 0 ? <Empty>Preparing your roadmap…</Empty> : (
        <div className="space-y-4">
          {ordered.map((p) => (
            <PhaseCard key={p.id} phase={p} items={items.filter((i) => i.phase_id === p.id)} status={status(p)} isCurrent={current?.id === p.id} start={start} onEdit={() => setEdit(p)} />
          ))}
        </div>
      )}
      <p className="mt-6 text-xs text-muted-foreground">The roadmap is always Day 1–{ROADMAP_DAYS} from your challenge start, however long the challenge runs. Ticking focus areas is just for you — phases move on by date either way.</p>
      <PhaseDialog draft={edit} nextSort={phases.length} onClose={() => setEdit(null)} />
    </>
  );
}

function PhaseCard({ phase, items, status, isCurrent, start, onEdit }: { phase: RoadmapPhase; items: FocusItem[]; status: Status; isCurrent: boolean; start: string | undefined; onEdit: () => void }) {
  const phaseCrud = useCrud("roadmap_phases", ["roadmap_focus_items"]);
  const itemCrud = useCrud("roadmap_focus_items");
  const [open, setOpen] = useState(isCurrent);
  const [notes, setNotes] = useState(phase.notes ?? "");
  const [newItem, setNewItem] = useState("");
  useEffect(() => setNotes(phase.notes ?? ""), [phase.notes]);
  useEffect(() => { if (isCurrent) setOpen(true); }, [isCurrent]);
  const done = items.filter((i) => i.done).length;
  const dates = start ? `${pretty(shift(start, phase.start_day - 1), "MMM d")} – ${pretty(shift(start, phase.end_day - 1), "MMM d")}` : null;
  const label = { past: "Past", current: "Current", upcoming: "Upcoming" }[status];

  function move(i: number, dir: -1 | 1) {
    const a = items[i], b = items[i + dir];
    if (!a || !b) return;
    itemCrud.update.mutate({ id: a.id, sort: b.sort === a.sort ? a.sort + dir : b.sort });
    itemCrud.update.mutate({ id: b.id, sort: a.sort });
  }
  function add() {
    const t = newItem.trim();
    if (!t) return;
    itemCrud.insert.mutate({ phase_id: phase.id, text: t, sort: (items.at(-1)?.sort ?? -1) + 1 }, { onSuccess: () => setNewItem("") });
  }

  return (
    <section className={cn("panel p-4 md:p-5", isCurrent && "ring-2 ring-primary/60")}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <button className="min-w-0 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className={cn("rounded-full px-2 py-0.5 font-medium", isCurrent ? "bg-primary text-primary-foreground" : status === "past" ? "bg-muted" : "border")}>{label}</span>
            <span>Days {phase.start_day}–{phase.end_day}</span>{dates && <span>· {dates}</span>}
            {items.length > 0 && <span>· {done}/{items.length} noted</span>}
          </div>
          <h2 className="mt-1.5 font-display text-xl md:text-2xl">{phase.title}</h2>
          {phase.purpose && <p className="mt-1 text-sm text-muted-foreground">{phase.purpose}</p>}
        </button>
        <div className="flex shrink-0">
          <Button size="icon" variant="ghost" onClick={onEdit} aria-label={`Edit ${phase.title}`}><Pencil className="h-4 w-4" /></Button>
          <ConfirmDelete trigger={<Button size="icon" variant="ghost" aria-label={`Delete ${phase.title}`}><Trash2 className="h-4 w-4" /></Button>}
            title="Delete this phase?" description="The phase, its focus areas and notes are removed. Tracker records are not affected." onConfirm={() => phaseCrud.remove.mutate(phase.id)} />
        </div>
      </div>

      {open && (
        <div className="mt-4 space-y-4">
          <ul className="space-y-1">
            {items.map((it, i) => (
              <li key={it.id} className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                <button onClick={() => itemCrud.update.mutate({ id: it.id, done: !it.done })} aria-label={it.done ? "Mark incomplete" : "Mark complete"} aria-pressed={it.done}
                  className={cn("flex h-5 w-5 items-center justify-center rounded border", it.done && "border-primary bg-primary text-primary-foreground")}>{it.done && <Check className="h-3.5 w-3.5" />}</button>
                <ItemText item={it} onSave={(text) => itemCrud.update.mutate({ id: it.id, text })} />
                <div className="flex">
                  <Button size="icon" variant="ghost" className="h-7 w-7" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => itemCrud.remove.mutate(it.id)} aria-label="Remove focus area"><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </li>
            ))}
          </ul>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
            <Input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add a focus area" aria-label="New focus area" />
            <Button type="submit" variant="outline" size="sm"><Plus className="h-4 w-4" /></Button>
          </form>
          <label className="block text-sm"><span className="mb-1 block text-muted-foreground">Notes</span>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional reflections for this phase" className="min-h-20"
              onBlur={() => { if (notes !== (phase.notes ?? "")) phaseCrud.update.mutate({ id: phase.id, notes: notes.trim() || null }, { onSuccess: () => toast.success("Notes saved") }); }} />
          </label>
        </div>
      )}
    </section>
  );
}

function ItemText({ item, onSave }: { item: FocusItem; onSave: (t: string) => void }) {
  const [v, setV] = useState(item.text);
  useEffect(() => setV(item.text), [item.text]);
  return <input value={v} onChange={(e) => setV(e.target.value)} aria-label="Focus area"
    onBlur={() => { const t = v.trim(); if (!t) setV(item.text); else if (t !== item.text) onSave(t); }}
    className={cn("min-w-0 rounded bg-transparent px-1 py-1 text-sm outline-hidden focus:bg-muted", item.done && "text-muted-foreground line-through")} />;
}

function PhaseDialog({ draft, nextSort, onClose }: { draft: Partial<RoadmapPhase> | null; nextSort: number; onClose: () => void }) {
  const { insert, update } = useCrud("roadmap_phases");
  const [f, setF] = useState({ title: "", purpose: "", start_day: "1", end_day: "7" });
  useEffect(() => { if (draft) setF({ title: draft.title ?? "", purpose: draft.purpose ?? "", start_day: String(draft.start_day ?? 1), end_day: String(draft.end_day ?? 7) }); }, [draft]);
  function save() {
    const s = Number(f.start_day), e = Number(f.end_day);
    if (!f.title.trim()) { toast.error("Give the phase a name"); return; }
    if (!Number.isInteger(s) || !Number.isInteger(e) || s < 1 || e > ROADMAP_DAYS || s > e) { toast.error(`Days must be whole numbers from 1 to ${ROADMAP_DAYS}, start before end`); return; }
    const row = { title: f.title.trim(), purpose: f.purpose.trim() || null, start_day: s, end_day: e };
    if (draft?.id) update.mutate({ id: draft.id, ...row }, { onSuccess: onClose });
    else insert.mutate({ ...row, sort: nextSort }, { onSuccess: onClose });
  }
  return (
    <Dialog open={!!draft} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle className="font-display text-2xl">{draft?.id ? "Edit phase" : "New phase"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <label className="block text-sm"><span className="mb-1 block text-muted-foreground">Name</span><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
          <label className="block text-sm"><span className="mb-1 block text-muted-foreground">Purpose</span><Textarea value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm"><span className="mb-1 block text-muted-foreground">Start day</span><Input type="number" min={1} max={ROADMAP_DAYS} value={f.start_day} onChange={(e) => setF({ ...f, start_day: e.target.value })} /></label>
            <label className="text-sm"><span className="mb-1 block text-muted-foreground">End day</span><Input type="number" min={1} max={ROADMAP_DAYS} value={f.end_day} onChange={(e) => setF({ ...f, end_day: e.target.value })} /></label>
          </div>
          <p className="text-xs text-muted-foreground">Overlaps or gaps with other phases are allowed but flagged on the roadmap.</p>
        </div>
        <DialogFooter><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={save}>Save phase</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
