import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { DURATION_OPTIONS, formatDuration } from '../../constants';

interface DurationFieldProps {
  value: number | null;
  onChange: (value: number | null) => void;
}

export function DurationField({ value, onChange }: DurationFieldProps) {
  // Controlled open state: an uncontrolled Select popped open when the sibling
  // time input was clicked inside the dialog.
  const [open, setOpen] = useState(false);

  return (
    <div>
      <Label>Duração</Label>
      <Select
        open={open}
        onOpenChange={setOpen}
        value={value ? String(value) : '_none'}
        onValueChange={(v: string) => onChange(v === '_none' ? null : Number(v))}
      >
        <SelectTrigger>
          <SelectValue placeholder="Sem duração" />
        </SelectTrigger>
        <SelectContent className="max-h-60">
          <SelectItem value="_none">Sem duração</SelectItem>
          {DURATION_OPTIONS.map((min) => (
            <SelectItem key={min} value={String(min)}>
              {formatDuration(min)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
