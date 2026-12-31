export type Book = {
  id: number;
  title: string;
  author: string;
  total_pages: number;
  emoji: string;
  color: string; // tailwind token e.g. "amber-400"
  created_at: string;
};

export type ReadingSession = {
  id: number;
  book_id: number;
  date: string; // YYYY-MM-DD
  start_page: number;
  end_page: number;
  created_at: string;
};

export type BookWithStats = Book & {
  pages_read: number;
  progress_percent: number;
  last_page_read: number | null;
  first_read_date: string | null;
  last_read_date: string | null;
  session_count: number;
  days_span: number | null;
};

/** Estatísticas recortadas ao ano ativo, usadas na tabela de livros. */
export type BookWithYearStats = BookWithStats & {
  year_pages_read: number;
  pages_before_year: number;
  year_total_pages: number;
  year_progress_percent: number;
  carried_from_year: number | null;
  is_unstarted: boolean;
};

export type SessionWithBook = ReadingSession & {
  book_title: string;
  book_author: string;
  book_emoji: string;
  book_color: string;
  book_total_pages: number;
};

export const BOOK_COLORS = [
  "red-400",
  "orange-400",
  "amber-400",
  "yellow-400",
  "lime-400",
  "green-400",
  "emerald-400",
  "teal-400",
  "cyan-400",
  "sky-400",
  "blue-400",
  "indigo-400",
  "violet-400",
  "purple-400",
  "fuchsia-400",
  "pink-400",
  "rose-400",
  "slate-400",
  "gray-400",
] as const;

export type BookColor = (typeof BOOK_COLORS)[number];
