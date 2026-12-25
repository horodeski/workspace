import { z } from 'zod';

export type RecurrenceType = 'none' | 'weekday' | 'daily' | 'weekly' | 'monthly';

export type PriorityType = 'low' | 'medium' | 'high' | 'urgent';

export interface ActivityAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number; // bytes
  createdAt: string;
}

/** One occurrence of an activity on a given day (recurring activities are expanded by the backend). */
export interface Activity {
  id: string;
  title: string;
  description: string; // sanitized rich text HTML
  /** Date the activity (or its recurrence series) starts on, YYYY-MM-DD. */
  date: string;
  /** The day this occurrence falls on, YYYY-MM-DD. Use this — not `date` — for anything day-specific. */
  instanceDate: string;
  isRecurrenceInstance: boolean;
  completed: boolean;
  startTime: string | null; // HH:mm or null (all-day)
  duration: number | null; // minutes
  recurrence: RecurrenceType;
  priority: PriorityType | null;
  attachments: ActivityAttachment[];
  createdAt: string;
  updatedAt: string;
}

/** Wire format of GET /activities (see backend ExpandedActivityResponse). */
export interface ActivityDto extends Omit<Activity, 'completed' | 'attachments'> {
  completedOnDate: boolean;
  attachments?: {
    id: string;
    name: string;
    mimeType: string;
    size: number;
    createdAt: string;
  }[];
}

export const activityFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'O título é obrigatório')
    .max(200, 'O título deve ter no máximo 200 caracteres'),
  description: z.string().max(5000, 'As notas devem ter no máximo 5000 caracteres'),
  date: z.string().min(1, 'A data é obrigatória'),
  startTime: z.string(),
  duration: z.number().nullable(),
  recurrence: z.enum(['none', 'weekday', 'daily', 'weekly', 'monthly']),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).nullable(),
});

export type ActivityFormValues = z.infer<typeof activityFormSchema>;

/** Payload accepted by POST /activities and PUT /activities/:id. */
export interface ActivityPayload {
  title: string;
  description: string;
  date: string;
  startTime: string | null;
  duration: number | null;
  recurrence: RecurrenceType;
  priority: PriorityType | null;
}
