import { useState } from "react";
import { Archive, ArchiveRestore, Check, Pencil, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, Panel } from "@/components/kit";
import { bookStatus, type BookStatus } from "@/lib/books";
import { todayStr } from "@/lib/dates";
import { isDate, parsePages } from "@/lib/validate";
import { useCrud, useRows, type Book } from "@/lib/data";
import { cn } from "@/lib/utils";

type BookForm = {
  title: string;
  author: string;
  total_pages: string;
  completed_on: string;
};

const statusLabel: Record<BookStatus, string> = {
  active: "Active",
  completed: "Completed",
  archived: "Archived",
};

function StatusBadge({ status }: { status: BookStatus }) {
  return (
    <span className={cn(
      "inline-flex shrink-0 rounded-full border px-2 py-0.5 text-[11px]",
      status === "active" && "border-success/40 text-success",
      status === "completed" && "border-primary/40 text-primary",
      status === "archived" && "text-muted-foreground",
    )}>
      {statusLabel[status]}
    </span>
  );
}

function BookRow({ book }: { book: Book }) {
  const { update } = useCrud("books");
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState<BookForm>({ title: "", author: "", total_pages: "", completed_on: "" });
  const status = bookStatus(book);

  const startEditing = () => {
    setF({
      title: book.title,
      author: book.author ?? "",
      total_pages: book.total_pages?.toString() ?? "",
      completed_on: book.completed_on ?? "",
    });
    setEditing(true);
  };

  if (editing) {
    return (
      <li className="py-3">
        <form className="space-y-2" onSubmit={(e) => {
          e.preventDefault();
          const title = f.title.trim();
          if (!title) { toast.error("Enter a book title"); return; }
          const totalPages = f.total_pages.trim() ? parsePages(f.total_pages) : null;
          if (f.total_pages.trim() && totalPages === null) { toast.error("Total pages must be a whole number of 1 or more"); return; }
          if (f.completed_on && !isDate(f.completed_on)) { toast.error("Pick a valid completion date"); return; }
          update.mutate({
            id: book.id,
            title,
            author: f.author.trim() || null,
            total_pages: totalPages,
            completed_on: f.completed_on || null,
          }, { onSuccess: () => { setEditing(false); toast.success("Book updated"); } });
        }}>
          <div className="flex flex-wrap gap-2">
            <Input aria-label="Book title" required className="h-8 min-w-40 flex-1" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            <Input aria-label="Author" placeholder="Author" className="h-8 w-36" value={f.author} onChange={(e) => setF({ ...f, author: e.target.value })} />
            <Input aria-label="Total pages" placeholder="Pages" type="number" min={1} step={1} className="h-8 w-24" value={f.total_pages} onChange={(e) => setF({ ...f, total_pages: e.target.value })} />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs text-muted-foreground">
              Completion date
              <Input aria-label="Completion date" type="date" className="mt-1 h-8 w-40" value={f.completed_on} onChange={(e) => setF({ ...f, completed_on: e.target.value })} />
            </label>
            <Button size="sm" type="submit" disabled={update.isPending}>Save</Button>
            <Button size="sm" variant="ghost" type="button" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
          <p className="text-xs text-muted-foreground">Leave the completion date blank to keep or reopen the book as active.</p>
        </form>
      </li>
    );
  }

  return (
    <li className="py-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className={cn("text-sm font-medium", status === "archived" && "text-muted-foreground")}>{book.title}</p>
            <StatusBadge status={status} />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[book.author, book.total_pages ? `${book.total_pages} pages` : null, book.completed_on ? `Completed ${book.completed_on}` : null].filter(Boolean).join(" · ") || "No author or page total"}
          </p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {status === "active" && (
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => update.mutate({ id: book.id, completed_on: todayStr() }, { onSuccess: () => toast.success("Book marked as completed") })}>
            <Check className="mr-1 h-3.5 w-3.5" />Mark as completed
          </Button>
        )}
        {status === "completed" && (
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => update.mutate({ id: book.id, completed_on: null }, { onSuccess: () => toast.success("Book reopened") })}>
            <RotateCcw className="mr-1 h-3.5 w-3.5" />Reopen
          </Button>
        )}
        <Button size="sm" variant="ghost" className="h-8 text-xs" aria-label={`Edit ${book.title}`} onClick={startEditing}>
          <Pencil className="mr-1 h-3.5 w-3.5" />Edit
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 text-xs"
          aria-label={`${book.archived ? "Restore" : "Archive"} ${book.title}`}
          onClick={() => update.mutate({ id: book.id, archived: !book.archived }, { onSuccess: () => toast.success(book.archived ? "Book restored" : "Book archived") })}
        >
          {book.archived ? <ArchiveRestore className="mr-1 h-3.5 w-3.5" /> : <Archive className="mr-1 h-3.5 w-3.5" />}
          {book.archived ? "Restore" : "Archive"}
        </Button>
      </div>
    </li>
  );
}

function BookSection({ title, books, empty }: { title: string; books: Book[]; empty: string }) {
  return (
    <section>
      <h3 className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{title} ({books.length})</h3>
      {books.length ? <ul className="divide-y">{books.map((book) => <BookRow key={book.id} book={book} />)}</ul> : <Empty>{empty}</Empty>}
    </section>
  );
}

export function BookManager() {
  const books = useRows<Book>("books", (b) => b.order("archived").order("created_at"), ["manage"]);
  const { insert } = useCrud("books");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [totalPages, setTotalPages] = useState("");
  const list = books.data ?? [];
  const active = list.filter((book) => bookStatus(book) === "active");
  const completed = list.filter((book) => bookStatus(book) === "completed");
  const archived = list.filter((book) => bookStatus(book) === "archived");

  return (
    <Panel
      title="Books"
      action={<span className="text-xs font-normal text-muted-foreground">{active.length} active · {completed.length} completed · {archived.length} archived</span>}
    >
      <p className="-mt-1 mb-4 text-xs text-muted-foreground">Completion is separate from page totals and archiving. No reading entries are added or changed.</p>
      <form className="mb-5 flex flex-wrap gap-2" onSubmit={(e) => {
        e.preventDefault();
        const name = title.trim();
        if (!name) return;
        const pages = totalPages.trim() ? parsePages(totalPages) : null;
        if (totalPages.trim() && pages === null) { toast.error("Total pages must be a whole number of 1 or more"); return; }
        insert.mutate({ title: name, author: author.trim() || null, total_pages: pages }, {
          onSuccess: () => { setTitle(""); setAuthor(""); setTotalPages(""); toast.success("Book added"); },
        });
      }}>
        <Input aria-label="New book title" required className="h-9 min-w-40 flex-1" placeholder="Add a book…" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Input aria-label="New book author" className="h-9 w-32" placeholder="Author" value={author} onChange={(e) => setAuthor(e.target.value)} />
        <Input aria-label="New book total pages" className="h-9 w-24" type="number" min={1} step={1} placeholder="Pages" value={totalPages} onChange={(e) => setTotalPages(e.target.value)} />
        <Button size="sm" type="submit" className="h-9" disabled={insert.isPending}><Plus className="mr-1 h-4 w-4" />Add</Button>
      </form>
      <div className="space-y-5">
        <BookSection title="Active" books={active} empty="No active books." />
        <BookSection title="Completed" books={completed} empty="No completed books yet." />
        <BookSection title="Archived" books={archived} empty="No archived books." />
      </div>
    </Panel>
  );
}
