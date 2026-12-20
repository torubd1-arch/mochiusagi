// Claude Code 向けの開発指示文（テンプレートで作る。AI API は使わない）
import { IDEA_CATEGORY, RATINGS, label, type AppRec, type Idea } from './types';

const has = (s: string | null | undefined) => !!s && s.trim().length > 0;
const block = (s: string) => s.trim().split('\n').map((l) => l.trimEnd()).join('\n');
const starsText = (v: number | null) => (v ? '★'.repeat(v) + '☆'.repeat(3 - v) : '未評価');
const cat = (c: Idea['category']) => (c ? IDEA_CATEGORY.find((x) => x.id === c)!.label : '未分類');

function appInfo(app: AppRec): string[] {
  const out: string[] = [];
  out.push(`- アプリ名：${app.name}`);
  out.push(`- ステータス：${label.appStatus(app.status)}`);
  if (has(app.category)) out.push(`- 分類：${app.category}`);
  if (app.tags.length) out.push(`- タグ：${app.tags.join('、')}`);
  if (has(app.publicUrl)) out.push(`- 公開先：${app.publicUrl}`);
  if (has(app.repoUrl)) out.push(`- GitHub リポジトリ：${app.repoUrl}`);
  if (has(app.specUrl)) out.push(`- 仕様書：${app.specUrl}`);
  return out;
}

function section(title: string, body: string | string[] | null): string[] {
  if (body == null) return [];
  const text = Array.isArray(body) ? body.join('\n') : block(body);
  if (!text.trim()) return [];
  return [`## ${title}`, '', text, ''];
}

/** 既存アプリの改修指示文。ideas は「今回選んだもの」だけ（選んだ順に並べる） */
export function improvementPrompt(app: AppRec, ideas: Idea[]): string {
  if (!ideas.length) throw new Error('改修アイデアを1件以上選んでください');
  const lines: string[] = [];
  lines.push(`# ${app.name} の改修依頼`, '');
  lines.push(`「${app.name}」に、下記の改修を${ideas.length > 1 ? `${ideas.length}件まとめて` : ''}実装してください。`, '');
  lines.push(...section('対象アプリ', appInfo(app)));
  lines.push(...section('アプリの概要', app.summary));
  lines.push(...section('コンセプト', app.concept));
  lines.push(...section('使用技術', app.tech));
  lines.push(`## 今回の改修内容（${ideas.length}件）`, '');
  ideas.forEach((i, n) => {
    lines.push(`### ${n + 1}. ${i.title}`, '');
    lines.push(`- 分類：${cat(i.category)}`);
    lines.push(`- ${RATINGS.map((r) => `${r.label} ${starsText(i[r.key])}`).join(' ／ ')}`);
    if (i.tags.length) lines.push(`- タグ：${i.tags.join('、')}`);
    lines.push('');
    if (has(i.detail)) lines.push(block(i.detail), '');
    else lines.push('（詳細説明なし。タイトルから意図をくみ取り、迷う点は確認してください）', '');
    if (i.refUrls.length) lines.push('参考URL：', ...i.refUrls.map((u) => `- ${u}`), '');
  });
  lines.push(...commonRules('improve'));
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** 新規アプリの開発指示文（コンセプト・機能案から） */
export function newAppPrompt(app: AppRec, ideas: Idea[] = []): string {
  const lines: string[] = [];
  lines.push(`# ${app.name} の新規開発依頼`, '');
  lines.push(`新しいアプリ「${app.name}」を作成してください。${app.status === 'idea' ? 'まだ構想段階なので、' : ''}下記の内容をもとに設計・実装してください。`, '');
  lines.push(...section('アプリ名（仮）', app.name));
  lines.push(...section('概要', app.summary));
  lines.push(...section('コンセプト', app.concept));
  lines.push(...section('機能案', app.features));
  if (ideas.length) {
    lines.push(`## 追加したい機能アイデア（${ideas.length}件）`, '');
    ideas.forEach((i, n) => {
      lines.push(`${n + 1}. ${i.title}${has(i.detail) ? `：${block(i.detail).replace(/\n/g, ' ')}` : ''}`);
    });
    lines.push('');
  }
  lines.push(...section('参考情報', app.references));
  lines.push(...section('使用技術（希望）', app.tech));
  const links = [has(app.repoUrl) ? `- GitHub リポジトリ：${app.repoUrl}` : '', has(app.specUrl) ? `- 仕様書：${app.specUrl}` : '', has(app.publicUrl) ? `- 公開予定先：${app.publicUrl}` : ''].filter(Boolean);
  lines.push(...section('関連リンク', links.length ? links : null));
  lines.push(...section('メモ', app.memo));
  lines.push(...commonRules('new'));
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

function commonRules(mode: 'improve' | 'new'): string[] {
  const r = mode === 'improve'
    ? [
      '- 作業を始める前に、既存の仕様（README・仕様書など）とコードを確認し、現在の作りを理解してから変更してください。',
      '- 他の機能（今回の改修の対象外の既存機能）を壊さないでください。保存データの形式を変える場合は、既存データが読めるようにしてください。',
      '- 仕様が不明な点や、判断に迷う点があれば、実装前に確認してください。',
      '- 改修後は動作確認を行い、既存機能の回帰テスト（自動テストがあれば実行・必要なら追加）を実施してください。',
      '- 最後に、変更内容・テスト結果・未確認の点を報告してください。',
    ]
    : [
      '- 作業を始める前に、作業するリポジトリの既存の構成・ルール（README など）を確認してください。',
      '- 既存の作品やファイルを壊さないでください。',
      '- 仕様が不明な点や、判断に迷う点があれば、実装前に確認してください。',
      '- 実装後は動作確認とテスト（主要機能の自動テストを含む）を実施してください。',
      '- 最後に、実装した機能・テスト結果・未確認の点・残作業を報告してください。',
    ];
  return ['## 進め方のお願い', '', ...r, ''];
}

/** ファイル名に使えない文字を除いた名前 */
export function promptFileName(app: AppRec, mode: 'improve' | 'new', date: string): string {
  const safe = app.name.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) || 'app';
  return `${safe}_${mode === 'improve' ? '改修指示' : '新規開発指示'}_${date}.md`;
}
