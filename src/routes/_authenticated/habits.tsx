import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { ConfirmDelete, deleteWithUndo } from "@/components/undo";
import { isDate, parsePages } from "@/lib/validate";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, DateNav, Dots, Stat, Empty } from "@/components/kit";
import { HabitsToday, AbstainToday, LimitsToday, HifzQuick, ReadingQuick, isHabitDue } from "@/components/trackers";
import { HabitManager, AbstainManager, LimitManager, BookManager } from "@/components/manage";
import { useRows, useCrud, useOptions, useChallenge, sum, type Habit, type HabitLog, type AbstRule, type AbstLog, type Limit, type LimitLog, type HifzLog, type ReadingLog, type Book } from "@/lib/data";
import { consistencyPeriod, habitConsistencyLabel, inConsistencyPeriod } from "@/lib/consistency";
import { lastNDays, pretty, shift, todayStr, weekStart } from "@/lib/dates";

export const Route = createFileRoute("/_authenticated/habits")({
  head: () => ({
    meta: [
      { title: "Habits & Routines — 30-Day Transformation" },
      { name: "description", content: "Habits, abstain rules, usage limits, Hifz and reading." },
      { property: "og:title", content: "Habits & Routines — 30-Day Transformation" },
      { property: "og:description", content: "Track habits, distractions, Hifz and reading day by day." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HabitsPage,
});

function HabitsPage() {
  const [date, setDate] = useState(todayStr());
  return (
    <>
      <PageHeader title="Habits & Routines" subtitle="Record honestly. Consistency over perfection."><DateNav date={date} onChange={setDate} /></PageHeader>
      <Tabs defaultValue="habits">
        <TabsList className="mb-5 flex h-auto w-full flex-wrap justify-start gap-1 sm:w-auto">
          <TabsTrigger value="habits">Habits</TabsTrigger>
          <TabsTrigger value="abstain">Abstain</TabsTrigger>
          <TabsTrigger value="limits">Limits</TabsTrigger>
          <TabsTrigger value="hifz">Hifz</TabsTrigger>
          <TabsTrigger value="reading">Reading</TabsTrigger>
        </TabsList>
        <TabsContent value="habits" className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-5"><HabitsToday date={date} /><HabitConsistency /></div>
          <HabitManager />
        </TabsContent>
        <TabsContent value="abstain" className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-5"><AbstainToday date={date} /><AbstainConsistency /></div>
          <AbstainManager />
        </TabsContent>
        <TabsContent value="limits" className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-5"><LimitsToday date={date} /><LimitConsistency /></div>
          <LimitManager />
        </TabsContent>
        <TabsContent value="hifz" className="space-y-5"><HifzQuick date={date} /><HifzHistory /></TabsContent>
        <TabsContent value="reading" className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-5"><ReadingQuick date={date} /><ReadingHistory /></div>
          <BookManager />
        </TabsContent>
      </Tabs>
    </>
  );
}

function useConsistencyPeriod() {
  const { challenge, length } = useChallenge();
  const today = todayStr();
  const start = challenge?.start_date ?? today;
  return consistencyPeriod(start, challenge?.end_date ?? shift(start, length - 1), today);
}

function HabitConsistency() {
  const period = useConsistencyPeriod();
  const habits = useRows<Habit>("habits", (b) => b.eq("archived", false).order("sort"));
  const logs = useRows<HabitLog>("habit_logs", (b) => b.gte("log_date", period.queryStart).lte("log_date", period.queryEnd), ["consistency", period.start, period.end, period.queryStart, period.queryEnd]);
  const week = lastNDays(7);
  return (
    <Panel title="Consistency">
      {!habits.data?.length ? <Empty>No habits.</Empty> : (
        <ul className="space-y-3">
          {habits.data.map((h) => {
            const done = new Set((logs.data ?? []).filter((l) => l.habit_id === h.id && l.completed).map((l) => l.log_date));
            const consistency = habitConsistencyLabel(period.days, [...done], (d) => isHabitDue(h, d), h.frequency_type === "weekly_target" ? h.weekly_target ?? 1 : null, todayStr());
            return (
              <li key={h.id} className="flex items-center justify-between gap-3">
                <div><p className="text-sm font-medium">{h.name}</p><p className="text-xs text-muted-foreground">{consistency}</p></div>
                <Dots values={week.map((d) => (done.has(d) ? "done" : isHabitDue(h, d) && h.frequency_type !== "weekly_target" ? "miss" : "none"))} />
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Dots show the last 7 days.</p>
    </Panel>
  );
}

function AbstainConsistency() {
  const period = useConsistencyPeriod();
  const rules = useRows<AbstRule>("abstinence_rules", (b) => b.eq("archived", false).order("sort"));
  const logs = useRows<AbstLog>("abstinence_logs", (b) => b.gte("log_date", period.queryStart).lte("log_date", period.queryEnd), ["consistency", period.start, period.end, period.queryStart, period.queryEnd]);
  const week = lastNDays(7);
  return (
    <Panel title={`${period.length}-day challenge consistency`}>
      <ul className="space-y-3">
        {(rules.data ?? []).map((r) => {
          const all = (logs.data ?? []).filter((l) => l.rule_id === r.id);
          const mine = inConsistencyPeriod(all, period.start, period.end);
          const clean = mine.filter((l) => l.status === "clean").length;
          const inc = mine.filter((l) => l.status === "incident").length;
          return (
            <li key={r.id} className="flex items-center justify-between gap-3">
              <div><p className="text-sm font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{clean} clean · {inc} incident{inc === 1 ? "" : "s"} · {period.length - clean - inc} unlogged</p></div>
              <Dots values={week.map((d) => { const s = all.find((l) => l.log_date === d)?.status; return s === "clean" ? "done" : s === "incident" ? "bad" : "none"; })} />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function LimitConsistency() {
  const period = useConsistencyPeriod();
  const limits = useRows<Limit>("limits", (b) => b.eq("archived", false).order("sort"));
  const logs = useRows<LimitLog>("limit_logs", (b) => b.gte("log_date", period.queryStart).lte("log_date", period.queryEnd), ["consistency", period.start, period.end, period.queryStart, period.queryEnd]);
  const week = lastNDays(7);
  return (
    <Panel title={`${period.length}-day challenge consistency`}>
      <ul className="space-y-3">
        {(limits.data ?? []).map((l) => {
          const all = (logs.data ?? []).filter((x) => x.limit_id === l.id);
          const mine = inConsistencyPeriod(all, period.start, period.end);
          const within = mine.filter((x) => x.minutes <= l.daily_limit_minutes).length;
          const avg = mine.length ? Math.round(sum(mine.map((x) => x.minutes)) / mine.length) : 0;
          return (
            <li key={l.id} className="flex items-center justify-between gap-3">
              <div><p className="text-sm font-medium">{l.name}</p><p className="text-xs text-muted-foreground">Within limit {within}/{mine.length} logged days · avg {avg} min</p></div>
              <Dots values={week.map((d) => { const x = all.find((m) => m.log_date === d); return !x ? "none" : x.minutes <= l.daily_limit_minutes ? "done" : "bad"; })} />
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function HifzHistory() {
  const logs = useRows<HifzLog>("hifz_logs", (b) => b.order("log_date", { ascending: false }).limit(120), ["hist"]);
  const { remove } = useCrud("hifz_logs");
  const list = logs.data ?? [];
  const t = todayStr();
  const week = sum(list.filter((l) => l.log_date >= weekStart(t)).map((l) => l.ayahs));
  const month = sum(list.filter((l) => l.log_date.slice(0, 7) === t.slice(0, 7)).map((l) => l.ayahs));
  const last30 = sum(list.filter((l) => l.log_date >= shift(t, -29)).map((l) => l.ayahs));
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="This week" value={week} hint="ayahs" />
        <Stat label="This month" value={month} hint="ayahs" />
        <Stat label="Last 30 days" value={last30} hint={`${(last30 / 30).toFixed(1)}/day avg`} />
      </div>
      <Panel title="History">
        {!list.length ? <Empty>No Hifz entries yet.</Empty> : (
          <ul className="divide-y">
            {list.map((l) => (
              <li key={l.id} className="flex items-center justify-between py-2 text-sm">
                <span>{pretty(l.log_date, "EEE, MMM d")}</span>
                <span className="flex items-center gap-2"><span className="tabular font-medium">{l.ayahs} ayahs</span>
                  <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Delete" onClick={() => remove.mutate(l.id)}><Trash2 className="h-3.5 w-3.5" /></Button></span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

function ReadingHistory() {
  const { books } = useOptions();
  const logs = useRows<ReadingLog>("reading_logs", (b) => b.order("log_date", { ascending: false }).order("created_at", { ascending: false }).limit(200), ["hist"]);
  const list = logs.data ?? [];
  const t = todayStr();
  const week = sum(list.filter((l) => l.log_date >= weekStart(t)).map((l) => l.pages));
  const month = sum(list.filter((l) => l.log_date.slice(0, 7) === t.slice(0, 7)).map((l) => l.pages));
  const l30 = list.filter((l) => l.log_date >= shift(t, -29));
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="This week" value={week} hint="pages" />
        <Stat label="This month" value={month} hint="pages" />
        <Stat label="30-day avg" value={(sum(l30.map((l) => l.pages)) / 30).toFixed(1)} hint="pages/day" />
      </div>
      <Panel title="By book">
        <ul className="space-y-2">
          {books.map((b) => {
            const p = sum(list.filter((l) => l.book_id === b.id).map((l) => l.pages));
            return (
              <li key={b.id} className="text-sm">
                <div className="flex justify-between"><span className={b.archived ? "text-muted-foreground" : ""}>{b.title}</span><span className="tabular">{p}{b.total_pages ? ` / ${b.total_pages}` : ""} pages</span></div>
                {b.total_pages ? <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-chart-2" style={{ width: `${Math.min(100, (p / b.total_pages) * 100)}%` }} /></div> : null}
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel title="Recent entries">
        {!list.length ? <Empty>No reading logged yet.</Empty> : (
          <ul className="divide-y">
            {list.slice(0, 40).map((l) => <ReadingEntry key={l.id} log={l} books={books} />)}
          </ul>
        )}
      </Panel>
    </>
  );
}

function ReadingEntry({ log, books }: { log: ReadingLog; books: Book[] }) {
  const qc = useQueryClient();
  const { update } = useCrud("reading_logs");
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState({ date: log.log_date, book: log.book_id, pages: String(log.pages), note: log.note ?? "" });
  const title = books.find((b) => b.id === log.book_id)?.title ?? "Book";
  if (editing) {
    return (
      <li className="py-2">
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => {
          e.preventDefault();
          const pages = parsePages(f.pages);
          if (pages === null) { toast.error("Pages must be a whole number of 1 or more"); return; }
          if (!isDate(f.date)) { toast.error("Pick a valid date"); return; }
          update.mutate({ id: log.id, log_date: f.date, book_id: f.book, pages, note: f.note.trim() || null }, { onSuccess: () => { setEditing(false); toast.success("Entry updated"); } });
        }}>
          <Input type="date" className="h-8 w-36" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} aria-label="Date" />
          <select className="h-8 rounded-md border bg-card px-2 text-sm" value={f.book} onChange={(e) => setF({ ...f, book: e.target.value })} aria-label="Book">
            {books.filter((b) => (!b.archived && !b.completed_on) || b.id === log.book_id).map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
          </select>
          <Input type="number" min={1} step={1} inputMode="numeric" className="h-8 w-20" value={f.pages} onChange={(e) => setF({ ...f, pages: e.target.value })} aria-label="Pages" />
          <Input className="h-8 min-w-32 flex-1" placeholder="Note (optional)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          <Button size="sm" type="submit" disabled={update.isPending}>Save</Button>
          <Button size="sm" variant="ghost" type="button" onClick={() => setEditing(false)}>Cancel</Button>
        </form>
      </li>
    );
  }
  return (
    <li className="flex items-center justify-between py-2 text-sm">
      <span>{pretty(log.log_date, "MMM d")} · <span className="text-muted-foreground">{title}</span>{log.note && <span className="ml-1 text-xs italic text-muted-foreground">— {log.note}</span>}</span>
      <span className="flex items-center gap-1"><span className="tabular mr-1">{log.pages} p</span>
        <Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Edit entry" onClick={() => { setF({ date: log.log_date, book: log.book_id, pages: String(log.pages), note: log.note ?? "" }); setEditing(true); }}><Pencil className="h-3.5 w-3.5" /></Button>
        <ConfirmDelete
          trigger={<Button size="icon" variant="ghost" className="h-7 w-7" aria-label="Delete entry"><Trash2 className="h-3.5 w-3.5" /></Button>}
          title="Delete this reading entry?"
          description={`${log.pages} pages of ${title} on ${pretty(log.log_date, "MMM d")}. The book itself stays. You can undo right after.`}
          onConfirm={() => deleteWithUndo(qc, "Reading entry", [{ table: "reading_logs", rows: [log as unknown as Record<string, unknown>] }])}
        />
      </span>
    </li>
  );
}
