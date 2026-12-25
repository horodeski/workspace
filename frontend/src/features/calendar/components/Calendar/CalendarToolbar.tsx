import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCalendarStore } from '../../hooks/useCalendarStore';

export function CalendarToolbar() {
  const selectedDate = useCalendarStore((state) => state.selectedDate);
  const shiftMonth = useCalendarStore((state) => state.shiftMonth);
  const goToToday = useCalendarStore((state) => state.goToToday);

  return (
    <div className="flex items-center justify-between border-b px-4 py-2">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => shiftMonth(-1)} aria-label="Mês anterior">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => shiftMonth(1)} aria-label="Próximo mês">
          <ChevronRight className="h-5 w-5" />
        </Button>
        <h1 className="ml-2 text-sm font-medium capitalize text-foreground" aria-live="polite">
          {format(selectedDate, "MMMM 'de' yyyy", { locale: ptBR })}
        </h1>
      </div>

      <Button variant="ghost" size="sm" onClick={goToToday} className="text-xs">
        Hoje
      </Button>
    </div>
  );
}
