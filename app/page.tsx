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
