"use client";

import { useState } from "react";

interface RefineChatProps {
  onSubmit: (followUpAnswer: string) => Promise<void>;
}

export function RefineChat({ onSubmit }: RefineChatProps) {
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!answer.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit(answer);
      setAnswer("");
    } catch {
      // The parent owns error display (see the section's error line); keep the
      // typed answer so the user can retry instead of retyping it.
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-2 flex gap-2">
      <input
        type="text"
        value={answer}
        onChange={(event) => setAnswer(event.target.value)}
        placeholder="더 구체적으로 알려주면 다시 다듬어드려요"
        className="min-h-11 flex-1 rounded border border-gray-300 px-2 py-1 text-sm"
      />
      <button
        type="button"
        disabled={submitting || !answer.trim()}
        onClick={handleSubmit}
        className="min-h-11 rounded bg-gray-800 px-3 py-1 text-sm text-white disabled:opacity-40"
      >
        {submitting ? "..." : "다듬기"}
      </button>
    </div>
  );
}
