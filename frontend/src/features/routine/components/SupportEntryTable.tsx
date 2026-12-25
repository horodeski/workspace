import { Card, CardContent } from '@/components/ui/card';
import { SupportEntryRow, type SupportEntryRowProps } from './SupportEntryRow';
import type { SupportEntry } from '../types/routine.types';

const COLUMNS = ['Data', 'Descrição', 'Duração', 'Observação', 'Anexos'];

interface SupportEntryTableProps extends Omit<SupportEntryRowProps, 'entry'> {
  entries: SupportEntry[];
}

export function SupportEntryTable({ entries, ...rowProps }: SupportEntryTableProps) {
  return (
    <Card>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {COLUMNS.map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground"
                  >
                    {column}
                  </th>
                ))}
                <th scope="col" className="w-10 px-3 py-2">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <SupportEntryRow key={entry.id} entry={entry} {...rowProps} />
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
