import { useRef } from 'react';
import { Download, File as FileIcon, FileText, Image as ImageIcon, Paperclip, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/Spinner';
import { formatFileSize } from '@/lib/format';

export interface AttachmentItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  /** Not on the server yet (queued locally, or being uploaded/removed). */
  busy?: boolean;
}

interface AttachmentsFieldProps {
  items: AttachmentItem[];
  onAddFiles: (files: File[]) => void;
  onRemove: (id: string) => void;
  /** Provide to show a download button (only for attachments that exist on the server). */
  onDownload?: (item: AttachmentItem) => void;
  accept?: string;
  maxSizeMb: number;
  disabled?: boolean;
}

function FileTypeIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith('image/')) return <ImageIcon className="h-4 w-4 text-info" aria-hidden="true" />;
  if (mimeType.includes('pdf')) return <FileText className="h-4 w-4 text-destructive" aria-hidden="true" />;
  return <FileIcon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />;
}

export function AttachmentsField({
  items,
  onAddFiles,
  onRemove,
  onDownload,
  accept,
  maxSizeMb,
  disabled = false,
}: AttachmentsFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = '';

    const tooLarge = selected.filter((file) => file.size > maxSizeMb * 1024 * 1024);
    if (tooLarge.length > 0) {
      toast.error(`Arquivo acima de ${maxSizeMb} MB: ${tooLarge.map((file) => file.name).join(', ')}`);
    }
    const accepted = selected.filter((file) => file.size <= maxSizeMb * 1024 * 1024);
    if (accepted.length > 0) onAddFiles(accepted);
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <Label>Anexos</Label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="text-xs"
        >
          <Paperclip className="h-3.5 w-3.5" />
          Anexar arquivo
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={accept}
          className="hidden"
          onChange={handleSelect}
          aria-label="Selecionar arquivos para anexar"
        />
      </div>

      {items.length === 0 ? (
        <p className="rounded-md border border-dashed py-3 text-center text-xs text-muted-foreground">
          Nenhum anexo. Máximo de {maxSizeMb} MB por arquivo.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-2 rounded border p-2">
              <FileTypeIcon mimeType={item.mimeType} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-foreground">{item.name}</p>
                <p className="text-xs text-muted-foreground">{formatFileSize(item.size)}</p>
              </div>
              {item.busy && <Spinner className="h-4 w-4 text-muted-foreground" />}
              {onDownload && !item.busy && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => onDownload(item)}
                  aria-label={`Baixar ${item.name}`}
                >
                  <Download className="h-3.5 w-3.5" />
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 hover:text-destructive"
                disabled={disabled || item.busy}
                onClick={() => onRemove(item.id)}
                aria-label={`Remover ${item.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
