// Node 전용(도구·테스트용): content/blocks/*.json 과 캐릭터 데이터를 읽어 라이브러리를 만든다.
// 워커에서는 fs 를 쓸 수 없으므로, 사이트 쪽에서 블록을 번들에 넣을 때는 createLibrary({ files, characters, stems }) 에 직접 넘긴다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLibrary } from './assemble.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));

export function loadLibrary(root = ROOT) {
  const dir = path.join(root, 'content', 'blocks');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(n => n.endsWith('.json')).sort().map(n => ({ file: n, ...readJson(path.join(dir, n)) })) : [];
  const characters = readJson(path.join(root, 'content', 'ilju', 'characters.json')), stems = readJson(path.join(root, 'content', 'ilju', 'stems.json'));
  return Object.assign(createLibrary({ files, characters, stems }), { files });
}
