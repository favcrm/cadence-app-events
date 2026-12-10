import { describe, expect, test } from "bun:test";
import { formatMessage, MESSAGES } from "../../src/i18n/messages.ts";

describe("Events translation catalog", () => {
  test("en and zh-TW dictionaries have identical non-empty key sets", () => {
    const enKeys = Object.keys(MESSAGES.en).sort();
    const zhKeys = Object.keys(MESSAGES["zh-TW"]).sort();
    expect(zhKeys).toEqual(enKeys);
    for (const key of enKeys) {
      expect(MESSAGES.en[key].trim().length).toBeGreaterThan(0);
      expect(MESSAGES["zh-TW"][key].trim().length).toBeGreaterThan(0);
    }
  });

  test("interpolates variables cleanly in both locales", () => {
    expect(formatMessage("en", "hold.onlineActive", { minutes: 12 })).toContain("12m");
    expect(formatMessage("zh-TW", "hold.onlineActive", { minutes: 12 })).toContain("12");
  });
});
