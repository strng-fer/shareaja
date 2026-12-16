// Start a local test instance without loading the project's Redis credentials.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const dir = mkdtempSync(join(tmpdir(), "shareaja-test-"));
process.env.TEMP = process.env.TMP = process.env.TMPDIR = dir;
for (const key of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]) {
  process.env[key] = "";
}
process.argv = [process.execPath, "next", "start", "-H", "127.0.0.1", "-p", "3471"];
createRequire(import.meta.url)("next/dist/bin/next");
