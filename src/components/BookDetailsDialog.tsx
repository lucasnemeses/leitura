import { useEffect, useState } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { deleteBook, getBookWithStats, listSessionsForBook } from "@/lib/db";
import { formatDateBRWithWeekday } from "@/lib/date";
import type { BookWithStats, ReadingSession } from "@/types";
import { cn } from "@/lib/utils";
import { Stat } from "./Stat";

type Props = {
  bookId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (bookId: number) => void;
  onDeleted: () => void;
};

export function BookDetailsDialog({
  bookId,
  open,
  onOpenChange,
  onEdit,
  onDeleted,
}: Props) {
  const [book, setBook] = useState<BookWithStats | null>(null);
  const [sessions, setSessions] = useState<ReadingSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!open || bookId == null) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [b, s] = await Promise.all([
          getBookWithStats(bookId),
          listSessionsForBook(bookId),
        ]);
        if (!cancelled) {
          setBook(b);
          setSessions(s);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, bookId]);

  const handleDelete = async () => {
    if (bookId == null) return;
    setDeleting(true);
    try {
      await deleteBook(bookId);
      setConfirmDelete(false);
      onDeleted();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader className="pr-10">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <DialogTitle className="flex items-center gap-2 text-xl">
                  <span className="text-2xl leading-none">{book?.emoji}</span>
                  <span className="truncate">{book?.title || "Livro"}</span>
                </DialogTitle>
                <DialogDescription className="mt-1">
                  {book ? `por ${book.author}` : "Detalhes do livro"}
                </DialogDescription>
              </div>
              {book && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="shrink-0 -mt-1 -mr-2"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                      <span className="sr-only">Ações</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => bookId != null && onEdit(bookId)}
                    >
                      <Pencil className="h-4 w-4 mr-2" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-red-600 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="h-4 w-4 mr-2" /> Excluir
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </DialogHeader>

          {loading || !book ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Carregando...
            </div>
          ) : (
            <div className="overflow-auto pr-1 space-y-6">
              <div className="grid grid-cols-3 gap-4">
                <Stat
                  label="Total de páginas"
                  value={String(book.total_pages)}
                />
                <Stat label="Páginas lidas" value={String(book.pages_read)} />
                <Stat
                  label="Páginas restantes"
                  value={String(book.total_pages - book.pages_read)}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <Stat
                  label="Primeira leitura"
                  value={
                    book.first_read_date
                      ? formatDateBRWithWeekday(book.first_read_date)
                      : "—"
                  }
                />
                <Stat
                  label="Última leitura"
                  value={
                    book.last_read_date
                      ? formatDateBRWithWeekday(book.last_read_date)
                      : "—"
                  }
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <Stat
                  label="Dias de leitura"
                  value={String(book.session_count)}
                />
                <Stat
                  label="Período (dias)"
                  value={book.days_span != null ? String(book.days_span) : "—"}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Progresso</span>
                  <span className="font-medium tabular-nums">
                    {Math.round(book.progress_percent)}%
                  </span>
                </div>
                <Progress
                  value={book.progress_percent}
                  indicatorClassName={cn(`bg-${book.color}`)}
                  className="h-3"
                />
              </div>

              <div>
                <h3 className="text-sm font-medium mb-3">Leituras</h3>
                {sessions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nenhuma sessão registrada.
                  </p>
                ) : (
                  <div className="space-y-0 border border-border/60 rounded-lg overflow-hidden">
                    {sessions.map((s, idx) => {
                      const pages = s.end_page - s.start_page + 1;
                      return (
                        <div
                          key={s.id}
                          className={cn(
                            "px-4 py-3 text-sm",
                            idx > 0 && "border-t border-border/60",
                          )}
                        >
                          <div className="grid grid-cols-3 gap-x-6 gap-y-1">
                            <div>
                              <span className="text-muted-foreground">
                                Data:{" "}
                              </span>
                              <span className="font-medium">
                                {formatDateBRWithWeekday(s.date)}
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">
                                Início e fim:{" "}
                              </span>
                              <span className="tabular-nums font-medium">
                                {s.start_page} → {s.end_page}
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">
                                Páginas lidas:{" "}
                              </span>
                              <span className="tabular-nums font-medium">
                                {pages}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir livro?</AlertDialogTitle>
            <AlertDialogDescription>
              Isso excluirá o livro "{book?.title}" e todas as suas sessões de
              leitura. Essa ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleDelete()}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
