import { useEffect, useState } from 'react';
import { EditorContent, Extension, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Plugin } from '@tiptap/pm/state';
import {
  Bold,
  Code,
  Heading2,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Strikethrough,
  Underline as UnderlineIcon,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export type ToolbarFeature =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'heading'
  | 'bulletList'
  | 'orderedList'
  | 'code'
  | 'link';

export interface RichTextEditorProps {
  /** HTML. An empty document is represented as `''` (never `<p></p>`). */
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  features?: ToolbarFeature[];
  /** Hard limit on text length (tags excluded). Input that would exceed it is rejected. */
  maxLength?: number;
  hideToolbarWhenDisabled?: boolean;
  invalid?: boolean;
  'aria-describedby'?: string;
  className?: string;
  contentClassName?: string;
}

const DEFAULT_FEATURES: ToolbarFeature[] = ['bold', 'italic', 'underline', 'heading', 'bulletList', 'orderedList'];

/** Rejects any transaction that would grow the document past `max` characters. */
function maxLengthExtension(max: number) {
  return Extension.create({
    name: 'maxLength',
    addProseMirrorPlugins() {
      return [
        new Plugin({
          filterTransaction: (tr, state) => {
            if (!tr.docChanged) return true;
            const next = tr.doc.textContent.length;
            return next <= max || next <= state.doc.textContent.length;
          },
        }),
      ];
    },
  });
}

const readValue = (editor: Editor) => (editor.isEmpty ? '' : editor.getHTML());

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Escreva aqui...',
  disabled = false,
  id,
  features = DEFAULT_FEATURES,
  maxLength,
  hideToolbarWhenDisabled = false,
  invalid = false,
  'aria-describedby': ariaDescribedBy,
  className,
  contentClassName,
}: RichTextEditorProps) {
  // Extensions are created once: changing them would recreate (and blur) the editor.
  const [extensions] = useState(() => [
    StarterKit.configure({
      heading: features.includes('heading') ? { levels: [2, 3] } : false,
      strike: features.includes('strike') ? {} : false,
      code: features.includes('code') ? {} : false,
      underline: features.includes('underline') ? {} : false,
      link: features.includes('link')
        ? { openOnClick: false, HTMLAttributes: { class: 'text-info underline cursor-pointer' } }
        : false,
      // Not part of the sanitizer allow-list, so they would be stripped on save.
      codeBlock: false,
      horizontalRule: false,
    }),
    Placeholder.configure({ placeholder }),
    ...(maxLength ? [maxLengthExtension(maxLength)] : []),
  ]);

  const editor = useEditor({
    extensions,
    content: value,
    editable: !disabled,
    // Tiptap 3 doesn't re-render on selection changes by default; the toolbar needs it for active states.
    shouldRerenderOnTransaction: true,
    onUpdate: ({ editor: ed }) => onChange(readValue(ed)),
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        ...(ariaDescribedBy ? { 'aria-describedby': ariaDescribedBy } : {}),
        'aria-invalid': invalid ? 'true' : 'false',
        role: 'textbox',
        'aria-multiline': 'true',
        class: cn('rich-text focus:outline-none min-h-[100px] px-3 py-2 text-sm', contentClassName),
      },
    },
  });

  // Controlled value: only push changes that didn't originate from the editor itself.
  useEffect(() => {
    if (editor && !editor.isDestroyed && value !== readValue(editor)) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    if (editor && !editor.isDestroyed && editor.isEditable === disabled) {
      editor.setEditable(!disabled, false);
    }
  }, [editor, disabled]);

  if (!editor) return null;

  const buttons = getToolbarButtons(editor, features);
  const showToolbar = !(disabled && hideToolbarWhenDisabled);

  return (
    <div
      className={cn(
        'w-full overflow-hidden rounded-md border border-input bg-background',
        'focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background',
        invalid && 'border-destructive',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      {showToolbar && (
        <div
          role="toolbar"
          aria-label="Formatação"
          className="flex flex-wrap items-center gap-0.5 border-b border-input bg-muted/30 px-2 py-1.5"
        >
          {buttons.map((button) => (
            <ToolbarButton key={button.feature} {...button} disabled={disabled} />
          ))}
          {features.includes('link') && <LinkButton editor={editor} disabled={disabled} />}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}

interface ToolbarButtonSpec {
  feature: ToolbarFeature;
  label: string;
  icon: LucideIcon;
  active: boolean;
  run: () => void;
}

function getToolbarButtons(editor: Editor, features: ToolbarFeature[]): ToolbarButtonSpec[] {
  const chain = () => editor.chain().focus();
  const all: ToolbarButtonSpec[] = [
    { feature: 'bold', label: 'Negrito', icon: Bold, active: editor.isActive('bold'), run: () => chain().toggleBold().run() },
    { feature: 'italic', label: 'Itálico', icon: Italic, active: editor.isActive('italic'), run: () => chain().toggleItalic().run() },
    { feature: 'underline', label: 'Sublinhado', icon: UnderlineIcon, active: editor.isActive('underline'), run: () => chain().toggleUnderline().run() },
    { feature: 'strike', label: 'Tachado', icon: Strikethrough, active: editor.isActive('strike'), run: () => chain().toggleStrike().run() },
    { feature: 'heading', label: 'Título', icon: Heading2, active: editor.isActive('heading', { level: 2 }), run: () => chain().toggleHeading({ level: 2 }).run() },
    { feature: 'bulletList', label: 'Lista', icon: List, active: editor.isActive('bulletList'), run: () => chain().toggleBulletList().run() },
    { feature: 'orderedList', label: 'Lista numerada', icon: ListOrdered, active: editor.isActive('orderedList'), run: () => chain().toggleOrderedList().run() },
    { feature: 'code', label: 'Código inline', icon: Code, active: editor.isActive('code'), run: () => chain().toggleCode().run() },
  ];
  return all.filter((button) => features.includes(button.feature));
}

function ToolbarButton({ label, icon: Icon, active, run, disabled }: ToolbarButtonSpec & { disabled: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      // Keep the selection in the editor when clicking the toolbar.
      onMouseDown={(event) => event.preventDefault()}
      onClick={run}
      className={cn(
        'rounded p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
        active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

function LinkButton({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const active = editor.isActive('link');

  const apply = () => {
    const href = url.trim();
    if (href) editor.chain().focus().setLink({ href }).run();
    setOpen(false);
    setUrl('');
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Link"
          aria-pressed={active}
          title="Link"
          disabled={disabled}
          onClick={(event) => {
            if (active) {
              event.preventDefault();
              editor.chain().focus().unsetLink().run();
              setOpen(false);
            } else {
              setUrl('');
            }
          }}
          className={cn(
            'rounded p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
            active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          <LinkIcon className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" side="bottom" align="start">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <label className="text-sm font-medium" htmlFor="rich-text-link-url">
            URL do link
          </label>
          <div className="flex gap-2">
            <Input
              id="rich-text-link-url"
              type="url"
              placeholder="https://exemplo.com"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              autoFocus
            />
            <Button type="submit" size="sm">
              Aplicar
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
