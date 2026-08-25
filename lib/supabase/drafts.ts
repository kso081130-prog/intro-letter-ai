import { getSupabase } from "./client";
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
  const supabase = getSupabase();
  // Supabase not configured — draft persistence is optional, so no-op.
  if (!supabase) return;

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
  const supabase = getSupabase();
  // Supabase not configured — behave as if no draft had been saved.
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("drafts")
    .select("*")
    .eq("session_id", sessionId)
    .eq("purpose", purpose)
    .maybeSingle();
  if (error) throw error;
  return data as DraftRow | null;
}
