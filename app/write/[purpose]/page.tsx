"use client";

import { use, useEffect, useState } from "react";
import { notFound } from "next/navigation";
import { PURPOSE_SECTIONS, PURPOSE_LABELS } from "@/lib/purposes";
import { getSessionId } from "@/lib/supabase/session";
import { loadDraft, saveDraft } from "@/lib/supabase/drafts";
import { ApiKeyInput } from "@/components/ApiKeyInput";
import { SectionForm } from "@/components/SectionForm";
import { CustomQuestionForm } from "@/components/CustomQuestionForm";
import { BasicInfo, Purpose, SectionInput, SectionResult } from "@/types";

function isPurpose(value: string): value is Purpose {
  return value === "job" || value === "intern" || value === "startup";
}

type RouteParams = { purpose: string };

function isThenable(value: unknown): value is Promise<RouteParams> {
  return typeof value === "object" && value !== null && typeof (value as { then?: unknown }).then === "function";
}

export default function WritePage({ params }: { params: RouteParams | Promise<RouteParams> }) {
  // Next.js (15+) passes `params` as a Promise, but this component is also
  // rendered directly in tests with a plain object. `use()` is safe to call
  // conditionally (unlike other hooks), so support both shapes.
  const resolvedParams = isThenable(params) ? use(params) : params;

  if (!isPurpose(resolvedParams.purpose)) {
    notFound();
  }
  const purpose = resolvedParams.purpose as Purpose;

  const [apiKey, setApiKey] = useState("");
  const [basicInfo, setBasicInfo] = useState<BasicInfo>({ name: "", ageOrGrade: "", targetRole: "" });
  const [sections, setSections] = useState<SectionInput[]>(
    PURPOSE_SECTIONS[purpose].map((definition) => ({
      id: definition.id,
      label: definition.label,
      charLimit: definition.defaultCharLimit,
      memo: "",
    }))
  );
  const [results, setResults] = useState<Record<string, SectionResult>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  // Guards the autosave effect: until the saved draft has been loaded (or the
  // load has definitively failed), saving would overwrite it with empty state.
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sessionId = getSessionId();
    loadDraft(sessionId, purpose)
      .then((draft) => {
        if (!draft) return;
        setBasicInfo(draft.form_data.basicInfo);
        setSections(draft.form_data.sections);
        const resultMap: Record<string, SectionResult> = {};
        for (const result of draft.results) {
          resultMap[result.id] = result;
        }
        setResults(resultMap);
      })
      .catch((error) => {
        console.error("저장된 초안을 불러오지 못했습니다.", error);
      })
      .finally(() => {
        // Either way the user can keep working and save fresh state.
        setHydrated(true);
      });
  }, [purpose]);

  useEffect(() => {
    if (!hydrated) return;
    const sessionId = getSessionId();
    const timeout = setTimeout(() => {
      saveDraft(sessionId, purpose, { basicInfo, sections }, Object.values(results));
    }, 800);
    return () => clearTimeout(timeout);
  }, [hydrated, purpose, basicInfo, sections, results]);

  function updateSection(id: string, patch: Partial<SectionInput>) {
    setSections((previous) => previous.map((section) => (section.id === id ? { ...section, ...patch } : section)));
  }

  function addCustomQuestion(label: string, charLimit: number) {
    setSections((previous) => [...previous, { id: crypto.randomUUID(), label, charLimit, memo: "" }]);
  }

  function clearError(id: string) {
    setErrors((previous) => {
      if (!(id in previous)) return previous;
      const next = { ...previous };
      delete next[id];
      return next;
    });
  }

  function toMessage(error: unknown): string {
    return error instanceof Error && error.message ? error.message : "생성에 실패했습니다. 잠시 후 다시 시도해주세요.";
  }

  async function handleGenerate(id: string) {
    const section = sections.find((item) => item.id === id);
    if (!section) return;
    setGeneratingId(id);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ purpose, basicInfo, section, apiKey }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setResults((previous) => ({
        ...previous,
        [id]: { id, label: section.label, text: data.text, confirmed: false },
      }));
      clearError(id);
    } catch (error) {
      setErrors((previous) => ({ ...previous, [id]: toMessage(error) }));
    } finally {
      setGeneratingId(null);
    }
  }

  async function handleRefine(id: string, followUpAnswer: string) {
    const section = sections.find((item) => item.id === id);
    const previous = results[id];
    if (!section || !previous) return;
    try {
      const response = await fetch("/api/refine", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          purpose,
          basicInfo,
          section: { id: section.id, label: section.label, charLimit: section.charLimit },
          previousText: previous.text,
          followUpAnswer,
          apiKey,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setResults((current) => ({ ...current, [id]: { id, label: section.label, text: data.text, confirmed: false } }));
      clearError(id);
    } catch (error) {
      setErrors((current) => ({ ...current, [id]: toMessage(error) }));
    }
  }

  function toggleConfirm(id: string) {
    setResults((previous) => {
      const existing = previous[id];
      if (!existing) return previous;
      return { ...previous, [id]: { ...existing, confirmed: !existing.confirmed } };
    });
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-xl font-bold">{PURPOSE_LABELS[purpose]} 자소서 작성</h1>

      <div className="mt-6 space-y-3 rounded border border-gray-200 p-4">
        <input
          value={basicInfo.name}
          onChange={(event) => setBasicInfo((info) => ({ ...info, name: event.target.value }))}
          placeholder="이름"
          className="w-full rounded border border-gray-300 px-3 py-2"
        />
        <input
          value={basicInfo.ageOrGrade}
          onChange={(event) => setBasicInfo((info) => ({ ...info, ageOrGrade: event.target.value }))}
          placeholder="나이 또는 학년"
          className="w-full rounded border border-gray-300 px-3 py-2"
        />
        <input
          value={basicInfo.targetRole}
          onChange={(event) => setBasicInfo((info) => ({ ...info, targetRole: event.target.value }))}
          placeholder="지원 분야/직무"
          className="w-full rounded border border-gray-300 px-3 py-2"
        />
      </div>

      <div className="mt-6">
        <ApiKeyInput onChange={setApiKey} />
      </div>

      <div className="mt-6 space-y-4">
        {sections.map((section) => (
          <SectionForm
            key={section.id}
            section={section}
            onMemoChange={(id, memo) => updateSection(id, { memo })}
            onCharLimitChange={(id, charLimit) => updateSection(id, { charLimit })}
            onGenerate={handleGenerate}
            result={results[section.id]}
            error={errors[section.id]}
            generating={generatingId === section.id}
            onConfirmToggle={toggleConfirm}
            onRefine={handleRefine}
          />
        ))}
      </div>

      <div className="mt-6">
        <CustomQuestionForm onAdd={addCustomQuestion} />
      </div>
    </main>
  );
}
