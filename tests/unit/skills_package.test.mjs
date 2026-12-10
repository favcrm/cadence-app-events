import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const skillsRoot = path.resolve(import.meta.dirname, "../../app/skills");

describe("Events bundled skills packages", () => {
  test("all declared skills have valid skill.json and bounded SKILL.md", () => {
    const expected = ["event-triage", "hold-auditor", "checkin-desk"];
    for (const slug of expected) {
      const dir = path.join(skillsRoot, slug);
      const manifestPath = path.join(dir, "skill.json");
      const docPath = path.join(dir, "SKILL.md");
      expect(existsSync(manifestPath)).toBe(true);
      expect(existsSync(docPath)).toBe(true);

      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      expect(manifest).toEqual({
        schema: 1,
        name: slug,
        files: ["SKILL.md"],
      });

      const doc = readFileSync(docPath, "utf8");
      expect(doc.startsWith("---\n")).toBe(true);
      expect(Buffer.byteLength(doc)).toBeLessThanOrEqual(8192);
    }
  });
});
