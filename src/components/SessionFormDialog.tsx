import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createSession, getNextStartPage, listAllBooksWithStats, updateSession } from "@/lib/db";
import type { BookWithStats, SessionWithBook } from "@/types";
import { formatDateBRWithWeekday } from "@/lib/date";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string; // YYYY-MM-DD
  session: SessionWithBook | null; // edit mode
  occupiedDates: Set<string>;
  onSaved: () => void;
  onNoEligibleBooks: () => void;
};

export function SessionFormDialog({ open, onOpenChange, date, session, occupiedDates, onSaved, onNoEligibleBooks }: Props) {
  const isEdit = !!session;
  const [books, setBooks] = useState<BookWithStats[]>([]);
  const [bookId, setBookId] = useState<string>("");
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ book?: string; endPage?: string; date?: string; submit?: string }>({});
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErrors({});
      setSaving(false);
      setReady(false);
      try {
        const all = await listAllBooksWithStats();
        if (cancelled) return;
        const eligible = all.filter((b) => b.progress_percent < 100);

        if (!isEdit && eligible.length === 0) {
          setLoading(false);
          onNoEligibleBooks();
          return;
        }

        // For edit, include the current book even if it became 100% somehow
        const listForSelect = isEdit
          ? all.filter((b) => b.progress_percent < 100 || b.id === session?.book_id)
          : eligible;
        listForSelect.sort((a, b) =>
          a.created_at > b.created_at ? 1 : a.created_at < b.created_at ? -1 : 0,
        );

        setBooks(listForSelect);

        if (isEdit && session) {
          setBookId(String(session.book_id));
          setStartPage(session.start_page);
          setEndPage(String(session.end_page));
        } else {
          const preselected = pickPreselected(eligible);
          if (preselected) {
            setBookId(String(preselected.id));
            const next = await getNextStartPage(preselected.id);
            if (cancelled) return;
            setStartPage(next);
          } else {
            setBookId("");
            setStartPage(1);
          }
          setEndPage("");
        }
        setReady(true);
      } catch (e: any) {
        if (!cancelled) setErrors({ submit: e?.message || "Erro ao carregar dados." });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, date, session, isEdit, onNoEligibleBooks]);

  // When book changes, recalc start page (create mode always; edit mode when book actually changes)
  useEffect(() => {
    if (!open || !ready) return;
    if (!bookId) return;
    if (isEdit && session && String(session.book_id) === bookId) {
      setStartPage(session.start_page);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const next = await getNextStartPage(Number(bookId));
        if (!cancelled) setStartPage(next);
      } catch { /* ignore */ }
    })();
    return () => { cancelled = true; };
  }, [bookId, open, ready, isEdit, session]);

  const selectedBook = useMemo(() => books.find((b) => String(b.id) === bookId) || null, [books, bookId]);

  const initial = useMemo(() => {
    if (isEdit && session) return { bookId: String(session.book_id), endPage: String(session.end_page) };
    return { bookId: "", endPage: "" }; // bookId will be set after preload; dirty check handled separately
  }, [isEdit, session]);

  const dirty = useMemo(() => {
    if (!ready) return false;
    if (isEdit) return bookId !== initial.bookId || endPage !== initial.endPage;
    // create mode: dirty if endPage typed or book changed from preselected? treat endPage as main signal
    return endPage.trim() !== "" || (initial.bookId !== "" && bookId !== initial.bookId);
  }, [ready, isEdit, bookId, endPage, initial]);

  const validate = (): boolean => {
    const e: { book?: string; endPage?: string; date?: string } = {};
    if (!bookId) e.book = "Selecione um livro.";
    const n = Number(endPage);
    if (!endPage.trim() || !Number.isInteger(n) || n <= 0) {
      e.endPage = "Informe um inteiro maior que zero.";
    } else if (n < startPage) {
      e.endPage = `A página final deve ser >= ${startPage}.`;
    } else if (selectedBook && n > selectedBook.total_pages) {
      e.endPage = `A página final não pode ser maior que ${selectedBook.total_pages}.`;
    }
    // date conflict (defensive; mainly for edit/date changes)
    if (!isEdit) {
      if (occupiedDates.has(date)) {
        e.date = "Já existe uma sessão registrada neste dia.";
      }
    } else if (session) {
      if (date !== session.date && occupiedDates.has(date)) {
        e.date = "Já existe uma sessão registrada neste dia.";
      }
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    setErrors((p) => ({ ...p, submit: undefined }));
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        book_id: Number(bookId),
        date,
        start_page: startPage,
        end_page: Number(endPage),
      };
      if (isEdit && session) {
        await updateSession(session.id, payload);
      } else {
        await createSession(payload);
      }
      onSaved();
    } catch (err: any) {
      const msg = err?.message || "Erro ao salvar sessão.";
      // Map known conflict to date field
      if (msg.toLowerCase().includes("sessão registrada neste dia")) {
        setErrors((p) => ({ ...p, date: msg }));
      } else {
        setErrors((p) => ({ ...p, submit: msg }));
      }
    } finally {
      setSaving(false);
    }
  };

  const requestClose = () => {
    if (saving) return;
    if (dirty) { setConfirmDiscardOpen(true); return; }
    onOpenChange(false);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) requestClose();
    else onOpenChange(true);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          className="max-w-lg"
          onInteractOutside={(e) => { e.preventDefault(); requestClose(); }}
          onEscapeKeyDown={(e) => { e.preventDefault(); requestClose(); }}
        >
          <DialogHeader>
            <DialogTitle>{isEdit ? "Editar sessão" : `Leitura do dia ${formatDateBRWithWeekday(date)}`}</DialogTitle>
            <DialogDescription>
              {isEdit ? "Atualize os dados da sessão de leitura." : "Registre a sessão de leitura do dia selecionado."}
            </DialogDescription>
          </DialogHeader>

          {errors.submit && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">{errors.submit}</div>
          )}
          {errors.date && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">{errors.date}</div>
          )}

          {loading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Carregando...</div>
          ) : (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void handleSubmit(); }}>
              <div className="space-y-2">
                <Label>Livro *</Label>
                <Select value={bookId} onValueChange={(v) => { setBookId(v); setErrors((er) => ({ ...er, book: undefined })); }}>
                  <SelectTrigger className={cn(errors.book && "border-red-500 focus:ring-red-500")}>
                    <SelectValue placeholder="Selecione um livro" />
                  </SelectTrigger>
                  <SelectContent>
                    {books.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        <span className="flex items-center gap-2">
                          <span>{b.emoji}</span>
                          <span className="truncate">{b.title}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.book && <p className="text-xs text-red-600 dark:text-red-400">{errors.book}</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Página inicial</Label>
                  <div className="h-10 flex items-center px-3 rounded-md border border-input bg-muted/40 text-sm tabular-nums">
                    {startPage}
                  </div>
                  <p className="text-[11px] text-muted-foreground">Calculada automaticamente.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endPage">Página final *</Label>
                  <Input
                    id="endPage"
                    inputMode="numeric"
                    value={endPage}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^\d]/g, "");
                      setEndPage(v);
                      setErrors((er) => ({ ...er, endPage: undefined }));
                    }}
                    className={cn((errors.endPage || errors.date) && "border-red-500 focus-visible:ring-red-500")}
                    placeholder={selectedBook ? `até ${selectedBook.total_pages}` : "Ex.: 42"}
                    autoFocus
                  />
                  {errors.endPage && <p className="text-xs text-red-600 dark:text-red-400">{errors.endPage}</p>}
                </div>
              </div>

              {selectedBook && (
                <p className="text-xs text-muted-foreground">
                  Total do livro: <span className="tabular-nums">{selectedBook.total_pages}</span> páginas.
                </p>
              )}

              <DialogFooter className="pt-2">
                <Button type="button" variant="outline" onClick={requestClose} disabled={saving}>Cancelar</Button>
                <Button type="submit" disabled={saving || !ready}>{saving ? "Salvando..." : "Salvar"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar alterações?</AlertDialogTitle>
            <AlertDialogDescription>Você tem alterações não salvas. Se sair agora, elas serão perdidas.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuar editando</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmDiscardOpen(false); onOpenChange(false); }}>Descartar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function pickPreselected(eligible: BookWithStats[]): BookWithStats | null {
  if (eligible.length === 0) return null;
  // 1. eligible with most recent last_read_date (last read not finished)
  const withSessions = eligible.filter((b) => b.last_read_date);
  if (withSessions.length > 0) {
    withSessions.sort((a, b) => (b.last_read_date! > a.last_read_date! ? 1 : b.last_read_date! < a.last_read_date! ? -1 : 0));
    return withSessions[0];
  }
  // 2. exactly 1 with zero progress (no sessions)
  const zero = eligible.filter((b) => b.session_count === 0);
  if (zero.length === 1) return zero[0];
  // 3. multiple zero-progress: oldest created first
  if (zero.length > 1) {
    zero.sort((a, b) => (a.created_at > b.created_at ? 1 : a.created_at < b.created_at ? -1 : 0));
    return zero[0];
  }
  // fallback (shouldn't happen)
  return eligible[0];
}
