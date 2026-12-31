import Database from "@tauri-apps/plugin-sql";
import { invoke } from "@tauri-apps/api/core";
import type {
  Book,
  BookWithStats,
  BookWithYearStats,
  ReadingSession,
  SessionWithBook,
} from "@/types";
import seedData from "../../seed.json";
import { daysBetweenInclusive, todayLocalISO } from "./date";

let dbPromise: Promise<Database> | null = null;

export async function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const dbPath = await invoke<string>("get_db_path");
      // plugin-sql expects sqlite:<path>
      const conn = await Database.load(`sqlite:${dbPath}`);
      await conn.execute("PRAGMA journal_mode=DELETE;");
      await conn.execute("PRAGMA synchronous=FULL;");
      await conn.execute("PRAGMA foreign_keys=ON;");
      await migrate(conn);
      return conn;
    })();
  }
  return dbPromise;
}

async function migrate(db: Database): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      total_pages INTEGER NOT NULL CHECK (total_pages > 0),
      emoji TEXT NOT NULL,
      color TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  await db.execute(`
    CREATE TABLE IF NOT EXISTS reading_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      date TEXT NOT NULL UNIQUE,
      start_page INTEGER NOT NULL CHECK (start_page > 0),
      end_page INTEGER NOT NULL CHECK (end_page >= start_page),
      created_at TEXT NOT NULL
    );
  `);
  await db.execute(
    `CREATE INDEX IF NOT EXISTS idx_reading_sessions_book_date ON reading_sessions(book_id, date);`
  );
  await db.execute(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const seeded = await db.select<{ value: string }[]>(
    "SELECT value FROM meta WHERE key = 'seed_v1'"
  );
  if (seeded.length === 0) {
    await seed(db);
    await db.execute("INSERT INTO meta (key, value) VALUES ('seed_v1', '1')");
  }
}

type SeedBook = {
  title: string;
  author: string;
  total_pages: number;
  emoji: string;
  color: string;
  reading_sessions: { date: string; start_page: number; end_page: number }[];
};

async function seed(db: Database): Promise<void> {
  const books = (seedData as { books: SeedBook[] }).books || [];
  const now = new Date().toISOString();
  for (const b of books) {
    // Normalize color to *-400 if needed
    const color = normalizeColor(b.color);
    const res = await db.execute(
      `INSERT INTO books (title, author, total_pages, emoji, color, created_at) VALUES ($1, $2, $3, $4, $5, $6)`,
      [b.title.trim(), b.author.trim(), b.total_pages, b.emoji, color, now]
    );
    const bookId = Number(res.lastInsertId);
    // ensure sessions sorted and valid
    const sessions = [...(b.reading_sessions || [])].sort((a, c) =>
      a.date.localeCompare(c.date)
    );
    const seenDates = new Set<string>();
    for (const s of sessions) {
      if (seenDates.has(s.date)) {
        console.warn("Migração: sessão duplicada ignorada", b.title, s.date);
        continue;
      }
      if (s.end_page < s.start_page || s.end_page > b.total_pages || s.start_page < 1) {
        console.warn("Migração: sessão inválida ignorada", b.title, s);
        continue;
      }
      seenDates.add(s.date);
      await db.execute(
        `INSERT INTO reading_sessions (book_id, date, start_page, end_page, created_at) VALUES ($1, $2, $3, $4, $5)`,
        [bookId, s.date, s.start_page, s.end_page, now]
      );
    }
  }
}

function normalizeColor(color: string): string {
  const allowed = new Set([
    "red-400","orange-400","amber-400","yellow-400","lime-400","green-400","emerald-400","teal-400","cyan-400","sky-400","blue-400","indigo-400","violet-400","purple-400","fuchsia-400","pink-400","rose-400","slate-400","gray-400",
  ]);
  if (allowed.has(color)) return color;
  // try map base name
  const base = color.toLowerCase().trim();
  const mapped = `${base}-400`;
  if (allowed.has(mapped)) return mapped;
  // legacy pt names
  const pt: Record<string, string> = { verde: "green-400", azul: "blue-400", amarelo: "yellow-400", vermelho: "red-400", cinza: "gray-400", ciano: "cyan-400" };
  return pt[base] || "slate-400";
}

// ---------- Queries ----------

export async function listBooksWithStats(year: number): Promise<BookWithYearStats[]> {
  const db = await getDb();
  const currentYear = Number(todayLocalISO().slice(0, 4));
  const includeUnstarted = currentYear === year ? 1 : 0;
  const rows = await db.select<any[]>(
    `
    SELECT
      b.*,
      COALESCE((
        SELECT SUM(s.end_page - s.start_page + 1)
        FROM reading_sessions s WHERE s.book_id = b.id
      ), 0) AS pages_read,
      (SELECT COUNT(*) FROM reading_sessions s WHERE s.book_id = b.id) AS session_count,
      (SELECT MIN(s.date) FROM reading_sessions s WHERE s.book_id = b.id) AS first_read_date,
      (SELECT MAX(s.date) FROM reading_sessions s WHERE s.book_id = b.id) AS last_read_date,
      (
        SELECT s2.end_page FROM reading_sessions s2
        WHERE s2.book_id = b.id
        ORDER BY s2.date DESC, s2.id DESC
        LIMIT 1
      ) AS last_page_read,
      COALESCE(SUM(sy.end_page - sy.start_page + 1), 0) AS year_pages_read,
      COALESCE((
        SELECT SUM(sp.end_page - sp.start_page + 1)
        FROM reading_sessions sp
        WHERE sp.book_id = b.id AND sp.date < ($1 || '-01-01')
      ), 0) AS pages_before_year,
      (
        SELECT MIN(substr(st.date, 1, 4))
        FROM reading_sessions st
        WHERE st.book_id = b.id AND st.date < ($1 || '-01-01')
      ) AS carried_from_year
    FROM books b
    LEFT JOIN reading_sessions sy
      ON sy.book_id = b.id AND substr(sy.date, 1, 4) = $1
    GROUP BY b.id
    HAVING
      COUNT(sy.id) > 0
      OR (
        $2 = 1
        AND (SELECT COUNT(*) FROM reading_sessions sz WHERE sz.book_id = b.id) = 0
      )
    ORDER BY
      CASE WHEN (SELECT COUNT(*) FROM reading_sessions sz WHERE sz.book_id = b.id) = 0 THEN 0 ELSE 1 END ASC,
      CASE WHEN (SELECT COUNT(*) FROM reading_sessions sz WHERE sz.book_id = b.id) = 0 THEN b.created_at END ASC,
      MAX(sy.date) DESC
    `,
    [String(year), includeUnstarted]
  );
  return rows.map((r) => mapYearBookRow(r, year));
}

function mapYearBookRow(r: any, year: number): BookWithYearStats {
  const base = mapBookRow(r);
  const yearPagesRead = Number(r.year_pages_read || 0);
  const pagesBeforeYear = Number(r.pages_before_year || 0);
  const yearTotalPages = Math.max(0, base.total_pages - pagesBeforeYear);
  return {
    ...base,
    year_pages_read: yearPagesRead,
    pages_before_year: pagesBeforeYear,
    year_total_pages: yearTotalPages,
    year_progress_percent:
      yearTotalPages > 0 ? Math.min(100, (yearPagesRead / yearTotalPages) * 100) : 0,
    carried_from_year:
      r.carried_from_year != null && Number(r.carried_from_year) < year
        ? Number(r.carried_from_year)
        : null,
    is_unstarted: base.session_count === 0,
  };
}

export async function listAllBooksWithStats(): Promise<BookWithStats[]> {
  const db = await getDb();
  const rows = await db.select<any[]>(
    `
    SELECT
      b.*,
      COALESCE(SUM(s.end_page - s.start_page + 1), 0) AS pages_read,
      COUNT(s.id) AS session_count,
      MIN(s.date) AS first_read_date,
      MAX(s.date) AS last_read_date,
      (
        SELECT s2.end_page FROM reading_sessions s2
        WHERE s2.book_id = b.id
        ORDER BY s2.date DESC, s2.id DESC
        LIMIT 1
      ) AS last_page_read
    FROM books b
    LEFT JOIN reading_sessions s ON s.book_id = b.id
    GROUP BY b.id
    ORDER BY b.created_at DESC
    `
  );
  return rows.map(mapBookRow);
}

function mapBookRow(r: any): BookWithStats {
  const total = Number(r.total_pages);
  const pagesRead = Number(r.pages_read || 0);
  return {
    id: Number(r.id),
    title: r.title,
    author: r.author,
    total_pages: total,
    emoji: r.emoji,
    color: r.color,
    created_at: r.created_at,
    pages_read: pagesRead,
    progress_percent: total > 0 ? Math.min(100, (pagesRead / total) * 100) : 0,
    last_page_read: r.last_page_read == null ? null : Number(r.last_page_read),
    first_read_date: r.first_read_date || null,
    last_read_date: r.last_read_date || null,
    session_count: Number(r.session_count || 0),
    days_span:
      r.first_read_date && r.last_read_date
        ? daysBetweenInclusive(r.first_read_date, r.last_read_date)
        : null,
  };
}

export async function getBookWithStats(bookId: number): Promise<BookWithStats | null> {
  const db = await getDb();
  const rows = await db.select<any[]>(
    `
    SELECT
      b.*,
      COALESCE(SUM(s.end_page - s.start_page + 1), 0) AS pages_read,
      COUNT(s.id) AS session_count,
      MIN(s.date) AS first_read_date,
      MAX(s.date) AS last_read_date,
      (
        SELECT s2.end_page FROM reading_sessions s2
        WHERE s2.book_id = b.id
        ORDER BY s2.date DESC, s2.id DESC
        LIMIT 1
      ) AS last_page_read
    FROM books b
    LEFT JOIN reading_sessions s ON s.book_id = b.id
    WHERE b.id = $1
    GROUP BY b.id
    `,
    [bookId]
  );
  if (rows.length === 0) return null;
  return mapBookRow(rows[0]);
}

export async function listSessionsForBook(bookId: number): Promise<ReadingSession[]> {
  const db = await getDb();
  return db.select<ReadingSession[]>(
    `SELECT * FROM reading_sessions WHERE book_id = $1 ORDER BY date DESC, id DESC`,
    [bookId]
  );
}

export async function listSessionsForMonth(year: number, month1: number): Promise<SessionWithBook[]> {
  const db = await getDb();
  const prefix = `${year}-${String(month1).padStart(2, "0")}`;
  return db.select<SessionWithBook[]>(
    `
    SELECT s.*, b.title as book_title, b.author as book_author, b.emoji as book_emoji, b.color as book_color, b.total_pages as book_total_pages
    FROM reading_sessions s
    JOIN books b ON b.id = s.book_id
    WHERE s.date LIKE $1
    ORDER BY s.date ASC
    `,
    [`${prefix}%`]
  );
}

export async function listSessionsForYear(year: number): Promise<SessionWithBook[]> {
  const db = await getDb();
  return db.select<SessionWithBook[]>(
    `
    SELECT s.*, b.title as book_title, b.author as book_author, b.emoji as book_emoji, b.color as book_color, b.total_pages as book_total_pages
    FROM reading_sessions s
    JOIN books b ON b.id = s.book_id
    WHERE s.date LIKE $1
    ORDER BY s.date ASC
    `,
    [`${year}-%`]
  );
}

export async function getSessionByDate(date: string): Promise<SessionWithBook | null> {
  const db = await getDb();
  const rows = await db.select<SessionWithBook[]>(
    `
    SELECT s.*, b.title as book_title, b.author as book_author, b.emoji as book_emoji, b.color as book_color, b.total_pages as book_total_pages
    FROM reading_sessions s
    JOIN books b ON b.id = s.book_id
    WHERE s.date = $1
    LIMIT 1
    `,
    [date]
  );
  return rows[0] ?? null;
}

export async function getAllSessionDates(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select<{ date: string }[]>(`SELECT date FROM reading_sessions`);
  return rows.map((r) => r.date);
}

export async function createBook(input: {
  title: string;
  author: string;
  total_pages: number;
  emoji: string;
  color: string;
}): Promise<number> {
  const db = await getDb();
  const now = new Date().toISOString();
  const res = await db.execute(
    `INSERT INTO books (title, author, total_pages, emoji, color, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
    [input.title.trim(), input.author.trim(), input.total_pages, input.emoji, input.color, now]
  );
  return Number(res.lastInsertId);
}

export async function updateBook(
  id: number,
  input: { title: string; author: string; total_pages: number; emoji: string; color: string }
): Promise<void> {
  const db = await getDb();
  // validate total_pages >= max end_page
  const rows = await db.select<{ max_end: number | null }[]>(
    `SELECT MAX(end_page) as max_end FROM reading_sessions WHERE book_id = $1`,
    [id]
  );
  const maxEnd = rows[0]?.max_end;
  if (maxEnd != null && input.total_pages < Number(maxEnd)) {
    throw new Error(`O total de páginas não pode ser menor que a última página lida (${maxEnd}).`);
  }
  await db.execute(
    `UPDATE books SET title=$1, author=$2, total_pages=$3, emoji=$4, color=$5 WHERE id=$6`,
    [input.title.trim(), input.author.trim(), input.total_pages, input.emoji, input.color, id]
  );
}

export async function deleteBook(id: number): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM books WHERE id = $1`, [id]);
}

export async function createSession(input: {
  book_id: number;
  date: string;
  start_page: number;
  end_page: number;
}): Promise<number> {
  const db = await getDb();
  // conflict check
  const existing = await db.select<{ id: number }[]>(
    `SELECT id FROM reading_sessions WHERE date = $1`,
    [input.date]
  );
  if (existing.length > 0) {
    throw new Error("Já existe uma sessão registrada neste dia.");
  }
  // validate book
  const book = await db.select<{ total_pages: number }[]>(
    `SELECT total_pages FROM books WHERE id = $1`,
    [input.book_id]
  );
  if (book.length === 0) throw new Error("Livro não encontrado.");
  const total = Number(book[0].total_pages);
  if (input.end_page > total) throw new Error(`A página final não pode ser maior que ${total}.`);
  if (input.end_page < input.start_page) throw new Error("A página final deve ser maior ou igual à página inicial.");

  const now = new Date().toISOString();
  const res = await db.execute(
    `INSERT INTO reading_sessions (book_id, date, start_page, end_page, created_at) VALUES ($1,$2,$3,$4,$5)`,
    [input.book_id, input.date, input.start_page, input.end_page, now]
  );
  return Number(res.lastInsertId);
}

export async function updateSession(
  id: number,
  input: { book_id: number; date: string; start_page: number; end_page: number }
): Promise<void> {
  const db = await getDb();
  // conflict check (exclude self)
  const existing = await db.select<{ id: number }[]>(
    `SELECT id FROM reading_sessions WHERE date = $1 AND id != $2`,
    [input.date, id]
  );
  if (existing.length > 0) {
    throw new Error("Já existe uma sessão registrada neste dia.");
  }
  const book = await db.select<{ total_pages: number }[]>(
    `SELECT total_pages FROM books WHERE id = $1`,
    [input.book_id]
  );
  if (book.length === 0) throw new Error("Livro não encontrado.");
  const total = Number(book[0].total_pages);
  if (input.end_page > total) throw new Error(`A página final não pode ser maior que ${total}.`);
  if (input.end_page < input.start_page) throw new Error("A página final deve ser maior ou igual à página inicial.");
  await db.execute(
    `UPDATE reading_sessions SET book_id=$1, date=$2, start_page=$3, end_page=$4 WHERE id=$5`,
    [input.book_id, input.date, input.start_page, input.end_page, id]
  );
}

export async function deleteSession(id: number): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM reading_sessions WHERE id = $1`, [id]);
}

export async function getNextStartPage(bookId: number): Promise<number> {
  const db = await getDb();
  const rows = await db.select<{ last_page: number | null }[]>(
    `SELECT MAX(end_page) as last_page FROM reading_sessions WHERE book_id = $1`,
    [bookId]
  );
  const last = rows[0]?.last_page;
  return last == null ? 1 : Number(last) + 1;
}

export async function computeAccumulatedProgress(
  bookId: number,
  date: string,
  totalPages: number
): Promise<number> {
  const db = await getDb();
  const rows = await db.select<{ pages: number }[]>(
    `SELECT COALESCE(SUM(end_page - start_page + 1), 0) as pages FROM reading_sessions WHERE book_id = $1 AND date <= $2`,
    [bookId, date]
  );
  const pages = Number(rows[0]?.pages || 0);
  if (totalPages <= 0) return 0;
  return Math.min(100, (pages / totalPages) * 100);
}

export async function backupDatabase(): Promise<string | null> {
  try {
    const dbPath = await invoke<string>("get_db_path");
    const result = await invoke<string>("backup_db", { dbPath });
    return result;
  } catch (e) {
    console.warn("Backup falhou:", e);
    return null;
  }
}
