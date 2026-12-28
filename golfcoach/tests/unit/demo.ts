// テスト用の架空コーチ2名（アプリには入れない）
import { blankCard, emptyData } from '../../src/core/ops';
import type { AppData, Card, Source } from '../../src/core/types';

const AT = '2026-01-01T00:00:00.000Z';

export function demoData(): AppData {
  const d = emptyData();
  d.coaches = ['coach-1', 'demo-a', 'demo-b'].map((id) => ({ id, displayName: id, officialUrl: '', description: '', createdAt: AT, updatedAt: AT }));
  const source = (id: string, coachId: string, title: string, note: string): Source => ({ id, coachId, title, url: '', type: 'レッスンメモ', publishedDate: '', locator: { startSec: null, endSec: null, note }, rightsNote: 'このアプリ用に作った架空の内容', checkedAt: '2026-01-01' });
  d.sources = [source('src-a', 'demo-a', 'テスト用メモA', '架空の資料'), source('src-b', 'demo-b', 'テスト用メモB', '架空の資料')];
  const card = (id: string, coachId: string, sourceId: string, x: Partial<Card>): Card => ({ ...blankCard(coachId), id, sourceId, status: 'approved', updatedAt: AT, ...x });
  d.cards = [
    card('card-a1', 'demo-a', 'src-a', { topic: 'shot', symptomTags: ['スライス'], summary: '【テスト用】曲がりが大きいときは、まず握り方を確かめる。', hypothesis: '【テスト用】握りが原因かもしれない。', recommendedAction: '【テスト用】握りを毎回同じ形にする。', drill: '【テスト用】握り直してから素振りする。', drillReps: '10回', drillSuccess: '毎回同じ位置に指が来る', priority: 4 }),
    card('card-a2', 'demo-a', 'src-a', { topic: 'shot', clubTags: ['アイアン'], symptomTags: ['ダフリ'], summary: '【テスト用】ダフるときは、ボールの先の地面を見る。', hypothesis: '【テスト用】打つ場所がずれているかもしれない。', recommendedAction: '【テスト用】ボールの少し先を見て振る。', drill: '【テスト用】目印を置いて素振りする。', priority: 3 }),
    card('card-a3', 'demo-a', 'src-a', { topic: 'putting', symptomTags: ['距離感', 'ショート', 'オーバー'], summary: '【テスト用】距離は振り幅で決める。', recommendedAction: '【テスト用】振り幅を3段階に決める。', drill: '【テスト用】同じ振り幅で5球ずつ打つ。', drillReps: '各5球' }),
    card('card-b1', 'demo-b', 'src-b', { topic: 'shot', symptomTags: ['スライス'], summary: '【テスト用】曲がるときは、立つ向きを確かめる。', hypothesis: '【テスト用】立つ向きがずれているかもしれない。', recommendedAction: '【テスト用】足元に棒を置いて向きを合わせる。', drill: '【テスト用】棒に沿って立ってから打つ。', drillReps: '5球' }),
  ];
  return d;
}
