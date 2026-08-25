import { NextRequest, NextResponse } from "next/server";
import { buildSectionPrompt } from "@/lib/prompts";
import { callClaude, AnthropicApiError, maxTokensForCharLimit, TRUNCATION_NOTICE } from "@/lib/anthropic";
import { trimToCharLimit } from "@/lib/text";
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
