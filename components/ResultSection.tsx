"use client";

import { SectionResult } from "@/types";

interface ResultSectionProps {
  result: SectionResult;
  onConfirmToggle: () => void;
}

export function ResultSection({ result, onConfirmToggle }: ResultSectionProps) {
  async function handleCopy() {
    await navigator.clipboard.writeText(result.text);
  }

  return (
    <div className="mt-3 rounded bg-gray-50 p-3">
      <p className="whitespace-pre-wrap text-sm">{result.text}</p>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" onClick={handleCopy} className="text-sm text-blue-600 underline">
          복사
        </button>
        <label className="flex items-center gap-1 text-xs text-gray-600">
          <input type="checkbox" checked={result.confirmed} onChange={onConfirmToggle} />
          이 내용이 실제 경험과 맞나요?
        </label>
      </div>
    </div>
  );
}
