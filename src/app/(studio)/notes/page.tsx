"use client";

import { Eye, MagnifyingGlass, PencilSimple, Plus, PushPin, Trash } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { ProseText } from "@/components/ui/ProseText";

interface NoteItem {
  id: string;
  title: string;
  content: string;
  topic: string;
  tagsJson: string;
  pinned: boolean;
  updatedAt: string;
}

export default function NotesPage() {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [activeId, setActiveId] = useState("");
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/notes")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { notes: NoteItem[] } | null) => {
        if (!cancelled && data?.notes) {
          setNotes(data.notes);
          setActiveId((prev) => prev || data.notes[0]?.id || "");
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeNote = notes.find((n) => n.id === activeId) ?? notes[0] ?? null;

  async function handleNewNote() {
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Untitled Study Note",
        topic: "General",
        content: "# Key Takeaways\n\n- ",
      }),
    });
    if (res.ok) {
      const { note } = (await res.json()) as { note: NoteItem };
      setNotes((prev) => [note, ...prev]);
      setActiveId(note.id);
      setPreview(false);
    }
  }

  async function saveActive(patch: Partial<NoteItem>) {
    if (!activeNote) return;
    setSaving(true);
    setNotes((prev) =>
      prev.map((n) => (n.id === activeNote.id ? { ...n, ...patch } : n))
    );
    await fetch("/api/notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: activeNote.id, ...patch }),
    });
    setSaving(false);
  }

  async function deleteNote(id: string) {
    await fetch(`/api/notes?id=${id}`, { method: "DELETE" });
    const next = notes.filter((n) => n.id !== id);
    setNotes(next);
    if (activeId === id) setActiveId(next[0]?.id ?? "");
  }

  const visible = notes.filter(
    (n) =>
      !search.trim() ||
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.topic.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4 min-h-[calc(100dvh-3.5rem)] xl:h-[calc(100dvh-3.5rem)] flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink-border pb-4">
        <div>
          <span className="inline-block rounded-full border-2 border-ink-border bg-pop-cream px-3 py-0.5 text-xs font-bold text-[#18181B]">
            Notes
          </span>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-ink">
            Structured Study Notes
          </h1>
        </div>
        <button
          type="button"
          onClick={handleNewNote}
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
        >
          <Plus className="h-4 w-4" weight="bold" />
          New Note
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0">
        <aside className="lg:col-span-4 brutal-card flex flex-col overflow-hidden">
          <div className="p-3 border-b-2 border-ink-border relative bg-subtle/50">
            <MagnifyingGlass className="absolute left-5.5 top-5.5 h-3.5 w-3.5 text-ink" weight="bold" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              className="w-full rounded-lg border-2 border-ink-border bg-surface pl-8 pr-3 py-1.5 text-xs font-medium text-ink outline-none"
            />
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {visible.map((n) => (
              <div
                key={n.id}
                className={`group flex items-start justify-between rounded-lg border-2 p-3 text-xs transition ${activeNote?.id === n.id
                    ? "border-ink-border bg-accent text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)]"
                    : "border-transparent hover:bg-subtle"
                  }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(n.id)}
                  className="flex-1 text-left space-y-1"
                >
                  <div className="flex items-center gap-1.5">
                    {n.pinned && <PushPin className="h-3.5 w-3.5" weight="bold" />}
                    <span className="font-bold">{n.title}</span>
                  </div>
                  <p
                    className={`font-mono text-xs font-medium ${
                      activeId === n.id ? "text-[#18181B]/80" : "text-muted"
                    }`}
                  >
                    {n.topic}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => deleteNote(n.id)}
                  className="opacity-0 group-hover:opacity-100 hover:text-pastel-red-fg ml-2"
                  aria-label="Delete note"
                >
                  <Trash className="h-3.5 w-3.5" weight="bold" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        <section className="lg:col-span-8 brutal-card-lg flex flex-col overflow-hidden">
          {!activeNote ? (
            <div className="p-12 text-center text-xs text-muted">
              Select a note or create a new one.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink-border px-6 py-4 bg-subtle/50">
                <div className="flex-1 min-w-[200px] space-y-1">
                  <input
                    value={activeNote.title}
                    onChange={(e) => saveActive({ title: e.target.value })}
                    className="w-full bg-transparent font-display text-2xl font-bold tracking-tight text-ink outline-none"
                  />
                  <input
                    value={activeNote.topic}
                    onChange={(e) => saveActive({ topic: e.target.value })}
                    placeholder="Topic..."
                    className="bg-transparent font-mono text-xs font-bold text-muted outline-none focus:text-ink"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-muted">
                    {saving ? "Saving..." : "Saved"}
                  </span>
                  <button
                    type="button"
                    onClick={() => saveActive({ pinned: !activeNote.pinned })}
                    className={`btn-secondary p-2 ${activeNote.pinned ? "!bg-accent !text-[#18181B]" : ""
                      }`}
                    title="Pin note"
                  >
                    <PushPin className="h-4 w-4" weight="bold" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreview((v) => !v)}
                    className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                  >
                    {preview ? (
                      <PencilSimple className="h-3.5 w-3.5" weight="bold" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" weight="bold" />
                    )}
                    {preview ? "Edit" : "Preview"}
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {preview ? (
                  <ProseText content={activeNote.content} />
                ) : (
                  <textarea
                    value={activeNote.content}
                    onChange={(e) => saveActive({ content: e.target.value })}
                    placeholder="Write Markdown notes here..."
                    className="h-full min-h-[320px] w-full resize-none bg-transparent font-mono text-[13px] leading-relaxed text-ink outline-none"
                  />
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
