"use client";

import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage, flashcardsApi } from "@/lib/flashcards/client";
import { FLASHCARD_IMAGE_TYPES, MAX_FLASHCARD_IMAGE_BYTES } from "@/lib/flashcards/text";
import { ImagePlus, SquareDashed } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";

const toolClass =
  "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50";

/** A text box for Markdown, with images by button or paste and optional blanks. */
export default function MarkdownField({
  label,
  value,
  onChange,
  placeholder,
  blanks = false,
  autoFocus,
  rows = 2,
}: {
  label: string;
  value: string;
  /** Takes an updater, so a slow image upload doesn't undo newer typing. */
  onChange: (update: (current: string) => string) => void;
  placeholder?: string;
  blanks?: boolean;
  autoFocus?: boolean;
  rows?: number;
}) {
  const id = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function addImage(file: File) {
    if (!FLASHCARD_IMAGE_TYPES.includes(file.type)) {
      toast.error("Images must be JPEG, PNG, WebP or GIF");
      return;
    }
    if (file.size > MAX_FLASHCARD_IMAGE_BYTES) {
      toast.error("Images can be 5 MB at most");
      return;
    }
    setUploading(true);
    try {
      const markdown = `![](${await flashcardsApi.uploadImage(file)})`;
      const at = textRef.current?.selectionStart;
      onChange((current) => {
        const index = Math.min(at ?? current.length, current.length);
        return `${current.slice(0, index)}${markdown}${current.slice(index)}`;
      });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setUploading(false);
    }
  }

  function addBlank() {
    const el = textRef.current;
    if (!el) return;
    const { selectionStart: start, selectionEnd: end } = el;
    const selected = value.slice(start, end);
    onChange(() => `${value.slice(0, start)}{{c1::${selected}}}${value.slice(end)}`);
    requestAnimationFrame(() => {
      el.focus();
      const from = start + "{{c1::".length;
      el.setSelectionRange(from, from + selected.length);
    });
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1">
        <label htmlFor={id} className="mr-auto text-xs font-medium text-slate-600">
          {label}
        </label>
        {blanks && (
          <button type="button" onClick={addBlank} className={toolClass}>
            <SquareDashed className="h-3.5 w-3.5" /> Make blank
          </button>
        )}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className={toolClass}
        >
          {uploading ? <Spinner className="h-3.5 w-3.5" /> : <ImagePlus className="h-3.5 w-3.5" />} {uploading ? "Uploading…" : "Image"}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={FLASHCARD_IMAGE_TYPES.join(",")}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void addImage(file);
          }}
        />
      </div>
      <Textarea
        id={id}
        ref={textRef}
        value={value}
        rows={rows}
        autoFocus={autoFocus}
        placeholder={placeholder}
        className="bg-white [field-sizing:content]"
        onChange={(e) => {
          const next = e.target.value;
          onChange(() => next);
        }}
        onPaste={(e) => {
          const file = e.clipboardData.files[0];
          if (!file?.type.startsWith("image/")) return;
          e.preventDefault();
          void addImage(file);
        }}
      />
    </div>
  );
}
