#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { watch } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { packageEventsApp } from "./package_app.mjs";

const GENERATED_SEGMENT = `${path.sep}app${path.sep}screens${path.sep}events`;

export function parseCliArgs(argv, env = process.env) {
  const args = {
    org: env.CADENCE_APP_SANDBOX_ORG || "demo-company",
    installId: env.CADENCE_APP_INSTALL_ID || "install_events",
    once: env.CADENCE_APP_ONCE === "1",
    dryRun: env.CADENCE_APP_DRY_RUN === "1",
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--") continue;
    if (token === "--once") {
      args.once = true;
    } else if (token === "--dry-run") {
      args.dryRun = true;
    } else if (token === "--org") {
      args.org = argv[++i] ?? "";
    } else if (token?.startsWith("--org=")) {
      args.org = token.slice("--org=".length);
    } else if (token === "--install-id") {
      args.installId = argv[++i] ?? "";
    } else if (token?.startsWith("--install-id=")) {
      args.installId = token.slice("--install-id=".length);
    } else {
      throw new Error(`Unknown option: ${token}`);
    }
  }
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(args.org)) {
    throw new Error(`Invalid --org slug: "${args.org}"`);
  }
  if (!/^install_[A-Za-z0-9_-]{1,120}$/.test(args.installId)) {
    throw new Error(`Invalid --install-id: "${args.installId}"`);
  }
  return args;
}

export function buildDevSyncCommands({
  org,
  installId,
  zipPath,
  artifactId,
  zipSha256,
  expectedDigest,
  bundleDigest,
}) {
  return {
    uploadArgs: [
      "--org",
      org,
      "artifact",
      "put",
      "--kind",
      "private-app-zip",
      "--title",
      `events dev-sync (${bundleDigest.slice(7, 19)})`,
      "--file",
      zipPath,
    ],
    syncArgs: ["--org", org, "platform", "call", "private_app_dev_sync", "--input", "-"],
    syncPayload: {
      install_id: installId,
      artifact_id: artifactId,
      zip_sha256: zipSha256,
      ...(expectedDigest ? { expected_digest: expectedDigest } : {}),
    },
    reviewFallbackArgs: [
      "--org",
      org,
      "platform",
      "call",
      "private_app_review_request",
      "--input",
      "-",
    ],
    reviewFallbackPayload: {
      artifact_id: artifactId,
      zip_sha256: zipSha256,
      install_id: installId,
      request_id: `events-review-${bundleDigest.slice(7, 19)}`,
      ...(expectedDigest ? { expected_digest: expectedDigest } : {}),
    },
  };
}

export function classifyDevSyncError(rawOutput, { org, installId, artifactId, zipSha256, bundleDigest }) {
  let code = "";
  let message = rawOutput.trim();
  try {
    const parsed = JSON.parse(rawOutput);
    code = String(parsed?.error?.code ?? parsed?.code ?? "");
    message = String(parsed?.error?.message ?? parsed?.message ?? message);
  } catch {
    const match = /"code"\s*:\s*"([^"]+)"/.exec(rawOutput);
    if (match) code = match[1];
  }

  if (code === "review_required") {
    const fallback = buildDevSyncCommands({
      org,
      installId,
      zipPath: "",
      artifactId,
      zipSha256,
      bundleDigest,
    });
    return {
      code,
      fatal: false,
      message,
      hint:
        `Manifest/scope/storage changed, so fast dev-sync was refused (review required).\n` +
        `Run once to re-review the structural change:\n` +
        `  cadence ${fallback.reviewFallbackArgs.join(" ")} <<< '${JSON.stringify(fallback.reviewFallbackPayload)}'`,
    };
  }
  if (code === "sandbox_dev_disabled") {
    return {
      code,
      fatal: true,
      message,
      hint: `Workspace "${org}" is not a dev-sync sandbox (only demo-company or sandboxes with SANDBOX_APP_DEV_ENABLED=1 accept private_app_dev_sync).`,
    };
  }
  if (code === "installation_stale") {
    return {
      code,
      fatal: false,
      message,
      hint: "Another sync or upgrade advanced expected_digest; rebuilding and re-reading remote digest.",
    };
  }
  return { code: code || "sync_failed", fatal: false, message, hint: message };
}

function runCadence(args, input = undefined) {
  const cadenceBin = process.env.CADENCE_BIN || "cadence";
  const res = spawnSync(cadenceBin, args, {
    encoding: "utf8",
    input: input !== undefined ? JSON.stringify(input) : undefined,
  });
  if (res.error) throw new Error(`Failed to execute ${cadenceBin} CLI: ${res.error.message}`);
  return {
    ok: res.status === 0,
    status: res.status ?? 1,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
  };
}

function extractArtifactId(raw) {
  const match = /art-[0-9a-f]{32}/.exec(raw);
  return match ? match[0] : null;
}

function fetchExpectedDigest(org, installId) {
  const res = runCadence(["--org", org, "platform", "call", "app_installation_list", "--input", "-"], {});
  if (!res.ok) return null;
  try {
    const parsed = JSON.parse(res.stdout);
    const items = Array.isArray(parsed?.installations)
      ? parsed.installations
      : Array.isArray(parsed)
        ? parsed
        : [];
    const found = items.find((item) => item?.install_id === installId || item?.name === "events");
    return typeof found?.digest === "string" ? found.digest : null;
  } catch {
    return null;
  }
}

export async function runSandboxSyncOnce(root, opts) {
  const build = spawnSync(process.execPath, [path.join(root, "scripts", "build_screen.mjs")], {
    cwd: root,
    stdio: "inherit",
  });
  if (build.status !== 0) {
    console.error("[dev:sandbox] Screen build failed; keeping watch active.");
    return false;
  }

  const pkg = packageEventsApp(root);
  const commands = buildDevSyncCommands({
    org: opts.org,
    installId: opts.installId,
    zipPath: pkg.zipPath,
    artifactId: "<artifact_id>",
    zipSha256: pkg.zipSha256,
    bundleDigest: pkg.bundleDigest,
  });

  if (opts.dryRun) {
    console.log(
      JSON.stringify(
        {
          dry_run: true,
          org: opts.org,
          install_id: opts.installId,
          package: pkg,
          commands: {
            uploadArgs: commands.uploadArgs,
            syncArgs: commands.syncArgs,
            syncPayload: commands.syncPayload,
            reviewFallbackArgs: commands.reviewFallbackArgs,
            reviewFallbackPayload: commands.reviewFallbackPayload,
          },
        },
        null,
        2,
      ),
    );
    return true;
  }

  console.log(`[dev:sandbox] Uploading ${path.basename(pkg.zipPath)} (${pkg.bytes} bytes) to org=${opts.org}...`);
  const uploadRes = runCadence(commands.uploadArgs);
  if (!uploadRes.ok) {
    console.error(`[dev:sandbox] Upload failed:\n${uploadRes.stderr || uploadRes.stdout}`);
    return false;
  }
  const artifactId = extractArtifactId(`${uploadRes.stdout}\n${uploadRes.stderr}`);
  if (!artifactId) {
    console.error(`[dev:sandbox] Could not parse artifact_id from:\n${uploadRes.stdout}`);
    return false;
  }

  const expectedDigest = fetchExpectedDigest(opts.org, opts.installId);
  const finalCommands = buildDevSyncCommands({
    org: opts.org,
    installId: opts.installId,
    zipPath: pkg.zipPath,
    artifactId,
    zipSha256: pkg.zipSha256,
    expectedDigest,
    bundleDigest: pkg.bundleDigest,
  });

  const syncRes = runCadence(finalCommands.syncArgs, finalCommands.syncPayload);
  if (!syncRes.ok) {
    const info = classifyDevSyncError(syncRes.stderr || syncRes.stdout, {
      org: opts.org,
      installId: opts.installId,
      artifactId,
      zipSha256: pkg.zipSha256,
      bundleDigest: pkg.bundleDigest,
    });
    console.error(`[dev:sandbox] ${info.code}: ${info.hint}`);
    if (info.fatal) process.exit(2);
    return false;
  }

  console.log(
    `[dev:sandbox] Synced install=${opts.installId} on org=${opts.org} (digest=${pkg.bundleDigest.slice(0, 19)}...)`,
  );
  return true;
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const opts = parseCliArgs(process.argv.slice(2));
  console.log(`[dev:sandbox] Building Events screen bundle...`);
  const ok = await runSandboxSyncOnce(root, opts);
  if (opts.once) process.exit(ok ? 0 : 1);

  console.log(`[dev:sandbox] Watching src/ and app/ for live updates -> org=${opts.org} (${opts.installId})`);
  let timer = null;
  let running = false;
  let queued = false;

  const trigger = () => {
    if (running) {
      queued = true;
      return;
    }
    running = true;
    runSandboxSyncOnce(root, opts)
      .catch((err) => console.error(`[dev:sandbox] ${err instanceof Error ? err.message : String(err)}`))
      .finally(() => {
        running = false;
        if (queued) {
          queued = false;
          trigger();
        }
      });
  };

  for (const dir of ["src", "app"]) {
    watch(path.join(root, dir), { recursive: true }, (_event, filename) => {
      if (!filename) return;
      const full = path.join(root, dir, String(filename));
      if (full.includes(GENERATED_SEGMENT)) return;
      clearTimeout(timer);
      timer = setTimeout(trigger, 350);
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
