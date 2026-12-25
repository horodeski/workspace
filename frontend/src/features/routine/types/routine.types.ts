import { z } from 'zod';

export interface SupportAttachment {
  id: string;
  supportEntryId: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

export interface SupportEntry {
  id: string;
  date: string; // DD/MM
  description: string;
  duration: string; // e.g. "2h", "30min"
  observation: string;
  attachments: SupportAttachment[];
  createdAt: string; // ISO 8601
}

export const supportEntrySchema = z.object({
  date: z
    .string()
    .min(1, 'A data é obrigatória')
    .regex(/^\d{2}\/\d{2}$/, 'Use o formato DD/MM'),
  description: z
    .string()
    .trim()
    .min(1, 'A descrição é obrigatória')
    .max(200, 'A descrição deve ter no máximo 200 caracteres'),
  duration: z
    .string()
    .trim()
    .min(1, 'A duração é obrigatória')
    .max(20, 'A duração deve ter no máximo 20 caracteres'),
  observation: z.string().max(300, 'A observação deve ter no máximo 300 caracteres'),
});

export type SupportEntryFormData = z.infer<typeof supportEntrySchema>;

// Mirrors the backend's SUPPORT_ENTRY_ALLOWED_MIMES / MAX_FILE_SIZE_MB.
export const SUPPORT_ATTACHMENT_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';
export const SUPPORT_ATTACHMENT_MAX_MB = 5;
