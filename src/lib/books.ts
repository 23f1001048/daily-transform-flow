export type BookStatus = "active" | "completed" | "archived";

type BookStatusFields = {
  archived: boolean;
  completed_on: string | null;
};

/** Archive is independent of completion; archived books keep their completion date. */
export function bookStatus(book: BookStatusFields): BookStatus {
  if (book.archived) return "archived";
  return book.completed_on ? "completed" : "active";
}
