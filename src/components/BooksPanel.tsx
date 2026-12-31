import { Plus, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { BookWithYearStats } from "@/types";
import { cn, normalizeAuthor } from "@/lib/utils";

type Props = {
  year: number;
  books: BookWithYearStats[];
  loading: boolean;
  onNewBook: () => void;
  onOpenBook: (id: number) => void;
};

export function BooksPanel({ year, books, loading, onNewBook, onOpenBook }: Props) {
  const bookCount = books.length;
  const authorCount = new Set(books.map((b) => normalizeAuthor(b.author))).size;
  const totalPagesRead = books.reduce((sum, b) => sum + b.year_pages_read, 0);
  const totalAdjustedPages = books.reduce((sum, b) => sum + b.year_total_pages, 0);

  return (
    <div className="flex flex-col min-h-0 h-full">
      <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-border/60">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Livros</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Leituras de {year} + não iniciados (somente no ano atual)
          </p>
        </div>
        <Button onClick={onNewBook} size="sm" className="gap-2">
          <Plus className="h-4 w-4" /> Novo livro
        </Button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <table className="w-full table-fixed text-sm">
          <thead className="sticky top-0 bg-card z-10">
            <tr className="border-b border-border/60 text-left text-xs text-muted-foreground">
              <th className="font-medium px-5 py-3 w-[45%] whitespace-nowrap overflow-hidden">
                <span className="inline-flex items-center gap-2">
                  Título
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                    {bookCount}
                  </span>
                </span>
              </th>
              <th className="font-medium px-4 py-3 w-[25%] whitespace-nowrap overflow-hidden">
                <span className="inline-flex items-center gap-2">
                  Autor
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                    {authorCount}
                  </span>
                </span>
              </th>
              <th className="font-medium px-5 py-3 w-[30%] whitespace-nowrap overflow-hidden">
                <span className="inline-flex items-center gap-2">
                  Progresso
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                    {totalPagesRead}/{totalAdjustedPages}
                  </span>
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={3}
                  className="px-5 py-10 text-center text-muted-foreground"
                >
                  Carregando...
                </td>
              </tr>
            ) : books.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-5 py-14 text-center">
                  <p className="text-muted-foreground">
                    Nenhum livro para este ano.
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Cadastre um livro ou navegue para outro ano no calendário.
                  </p>
                </td>
              </tr>
            ) : (
              books.map((b) => (
                <tr
                  key={b.id}
                  onClick={() => onOpenBook(b.id)}
                  className="border-b border-border/40 hover:bg-muted/40 cursor-pointer transition-colors align-middle"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="text-lg leading-none shrink-0"
                        aria-hidden
                      >
                        {b.emoji}
                      </span>
                      <span
                        className="min-w-0 flex-1 truncate font-medium"
                        title={b.title}
                      >
                        {b.title}
                      </span>
                      {b.carried_from_year != null && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              className="inline-flex items-center shrink-0 text-muted-foreground/70"
                              aria-label={`Livro vindo de ${b.carried_from_year}`}
                            >
                              <Undo2 className="h-3.5 w-3.5" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Lido a partir de {b.carried_from_year}</p>
                            <p className="text-muted-foreground">
                              {b.pages_before_year} páginas lidas antes de {year}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <div className="truncate" title={b.author}>
                      {b.author}
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <div className="space-y-1.5">
                      <Progress
                        value={b.year_progress_percent}
                        indicatorClassName={cn(`bg-${b.color}`)}
                        className="h-2"
                      />
                      <div className="flex justify-between text-[11px] tabular-nums">
                        <span className="text-muted-foreground">
                          {b.year_pages_read}/{b.year_total_pages}
                        </span>
                        <span className="ml-2 text-muted-foreground/70">
                          {Math.round(b.year_progress_percent)}%
                        </span>
                      </div>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
