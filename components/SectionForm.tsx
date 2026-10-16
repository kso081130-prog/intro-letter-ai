"use client";

import { SectionInput, SectionResult } from "@/types";
import { ResultSection } from "./ResultSection";
import { RefineChat } from "./RefineChat";

interface SectionFormProps {
  section: SectionInput;
  onMemoChange: (id: string, memo: string) => void;
  onCharLimitChange: (id: string, charLimit: number) => void;
  onGenerate: (id: string) => void;
  result?: SectionResult;
  error?: string;
  generating: boolean;
  onConfirmToggle: (id: string) => void;
  onRefine: (id: string, followUpAnswer: string) => Promise<void>;
}

export function SectionForm({
  section,
  onMemoChange,
  onCharLimitChange,
  onGenerate,
  result,
  error,
  generating,
  onConfirmToggle,
  onRefine,
}: SectionFormProps) {
  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">{section.label}</h3>
        <label className="flex items-center gap-1 text-xs text-gray-500">
          목표 글자수
          <input
            type="number"
            min={100}
            max={2000}
            value={section.charLimit}
            onChange={(event) => onCharLimitChange(section.id, Number(event.target.value))}
            className="w-16 rounded border border-gray-300 px-1 py-0.5"
          />
        </label>
      </div>
      <textarea
        value={section.memo}
        onChange={(event) => onMemoChange(section.id, event.target.value)}
        placeholder="완성된 문장이 아니어도 됩니다. 키워드나 짧은 메모만 적어주세요."
        rows={3}
        className="mt-2 w-full rounded border border-gray-300 px-3 py-2"
      />
      <button
        type="button"
        disabled={generating || !section.memo.trim()}
        onClick={() => onGenerate(section.id)}
        className="mt-2 min-h-11 rounded bg-black px-4 py-2 text-sm text-white disabled:opacity-40"
      >
        {generating ? "생성 중..." : "AI로 완성하기"}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {result && (
        <>
          <ResultSection
            result={result}
            targetCharLimit={section.charLimit}
            onConfirmToggle={() => onConfirmToggle(section.id)}
          />
          <RefineChat onSubmit={(answer) => onRefine(section.id, answer)} />
        </>
      )}
    </div>
  );
}
