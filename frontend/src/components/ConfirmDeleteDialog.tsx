import { ConfirmDialog } from '@/components/ConfirmDialog';

interface ConfirmDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Name of the thing being deleted, shown in the default message. */
  title: string;
  description?: string;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDeleteDialog({ open, onOpenChange, title, description, onConfirm }: ConfirmDeleteDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Confirmar exclusão"
      description={
        description ?? (
          <>
            Tem certeza que deseja excluir <strong className="text-foreground">"{title}"</strong>? Esta ação não pode ser
            desfeita.
          </>
        )
      }
      confirmLabel="Excluir"
      destructive
      onConfirm={onConfirm}
    />
  );
}
