import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Input } from '@/components/Input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { getErrorMessage } from '@/lib/errors';
import { boardNameSchema, type BoardNameFormData } from '../types/board.types';

interface BoardNameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'rename';
  initialName?: string;
  /** Rejecting keeps the dialog open and shows the message under the field. */
  onSubmit: (name: string) => Promise<unknown>;
}

const COPY = {
  create: { title: 'Novo quadro', description: 'Escolha um nome para o novo quadro.', submit: 'Criar' },
  rename: { title: 'Renomear quadro', description: 'Digite o novo nome para o quadro.', submit: 'Renomear' },
} as const;

export function BoardNameDialog({ open, onOpenChange, mode, initialName = '', onSubmit }: BoardNameDialogProps) {
  const copy = COPY[mode];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        {/* Mounted only while open so the field resets every time. */}
        <BoardNameForm
          initialName={initialName}
          submitLabel={copy.submit}
          onSubmit={async (name) => {
            await onSubmit(name);
            onOpenChange(false);
          }}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function BoardNameForm({
  initialName,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initialName: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<BoardNameFormData>({
    resolver: zodResolver(boardNameSchema),
    defaultValues: { name: initialName },
  });

  // `isSubmitting` covers the whole async submit, which is what blocks a double Enter.
  const submit = handleSubmit(async ({ name }) => {
    setServerError(null);
    try {
      await onSubmit(name);
    } catch (error) {
      setServerError(getErrorMessage(error, 'Não foi possível salvar o quadro.'));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Input
        label="Nome"
        placeholder="Nome do quadro"
        autoFocus
        autoComplete="off"
        error={errors.name?.message ?? serverError ?? undefined}
        disabled={isSubmitting}
        {...register('name', { onChange: () => setServerError(null) })}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}
