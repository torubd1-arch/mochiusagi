// 画面に出る文字（ソースの文字列と JSX の文字）が、小学2年生までの漢字だけか調べる。コメントは見ない
import { describe, it, expect } from 'vitest';
import ts from 'typescript';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const GRADE1 = '一右雨円王音下火花貝学気九休玉金空月犬見五口校左三山子四糸字耳七車手十出女小上森人水正生青夕石赤千川先早草足村大男竹中虫町天田土二日入年白八百文木本名目立力林六';
const GRADE2 =
  '引羽雲園遠何科夏家歌画回会海絵外角楽活間丸岩顔汽記帰弓牛魚京強教近兄形計元言原戸古午後語工公広交光考行高黄合谷国黒今才細作算止市矢姉思紙寺自時室社弱首秋週春書少場色食心新親図数西声星晴切雪船線前組走多太体台地池知茶昼長鳥朝直通弟店点電刀冬当東答頭同道読内南肉馬売買麦半番父風分聞米歩母方北毎妹万明鳴毛門夜野友用曜来里理話';
const ALLOWED = new Set([...GRADE1, ...GRADE2]);

/** OS のボタン名など、そのまま書かないと伝わらないもの（例外） */
const EXCEPTIONS = ['「共有」', '「ホーム画面に追加」', '「ファイルに保存」', '「画像を保存」'];

const isKanji = (c: string) => (c >= '一' && c <= '鿿') || c === '々';

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(f) && !f.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

/** ソースの中の文字列（コメント以外）を集める */
function strings(file: string): string[] {
  const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)) {
      // console.* の中や import の文字列は画面に出ないので見ない
      const parent = n.parent;
      if (ts.isImportDeclaration(parent)) return;
      out.push(n.getText().replace(/^["'`}]|["'`]$|\$\{$/g, ''));
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
  return out;
}

describe('画面の漢字は小学2年生まで', () => {
  const root = join(__dirname, '..', '..', 'src');
  const files = walk(root);
  it('ソースが見つかる', () => {
    expect(files.length).toBeGreaterThan(10);
  });
  for (const file of files) {
    it(relative(root, file), () => {
      const bad: string[] = [];
      for (let s of strings(file)) {
        for (const e of EXCEPTIONS) s = s.split(e).join('');
        for (const c of s) if (isKanji(c) && !ALLOWED.has(c)) bad.push(`${c}（${s.trim().slice(0, 30)}）`);
      }
      expect(bad).toEqual([]);
    });
  }
});
