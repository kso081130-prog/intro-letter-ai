# 자소서 생성기 (intro-letter-ai) MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a login-free web app where a user picks a purpose (job/intern/startup), fills in a short memo per section, and gets AI-generated, company-submission-quality self-introduction text they can copy — with zero Anthropic API cost to the site owner during this test phase.

**Architecture:** Next.js App Router site. Client-side form state per purpose page, posting to two API routes (`/api/generate`, `/api/refine`) that build a prompt and call the Anthropic Messages API using the user's own API key (pass-through, never persisted). Anonymous session ID in `localStorage` ties draft form data + results to a Supabase `drafts` row so a returning visitor on the same browser can resume. A server-side shared-key + IP rate-limit path is implemented but disabled via an environment flag.

**Tech Stack:** Next.js (App Router, TypeScript), Tailwind CSS, Supabase (`@supabase/supabase-js`), Anthropic Messages API (raw `fetch`, no SDK), Vitest + Testing Library for tests, Vercel deploy via `git push origin main`.

**Spec:** `docs/superpowers/specs/2026-08-25-jasoseo-generator-design.md`

## Global Constraints

- Deploy only via `git push origin main` — never run a deploy CLI directly.
- No login/회원가입 in this phase — session identity is a random UUID in `localStorage`.
- The Anthropic API key entered by the user is stored only in browser `localStorage` and sent per-request; it must never be written to a database, log, or Supabase row.
- A server-side shared API key + IP/day rate limit must be implemented but shipped disabled (`ENABLE_SHARED_API_KEY` unset/`false`), so the current deployment cannot incur API cost on the owner's account.
- Generated text must target the user-specified character limit and use formal 합니다체 phrasing.
- The generation prompt must explicitly instruct the model not to invent experiences, numbers, or facts absent from the user's memo (hallucination guardrail from the spec's persona review).
- PDF/Word export, payments, and login are out of scope for this plan.

---

## File Structure

```
intro-letter-ai/
  app/
    page.tsx                        # 랜딩: 용도 선택 카드
    write/[purpose]/page.tsx        # 입력 폼 + 결과 화면 (client component)
    api/generate/route.ts           # 항목 1차 생성
    api/refine/route.ts             # 채팅 다듬기 재생성
  components/
    PurposeCard.tsx
    ApiKeyInput.tsx
    SectionForm.tsx
    ResultSection.tsx
    RefineChat.tsx
    CustomQuestionForm.tsx
  lib/
    purposes.ts                     # 용도별 표준 항목 데이터
    prompts.ts                      # 프롬프트 빌더 (환각 방지 문구 포함)
    anthropic.ts                    # Claude API 호출 래퍼
    rateLimit.ts                    # IP+날짜 일일 횟수 제한 (기본 비활성)
    supabase/client.ts               # Supabase 클라이언트
    supabase/session.ts              # 익명 세션 ID 발급/조회
    supabase/drafts.ts               # 초안 저장/불러오기
  types/index.ts                    # 공용 타입
  supabase/migrations/0001_init.sql # drafts 테이블 스키마
  vitest.config.ts
  vitest.setup.ts
  .env.example
```

---

### Task 1: 프로젝트 스캐폴드

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `.eslintrc.json`, `app/layout.tsx`, `app/globals.css`, `.gitignore` (via `create-next-app`)
- Create: `vitest.config.ts`, `vitest.setup.ts`, `.env.example`
- Test: `lib/sanity.test.ts`

**Interfaces:**
- Produces: an `npm test` script running Vitest, a `@/*` → project-root TypeScript path alias, Tailwind CSS enabled globally.

- [ ] **Step 1: Scaffold Next.js app**

Run (non-interactive, no `src/` dir, App Router, Tailwind, ESLint, TypeScript):

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --yes
```

- [ ] **Step 2: Verify the scaffold builds**

Run: `npm run build`
Expected: build completes without errors (exit code 0).

- [ ] **Step 3: Install test and data dependencies**

```bash
npm install @supabase/supabase-js
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

- [ ] **Step 4: Add Vitest config**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    globals: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
```

Create `vitest.setup.ts`:

```ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 5: Add the `test` script**

Edit `package.json`, add to `"scripts"`:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 6: Write a sanity test to verify the pipeline**

Create `lib/sanity.test.ts`:

```ts
import { describe, it, expect } from "vitest";

describe("vitest pipeline", () => {
  it("runs", () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 7: Run it**

Run: `npm test`
Expected: 1 passed test.

- [ ] **Step 8: Add `.env.example`**

Create `.env.example`:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
ANTHROPIC_MODEL=claude-sonnet-5
ENABLE_SHARED_API_KEY=false
ANTHROPIC_SERVER_API_KEY=
```

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with Vitest"
```

---

### Task 2: 공용 타입 & 용도별 항목 데이터

**Files:**
- Create: `types/index.ts`
- Create: `lib/purposes.ts`
- Test: `lib/purposes.test.ts`

**Interfaces:**
- Produces: `Purpose` (`"job" | "intern" | "startup"`), `SectionDef`, `BasicInfo`, `SectionInput`, `SectionResult`, `PURPOSE_LABELS`, `PURPOSE_SECTIONS` — used by every later task.

- [ ] **Step 1: Write the failing test**

Create `lib/purposes.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { PURPOSE_LABELS, PURPOSE_SECTIONS } from "./purposes";

describe("PURPOSE_SECTIONS", () => {
  it("defines all three purposes", () => {
    expect(Object.keys(PURPOSE_SECTIONS).sort()).toEqual(["intern", "job", "startup"]);
  });

  it("gives job purpose 5 standard sections", () => {
    expect(PURPOSE_SECTIONS.job).toHaveLength(5);
  });

  it("every section has an id, label, placeholder and defaultCharLimit", () => {
    for (const sections of Object.values(PURPOSE_SECTIONS)) {
      for (const section of sections) {
        expect(section.id).toBeTruthy();
        expect(section.label).toBeTruthy();
        expect(section.placeholder).toBeTruthy();
        expect(section.defaultCharLimit).toBeGreaterThan(0);
      }
    }
  });

  it("has a label for every purpose", () => {
    expect(PURPOSE_LABELS.job).toBe("취업/이직");
    expect(PURPOSE_LABELS.intern).toBe("인턴·알바");
    expect(PURPOSE_LABELS.startup).toBe("창업/포트폴리오 소개");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/purposes.test.ts`
Expected: FAIL — `./purposes` has no exported member.

- [ ] **Step 3: Write the types**

Create `types/index.ts`:

```ts
export type Purpose = "job" | "intern" | "startup";

export interface SectionDef {
  id: string;
  label: string;
  placeholder: string;
  defaultCharLimit: number;
}

export interface BasicInfo {
  name: string;
  ageOrGrade: string;
  targetRole: string;
}

export interface SectionInput {
  id: string;
  label: string;
  charLimit: number;
  memo: string;
}

export interface SectionResult {
  id: string;
  label: string;
  text: string;
  confirmed: boolean;
}

export interface GenerateRequestBody {
  purpose: Purpose;
  basicInfo: BasicInfo;
  section: SectionInput;
  apiKey: string;
}

export interface RefineRequestBody {
  purpose: Purpose;
  basicInfo: BasicInfo;
  section: { id: string; label: string; charLimit: number };
  previousText: string;
  followUpAnswer: string;
  apiKey: string;
}
```

- [ ] **Step 4: Write the implementation**

Create `lib/purposes.ts`:

```ts
import { Purpose, SectionDef } from "@/types";

export const PURPOSE_LABELS: Record<Purpose, string> = {
  job: "취업/이직",
  intern: "인턴·알바",
  startup: "창업/포트폴리오 소개",
};

export const PURPOSE_SECTIONS: Record<Purpose, SectionDef[]> = {
  job: [
    { id: "motivation", label: "지원동기", placeholder: "왜 이 회사/직무에 지원하는지 메모", defaultCharLimit: 500 },
    { id: "growth", label: "성장과정", placeholder: "성장 과정에서 있었던 일 메모", defaultCharLimit: 500 },
    { id: "strengths", label: "성격의 장단점", placeholder: "장점과 단점 각각 메모", defaultCharLimit: 500 },
    { id: "competency", label: "직무역량/경험", placeholder: "관련 경험, 프로젝트, 성과 메모", defaultCharLimit: 800 },
    { id: "aspiration", label: "입사 후 포부", placeholder: "입사 후 하고 싶은 일 메모", defaultCharLimit: 500 },
  ],
  intern: [
    { id: "motivation", label: "지원동기", placeholder: "왜 이 인턴/알바에 지원하는지 메모", defaultCharLimit: 400 },
    { id: "diligence", label: "성실성/책임감 경험", placeholder: "성실했던 경험 메모", defaultCharLimit: 400 },
    { id: "strengths", label: "강점", placeholder: "나의 강점 메모", defaultCharLimit: 400 },
    { id: "aspiration", label: "포부", placeholder: "일하면서 이루고 싶은 것 메모", defaultCharLimit: 300 },
  ],
  startup: [
    { id: "intro", label: "나(팀) 소개", placeholder: "나 또는 팀에 대한 메모", defaultCharLimit: 500 },
    { id: "motivation", label: "시작한 계기", placeholder: "이 일을 시작하게 된 계기 메모", defaultCharLimit: 500 },
    { id: "achievement", label: "주요 경험/성과", placeholder: "주요 경험이나 성과 메모", defaultCharLimit: 800 },
    { id: "direction", label: "앞으로의 방향", placeholder: "앞으로 계획 메모", defaultCharLimit: 500 },
  ],
};
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run lib/purposes.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 6: Commit**

```bash
git add types/index.ts lib/purposes.ts lib/purposes.test.ts
git commit -m "feat: add purpose/section data model"
```

---

### Task 3: 프롬프트 빌더

**Files:**
- Create: `lib/prompts.ts`
- Test: `lib/prompts.test.ts`

**Interfaces:**
- Consumes: `Purpose`, `BasicInfo` from `@/types`; `PURPOSE_LABELS` from `@/lib/purposes`.
- Produces: `buildSectionPrompt(args): string`, `buildRefinePrompt(args): string` — used by Task 8/9 API routes.

- [ ] **Step 1: Write the failing test**

Create `lib/prompts.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { buildSectionPrompt, buildRefinePrompt } from "./prompts";

const basicInfo = { name: "김시온", ageOrGrade: "만 17세", targetRole: "프론트엔드 개발" };

describe("buildSectionPrompt", () => {
  it("includes the section label, char limit and user memo", () => {
    const prompt = buildSectionPrompt({
      purpose: "job",
      basicInfo,
      sectionLabel: "지원동기",
      charLimit: 500,
      memo: "고등학교 때 웹사이트를 혼자 만들어봄",
    });
    expect(prompt).toContain("지원동기");
    expect(prompt).toContain("500자");
    expect(prompt).toContain("고등학교 때 웹사이트를 혼자 만들어봄");
  });

  it("includes the hallucination guardrail instruction", () => {
    const prompt = buildSectionPrompt({
      purpose: "job",
      basicInfo,
      sectionLabel: "지원동기",
      charLimit: 500,
      memo: "메모",
    });
    expect(prompt).toContain("새로 지어내지");
  });

  it("includes the 합니다체 instruction", () => {
    const prompt = buildSectionPrompt({
      purpose: "intern",
      basicInfo,
      sectionLabel: "강점",
      charLimit: 300,
      memo: "메모",
    });
    expect(prompt).toContain("합니다");
  });
});

describe("buildRefinePrompt", () => {
  it("includes the previous text and follow-up answer", () => {
    const prompt = buildRefinePrompt({
      purpose: "job",
      basicInfo,
      sectionLabel: "지원동기",
      charLimit: 500,
      previousText: "기존 초안 문장입니다.",
      followUpAnswer: "사실 팀 프로젝트였습니다.",
    });
    expect(prompt).toContain("기존 초안 문장입니다.");
    expect(prompt).toContain("사실 팀 프로젝트였습니다.");
    expect(prompt).toContain("새로 지어내지");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/prompts.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `lib/prompts.ts`:

```ts
import { Purpose, BasicInfo } from "@/types";
import { PURPOSE_LABELS } from "./purposes";

interface BuildSectionPromptArgs {
  purpose: Purpose;
  basicInfo: BasicInfo;
  sectionLabel: string;
  charLimit: number;
  memo: string;
}

export function buildSectionPrompt({
  purpose,
  basicInfo,
  sectionLabel,
  charLimit,
  memo,
}: BuildSectionPromptArgs): string {
  return [
    `당신은 한국 기업 제출용 자기소개서를 작성하는 전문 작성자입니다.`,
    `용도: ${PURPOSE_LABELS[purpose]}`,
    `지원자 기본정보: 이름 ${basicInfo.name}, ${basicInfo.ageOrGrade}, 지원분야 ${basicInfo.targetRole}`,
    `작성할 항목: "${sectionLabel}"`,
    `목표 글자수: ${charLimit}자 (공백 포함, ${Math.round(charLimit * 0.9)}~${charLimit}자 범위를 지켜주세요)`,
    ``,
    `사용자가 입력한 메모:`,
    `"""${memo}"""`,
    ``,
    `작성 규칙:`,
    `1. 반드시 "합니다"체의 격식 있는 문장으로 완성할 것`,
    `2. 사용자가 입력한 메모에 없는 경험, 수치, 사실을 새로 지어내지 말 것. 메모에 있는 내용만 다듬고 문장으로 완성하는 역할만 할 것`,
    `3. 메모가 부족해도 없는 사실을 추가하지 말고, 있는 내용만으로 자연스러운 문장을 구성할 것`,
    `4. 목표 글자수를 벗어나지 않을 것`,
    `5. 완성된 본문 텍스트만 출력하고, 다른 설명이나 따옴표는 붙이지 말 것`,
  ].join("\n");
}

interface BuildRefinePromptArgs {
  purpose: Purpose;
  basicInfo: BasicInfo;
  sectionLabel: string;
  charLimit: number;
  previousText: string;
  followUpAnswer: string;
}

export function buildRefinePrompt({
  purpose,
  basicInfo,
  sectionLabel,
  charLimit,
  previousText,
  followUpAnswer,
}: BuildRefinePromptArgs): string {
  return [
    `당신은 한국 기업 제출용 자기소개서를 다듬는 전문 작성자입니다.`,
    `용도: ${PURPOSE_LABELS[purpose]}`,
    `지원자 기본정보: 이름 ${basicInfo.name}, ${basicInfo.ageOrGrade}, 지원분야 ${basicInfo.targetRole}`,
    `항목: "${sectionLabel}"`,
    `목표 글자수: ${charLimit}자 (공백 포함, ${Math.round(charLimit * 0.9)}~${charLimit}자 범위를 지켜주세요)`,
    ``,
    `기존 초안:`,
    `"""${previousText}"""`,
    ``,
    `사용자의 추가 답변:`,
    `"""${followUpAnswer}"""`,
    ``,
    `작성 규칙:`,
    `1. 추가 답변의 내용을 반영해 기존 초안을 개선할 것`,
    `2. 반드시 "합니다"체의 격식 있는 문장으로 작성할 것`,
    `3. 사용자가 입력한 내용에 없는 경험, 수치, 사실을 새로 지어내지 말 것`,
    `4. 목표 글자수를 벗어나지 않을 것`,
    `5. 완성된 본문 텍스트만 출력하고, 다른 설명이나 따옴표는 붙이지 말 것`,
  ].join("\n");
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/prompts.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/prompts.ts lib/prompts.test.ts
git commit -m "feat: add prompt builder with hallucination guardrail"
```

---

### Task 4: 익명 세션 ID 모듈

**Files:**
- Create: `lib/supabase/session.ts`
- Test: `lib/supabase/session.test.ts`

**Interfaces:**
- Produces: `getSessionId(): string` — used by Task 5 (`drafts.ts`) and Task 12 (`write/[purpose]/page.tsx`).

- [ ] **Step 1: Write the failing test**

Create `lib/supabase/session.test.ts`:

```ts
import { describe, it, expect, beforeEach } from "vitest";
import { getSessionId } from "./session";

describe("getSessionId", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("creates a new id and persists it", () => {
    const id = getSessionId();
    expect(id).toBeTruthy();
    expect(window.localStorage.getItem("intro-letter-ai:session-id")).toBe(id);
  });

  it("returns the same id on repeated calls", () => {
    const first = getSessionId();
    const second = getSessionId();
    expect(second).toBe(first);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/supabase/session.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `lib/supabase/session.ts`:

```ts
const SESSION_KEY = "intro-letter-ai:session-id";

export function getSessionId(): string {
  if (typeof window === "undefined") {
    throw new Error("getSessionId can only be called in the browser");
  }
  const existing = window.localStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const id = crypto.randomUUID();
  window.localStorage.setItem(SESSION_KEY, id);
  return id;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/supabase/session.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/supabase/session.ts lib/supabase/session.test.ts
git commit -m "feat: add anonymous session id module"
```

---

### Task 5: Supabase 클라이언트 & 초안 저장/불러오기

**Files:**
- Create: `lib/supabase/client.ts`
- Create: `lib/supabase/drafts.ts`
- Create: `supabase/migrations/0001_init.sql`
- Test: `lib/supabase/drafts.test.ts`

**Interfaces:**
- Consumes: `Purpose`, `BasicInfo`, `SectionInput`, `SectionResult` from `@/types`.
- Produces: `saveDraft(sessionId, purpose, formData, results): Promise<void>`, `loadDraft(sessionId, purpose): Promise<DraftRow | null>` — used by Task 15 (write page persistence).

- [ ] **Step 1: Write the SQL migration**

Create `supabase/migrations/0001_init.sql`:

```sql
create table if not exists drafts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  purpose text not null check (purpose in ('job', 'intern', 'startup')),
  form_data jsonb not null default '{}'::jsonb,
  results jsonb not null default '[]'::jsonb,
  user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, purpose)
);

alter table drafts enable row level security;

-- NOTE: there is no login yet, so this policy is not real per-user access
-- control — session_id is only an unguessable capability token (random
-- UUID), the same trust model as a "shareable link" app. Tighten this to
-- an auth.uid()-scoped policy once login is added.
create policy "anon can read/write drafts" on drafts
  for all
  using (true)
  with check (true);
```

Run this migration against the project's Supabase instance via the Supabase SQL editor (manual step — no CLI deploy).

- [ ] **Step 2: Write the failing test**

Create `lib/supabase/drafts.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

const upsertMock = vi.fn();
const maybeSingleMock = vi.fn();

vi.mock("./client", () => ({
  supabase: {
    from: vi.fn(() => ({
      upsert: upsertMock,
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: maybeSingleMock,
          })),
        })),
      })),
    })),
  },
}));

import { saveDraft, loadDraft } from "./drafts";

const formData = {
  basicInfo: { name: "김시온", ageOrGrade: "만 17세", targetRole: "프론트엔드" },
  sections: [{ id: "motivation", label: "지원동기", charLimit: 500, memo: "메모" }],
};

describe("saveDraft", () => {
  beforeEach(() => {
    upsertMock.mockReset();
  });

  it("upserts the draft row and does not throw on success", async () => {
    upsertMock.mockResolvedValue({ error: null });
    await expect(saveDraft("session-1", "job", formData, [])).resolves.toBeUndefined();
    expect(upsertMock).toHaveBeenCalledWith(
      expect.objectContaining({ session_id: "session-1", purpose: "job", form_data: formData }),
      { onConflict: "session_id,purpose" }
    );
  });

  it("throws when Supabase returns an error", async () => {
    upsertMock.mockResolvedValue({ error: new Error("db down") });
    await expect(saveDraft("session-1", "job", formData, [])).rejects.toThrow("db down");
  });
});

describe("loadDraft", () => {
  beforeEach(() => {
    maybeSingleMock.mockReset();
  });

  it("returns the row when found", async () => {
    const row = { id: "1", session_id: "session-1", purpose: "job", form_data: formData, results: [], updated_at: "now" };
    maybeSingleMock.mockResolvedValue({ data: row, error: null });
    await expect(loadDraft("session-1", "job")).resolves.toEqual(row);
  });

  it("returns null when not found", async () => {
    maybeSingleMock.mockResolvedValue({ data: null, error: null });
    await expect(loadDraft("session-1", "job")).resolves.toBeNull();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run lib/supabase/drafts.test.ts`
Expected: FAIL — `./drafts` module not found.

- [ ] **Step 4: Write the client and drafts implementation**

Create `lib/supabase/client.ts`:

```ts
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

Create `lib/supabase/drafts.ts`:

```ts
import { supabase } from "./client";
import { Purpose, BasicInfo, SectionInput, SectionResult } from "@/types";

export interface DraftFormData {
  basicInfo: BasicInfo;
  sections: SectionInput[];
}

export interface DraftRow {
  id: string;
  session_id: string;
  purpose: Purpose;
  form_data: DraftFormData;
  results: SectionResult[];
  updated_at: string;
}

export async function saveDraft(
  sessionId: string,
  purpose: Purpose,
  formData: DraftFormData,
  results: SectionResult[]
): Promise<void> {
  const { error } = await supabase.from("drafts").upsert(
    {
      session_id: sessionId,
      purpose,
      form_data: formData,
      results,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "session_id,purpose" }
  );
  if (error) throw error;
}

export async function loadDraft(sessionId: string, purpose: Purpose): Promise<DraftRow | null> {
  const { data, error } = await supabase
    .from("drafts")
    .select("*")
    .eq("session_id", sessionId)
    .eq("purpose", purpose)
    .maybeSingle();
  if (error) throw error;
  return data as DraftRow | null;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run lib/supabase/drafts.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 6: Commit**

```bash
git add lib/supabase/client.ts lib/supabase/drafts.ts lib/supabase/drafts.test.ts supabase/migrations/0001_init.sql
git commit -m "feat: add Supabase draft persistence"
```

---

### Task 6: Claude API 호출 래퍼

**Files:**
- Create: `lib/anthropic.ts`
- Test: `lib/anthropic.test.ts`

**Interfaces:**
- Produces: `callClaude(apiKey, prompt): Promise<{ text: string }>`, `class AnthropicApiError extends Error { status: number; body: string }` — used by Task 8/9 API routes.

- [ ] **Step 1: Write the failing test**

Create `lib/anthropic.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from "vitest";
import { callClaude, AnthropicApiError } from "./anthropic";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("callClaude", () => {
  it("returns the text from a successful response", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ text: "생성된 자소서 문장입니다." }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await callClaude("sk-ant-test", "프롬프트");

    expect(result.text).toBe("생성된 자소서 문장입니다.");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.anthropic.com/v1/messages",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ "x-api-key": "sk-ant-test" }),
      })
    );
  });

  it("throws AnthropicApiError on a non-ok response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 401, text: async () => "invalid key" })
    );

    await expect(callClaude("bad-key", "프롬프트")).rejects.toBeInstanceOf(AnthropicApiError);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/anthropic.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `lib/anthropic.ts`:

```ts
const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const DEFAULT_MODEL = "claude-sonnet-5";

export interface AnthropicCallResult {
  text: string;
}

export class AnthropicApiError extends Error {
  status: number;
  body: string;

  constructor(status: number, body: string) {
    super(`Anthropic API error (${status}): ${body}`);
    this.name = "AnthropicApiError";
    this.status = status;
    this.body = body;
  }
}

export async function callClaude(apiKey: string, prompt: string): Promise<AnthropicCallResult> {
  const response = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new AnthropicApiError(response.status, errorBody);
  }

  const data = await response.json();
  const text = data.content?.[0]?.text ?? "";
  return { text };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/anthropic.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/anthropic.ts lib/anthropic.test.ts
git commit -m "feat: add Claude API wrapper"
```

---

### Task 7: 일일 횟수 제한 모듈 (기본 비활성)

**Files:**
- Create: `lib/rateLimit.ts`
- Test: `lib/rateLimit.test.ts`

**Interfaces:**
- Produces: `isRateLimited(ip): boolean`, `recordRequest(ip): void`, `resetRateLimitStore(): void` — used by Task 8 (`/api/generate`) only when `ENABLE_SHARED_API_KEY=true`.

- [ ] **Step 1: Write the failing test**

Create `lib/rateLimit.test.ts`:

```ts
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { isRateLimited, recordRequest, resetRateLimitStore } from "./rateLimit";

beforeEach(() => {
  resetRateLimitStore();
  vi.setSystemTime(new Date("2026-08-25T00:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("rate limiting", () => {
  it("is not limited before any requests", () => {
    expect(isRateLimited("1.2.3.4")).toBe(false);
  });

  it("limits after 3 requests in the same day", () => {
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    expect(isRateLimited("1.2.3.4")).toBe(true);
  });

  it("does not limit a different ip", () => {
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    expect(isRateLimited("5.6.7.8")).toBe(false);
  });

  it("resets the count on a new day", () => {
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    recordRequest("1.2.3.4");
    vi.setSystemTime(new Date("2026-08-26T00:00:00Z"));
    expect(isRateLimited("1.2.3.4")).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/rateLimit.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `lib/rateLimit.ts`:

```ts
// In-memory store. This resets on every serverless cold start, so it is a
// soft limit, not a hard guarantee — acceptable because this path is
// disabled by default (see ENABLE_SHARED_API_KEY in Global Constraints).
interface RateLimitEntry {
  count: number;
  date: string;
}

const store = new Map<string, RateLimitEntry>();
const DAILY_LIMIT = 3;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isRateLimited(ip: string): boolean {
  const entry = store.get(ip);
  if (!entry || entry.date !== todayKey()) return false;
  return entry.count >= DAILY_LIMIT;
}

export function recordRequest(ip: string): void {
  const today = todayKey();
  const entry = store.get(ip);
  if (!entry || entry.date !== today) {
    store.set(ip, { count: 1, date: today });
    return;
  }
  entry.count += 1;
}

export function resetRateLimitStore(): void {
  store.clear();
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/rateLimit.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/rateLimit.ts lib/rateLimit.test.ts
git commit -m "feat: add daily rate limit module (disabled by default)"
```

---

### Task 8: `/api/generate` 라우트

**Files:**
- Create: `app/api/generate/route.ts`
- Test: `app/api/generate/route.test.ts`

**Interfaces:**
- Consumes: `buildSectionPrompt` (Task 3), `callClaude`/`AnthropicApiError` (Task 6), `isRateLimited`/`recordRequest` (Task 7), `GenerateRequestBody` (Task 2).
- Produces: `POST(request: NextRequest): Promise<NextResponse>` returning `{ text: string }` on success or `{ error: string }` with a 4xx/5xx status.

- [ ] **Step 1: Write the failing test**

Create `app/api/generate/route.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const callClaudeMock = vi.fn();

vi.mock("@/lib/anthropic", async () => {
  const actual = await vi.importActual<typeof import("@/lib/anthropic")>("@/lib/anthropic");
  return { ...actual, callClaude: callClaudeMock };
});

import { POST } from "./route";

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/generate", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

const basicInfo = { name: "김시온", ageOrGrade: "만 17세", targetRole: "프론트엔드" };
const section = { id: "motivation", label: "지원동기", charLimit: 500, memo: "메모 내용" };

beforeEach(() => {
  callClaudeMock.mockReset();
  process.env.ENABLE_SHARED_API_KEY = "false";
});

describe("POST /api/generate", () => {
  it("returns generated text when given a user api key", async () => {
    callClaudeMock.mockResolvedValue({ text: "완성된 문장" });

    const response = await POST(makeRequest({ purpose: "job", basicInfo, section, apiKey: "sk-ant-test" }));
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.text).toBe("완성된 문장");
    expect(callClaudeMock).toHaveBeenCalledWith("sk-ant-test", expect.stringContaining("지원동기"));
  });

  it("rejects an empty memo with 400", async () => {
    const response = await POST(
      makeRequest({ purpose: "job", basicInfo, section: { ...section, memo: "  " }, apiKey: "sk-ant-test" })
    );
    expect(response.status).toBe(400);
  });

  it("rejects a missing api key when shared key is disabled", async () => {
    const response = await POST(makeRequest({ purpose: "job", basicInfo, section, apiKey: "" }));
    expect(response.status).toBe(400);
    expect(callClaudeMock).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run app/api/generate/route.test.ts`
Expected: FAIL — `./route` module not found.

- [ ] **Step 3: Write the implementation**

Create `app/api/generate/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { buildSectionPrompt } from "@/lib/prompts";
import { callClaude, AnthropicApiError } from "@/lib/anthropic";
import { isRateLimited, recordRequest } from "@/lib/rateLimit";
import { GenerateRequestBody } from "@/types";

export async function POST(request: NextRequest) {
  const body = (await request.json()) as GenerateRequestBody;
  const { purpose, basicInfo, section } = body;

  if (!section?.memo?.trim()) {
    return NextResponse.json({ error: "메모를 입력해주세요." }, { status: 400 });
  }

  const sharedKeyEnabled = process.env.ENABLE_SHARED_API_KEY === "true";
  let apiKey = body.apiKey;

  if (!apiKey) {
    if (!sharedKeyEnabled) {
      return NextResponse.json({ error: "API 키를 입력해주세요." }, { status: 400 });
    }
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    if (isRateLimited(ip)) {
      return NextResponse.json({ error: "오늘의 무료 생성 횟수를 모두 사용했습니다." }, { status: 429 });
    }
    recordRequest(ip);
    apiKey = process.env.ANTHROPIC_SERVER_API_KEY ?? "";
  }

  const prompt = buildSectionPrompt({
    purpose,
    basicInfo,
    sectionLabel: section.label,
    charLimit: section.charLimit,
    memo: section.memo,
  });

  try {
    const result = await callClaude(apiKey, prompt);
    return NextResponse.json({ text: result.text });
  } catch (error) {
    if (error instanceof AnthropicApiError) {
      return NextResponse.json({ error: "AI 생성에 실패했습니다. API 키를 확인해주세요." }, { status: 502 });
    }
    throw error;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run app/api/generate/route.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add app/api/generate/route.ts app/api/generate/route.test.ts
git commit -m "feat: add /api/generate route"
```

---

### Task 9: `/api/refine` 라우트

**Files:**
- Create: `app/api/refine/route.ts`
- Test: `app/api/refine/route.test.ts`

**Interfaces:**
- Consumes: `buildRefinePrompt` (Task 3), `callClaude`/`AnthropicApiError` (Task 6), `RefineRequestBody` (Task 2).
- Produces: `POST(request: NextRequest): Promise<NextResponse>` returning `{ text: string }` — same response shape as Task 8, so `write/[purpose]/page.tsx` can reuse one handler pattern for both calls.

- [ ] **Step 1: Write the failing test**

Create `app/api/refine/route.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const callClaudeMock = vi.fn();

vi.mock("@/lib/anthropic", async () => {
  const actual = await vi.importActual<typeof import("@/lib/anthropic")>("@/lib/anthropic");
  return { ...actual, callClaude: callClaudeMock };
});

import { POST } from "./route";

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/refine", { method: "POST", body: JSON.stringify(body) });
}

const basicInfo = { name: "김시온", ageOrGrade: "만 17세", targetRole: "프론트엔드" };
const section = { id: "motivation", label: "지원동기", charLimit: 500 };

beforeEach(() => {
  callClaudeMock.mockReset();
});

describe("POST /api/refine", () => {
  it("returns refined text", async () => {
    callClaudeMock.mockResolvedValue({ text: "다듬어진 문장" });

    const response = await POST(
      makeRequest({
        purpose: "job",
        basicInfo,
        section,
        previousText: "기존 문장",
        followUpAnswer: "추가 답변",
        apiKey: "sk-ant-test",
      })
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.text).toBe("다듬어진 문장");
    expect(callClaudeMock).toHaveBeenCalledWith("sk-ant-test", expect.stringContaining("기존 문장"));
  });

  it("rejects a missing api key with 400", async () => {
    const response = await POST(
      makeRequest({ purpose: "job", basicInfo, section, previousText: "x", followUpAnswer: "y", apiKey: "" })
    );
    expect(response.status).toBe(400);
    expect(callClaudeMock).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run app/api/refine/route.test.ts`
Expected: FAIL — `./route` module not found.

- [ ] **Step 3: Write the implementation**

Create `app/api/refine/route.ts`:

```ts
import { NextRequest, NextResponse } from "next/server";
import { buildRefinePrompt } from "@/lib/prompts";
import { callClaude, AnthropicApiError } from "@/lib/anthropic";
import { RefineRequestBody } from "@/types";

export async function POST(request: NextRequest) {
  const body = (await request.json()) as RefineRequestBody;
  const { purpose, basicInfo, section, previousText, followUpAnswer, apiKey } = body;

  if (!apiKey) {
    return NextResponse.json({ error: "API 키를 입력해주세요." }, { status: 400 });
  }

  const prompt = buildRefinePrompt({
    purpose,
    basicInfo,
    sectionLabel: section.label,
    charLimit: section.charLimit,
    previousText,
    followUpAnswer,
  });

  try {
    const result = await callClaude(apiKey, prompt);
    return NextResponse.json({ text: result.text });
  } catch (error) {
    if (error instanceof AnthropicApiError) {
      return NextResponse.json({ error: "AI 생성에 실패했습니다. API 키를 확인해주세요." }, { status: 502 });
    }
    throw error;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run app/api/refine/route.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add app/api/refine/route.ts app/api/refine/route.test.ts
git commit -m "feat: add /api/refine route"
```

---

### Task 10: 랜딩 페이지 & `PurposeCard`

**Files:**
- Create: `components/PurposeCard.tsx`
- Modify: `app/page.tsx`
- Test: `components/PurposeCard.test.tsx`

**Interfaces:**
- Consumes: `Purpose` from `@/types`.
- Produces: `<PurposeCard purpose title description />` — a `Link` to `/write/${purpose}`.

- [ ] **Step 1: Write the failing test**

Create `components/PurposeCard.test.tsx`:

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PurposeCard } from "./PurposeCard";

describe("PurposeCard", () => {
  it("links to /write/<purpose>", () => {
    render(<PurposeCard purpose="job" title="취업/이직" description="설명" />);
    const link = screen.getByRole("link", { name: /취업\/이직/ });
    expect(link).toHaveAttribute("href", "/write/job");
    expect(screen.getByText("설명")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run components/PurposeCard.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `components/PurposeCard.tsx`:

```tsx
import Link from "next/link";
import { Purpose } from "@/types";

interface PurposeCardProps {
  purpose: Purpose;
  title: string;
  description: string;
}

export function PurposeCard({ purpose, title, description }: PurposeCardProps) {
  return (
    <Link
      href={`/write/${purpose}`}
      className="block rounded-xl border border-gray-200 p-6 transition-colors hover:border-gray-400"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-gray-600">{description}</p>
    </Link>
  );
}
```

Replace `app/page.tsx` with:

```tsx
import { PurposeCard } from "@/components/PurposeCard";

const CARDS = [
  { purpose: "job" as const, title: "취업/이직", description: "일반 기업 채용 지원용 자기소개서를 작성합니다." },
  { purpose: "intern" as const, title: "인턴·알바", description: "인턴, 아르바이트 지원용 자기소개서를 작성합니다." },
  { purpose: "startup" as const, title: "창업/포트폴리오 소개", description: "나 또는 팀을 소개하는 자료를 작성합니다." },
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-2xl font-bold">자소서 생성기</h1>
      <p className="mt-2 text-gray-600">용도를 선택하면 맞춤 질문으로 자기소개서를 완성해드립니다.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {CARDS.map((card) => (
          <PurposeCard key={card.purpose} {...card} />
        ))}
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run components/PurposeCard.test.tsx`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add components/PurposeCard.tsx components/PurposeCard.test.tsx app/page.tsx
git commit -m "feat: add landing page with purpose cards"
```

---

### Task 11: API 키 입력 컴포넌트 (발급 가이드 포함)

**Files:**
- Create: `components/ApiKeyInput.tsx`
- Test: `components/ApiKeyInput.test.tsx`

**Interfaces:**
- Produces: `<ApiKeyInput onChange={(apiKey: string) => void} />` — stores the key in `localStorage["intro-letter-ai:api-key"]`. Used by Task 12.

- [ ] **Step 1: Write the failing test**

Create `components/ApiKeyInput.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiKeyInput } from "./ApiKeyInput";

beforeEach(() => {
  window.localStorage.clear();
});

describe("ApiKeyInput", () => {
  it("saves typed key to localStorage and calls onChange", async () => {
    const onChange = vi.fn();
    render(<ApiKeyInput onChange={onChange} />);
    const input = screen.getByLabelText("Anthropic API 키");

    await userEvent.type(input, "sk-ant-abc");

    expect(window.localStorage.getItem("intro-letter-ai:api-key")).toBe("sk-ant-abc");
    expect(onChange).toHaveBeenLastCalledWith("sk-ant-abc");
  });

  it("shows the issuance guide when the guide button is clicked", async () => {
    render(<ApiKeyInput onChange={vi.fn()} />);
    expect(screen.queryByText(/console.anthropic.com/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /API 키는 어떻게 발급하나요/ }));

    expect(screen.getByText(/console.anthropic.com/)).toBeInTheDocument();
    expect(screen.getByText(/결제 수단 등록이 필요/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run components/ApiKeyInput.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `components/ApiKeyInput.tsx`:

```tsx
"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "intro-letter-ai:api-key";

interface ApiKeyInputProps {
  onChange: (apiKey: string) => void;
}

export function ApiKeyInput({ onChange }: ApiKeyInputProps) {
  const [apiKey, setApiKey] = useState("");
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY) ?? "";
    if (stored) {
      setApiKey(stored);
      onChange(stored);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleChange(value: string) {
    setApiKey(value);
    window.localStorage.setItem(STORAGE_KEY, value);
    onChange(value);
  }

  return (
    <div>
      <label htmlFor="api-key" className="block text-sm font-medium">
        Anthropic API 키
      </label>
      <input
        id="api-key"
        type="password"
        value={apiKey}
        onChange={(event) => handleChange(event.target.value)}
        placeholder="sk-ant-..."
        className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
      />
      <button
        type="button"
        onClick={() => setShowGuide((value) => !value)}
        className="mt-1 text-sm text-blue-600 underline"
      >
        API 키는 어떻게 발급하나요?
      </button>
      {showGuide && (
        <div className="mt-2 rounded bg-gray-50 p-3 text-sm text-gray-700">
          <ol className="list-decimal space-y-1 pl-4">
            <li>
              <a href="https://console.anthropic.com" target="_blank" rel="noreferrer" className="underline">
                console.anthropic.com
              </a>
              에서 계정을 만듭니다.
            </li>
            <li>Settings → API Keys에서 새 키를 발급합니다.</li>
            <li>결제 수단 등록이 필요합니다. 생성 요청마다 소량의 비용이 발생합니다.</li>
            <li>발급받은 키(sk-ant-로 시작)를 위 입력란에 붙여넣습니다. 이 키는 이 브라우저에만 저장되고 서버에는 저장되지 않습니다.</li>
          </ol>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run components/ApiKeyInput.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add components/ApiKeyInput.tsx components/ApiKeyInput.test.tsx
git commit -m "feat: add API key input with issuance guide"
```

---

### Task 12: 결과 화면 컴포넌트 (`ResultSection`)

**Files:**
- Create: `components/ResultSection.tsx`
- Test: `components/ResultSection.test.tsx`

**Interfaces:**
- Consumes: `SectionResult` from `@/types`.
- Produces: `<ResultSection result onConfirmToggle={() => void} />`. Used by Task 14 (`SectionForm`).

- [ ] **Step 1: Write the failing test**

Create `components/ResultSection.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ResultSection } from "./ResultSection";

const result = { id: "motivation", label: "지원동기", text: "완성된 문장입니다.", confirmed: false };

beforeEach(() => {
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
});

describe("ResultSection", () => {
  it("renders the generated text", () => {
    render(<ResultSection result={result} onConfirmToggle={vi.fn()} />);
    expect(screen.getByText("완성된 문장입니다.")).toBeInTheDocument();
  });

  it("copies the text to the clipboard on click", async () => {
    render(<ResultSection result={result} onConfirmToggle={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "복사" }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("완성된 문장입니다.");
  });

  it("calls onConfirmToggle when the checkbox is toggled", async () => {
    const onConfirmToggle = vi.fn();
    render(<ResultSection result={result} onConfirmToggle={onConfirmToggle} />);
    await userEvent.click(screen.getByRole("checkbox"));
    expect(onConfirmToggle).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run components/ResultSection.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `components/ResultSection.tsx`:

```tsx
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run components/ResultSection.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add components/ResultSection.tsx components/ResultSection.test.tsx
git commit -m "feat: add result section with copy and confirmation check"
```

---

### Task 13: 채팅 다듬기 컴포넌트 (`RefineChat`)

**Files:**
- Create: `components/RefineChat.tsx`
- Test: `components/RefineChat.test.tsx`

**Interfaces:**
- Produces: `<RefineChat onSubmit={(followUpAnswer: string) => Promise<void>} />`. Used by Task 14 (`SectionForm`).

- [ ] **Step 1: Write the failing test**

Create `components/RefineChat.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RefineChat } from "./RefineChat";

describe("RefineChat", () => {
  it("submits the typed answer and clears the input", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<RefineChat onSubmit={onSubmit} />);

    const input = screen.getByPlaceholderText("더 구체적으로 알려주면 다시 다듬어드려요");
    await userEvent.type(input, "사실 팀 프로젝트였습니다.");
    await userEvent.click(screen.getByRole("button", { name: "다듬기" }));

    expect(onSubmit).toHaveBeenCalledWith("사실 팀 프로젝트였습니다.");
    expect(input).toHaveValue("");
  });

  it("does not submit an empty answer", async () => {
    const onSubmit = vi.fn();
    render(<RefineChat onSubmit={onSubmit} />);
    expect(screen.getByRole("button", { name: "다듬기" })).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run components/RefineChat.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `components/RefineChat.tsx`:

```tsx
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
        className="flex-1 rounded border border-gray-300 px-2 py-1 text-sm"
      />
      <button
        type="button"
        disabled={submitting || !answer.trim()}
        onClick={handleSubmit}
        className="rounded bg-gray-800 px-3 py-1 text-sm text-white disabled:opacity-40"
      >
        {submitting ? "..." : "다듬기"}
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run components/RefineChat.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add components/RefineChat.tsx components/RefineChat.test.tsx
git commit -m "feat: add refine chat component"
```

---

### Task 14: 항목 입력 폼 (`SectionForm`) & 커스텀 문항 추가 (`CustomQuestionForm`)

**Files:**
- Create: `components/SectionForm.tsx`
- Create: `components/CustomQuestionForm.tsx`
- Test: `components/SectionForm.test.tsx`
- Test: `components/CustomQuestionForm.test.tsx`

**Interfaces:**
- Consumes: `SectionInput`, `SectionResult` from `@/types`; `ResultSection` (Task 12), `RefineChat` (Task 13).
- Produces: `<SectionForm section onMemoChange onCharLimitChange onGenerate result generating onConfirmToggle onRefine />`; `<CustomQuestionForm onAdd={(label: string, charLimit: number) => void} />`. Both used by Task 15 (`write/[purpose]/page.tsx`).

- [ ] **Step 1: Write the failing tests**

Create `components/SectionForm.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SectionForm } from "./SectionForm";

const section = { id: "motivation", label: "지원동기", charLimit: 500, memo: "" };

describe("SectionForm", () => {
  it("disables the generate button until a memo is entered", async () => {
    const onGenerate = vi.fn();
    render(
      <SectionForm
        section={section}
        onMemoChange={vi.fn()}
        onCharLimitChange={vi.fn()}
        onGenerate={onGenerate}
        generating={false}
        onConfirmToggle={vi.fn()}
        onRefine={vi.fn()}
      />
    );
    expect(screen.getByRole("button", { name: "AI로 완성하기" })).toBeDisabled();
  });

  it("calls onGenerate with the section id when clicked", async () => {
    const onGenerate = vi.fn();
    render(
      <SectionForm
        section={{ ...section, memo: "메모 있음" }}
        onMemoChange={vi.fn()}
        onCharLimitChange={vi.fn()}
        onGenerate={onGenerate}
        generating={false}
        onConfirmToggle={vi.fn()}
        onRefine={vi.fn()}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "AI로 완성하기" }));
    expect(onGenerate).toHaveBeenCalledWith("motivation");
  });

  it("shows the result and refine chat once a result exists", () => {
    render(
      <SectionForm
        section={{ ...section, memo: "메모 있음" }}
        onMemoChange={vi.fn()}
        onCharLimitChange={vi.fn()}
        onGenerate={vi.fn()}
        result={{ id: "motivation", label: "지원동기", text: "완성 문장", confirmed: false }}
        generating={false}
        onConfirmToggle={vi.fn()}
        onRefine={vi.fn()}
      />
    );
    expect(screen.getByText("완성 문장")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("더 구체적으로 알려주면 다시 다듬어드려요")).toBeInTheDocument();
  });
});
```

Create `components/CustomQuestionForm.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CustomQuestionForm } from "./CustomQuestionForm";

describe("CustomQuestionForm", () => {
  it("calls onAdd with the label and char limit, then clears the label", async () => {
    const onAdd = vi.fn();
    render(<CustomQuestionForm onAdd={onAdd} />);

    const labelInput = screen.getByPlaceholderText(/실패 경험을 서술하시오/);
    await userEvent.type(labelInput, "협업 중 갈등을 해결한 경험");
    await userEvent.click(screen.getByRole("button", { name: "문항 추가" }));

    expect(onAdd).toHaveBeenCalledWith("협업 중 갈등을 해결한 경험", 500);
    expect(labelInput).toHaveValue("");
  });

  it("does not call onAdd when the label is empty", async () => {
    const onAdd = vi.fn();
    render(<CustomQuestionForm onAdd={onAdd} />);
    await userEvent.click(screen.getByRole("button", { name: "문항 추가" }));
    expect(onAdd).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run components/SectionForm.test.tsx components/CustomQuestionForm.test.tsx`
Expected: FAIL — modules not found.

- [ ] **Step 3: Write the implementations**

Create `components/SectionForm.tsx`:

```tsx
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
        className="mt-2 rounded bg-black px-4 py-2 text-sm text-white disabled:opacity-40"
      >
        {generating ? "생성 중..." : "AI로 완성하기"}
      </button>

      {result && (
        <>
          <ResultSection result={result} onConfirmToggle={() => onConfirmToggle(section.id)} />
          <RefineChat onSubmit={(answer) => onRefine(section.id, answer)} />
        </>
      )}
    </div>
  );
}
```

Create `components/CustomQuestionForm.tsx`:

```tsx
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
      <button type="button" onClick={handleAdd} className="rounded bg-black px-3 py-1.5 text-sm text-white">
        문항 추가
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run components/SectionForm.test.tsx components/CustomQuestionForm.test.tsx`
Expected: PASS (5 tests total).

- [ ] **Step 5: Commit**

```bash
git add components/SectionForm.tsx components/CustomQuestionForm.tsx components/SectionForm.test.tsx components/CustomQuestionForm.test.tsx
git commit -m "feat: add section form and custom question form"
```

---

### Task 15: 입력 폼 페이지 (`write/[purpose]/page.tsx`) — 전체 플로우 연결

**Files:**
- Create: `app/write/[purpose]/page.tsx`
- Test: `app/write/[purpose]/page.test.tsx`

**Interfaces:**
- Consumes: `PURPOSE_SECTIONS`, `PURPOSE_LABELS` (Task 2), `getSessionId` (Task 4), `saveDraft`/`loadDraft` (Task 5), `ApiKeyInput` (Task 11), `SectionForm`/`CustomQuestionForm` (Task 14). Calls `POST /api/generate` (Task 8) and `POST /api/refine` (Task 9) via `fetch`.
- Produces: the page users land on after picking a purpose; orchestrates all state.

- [ ] **Step 1: Write the failing test**

Create `app/write/[purpose]/page.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/lib/supabase/session", () => ({ getSessionId: () => "session-1" }));
vi.mock("@/lib/supabase/drafts", () => ({
  loadDraft: vi.fn().mockResolvedValue(null),
  saveDraft: vi.fn().mockResolvedValue(undefined),
}));

import WritePage from "./page";

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ text: "생성된 지원동기 문장" }),
    })
  );
});

describe("WritePage", () => {
  it("renders every standard section for the job purpose", () => {
    render(<WritePage params={{ purpose: "job" }} />);
    expect(screen.getByText("지원동기")).toBeInTheDocument();
    expect(screen.getByText("성장과정")).toBeInTheDocument();
    expect(screen.getByText("직무역량/경험")).toBeInTheDocument();
  });

  it("generates a section and shows the result", async () => {
    render(<WritePage params={{ purpose: "job" }} />);
    const user = userEvent.setup();

    const textareas = screen.getAllByPlaceholderText("완성된 문장이 아니어도 됩니다. 키워드나 짧은 메모만 적어주세요.");
    await user.type(textareas[0], "고등학교 때 웹사이트를 혼자 만들어봄");

    const generateButtons = screen.getAllByRole("button", { name: "AI로 완성하기" });
    await user.click(generateButtons[0]);

    await waitFor(() => {
      expect(screen.getByText("생성된 지원동기 문장")).toBeInTheDocument();
    });
  });

  it("adds a custom question as a new section", async () => {
    render(<WritePage params={{ purpose: "job" }} />);
    const user = userEvent.setup();

    await user.type(screen.getByPlaceholderText(/실패 경험을 서술하시오/), "협업 갈등 해결 경험");
    await user.click(screen.getByRole("button", { name: "문항 추가" }));

    expect(screen.getByText("협업 갈등 해결 경험")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run "app/write/[purpose]/page.test.tsx"`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

Create `app/write/[purpose]/page.tsx`:

```tsx
"use client";

import { useEffect, useState } from "react";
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

export default function WritePage({ params }: { params: { purpose: string } }) {
  if (!isPurpose(params.purpose)) {
    notFound();
  }
  const purpose = params.purpose as Purpose;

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
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  useEffect(() => {
    const sessionId = getSessionId();
    loadDraft(sessionId, purpose).then((draft) => {
      if (!draft) return;
      setBasicInfo(draft.form_data.basicInfo);
      setSections(draft.form_data.sections);
      const resultMap: Record<string, SectionResult> = {};
      for (const result of draft.results) {
        resultMap[result.id] = result;
      }
      setResults(resultMap);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purpose]);

  useEffect(() => {
    const sessionId = getSessionId();
    const timeout = setTimeout(() => {
      saveDraft(sessionId, purpose, { basicInfo, sections }, Object.values(results));
    }, 800);
    return () => clearTimeout(timeout);
  }, [purpose, basicInfo, sections, results]);

  function updateSection(id: string, patch: Partial<SectionInput>) {
    setSections((previous) => previous.map((section) => (section.id === id ? { ...section, ...patch } : section)));
  }

  function addCustomQuestion(label: string, charLimit: number) {
    setSections((previous) => [...previous, { id: `custom-${Date.now()}`, label, charLimit, memo: "" }]);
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
    } finally {
      setGeneratingId(null);
    }
  }

  async function handleRefine(id: string, followUpAnswer: string) {
    const section = sections.find((item) => item.id === id);
    const previous = results[id];
    if (!section || !previous) return;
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run "app/write/[purpose]/page.test.tsx"`
Expected: PASS (3 tests).

- [ ] **Step 5: Run the full test suite**

Run: `npm test`
Expected: all tests across every task pass.

- [ ] **Step 6: Commit**

```bash
git add app/write
git commit -m "feat: wire write page — form, generation, refine, draft persistence"
```

---

### Task 16: 엔드투엔드 수동 검증

**Files:** none (verification only)

- [ ] **Step 1: Set up local env vars**

Copy `.env.example` to `.env.local` and fill in a real Supabase project's `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Leave `ENABLE_SHARED_API_KEY=false` and `ANTHROPIC_SERVER_API_KEY` empty.

- [ ] **Step 2: Run the migration**

Paste `supabase/migrations/0001_init.sql` into the Supabase project's SQL editor and run it. Verify the `drafts` table appears in the Table Editor.

- [ ] **Step 3: Start the dev server and open it in the browser preview tool**

Run: `npm run dev`
Open the preview at `http://localhost:3000`.

- [ ] **Step 4: Walk the golden path**

- Click each of the 3 purpose cards and confirm each links to `/write/job`, `/write/intern`, `/write/startup` with the correct section labels.
- On `/write/job`: fill basic info, paste a real Anthropic API key into the key field, click "API 키는 어떻게 발급하나요?" and confirm the guide text renders, type a short memo into "지원동기", click "AI로 완성하기", and confirm generated text appears within the target character range.
- Click "복사" and confirm the browser clipboard contains the generated text.
- Check the "이 내용이 실제 경험과 맞나요?" checkbox and confirm it toggles.
- Type a follow-up answer into the refine chat and confirm the section text updates.
- Click "문항 추가", add a custom question, and confirm a new section form appears and can be generated the same way.
- Reload the page and confirm the previously entered basic info, memos, and results reappear (draft persistence via Supabase).

- [ ] **Step 5: Check for console/network errors**

Use the browser preview's console and network tools to confirm no errors occurred during the walk above, and that no request body sent to Supabase contains the API key field.

- [ ] **Step 6: Commit any fixes found during verification**

If Step 4 or 5 surfaces a bug, fix it, add a regression test in the relevant task's test file, re-run `npm test`, then commit with a `fix:` message.
