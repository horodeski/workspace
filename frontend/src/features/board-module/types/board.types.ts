import { z } from 'zod';
import { BOARD_NAME_MAX_LENGTH, ITEM_CONTENT_MAX_LENGTH } from '../constants';

export type BoardItemType = 'quote' | 'image' | 'link' | 'note';

export type BoardFilter = 'all' | BoardItemType;

export interface BoardItemPosition {
  x: number; // pixels from canvas left edge
  y: number; // pixels from canvas top edge
}

export interface BoardItemSize {
  width: number;
  height: number;
}

export interface BoardItem {
  id: string;
  content: string; // HTML rich text, plain text, or an http(s) URL (image/link)
  type: BoardItemType;
  createdAt: string;
  updatedAt: string;
  position: BoardItemPosition;
  size: BoardItemSize;
}

/** Board metadata returned by GET /boards (no items). */
export interface BoardSummary {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

/** GET /boards/:id */
export interface BoardDetail extends BoardSummary {
  items: BoardItem[];
}

export const boardNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'O nome do quadro é obrigatório')
    .max(BOARD_NAME_MAX_LENGTH, `O nome do quadro deve ter no máximo ${BOARD_NAME_MAX_LENGTH} caracteres`),
});

export type BoardNameFormData = z.infer<typeof boardNameSchema>;

const isHttpUrl = (value: string) => /^https?:\/\/\S+$/i.test(value.trim());

export const boardItemSchema = z
  .object({
    type: z.enum(['quote', 'image', 'link', 'note'], { message: 'Selecione um tipo' }),
    content: z
      .string()
      .min(1, 'O conteúdo é obrigatório')
      .max(ITEM_CONTENT_MAX_LENGTH, `O conteúdo deve ter no máximo ${ITEM_CONTENT_MAX_LENGTH} caracteres`)
      .refine((value) => value.replace(/<[^>]*>/g, '').trim().length > 0, 'O conteúdo não pode conter apenas espaços'),
  })
  .superRefine((data, ctx) => {
    if ((data.type === 'image' || data.type === 'link') && !isHttpUrl(data.content)) {
      ctx.addIssue({ code: 'custom', path: ['content'], message: 'Informe uma URL começando com http:// ou https://' });
    }
  });

export type BoardItemFormData = z.infer<typeof boardItemSchema>;
