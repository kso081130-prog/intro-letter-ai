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
