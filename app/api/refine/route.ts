import { NextRequest, NextResponse } from "next/server";
import { buildRefinePrompt } from "@/lib/prompts";
import { callClaude, AnthropicApiError, maxTokensForCharLimit, TRUNCATION_NOTICE } from "@/lib/anthropic";
import { trimToCharLimit } from "@/lib/text";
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
    const result = await callClaude(apiKey, prompt, maxTokensForCharLimit(section.charLimit));
    const text = trimToCharLimit(result.text, section.charLimit) + (result.truncated ? TRUNCATION_NOTICE : "");
    return NextResponse.json({ text });
  } catch (error) {
    if (error instanceof AnthropicApiError) {
      return NextResponse.json({ error: "AI 생성에 실패했습니다. API 키를 확인해주세요." }, { status: 502 });
    }
    throw error;
  }
}
