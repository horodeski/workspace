import { Download, Paperclip, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SupportAttachment, SupportEntry } from '../types/routine.types';

export interface SupportEntryRowProps {
  entry: SupportEntry;
  onRemove: (entry: SupportEntry) => void;
  onEdit: (entry: SupportEntry) => void;
  onDownload: (entry: SupportEntry, attachment: SupportAttachment) => void;
}

export function SupportEntryRow({ entry, onRemove, onEdit, onDownload }: SupportEntryRowProps) {
  return (
    <tr className="border-b border-border transition-colors last:border-b-0 hover:bg-muted/50">
      <td className="whitespace-nowrap px-3 py-2 text-sm text-foreground">{entry.date}</td>
      <td className="px-3 py-2 text-sm text-foreground">{entry.description}</td>
      <td className="whitespace-nowrap px-3 py-2 text-sm text-foreground">{entry.duration}</td>
      <td className="max-w-[200px] px-3 py-2 text-sm text-muted-foreground">{entry.observation || '—'}</td>
      <td className="px-3 py-2">
        <ul className="flex flex-col gap-1">
          {entry.attachments.map((attachment) => (
            <li key={attachment.id} className="flex items-center gap-1 text-xs text-muted-foreground">
              <Paperclip className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="max-w-[120px] truncate">{attachment.name}</span>
              <button
                type="button"
                onClick={() => onDownload(entry, attachment)}
                className="rounded p-0.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                aria-label={`Baixar ${attachment.name}`}
              >
                <Download className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      </td>
      <td className="px-3 py-2 text-right">
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onEdit(entry)}
            aria-label={`Editar entrada "${entry.description}"`}
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onRemove(entry)}
            aria-label={`Remover entrada "${entry.description}"`}
            className="h-7 w-7 text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </td>
    </tr>
  );
}
