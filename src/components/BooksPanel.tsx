import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { BookWithStats } from "@/types";
import { cn } from "@/lib/utils";

type Props = {
  books: BookWithStats[];
  loading: boolean;
  onNewBook: () => void;
  onOpenBook: (id: number) => void;
};

export function BooksPanel({ books, loading, onNewBook, onOpenBook }: Props) {
  return (
    <div className="flex flex-col min-h-0 h-full">
      <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-border/60">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Livros</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Ano ativo do calendário + livros sem sessão
          </p>
        </div>
        <Button onClick={onNewBook} size="sm" className="gap-2">
          <Plus className="h-4 w-4" /> Novo livro
        </Button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white z-10">
            <tr className="border-b border-border/60 text-left text-xs text-muted-foreground">
              <th className="font-medium px-5 py-3 w-[45%]">Título</th>
              <th className="font-medium px-4 py-3 w-[25%]">Autor</th>
              <th className="font-medium px-5 py-3 w-[30%]">Progresso</th>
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
                      <span className="font-medium truncate">{b.title}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground truncate">
                    {b.author}
                  </td>
                  <td className="px-5 py-3">
                    <div className="space-y-1.5">
                      <Progress
                        value={b.progress_percent}
                        indicatorClassName={cn(`bg-${b.color}`)}
                        className="h-2"
                      />
                      <div className="flex justify-between text-[11px] tabular-nums">
                        <span className="text-muted-foreground">
                          {b.pages_read}/{b.total_pages}
                        </span>
                        <span className="ml-2 text-muted-foreground/70">
                          {Math.round(b.progress_percent)}%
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
