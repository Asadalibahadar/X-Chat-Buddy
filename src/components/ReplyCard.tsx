import { Check, Copy, CornerDownLeft, Pencil, RefreshCw } from "lucide-react";
import { useState } from "react";
import type { GeneratedReply } from "../types";
import { countWords, getXRemainingChars } from "../utils/sanitize";

interface ReplyCardProps {
  reply: GeneratedReply;
  index: number;
  canInsert: boolean;
  onUpdate: (id: string, text: string) => void;
  onRegenerate: (id: string) => void;
  onInsert: (text: string) => Promise<void>;
  isGenerating: boolean;
  isRegenerating?: boolean;
}

export function ReplyCard({
  reply,
  index,
  canInsert,
  onUpdate,
  onRegenerate,
  onInsert,
  isGenerating,
  isRegenerating = false,
}: ReplyCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inserting, setInserting] = useState(false);

  const words = countWords(reply.text);
  const remaining = getXRemainingChars(reply.text);

  async function handleCopy() {
    await navigator.clipboard.writeText(reply.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleInsert() {
    setInserting(true);
    try {
      await onInsert(reply.text);
    } finally {
      setInserting(false);
    }
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition-colors hover:border-slate-300">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-500">
        <span>Option {index + 1}</span>
        <div className="flex items-center gap-2.5">
          <span>{words} words</span>
          <span className={remaining < 0 ? "font-semibold text-red-600" : ""}>
            {remaining} chars left
          </span>
        </div>
      </div>

      {isEditing ? (
        <textarea
          aria-label={`Edit reply option ${index + 1}`}
          value={reply.text}
          onChange={(e) => onUpdate(reply.id, e.target.value)}
          rows={3}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-[13px] leading-relaxed text-slate-900 focus:border-[#8b80f9] focus:bg-white"
        />
      ) : (
        <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-slate-900">
          {reply.text}
        </p>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>

        <button
          type="button"
          onClick={() => setIsEditing((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Pencil className="h-3.5 w-3.5" />
          {isEditing ? "Done" : "Edit"}
        </button>

        <button
          type="button"
          onClick={() => onRegenerate(reply.id)}
          disabled={isGenerating || isRegenerating}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRegenerating ? "animate-spin" : ""}`} />
          {isRegenerating ? "Regenerating..." : "Regenerate"}
        </button>

        {canInsert && (
          <button
            type="button"
            onClick={handleInsert}
            disabled={inserting}
            className="ml-auto inline-flex items-center gap-1 rounded-lg bg-[#8b80f9] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#7568f5] disabled:opacity-60"
          >
            <CornerDownLeft className="h-3.5 w-3.5" />
            {inserting ? "Inserting..." : "Insert"}
          </button>
        )}
      </div>
    </article>
  );
}
