// データ品質テスト（生成済みの実データ public/data を検査する）
import { describe, expect, it } from 'vitest';
import { judge, strengthMatrix } from '../../src/game/battle/scoring';
import { viablePool } from '../../src/game/battle/topics';
import { formatValue } from '../../src/data/format';
import { rawJson, realData } from './helpers';

const data = realData();
const countries = rawJson('countries.json') as { iso3: string; radar: Record<string, number | null> }[];
const stats = rawJson('stats.json') as { id: string; unit: string; year: number; src: string; fetched: string; n: number; battle: boolean }[];
const values = rawJson('values.json') as Record<string, { y: number; v: Record<string, number> }>;
const quality = rawJson('quality.json');
const meta = rawJson('meta.json');

describe('国マスター', () => {
  it('国連加盟193か国＋オブザーバー2か国の計195か国', () => {
    expect(countries).toHaveLength(195);
    expect(countries.filter((c: any) => c.unMember)).toHaveLength(193);
  });
  it('国コード（ISO 3166-1 alpha-3）が重複しない', () => {
    const codes = countries.map((c) => c.iso3);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(c).toMatch(/^[A-Z]{3}$/);
  });
  it('地域集計（世界・所得グループなど）が国として含まれない', () => {
    for (const bad of ['WLD', 'EUU', 'HIC', 'LMC', 'SSF', 'EAS', 'OED', 'ARB']) {
      expect(countries.some((c) => c.iso3 === bad)).toBe(false);
      for (const s of Object.values(values)) expect(s.v[bad]).toBeUndefined();
    }
  });
  it('日本語名・大陸・地域がすべてある', () => {
    for (const c of data.countries) {
      expect(c.ja.length).toBeGreaterThan(0);
      expect(['アジア', 'ヨーロッパ', 'アフリカ', '北アメリカ', '南アメリカ', 'オセアニア']).toContain(c.continent);
      expect(c.region.length).toBeGreaterThan(0);
    }
  });
});

describe('統計マスター', () => {
  it('統計IDが重複しない', () => {
    const ids = stats.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('100種類以上の統計を収録している', () => {
    expect(stats.length).toBeGreaterThanOrEqual(100);
  });
  it('出典・年度・取得日・単位が記録されている', () => {
    for (const s of stats) {
      expect(meta.sources[s.src], s.id).toBeTruthy();
      expect(s.year, s.id).toBeGreaterThan(2000);
      expect(s.fetched, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(s.unit, s.id).not.toBe('');
    }
  });
  it('同一統計内では年度が1つに統一されている', () => {
    for (const s of stats) expect(values[s.id].y, s.id).toBe(s.year);
  });
  it('単位は正規化済みの決まった単位のみ', () => {
    const allowed = new Set(['人', 'km²', '人/km²', '%', 'US$', '年', '‰', '人/千人', '件/100人', '件', '人/100万人', '本', 'mm', 'ha', 'm³', 't', 'kg/ha', '頭', '羽', 'バレル/日', 'kWh', 'カラット']);
    for (const s of stats) expect(allowed.has(s.unit), `${s.id}: ${s.unit}`).toBe(true);
  });
  it('検証エラーがない', () => {
    expect(quality.errors).toEqual([]);
  });
});

describe('値', () => {
  it('欠損値をゼロに変換していない（値は有限の数値のみで、欠損国はキー自体がない）', () => {
    for (const [id, s] of Object.entries(values)) {
      for (const v of Object.values(s.v)) expect(Number.isFinite(v), id).toBe(true);
      const st = stats.find((x) => x.id === id)!;
      expect(Object.keys(s.v)).toHaveLength(st.n);
    }
    // FAOSTAT の生産量：データのない国（例：日本のカカオ）はゼロではなく欠損
    expect(values.cocoa.v.JPN).toBeUndefined();
    expect(values.coffee.v.ISL).toBeUndefined();
  });
  it('実際のゼロは保持されている（例：世界遺産のない国は0件）', () => {
    const zeros = Object.values(values.whc_total.v).filter((v) => v === 0).length;
    expect(zeros).toBeGreaterThan(0);
  });
  it('既知の事実と整合する（簡易チェック）', () => {
    const top = (id: string) => data.ranking(id)[0].iso;
    expect(top('area')).toBe('RUS');
    expect(top('coffee')).toBe('BRA');
    expect(top('cocoa')).toBe('CIV');
    expect(['IND', 'CHN']).toContain(top('population'));
    expect(['IND', 'CHN']).toContain(top('rice'));
    expect(data.value('population', 'JPN')!).toBeGreaterThan(1.1e8);
    expect(data.value('population', 'JPN')!).toBeLessThan(1.3e8);
  });
  it('世界順位が正しい（大きい順、同値は同順位）', () => {
    for (const s of stats.slice(0, 80)) {
      const list = data.ranking(s.id);
      for (let i = 1; i < list.length; i++) {
        expect(list[i - 1].value).toBeGreaterThanOrEqual(list[i].value);
        if (list[i - 1].value === list[i].value) expect(list[i].rank).toBe(list[i - 1].rank);
        else expect(list[i].rank).toBe(i + 1);
      }
    }
  });
});

describe('レーダーチャート', () => {
  it('0〜100の範囲、または評価不能(null)', () => {
    for (const c of countries) for (const v of Object.values(c.radar)) {
      if (v !== null) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); }
    }
  });
  it('設定どおりの加重平均で算出されている（日本の「規模」を再計算）', () => {
    const pct = (id: string, iso: string) => {
      const vals = Object.values(values[id].v);
      const me = values[id].v[iso];
      const higher = vals.filter((x) => x > me).length;
      const same = vals.filter((x) => x === me).length;
      const avgRank = higher + (same + 1) / 2;
      return (100 * (vals.length - avgRank)) / (vals.length - 1);
    };
    const exp = (pct('population', 'JPN') + pct('area', 'JPN')) / 2;
    expect(data.country('JPN').radar.scale).toBeCloseTo(exp, 0);
  });
  it('国ごとの個性が形に出る（例：ブラジルは農業、日本は技術が高い）', () => {
    expect(data.country('BRA').radar.agri!).toBeGreaterThan(90);
    expect(data.country('JPN').radar.tech!).toBeGreaterThan(80);
    expect(data.country('SAU').radar.resource!).toBeGreaterThan(data.country('JPN').radar.resource!);
  });
});

describe('カードバトルでの利用可否', () => {
  it('バトル用の統計はすべて150か国以上のデータがある', () => {
    for (const s of stats.filter((x) => x.battle)) expect(s.n, s.id).toBeGreaterThanOrEqual(150);
  });
  it('バトル用統計のすべての組み合わせで勝敗判定が可能（データのある国同士なら必ず判定が出る）', () => {
    const battle = stats.filter((x) => x.battle);
    for (const s of battle) {
      const pool = viablePool(data, [s.id]);
      const m = strengthMatrix(data, [{ statId: s.id, reverse: false }], pool);
      expect(Object.keys(m)).toHaveLength(pool.length);
      const a = data.value(s.id, pool[0])!;
      const b = data.value(s.id, pool[1])!;
      const r = judge(a, b, false);
      expect(r === null ? a === b : true).toBe(true);
    }
  });
});

describe('表示フォーマット', () => {
  it('日本語の単位で読みやすく表示する', () => {
    expect(formatValue(125_124_989, '人')).toBe('1.25億人');
    expect(formatValue(4_435_163_000_000, 'US$')).toBe('4.44兆ドル');
    expect(formatValue(33_849, 'US$')).toBe('3.38万ドル');
    expect(formatValue(84.03, '年')).toBe('84.0年');
    expect(formatValue(-2.5, '%')).toBe('-2.5%');
    expect(formatValue(1.2, '人')).toBe('1.20人');
    expect(formatValue(undefined, '人')).toBe('データなし');
  });
});
