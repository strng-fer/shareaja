import assert from "node:assert/strict";
import { deleteClip, getClip, getRawClip, hashPin, isValidId, MAX_CHARS, MAX_FILE_CHARS, randomId, saveClip, setClip } from "../lib/store.ts";

const checks = [];
function check(name, fn) {
  checks.push({ name, fn });
}

check("id generator & validator", () => {
  const id = randomId();
  assert.match(id, /^[a-zA-Z0-9_-]{3,32}$/);
  assert.ok(isValidId(id));
  assert.ok(!isValidId("new"));
  assert.ok(!isValidId("api"));
  assert.ok(!isValidId("a"));
});

check("empty clip reports exists:false", async () => {
  const clip = await getClip("belum-ada-1");
  assert.equal(clip.exists, false);
  assert.equal(clip.text, "");
});

check("save & read round trip", async () => {
  await setClip("round-trip", "Halo dari browser A");
  const clip = await getClip("round-trip");
  assert.equal(clip.text, "Halo dari browser A");
  assert.equal(clip.exists, true);
});

check("custom slug", async () => {
  await setClip("catatan-tim", "Data untuk tim dev");
  assert.equal((await getClip("catatan-tim")).text, "Data untuk tim dev");
});

check("text over limit rejected (413)", async () => {
  const { status } = await saveClip("limit-test", { text: "x".repeat(MAX_CHARS + 1) });
  assert.equal(status, 413);
});

check("burn after reading", async () => {
  await setClip("burn-test", "Pesan rahasia", { burn: true });
  const first = await getClip("burn-test");
  assert.equal(first.text, "Pesan rahasia");
  assert.equal(first.burned, true);
  const second = await getClip("burn-test");
  assert.equal(second.text, "");
});

check("pin lock, wrong pin, verify, and unlock", async () => {
  await setClip("pin-test", "Data rahasia PIN", { pinHash: hashPin("1234") });

  const locked = await getClip("pin-test");
  assert.equal(locked.locked, true);
  assert.equal(locked.text, undefined);

  const wrong = await saveClip("pin-test", { text: "timpa", pin: "0000" });
  assert.equal(wrong.status, 403);

  const unlocked = await getClip("pin-test", "1234");
  assert.equal(unlocked.text, "Data rahasia PIN");
});

check("pin format validated", async () => {
  const { status, body } = await saveClip("pin-format", { text: "x", pin: "12" });
  assert.equal(status, 400);
  assert.match(body.error, /4-6 digit/);
});

check("read-only blocks overwrite", async () => {
  await setClip("ro-test", "Teks tetap", { readOnly: true });
  const blocked = await saveClip("ro-test", { text: "Teks ditimpa" });
  assert.equal(blocked.status, 403);
  assert.equal((await getClip("ro-test")).text, "Teks tetap");
});

check("file attachment round trip + size limit", async () => {
  const pixel =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  await setClip("file-test", "File test", { file: { name: "pixel.png", type: "image/png", data: pixel } });

  const clip = await getClip("file-test");
  assert.equal(clip.file.name, "pixel.png");
  assert.equal(clip.file.data, pixel);

  const tooBig = await saveClip("file-test", {
    text: "Too big",
    file: { name: "big.bin", type: "application/octet-stream", data: "data:text/plain;base64," + "a".repeat(MAX_FILE_CHARS + 10) },
  });
  assert.equal(tooBig.status, 413);
});

check("poll revision stays stable until a write and is hidden behind a PIN", async () => {
  await deleteClip("poll-test");
  const { body } = await saveClip("poll-test", { text: "first" });
  assert.ok(body.revision);
  assert.equal((await getClip("poll-test")).revision, body.revision);
  assert.equal((await getClip("poll-test")).revision, body.revision);
  const next = await saveClip("poll-test", { text: "next", pin: "1234" });
  assert.notEqual(next.body.revision, body.revision);
  assert.equal((await getClip("poll-test")).revision, undefined);
  assert.equal((await getClip("poll-test", "1234")).revision, next.body.revision);
  await deleteClip("poll-test");
});

check("one-time image survives PIN check and is delivered only once", async () => {
  const file = { name: "gambar.png", type: "image/png", data: "data:image/png;base64,AA==" };
  await setClip("once-img", "", { file, burn: true, pinHash: hashPin("1234") });
  assert.equal((await getClip("once-img")).locked, true);
  const first = await getClip("once-img", "1234");
  assert.equal(first.burned, true);
  assert.deepEqual(first.file, file);
  assert.equal((await getClip("once-img", "1234")).file, null);
});

check("E2EE AES-GCM round trip (Web Crypto)", async () => {
  const enc = new TextEncoder();
  const secret = "kunciRahasia";
  const key = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", enc.encode(secret)), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode("Pesan rahasia E2EE"));
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
  assert.equal(new TextDecoder().decode(plain), "Pesan rahasia E2EE");
});

check("raw clip keeps pinHash server-side only", async () => {
  const raw = await getRawClip("pin-test");
  assert.equal(raw.pinHash, hashPin("1234"));
  const pub = await getClip("pin-test", "1234");
  assert.equal(pub.pinHash, undefined);
});

let failed = 0;
for (const { name, fn } of checks) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL ${name}\n     ${err.message}`);
  }
}

if (failed) {
  console.error(`\n${failed} of ${checks.length} checks failed.`);
  process.exit(1);
}
console.log(`\nSelf-test passed: all ${checks.length} checks OK.`);
