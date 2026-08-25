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
