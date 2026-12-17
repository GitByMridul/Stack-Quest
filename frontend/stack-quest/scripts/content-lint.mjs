// Fails (exit 1) when any question is invalid: missing official-docs source, bad schema, unknown codex/follow-up ids, duplicate ids.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateItem } from '../src/app/content/model.ts';

const root = fileURLToPath(new URL('../src/content/islands/', import.meta.url));
const items = [], codex = [];
for (const dir of readdirSync(root)) {
  items.push(...JSON.parse(readFileSync(join(root, dir, 'items.json'), 'utf8')));
  codex.push(...JSON.parse(readFileSync(join(root, dir, 'codex.json'), 'utf8')));
}
const ids = new Set(), codexIds = new Set(codex.map((c) => c.id));
const problems = items.flatMap(validateItem);
for (const it of items) {
  if (ids.has(it.id)) problems.push(`${it.id}: duplicate id`);
  ids.add(it.id);
  if (!codexIds.has(it.codex)) problems.push(`${it.id}: unknown codex ${it.codex}`);
}
for (const it of items) for (const f of it.followUps ?? []) if (!ids.has(f)) problems.push(`${it.id}: unknown follow-up ${f}`);
for (const c of codex) if (!c.source?.startsWith('https://')) problems.push(`codex ${c.id}: missing source`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`content ok: ${items.length} items, ${codex.length} codex pages`);
