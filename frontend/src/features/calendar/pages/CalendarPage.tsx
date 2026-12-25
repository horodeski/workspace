import { useResizablePanel } from '@/hooks/useResizablePanel';
import { ActivitySidebar } from '../components/ActivitySidebar';
import { EditActivityDialog } from '../components/ActivityDialogs';
import { CalendarMonth } from '../components/Calendar/CalendarMonth';
import { CalendarToolbar } from '../components/Calendar/CalendarToolbar';

export function CalendarPage() {
  const { width, separatorProps } = useResizablePanel({ min: 280, max: 600, initial: 340 });

  return (
    <div className="flex h-full">
      <div className="flex min-w-0 flex-1 flex-col border-r">
        <CalendarToolbar />
        <div className="flex-1 overflow-hidden">
          <CalendarMonth />
        </div>
      </div>

      <aside className="relative flex shrink-0 bg-card" style={{ width }} aria-label="Atividades do dia">
        <div
          {...separatorProps}
          aria-label="Redimensionar painel de atividades"
          className="absolute bottom-0 left-0 top-0 z-10 w-1 cursor-col-resize touch-none transition-colors hover:bg-info/50 focus-visible:bg-info/70 focus-visible:outline-none active:bg-info/70"
        />
        <div className="min-w-0 flex-1">
          <ActivitySidebar />
        </div>
      </aside>

      <EditActivityDialog />
    </div>
  );
}
