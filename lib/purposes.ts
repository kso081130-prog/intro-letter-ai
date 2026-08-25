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
