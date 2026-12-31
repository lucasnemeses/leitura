import { useCallback, useEffect, useMemo, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { BooksPanel } from "@/components/BooksPanel";
import { CalendarPanel } from "@/components/CalendarPanel";
import { YearSummaryPanel } from "@/components/YearSummaryPanel";
import { BookFormDialog } from "@/components/BookFormDialog";
import { SessionFormDialog } from "@/components/SessionFormDialog";
import { BookDetailsDialog } from "@/components/BookDetailsDialog";
import { SessionDetailsDialog } from "@/components/SessionDetailsDialog";
import {
  backupDatabase,
  getAllSessionDates,
  getBookWithStats,
  listBooksWithStats,
  listSessionsForMonth,
  listSessionsForYear,
} from "@/lib/db";
import type { BookWithStats, BookWithYearStats, SessionWithBook } from "@/types";
import { todayLocalISO } from "@/lib/date";
import { useTheme } from "@/lib/theme";

export default function App() {
  const [theme, toggleTheme] = useTheme();
  const today = todayLocalISO();
  const [activeYear, setActiveYear] = useState(Number(today.slice(0, 4)));
  const [activeMonth, setActiveMonth] = useState(Number(today.slice(5, 7))); // 1-12
  const [view, setView] = useState<"monthly" | "year">("monthly");
  const [summaryYear, setSummaryYear] = useState(Number(today.slice(0, 4)));
  const [books, setBooks] = useState<BookWithYearStats[]>([]);
  const [monthSessions, setMonthSessions] = useState<SessionWithBook[]>([]);
  const [yearSessions, setYearSessions] = useState<SessionWithBook[]>([]);
  const [sessionDates, setSessionDates] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // dialogs
  const [bookFormOpen, setBookFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<BookWithStats | null>(null);
  const [bookFormNotice, setBookFormNotice] = useState<string | null>(null);

  const [sessionFormOpen, setSessionFormOpen] = useState(false);
  const [sessionDate, setSessionDate] = useState<string>(today);
  const [editingSession, setEditingSession] = useState<SessionWithBook | null>(
    null,
  );

  const [bookDetailsId, setBookDetailsId] = useState<number | null>(null);
  const [sessionDetails, setSessionDetails] = useState<SessionWithBook | null>(
    null,
  );

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const [b, ms, ys, dates] = await Promise.all([
        listBooksWithStats(activeYear),
        listSessionsForMonth(activeYear, activeMonth),
        listSessionsForYear(summaryYear),
        getAllSessionDates(),
      ]);
      setBooks(b);
      setMonthSessions(ms);
      setYearSessions(ys);
      setSessionDates(new Set(dates));
    } catch (e: any) {
      console.error(e);
      setError(e?.message || "Erro ao carregar dados.");
    } finally {
      setLoading(false);
    }
  }, [activeYear, activeMonth, summaryYear]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // backup on close
  useEffect(() => {
    const handler = () => {
      // best effort; Tauri invoke may not complete on hard close, but we try
      void backupDatabase();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  const openNewBook = (notice?: string) => {
    setEditingBook(null);
    setBookFormNotice(notice ?? null);
    setBookFormOpen(true);
  };

  const openEditBook = async (bookId: number) => {
    const b = await getBookWithStats(bookId);
    if (b) {
      setEditingBook(b);
      setBookFormNotice(null);
      setBookFormOpen(true);
    }
  };

  const openNewSession = (date: string) => {
    // If no eligible books, open new book flow (RF02)
    const eligible = booksAllEligibleCheck(books);
    // We need global eligible check; books state is filtered by year. Use a safer check:
    // We'll handle inside SessionFormDialog by loading all books; but also handle the "no books at all" case.
    setEditingSession(null);
    setSessionDate(date);
    setSessionFormOpen(true);
  };

  // When session form reports no eligible books, we switch to book form
  const handleNoEligibleBooks = () => {
    setSessionFormOpen(false);
    openNewBook(
      "Não há livro disponível para registro. Cadastre um novo livro para continuar.",
    );
  };

  const handleBookSaved = async () => {
    setBookFormOpen(false);
    await refresh();
    // If we were blocked by no-eligible-books, reopen session form for the same date
    if (bookFormNotice) {
      setBookFormNotice(null);
      setEditingSession(null);
      setSessionFormOpen(true);
    }
  };

  const handleSessionSaved = async () => {
    setSessionFormOpen(false);
    setEditingSession(null);
    await refresh();
  };

  const handleDayClick = (date: string) => {
    const session = monthSessions.find((s) => s.date === date);
    if (session) {
      setSessionDetails(session);
    } else {
      setEditingSession(null);
      setSessionDate(date);
      setSessionFormOpen(true);
    }
  };

  const handleEditSession = (session: SessionWithBook) => {
    setSessionDetails(null);
    setEditingSession(session);
    setSessionDate(session.date);
    setSessionFormOpen(true);
  };

  const monthSessionByDate = useMemo(() => {
    const map = new Map<string, SessionWithBook>();
    for (const s of monthSessions) map.set(s.date, s);
    return map;
  }, [monthSessions]);

  const yearSessionByDate = useMemo(() => {
    const map = new Map<string, SessionWithBook>();
    for (const s of yearSessions) map.set(s.date, s);
    return map;
  }, [yearSessions]);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="min-h-screen bg-background text-foreground">
        <header className="px-6 py-5 border-b border-border/70">
          <div className="max-w-[1600px] mx-auto flex items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1">
                Acompanhamento
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">Leitura</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 rounded-lg border border-border/70 bg-muted/30 p-1">
                <Button
                  size="sm"
                  variant={view === "monthly" ? "default" : "ghost"}
                  className="h-7 px-3 text-xs"
                  onClick={() => setView("monthly")}
                >
                  Visão mensal
                </Button>
                <Button
                  size="sm"
                  variant={view === "year" ? "default" : "ghost"}
                  className="h-7 px-3 text-xs"
                  onClick={() => {
                    setSummaryYear(activeYear);
                    setView("year");
                  }}
                >
                  Resumo do ano
                </Button>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
                title={theme === "dark" ? "Tema claro" : "Tema escuro"}
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        </header>

        <main className="max-w-[1600px] mx-auto p-4 md:p-6">
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}
          {view === "monthly" ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-[calc(100vh-140px)]">
              <section className="min-w-0 flex flex-col rounded-2xl border border-border/70 bg-card">
                <BooksPanel
                  year={activeYear}
                  books={books}
                  loading={loading}
                  onNewBook={() => openNewBook()}
                  onOpenBook={(id) => setBookDetailsId(id)}
                />
              </section>
              <section className="min-w-0 flex flex-col rounded-2xl border border-border/70 bg-card">
                <CalendarPanel
                  year={activeYear}
                  month={activeMonth}
                  sessionsByDate={monthSessionByDate}
                  onPrev={() => {
                    setActiveMonth((m) => {
                      if (m === 1) {
                        setActiveYear((y) => y - 1);
                        return 12;
                      }
                      return m - 1;
                    });
                  }}
                  onNext={() => {
                    setActiveMonth((m) => {
                      if (m === 12) {
                        setActiveYear((y) => y + 1);
                        return 1;
                      }
                      return m + 1;
                    });
                  }}
                  onToday={() => {
                    const t = todayLocalISO();
                    setActiveYear(Number(t.slice(0, 4)));
                    setActiveMonth(Number(t.slice(5, 7)));
                  }}
                  onDayClick={handleDayClick}
                />
              </section>
            </div>
          ) : (
            <YearSummaryPanel
              year={summaryYear}
              sessionsByDate={yearSessionByDate}
              onPrev={() => setSummaryYear((y) => y - 1)}
              onNext={() => setSummaryYear((y) => y + 1)}
              onToday={() =>
                setSummaryYear(Number(todayLocalISO().slice(0, 4)))
              }
              onDayClick={(date) => {
                const session = yearSessionByDate.get(date);
                if (session) setSessionDetails(session);
              }}
            />
          )}
        </main>

        <BookFormDialog
          open={bookFormOpen}
          onOpenChange={(v) => {
            setBookFormOpen(v);
            if (!v) setBookFormNotice(null);
          }}
          book={editingBook}
          notice={bookFormNotice}
          theme={theme}
          onSaved={handleBookSaved}
        />

        <SessionFormDialog
          open={sessionFormOpen}
          onOpenChange={(v) => {
            setSessionFormOpen(v);
            if (!v) setEditingSession(null);
          }}
          date={sessionDate}
          session={editingSession}
          occupiedDates={sessionDates}
          onSaved={handleSessionSaved}
          onNoEligibleBooks={handleNoEligibleBooks}
        />

        <BookDetailsDialog
          bookId={bookDetailsId}
          open={bookDetailsId != null}
          onOpenChange={(v) => {
            if (!v) setBookDetailsId(null);
          }}
          onEdit={(id) => {
            setBookDetailsId(null);
            void openEditBook(id);
          }}
          onDeleted={async () => {
            setBookDetailsId(null);
            await refresh();
          }}
        />

        <SessionDetailsDialog
          session={sessionDetails}
          open={sessionDetails != null}
          onOpenChange={(v) => {
            if (!v) setSessionDetails(null);
          }}
          onEdit={handleEditSession}
          onDeleted={async () => {
            setSessionDetails(null);
            await refresh();
          }}
        />
      </div>
    </TooltipProvider>
  );
}

function booksAllEligibleCheck(books: BookWithStats[]): boolean {
  // This is only a hint; SessionFormDialog does authoritative check across all books.
  return books.some((b) => b.progress_percent < 100);
}
