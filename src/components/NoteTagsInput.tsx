"use client";

import { useEffect, useState } from "react";
import { Plus, Tag, X } from "lucide-react";
import { getNoteTagSuggestions } from "@/lib/note-tag-actions";
import { MAX_NOTE_TAGS, MAX_NOTE_TAG_LENGTH, normalizeNoteTag, uniqueNoteTags } from "@/lib/note-tags";

export default function NoteTagsInput({
  value,
  onChange,
  inputCls,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  inputCls: string;
}) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    let alive = true;
    getNoteTagSuggestions()
      .then((s) => alive && setSuggestions(s))
      .catch(() => alive && setSuggestions([]));
    return () => {
      alive = false;
    };
  }, []);

  const selectedKeys = new Set(value.map((t) => t.toLocaleLowerCase("tr-TR")));
  const open = suggestions.filter((s) => !selectedKeys.has(s.toLocaleLowerCase("tr-TR")));
  const full = value.length >= MAX_NOTE_TAGS;

  const add = (raw: string) => {
    const t = normalizeNoteTag(raw);
    if (!t || full) return;
    onChange(uniqueNoteTags([...value, t], MAX_NOTE_TAGS));
  };
  const remove = (tag: string) => onChange(value.filter((t) => t !== tag));
  const addDraft = () => {
    add(draft);
    setDraft("");
  };

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 py-0.5 pl-2.5 pr-1 text-xs font-semibold text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-200"
            >
              {tag}
              <button
                type="button"
                onClick={() => remove(tag)}
                title="Etiketi çıkar"
                className="rounded-full p-0.5 text-sky-600 hover:bg-sky-100 hover:text-rose-600 dark:text-sky-300 dark:hover:bg-sky-500/20"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {open.length > 0 && !full && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">Hazır:</span>
          {open.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => add(tag)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-2.5 py-0.5 text-xs text-slate-600 transition-colors hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 dark:border-zinc-600 dark:text-zinc-300 dark:hover:border-sky-500/50 dark:hover:bg-sky-500/10 dark:hover:text-sky-200"
            >
              <Plus className="h-3 w-3" />
              {tag}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Tag className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={draft}
            maxLength={MAX_NOTE_TAG_LENGTH}
            disabled={full}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addDraft();
              }
            }}
            placeholder={full ? `En fazla ${MAX_NOTE_TAGS} etiket` : "Kendi etiketini yaz, Enter'a bas"}
            className={`${inputCls} pl-8`}
          />
        </div>
        <button
          type="button"
          onClick={addDraft}
          disabled={full || !normalizeNoteTag(draft)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Plus className="h-3.5 w-3.5" /> Ekle
        </button>
      </div>
    </div>
  );
}
