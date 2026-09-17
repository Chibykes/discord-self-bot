"use client";

import { Label } from "@/components/ui/label";
import { cn } from "cn";

export const NOTES_MAX = 500;

export function notesPayload(notes: string) {
  return { notes: notes.trim() };
}

export function BotNotesLine({
  notes,
  className,
}: {
  notes?: string | null;
  className?: string;
}) {
  const text = notes?.trim();
  if (!text) return null;
  return (
    <p
      className={cn("truncate text-[11px] text-muted-foreground", className)}
      title={text}
    >
      {text}
    </p>
  );
}

export function NotesField({
  id = "notes",
  value,
  onChange,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-xs tracking-wider uppercase">
        Notes
      </Label>
      <p className="text-[10px] text-muted-foreground">Optional. Visible on bot list.</p>
      <textarea
        id={id}
        value={value}
        maxLength={NOTES_MAX}
        rows={3}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Label, purpose, reminder…"
        className="w-full min-w-0 resize-y rounded-none border border-border bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30"
      />
      <p className="text-right font-mono text-[10px] text-muted-foreground">
        {value.trim().length}/{NOTES_MAX}
      </p>
    </div>
  );
}
