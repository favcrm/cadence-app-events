import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { packageEventsApp } from "../../scripts/package_app.mjs";
import {
  buildDevSyncCommands,
  classifyDevSyncError,
  parseCliArgs,
} from "../../scripts/dev_sandbox.mjs";

const root = path.resolve(import.meta.dirname, "../..");

describe("Events dev:sandbox CLI helpers and deterministic packager", () => {
  test("parseCliArgs validates org and install-id cleanly and supports CADENCE_APP_* env defaults", () => {
    expect(parseCliArgs([], {})).toEqual({
      org: "demo-company",
      installId: "install_events",
      once: false,
      dryRun: false,
    });
    expect(
      parseCliArgs([], {
        CADENCE_APP_SANDBOX_ORG: "demo-company",
        CADENCE_APP_INSTALL_ID: "install_from_env",
        CADENCE_APP_ONCE: "1",
        CADENCE_APP_DRY_RUN: "1",
      }),
    ).toEqual({
      org: "demo-company",
      installId: "install_from_env",
      once: true,
      dryRun: true,
    });
    expect(() => parseCliArgs(["--org", "INVALID_ORG"], {})).toThrow();
    expect(() => parseCliArgs(["--install-id", "not-an-install-id"], {})).toThrow();
  });

  test("buildDevSyncCommands and classifyDevSyncError surface exact sync payloads", () => {
    const digest = `sha256:${"a".repeat(64)}`;
    const zipSha = `sha256:${"b".repeat(64)}`;
    const cmds = buildDevSyncCommands({
      org: "demo-company",
      installId: "install_events",
      zipPath: "/tmp/events.zip",
      artifactId: `art-${"c".repeat(32)}`,
      zipSha256: zipSha,
      expectedDigest: digest,
      bundleDigest: digest,
    });

    expect(cmds.uploadArgs).toContain("private-app-zip");
    expect(cmds.syncPayload.install_id).toBe("install_events");

    const review = classifyDevSyncError(
      JSON.stringify({ error: { code: "review_required", message: "manifest changed" } }),
      {
        org: "demo-company",
        installId: "install_events",
        artifactId: `art-${"d".repeat(32)}`,
        zipSha256: zipSha,
        bundleDigest: digest,
      },
    );
    expect(review.code).toBe("review_required");
    expect(review.hint).toContain("private_app_review_request");
  });

  test("packageEventsApp produces bit-identical stored ZIPs across runs", () => {
    const first = packageEventsApp(root, { skipVerify: true });
    const second = packageEventsApp(root, { skipVerify: true });

    expect(first.bundleDigest).toBe(second.bundleDigest);
    expect(first.zipSha256).toBe(second.zipSha256);
    expect(readFileSync(first.zipPath).equals(readFileSync(second.zipPath))).toBe(true);
  });
});
