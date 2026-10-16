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
