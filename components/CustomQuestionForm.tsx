"use client";

import { useState } from "react";

interface CustomQuestionFormProps {
  onAdd: (label: string, charLimit: number) => void;
}

export function CustomQuestionForm({ onAdd }: CustomQuestionFormProps) {
  const [label, setLabel] = useState("");
  const [charLimit, setCharLimit] = useState(500);

  function handleAdd() {
    if (!label.trim()) return;
    onAdd(label.trim(), charLimit);
    setLabel("");
    setCharLimit(500);
  }

  return (
    <div className="flex flex-wrap items-end gap-2 rounded border border-dashed border-gray-300 p-3">
      <div className="flex-1">
        <label className="block text-xs text-gray-500">회사 문항 직접 입력</label>
        <input
          type="text"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          placeholder="예: 지원 직무와 관련된 실패 경험을 서술하시오"
          className="mt-1 w-full rounded border border-gray-300 px-2 py-1 text-sm"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500">목표 글자수</label>
        <input
          type="number"
          min={100}
          max={2000}
          value={charLimit}
          onChange={(event) => setCharLimit(Number(event.target.value))}
          className="mt-1 w-20 rounded border border-gray-300 px-2 py-1 text-sm"
        />
      </div>
      <button
        type="button"
        onClick={handleAdd}
        className="min-h-11 rounded bg-black px-3 py-1.5 text-sm text-white"
      >
        문항 추가
      </button>
    </div>
  );
}
