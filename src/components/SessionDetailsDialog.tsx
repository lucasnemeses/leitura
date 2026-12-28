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
import { computeAccumulatedProgress, deleteSession } from "@/lib/db";
import { formatDateBRWithWeekday } from "@/lib/date";
import type { SessionWithBook } from "@/types";
import { cn } from "@/lib/utils";
import { Stat } from "./Stat";

type Props = {
  session: SessionWithBook | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (session: SessionWithBook) => void;
  onDeleted: () => void;
};

export function SessionDetailsDialog({
  session,
  open,
  onOpenChange,
  onEdit,
  onDeleted,
}: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [accumulated, setAccumulated] = useState<number>(0);

  useEffect(() => {
    if (!open || !session) return;
    let cancelled = false;
    (async () => {
      const pct = await computeAccumulatedProgress(
        session.book_id,
        session.date,
        session.book_total_pages,
      );
      if (!cancelled) setAccumulated(pct);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, session]);

  if (!session) return null;

  const pagesRead = session.end_page - session.start_page + 1;
  const sessionPct =
    session.book_total_pages > 0
      ? (pagesRead / session.book_total_pages) * 100
      : 0;

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteSession(session.id);
      setConfirmDelete(false);
      onDeleted();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader className="pr-10">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <DialogTitle className="flex items-center gap-2">
                  <span className="text-xl leading-none">
                    {session.book_emoji}
                  </span>
                  <span className="truncate">{session.book_title}</span>
                </DialogTitle>
                <DialogDescription className="mt-1">
                  Sessão de leitura
                </DialogDescription>
              </div>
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
                  <DropdownMenuItem onClick={() => onEdit(session)}>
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
            </div>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Stat
                label="Data"
                value={formatDateBRWithWeekday(session.date)}
              />
              <Stat label="Páginas lidas" value={`${pagesRead}`} />
              <Stat label="Página inicial" value={`${session.start_page}`} />
              <Stat label="Página final" value={`${session.end_page}`} />
            </div>

            <div className="space-y-3 pt-1">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    Progresso da sessão
                  </span>
                  <span className="font-medium tabular-nums">
                    {sessionPct.toFixed(1)}%
                  </span>
                </div>
                <Progress
                  value={sessionPct}
                  indicatorClassName={cn(`bg-${session.book_color}`)}
                  className="h-2.5"
                />
                <p className="text-[11px] text-muted-foreground">
                  {pagesRead} de {session.book_total_pages} páginas do livro
                  nesta sessão.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    Progresso acumulado até este dia
                  </span>
                  <span className="font-medium tabular-nums">
                    {accumulated.toFixed(1)}%
                  </span>
                </div>
                <Progress
                  value={accumulated}
                  indicatorClassName={cn(`bg-${session.book_color}`)}
                  className="h-2.5"
                />
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir sessão?</AlertDialogTitle>
            <AlertDialogDescription>
              Excluir a sessão de leitura de{" "}
              {formatDateBRWithWeekday(session.date)}? Essa ação não pode ser
              desfeita.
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
