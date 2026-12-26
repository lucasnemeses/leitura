import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  daysInMonth,
  firstWeekdayOfMonth,
  monthLabelPT,
  todayLocalISO,
  toISODateLocal,
} from "@/lib/date";
import type { SessionWithBook } from "@/types";

type Props = {
  year: number;
  month: number; // 1-12
  sessionsByDate: Map<string, SessionWithBook>;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onDayClick: (isoDate: string) => void;
};

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function CalendarPanel({
  year,
  month,
  sessionsByDate,
  onPrev,
  onNext,
  onToday,
  onDayClick,
}: Props) {
  const monthIndex0 = month - 1;
  const totalDays = daysInMonth(year, monthIndex0);
  const firstWd = firstWeekdayOfMonth(year, monthIndex0); // 0=Sun
  const today = todayLocalISO();

  const cells: Array<{ date: string | null; day?: number }> = [];
  for (let i = 0; i < firstWd; i++) cells.push({ date: null });
  for (let day = 1; day <= totalDays; day++) {
    const iso = toISODateLocal(new Date(year, monthIndex0, day));
    cells.push({ date: iso, day });
  }
  // pad to complete weeks
  while (cells.length % 7 !== 0) cells.push({ date: null });

  return (
    <div className="flex flex-col min-h-0 h-full">
      <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-border/60">
        <div>
          <h2 className="text-base font-semibold tracking-tight first-letter:uppercase">
            {monthLabelPT(year, monthIndex0)}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Clique em um dia para registrar ou ver a leitura
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={onPrev}
            aria-label="Mês anterior"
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
            aria-label="Próximo mês"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="p-4 md:p-5 flex-1 min-h-0 overflow-auto">
        <div className="grid grid-cols-7 gap-2">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="text-center text-[11px] font-medium text-muted-foreground py-1"
            >
              {wd}
            </div>
          ))}
          {cells.map((cell, idx) => {
            if (!cell.date) {
              return (
                <div key={`e-${idx}`} className="aspect-square rounded-lg" />
              );
            }
            const session = sessionsByDate.get(cell.date);
            const isToday = cell.date === today;
            const pagesRead = session
              ? session.end_page - session.start_page + 1
              : 0;

            const content = (
              <button
                type="button"
                onClick={() => onDayClick(cell.date!)}
                className={cn(
                  "aspect-square w-full rounded-lg border text-left p-1.5 md:p-2 transition-colors relative flex flex-col",
                  "hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isToday && "border-zinc-400",
                  session
                    ? `bg-${session.book_color.replace(/-\d+$/, "")}-100`
                    : "h-full",
                )}
              >
                <span
                  className={cn(
                    "text-[11px] md:text-xs leading-none",
                    isToday
                      ? "font-semibold text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {cell.day}
                </span>
                {session && (
                  <div
                    className={cn(
                      "mt-auto rounded-md px-1.5 py-1.5 text-center",
                    )}
                  >
                    <div className="text-base md:text-lg leading-none mb-1">
                      {session.book_emoji}
                    </div>
                    <div
                      className={cn(
                        "text-[10px] md:text-[11px] font-medium leading-none tabular-nums",
                        `text-${session.book_color.replace(/-\d+$/, "")}-700`,
                      )}
                    >
                      {pagesRead}p
                    </div>
                  </div>
                )}
                {isToday && (
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-zinc-900" />
                )}
              </button>
            );

            if (session) {
              return (
                <Tooltip key={cell.date}>
                  <TooltipTrigger asChild>{content}</TooltipTrigger>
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
            }

            return <div key={cell.date}>{content}</div>;
          })}
        </div>
      </div>
    </div>
  );
}
