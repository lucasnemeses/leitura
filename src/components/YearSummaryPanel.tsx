import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { colorBgClass, colorTextClass } from "@/lib/colors";
import { copyYearSummaryImage } from "@/lib/copySummaryImage";
import { daysInYear, toISODateLocal } from "@/lib/date";
import { cn, normalizeAuthor } from "@/lib/utils";
import type { SessionWithBook } from "@/types";

type Props = {
  year: number;
  sessionsByDate: Map<string, SessionWithBook>;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onDayClick: (isoDate: string) => void;
};

export function YearSummaryPanel({
  year,
  sessionsByDate,
  onPrev,
  onNext,
  onToday,
  onDayClick,
}: Props) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">(
    "idle",
  );

  const totalDays = daysInYear(year);
  const yearSessions = Array.from(sessionsByDate.values());
  const readingDays = yearSessions.length;
  const totalPagesRead = yearSessions.reduce(
    (sum, s) => sum + (s.end_page - s.start_page + 1),
    0,
  );
  const booksRead = new Set(yearSessions.map((s) => s.book_id)).size;
  const authorsRead = new Set(
    yearSessions.map((s) => normalizeAuthor(s.book_author)),
  ).size;
  const dates = Array.from({ length: totalDays }, (_, i) =>
    toISODateLocal(new Date(year, 0, i + 1)),
  );

  const handleCopyImage = async () => {
    try {
      await copyYearSummaryImage();
      setCopyStatus("copied");
    } catch (e) {
      console.error("Erro ao copiar imagem do resumo:", e);
      setCopyStatus("error");
    } finally {
      window.setTimeout(() => setCopyStatus("idle"), 2500);
    }
  };

  return (
    <div className="flex items-start gap-2">
      <div className="flex justify-center w-full">
        <div className="year-summary-print p-[100px]">
          <div className="flex items-center justify-center gap-4 pb-3">
            <h2 className="text-lg font-semibold tracking-tight">{year}</h2>
          </div>

          <div className="p-1 flex-1 min-h-0 overflow-auto">
            <div className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-0.5">
              {dates.map((date) => {
                const session = sessionsByDate.get(date);
                if (!session) {
                  return (
                    <div
                      key={date}
                      className="aspect-square w-full rounded-sm border border-border/70"
                    />
                  );
                }
                const pagesRead = session.end_page - session.start_page + 1;
                return (
                  <Tooltip key={date}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => onDayClick(date)}
                        className={cn(
                          "aspect-square w-full rounded-sm border border-transparent",
                          "p-1 flex flex-col items-center justify-center gap-0.5",
                          "transition-opacity hover:opacity-80",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          colorBgClass(session.book_color),
                        )}
                      >
                        <span className="text-xs leading-none">
                          {session.book_emoji}
                        </span>
                        <span
                          className={cn(
                            "text-[10px] md:text-[11px] font-medium leading-none tabular-nums",
                            colorTextClass(session.book_color),
                          )}
                        >
                          {pagesRead}
                        </span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="font-medium">
                        {session.book_emoji} {session.book_title}
                      </p>
                      <p className="text-muted-foreground">
                        {pagesRead} páginas lidas
                      </p>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>

            <div className="flex items-center justify-center">
              <span className="text-base font-semibold tabular-nums">
                {readingDays}/{totalDays}
              </span>
            </div>
            <div className="flex items-center justify-center text-sm text-muted-foreground tabular-nums">
              <span>{totalPagesRead} páginas lidas</span>
            </div>
            <div className="flex items-center justify-center text-sm text-muted-foreground tabular-nums">
              <span>{booksRead} Livros</span>
            </div>
            <div className="flex items-center justify-center text-sm text-muted-foreground tabular-nums">
              <span>{authorsRead} Autores</span>
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={onPrev}
            aria-label="Ano anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onToday}
            className="px-2 text-xs"
          >
            Hoje
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onNext}
            aria-label="Próximo ano"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="year-summary-print-button mt-4 flex justify-center">
          <Button variant="outline" size="sm" onClick={handleCopyImage}>
            {copyStatus === "copied"
              ? "Copiado!"
              : copyStatus === "error"
                ? "Erro ao copiar"
                : "Copiar imagem"}
          </Button>
        </div>
      </div>
    </div>
  );
}
