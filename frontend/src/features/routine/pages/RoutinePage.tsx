import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, ClipboardList, Copy, Download } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDeleteDialog } from '@/components/ConfirmDeleteDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { PageHeader } from '@/components/PageHeader';
import { QueryError } from '@/components/QueryError';
import { PageLoading } from '@/components/Spinner';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/lib/errors';
import { downloadEntryAttachment, fetchFormattedText, supportKeys } from '../api/supportEntries';
import { EditEntryDialog } from '../components/EditEntryDialog';
import { FormattedTextPreview } from '../components/FormattedTextPreview';
import { SupportEntryForm } from '../components/SupportEntryForm';
import { SupportEntryTable } from '../components/SupportEntryTable';
import {
  useClearEntries,
  useFormattedText,
  useRemoveEntry,
  useSupportEntries,
} from '../hooks/useSupportEntries';
import type { SupportEntry } from '../types/routine.types';

const COPIED_FEEDBACK_MS = 2000;

export function RoutinePage() {
  const queryClient = useQueryClient();
  const { data: entries = [], isPending, isError, error, refetch } = useSupportEntries();
  const { data: formattedText = '' } = useFormattedText(entries.length > 0);
  const removeEntry = useRemoveEntry();
  const clearEntries = useClearEntries();

  const [copied, setCopied] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupportEntry | null>(null);
  const [finalizeOpen, setFinalizeOpen] = useState(false);

  // Derived from the live list so the dialog reflects attachment changes.
  const editingEntry = entries.find((entry) => entry.id === editingId) ?? null;
  const allAttachments = entries.flatMap((entry) => entry.attachments.map((attachment) => ({ entry, attachment })));

  if (isPending) return <PageLoading />;
  if (isError && entries.length === 0) return <QueryError error={error} onRetry={() => refetch()} />;

  async function handleCopyText() {
    try {
      // Always copy the freshest text, not whatever was cached when the page loaded.
      const text = await queryClient.fetchQuery({
        queryKey: supportKeys.formattedText,
        queryFn: ({ signal }) => fetchFormattedText(signal),
        staleTime: 0,
      });
      if (!text) return;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível copiar o texto.'));
    }
  }

  async function handleDownloadAll() {
    // Sequential: browsers throttle or block bursts of simultaneous downloads.
    for (const { entry, attachment } of allAttachments) {
      try {
        await downloadEntryAttachment(entry.id, attachment);
      } catch (err) {
        toast.error(`${attachment.name}: ${getErrorMessage(err, 'falha no download.')}`);
      }
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Card de Apoio"
        description="Registre atividades de apoio e copie o texto formatado para o card do Kanban"
        actions={
          entries.length > 0 ? (
            <>
              <Button variant="outline" size="sm" onClick={handleCopyText}>
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copiado!' : 'Copiar texto'}
              </Button>
              {allAttachments.length > 0 && (
                <Button variant="outline" size="sm" onClick={handleDownloadAll}>
                  <Download className="h-4 w-4" />
                  Baixar anexos ({allAttachments.length})
                </Button>
              )}
              <Button size="sm" onClick={() => setFinalizeOpen(true)}>
                <CheckCircle2 className="h-4 w-4" />
                Finalizar card
              </Button>
            </>
          ) : undefined
        }
      />

      <SupportEntryForm />

      {entries.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-10 w-10" />}
          title="Nenhuma atividade registrada"
          description="Adicione atividades de apoio para gerar o texto do card."
        />
      ) : (
        <>
          <SupportEntryTable
            entries={entries}
            onEdit={(entry) => setEditingId(entry.id)}
            onRemove={setDeleteTarget}
            onDownload={(entry, attachment) =>
              downloadEntryAttachment(entry.id, attachment).catch((err) =>
                toast.error(getErrorMessage(err, 'Não foi possível baixar o arquivo.')),
              )
            }
          />
          <FormattedTextPreview text={formattedText} copied={copied} onCopy={handleCopyText} />
        </>
      )}

      <EditEntryDialog entry={editingEntry} onClose={() => setEditingId(null)} />

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTarget?.description ?? ''}
        onConfirm={async () => {
          if (deleteTarget) await removeEntry.mutateAsync(deleteTarget.id);
        }}
      />

      <ConfirmDialog
        open={finalizeOpen}
        onOpenChange={setFinalizeOpen}
        title="Finalizar card de apoio"
        description="Tem certeza que deseja finalizar o card de apoio? Todos os registros e anexos serão apagados."
        confirmLabel="Finalizar"
        destructive
        onConfirm={() => clearEntries.mutateAsync().then(() => undefined)}
      />
    </div>
  );
}
