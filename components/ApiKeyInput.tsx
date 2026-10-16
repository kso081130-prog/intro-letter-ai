"use client";

import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "intro-letter-ai:api-key";

interface ApiKeyInputProps {
  onChange: (apiKey: string) => void;
}

export function ApiKeyInput({ onChange }: ApiKeyInputProps) {
  // Read the stored key in a lazy initializer rather than an effect, so the
  // restored value is present on the first render (and no setState runs inside
  // an effect body).
  const [apiKey, setApiKey] = useState(() =>
    typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) ?? "" : ""
  );
  const [showGuide, setShowGuide] = useState(false);
  const notifiedRef = useRef(false);

  // The parent still needs the restored key once, on mount.
  useEffect(() => {
    if (notifiedRef.current) return;
    notifiedRef.current = true;
    if (apiKey) onChange(apiKey);
  }, [apiKey, onChange]);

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
