import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const FIXTURE = path.join(ROOT, "tests/fixtures/data");

// 見本データを一時フォルダにコピーし、パスを返す
export function tmpFixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ensen-test-"));
  fs.cpSync(FIXTURE, path.join(dir, "data"), { recursive: true });
  return dir;
}
export function edit(dataDir, rel, fn) {
  const f = path.join(dataDir, rel);
  const obj = JSON.parse(fs.readFileSync(f, "utf8"));
  fn(obj);
  fs.writeFileSync(f, JSON.stringify(obj, null, 2));
}
export function write(dataDir, rel, obj) {
  const f = path.join(dataDir, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(obj, null, 2));
}
