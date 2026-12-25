import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { RichTextEditor } from '@/components/rich-text/RichTextEditor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { boardItemSchema, type BoardItemFormData } from '../types/board.types';

export interface ItemFormProps {
  /** When set the form edits an existing item, whose type can no longer change. */
  defaultValues?: BoardItemFormData;
  isSubmitting?: boolean;
  onSubmit: (data: BoardItemFormData) => void | Promise<void>;
  onCancel: () => void;
}

const URL_HINTS = {
  image: { placeholder: 'https://exemplo.com/imagem.png', hint: 'Cole a URL de uma imagem (PNG, JPEG, GIF, WebP)' },
  link: { placeholder: 'https://exemplo.com', hint: 'Cole a URL do link' },
} as const;

export function ItemForm({ defaultValues, isSubmitting = false, onSubmit, onCancel }: ItemFormProps) {
  const isEditing = defaultValues !== undefined;
  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors },
  } = useForm<BoardItemFormData>({
    resolver: zodResolver(boardItemSchema),
    defaultValues: defaultValues ?? { content: '', type: 'note' },
  });

  const type = watch('type');
  const urlHint = type === 'image' || type === 'link' ? URL_HINTS[type] : null;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="item-type">Tipo</Label>
        <Controller
          name="type"
          control={control}
          render={({ field }) => (
            <Select
              value={field.value}
              disabled={isEditing}
              onValueChange={(next) => {
                field.onChange(next);
                // Content for URL types and rich-text types isn't interchangeable.
                setValue('content', '');
              }}
            >
              <SelectTrigger id="item-type">
                <SelectValue placeholder="Selecione um tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="note">Nota</SelectItem>
                <SelectItem value="quote">Citação</SelectItem>
                <SelectItem value="link">Link</SelectItem>
                <SelectItem value="image">Imagem</SelectItem>
              </SelectContent>
            </Select>
          )}
        />
        {isEditing && <p className="text-xs text-muted-foreground">O tipo não pode ser alterado depois de criado.</p>}
        {errors.type && <p className="text-sm text-destructive">{errors.type.message}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="item-content">Conteúdo</Label>
        {urlHint ? (
          <div className="flex flex-col gap-1">
            <Input id="item-content" type="url" placeholder={urlHint.placeholder} {...register('content')} />
            <p className="text-xs text-muted-foreground">{urlHint.hint}</p>
          </div>
        ) : (
          <Controller
            name="content"
            control={control}
            render={({ field }) => (
              <RichTextEditor
                id="item-content"
                value={field.value}
                onChange={field.onChange}
                placeholder="Digite o conteúdo da inspiração..."
                features={['bold', 'italic', 'underline', 'strike', 'heading', 'bulletList', 'orderedList', 'code', 'link']}
                invalid={!!errors.content}
                contentClassName="max-h-[300px] min-h-[120px] overflow-y-auto"
              />
            )}
          />
        )}
        {errors.content && (
          <p role="alert" className="text-sm text-destructive">
            {errors.content.message}
          </p>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          Salvar
        </Button>
      </div>
    </form>
  );
}
