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
