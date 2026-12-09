// オリジナル ずかんの 本：A4 で いんさつ・PDF に できる 本を 作る（ブラウザの いんさつで PDF に ほぞん）
import { useEffect, useMemo, useState } from 'react';
import { usePhotoUrl, useVillage, friendlyError } from '../store';
import { Empty, MediaImage, PlushPhoto, TopBar } from '../parts/common';
import { PlushMultiPicker } from '../parts/pickers';
import { Confetti } from '../parts/celebrate';
import { useSound } from '../parts/sound';
import { renderMapImage } from '../mapImage';
import { forceLayout } from '../../logic/layout';
import { formatFuzzy } from '../../logic/fuzzyDate';
import { labelFromViewpoint } from '../../logic/relations';
import { buildTimeline, groupByYear, KIND_LABEL, timelineDate, villageStats } from '../../logic/timeline';
import { eventIcon, sortMemories } from '../../logic/memories';
import { genreOf } from '../../logic/story';
import type { Memory, Plush, Story } from '../../data/types';

type SectionKey = 'cover' | 'intro' | 'list' | 'profiles' | 'map' | 'album' | 'history' | 'stories';
const SECTIONS: { key: SectionKey; name: string }[] = [
  { key: 'cover', name: 'ひょうし' },
  { key: 'intro', name: '村の しょうかい' },
  { key: 'list', name: '村人 いちらん' },
  { key: 'profiles', name: 'ひとりずつの プロフィール' },
  { key: 'map', name: 'なかよしマップ' },
  { key: 'album', name: '思い出アルバム' },
  { key: 'history', name: '村の れきし' },
  { key: 'stories', name: 'お気に入りの おはなし' },
];

const chunk = <T,>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

export function BookScreen() {
  const { plushies, stories, settings } = useVillage();
  const play = useSound();
  const [on, setOn] = useState<Set<SectionKey>>(() => new Set(SECTIONS.map((s) => s.key)));
  const [ids, setIds] = useState<string[]>(() => [...plushies].sort((a, b) => a.residentNo - b.residentNo).map((p) => p.id));
  const favStories = stories.filter((s) => s.favorite);
  const [storyIds, setStoryIds] = useState<string[]>(() => (favStories.length ? favStories : stories.slice(0, 3)).map((s) => s.id));
  const [done, setDone] = useState(false);
  const toggle = (k: SectionKey) => setOn((s) => {
    const n = new Set(s);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    return n;
  });
  if (!plushies.length) {
    return (
      <div className="screen">
        <TopBar title="ずかんの 本" parent="zukan" />
        <Empty>ぬいぐるみを むかえると 本が 作れるよ</Empty>
      </div>
    );
  }
  const print = () => {
    setDone(true);
    play('celebrate');
    setTimeout(() => window.print(), 600);
    setTimeout(() => setDone(false), 3000);
  };
  return (
    <div className="screen book-screen">
      <TopBar title="ずかんの 本" parent="zukan" />
      <section className="felt butter panel no-print">
        <h2>本に 入れる もの</h2>
        <div className="chips">
          {SECTIONS.map((s) => (
            <button key={s.key} className={`chip ${on.has(s.key) ? 'on' : ''}`} aria-pressed={on.has(s.key)} onClick={() => toggle(s.key)} data-testid={`book-sec-${s.key}`}>
              {on.has(s.key) ? '✓ ' : ''}
              {s.name}
            </button>
          ))}
        </div>
      </section>
      <section className="felt mint panel no-print">
        <PlushMultiPicker label="のせる 子" value={ids} onChange={setIds} />
      </section>
      {on.has('stories') && stories.length > 0 && (
        <section className="felt lilac panel no-print">
          <h2>のせる おはなし</h2>
          <div className="chips">
            {stories.map((s) => (
              <button key={s.id} className={`chip ${storyIds.includes(s.id) ? 'on' : ''}`} aria-pressed={storyIds.includes(s.id)} onClick={() => setStoryIds((x) => (x.includes(s.id) ? x.filter((y) => y !== s.id) : [...x, s.id]))}>
                {s.favorite ? '★ ' : ''}
                {s.title}
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="savebar no-print">
        <button className="btn primary big" onClick={print} disabled={!ids.length || !on.size} data-testid="book-print">
          🖨️ いんさつ・PDF に する
        </button>
      </div>
      <p className="hint no-print">
        いんさつの がめんで「PDF に ほぞん」を えらぶと PDF に なるよ。iPhone は いんさつの がめんの「共有」から「ファイルに保存」。紙の 大きさは A4 です。
      </p>
      {done && <Confetti n={40} />}
      <h2 className="book-preview-title no-print">見本（{settings.villageName}の ずかん）</h2>
      <Book sections={on} ids={ids} storyIds={storyIds} />
    </div>
  );
}

function Book({ sections, ids, storyIds }: { sections: Set<SectionKey>; ids: string[]; storyIds: string[] }) {
  const { byId, relations, memories, events, stories, settings } = useVillage();
  const list = useMemo(() => ids.map((id) => byId.get(id)).filter((p): p is Plush => !!p).sort((a, b) => a.residentNo - b.residentNo), [ids, byId]);
  const idSet = useMemo(() => new Set(list.map((p) => p.id)), [list]);
  const mems = useMemo(() => sortMemories(memories.filter((m) => m.plushIds.some((id) => idSet.has(id)) || !m.plushIds.length)).reverse(), [memories, idSet]);
  const timeline = useMemo(() => groupByYear(buildTimeline({ plushies: list, relations: relations.filter((r) => idSet.has(r.from) && idSet.has(r.to)), memories: mems, events })), [list, relations, idSet, mems, events]);
  const storyList = storyIds.map((id) => stories.find((s) => s.id === id)).filter((s): s is Story => !!s);
  const stats = useMemo(() => villageStats(list), [list]);
  const made = new Date().toLocaleDateString('ja-JP');
  return (
    <div className="book printable" data-testid="book">
      {sections.has('cover') && (
        <section className="bpage cover">
          <p className="book-sub">ぬいぐるみたちの ずかん</p>
          <h1>{settings.villageName}</h1>
          <div className="cover-faces">
            {list.slice(0, 12).map((p) => (
              <PlushPhoto key={p.id} plush={p} round size={92} />
            ))}
          </div>
          <p className="book-foot">みんなに 名前がある。みんなに ものがたりが ある。</p>
          <p className="book-date">{made} 作</p>
        </section>
      )}
      {sections.has('intro') && (
        <section className="bpage">
          <h2 className="bh">🏡 {settings.villageName}の しょうかい</h2>
          <p className="big-num">
            村人は <b>{list.length}</b>にん
          </p>
          <dl className="info book-info">
            {stats.firstResident && (
              <div>
                <dt>さいしょの 村人</dt>
                <dd>{stats.firstResident.name}</dd>
              </div>
            )}
            {stats.longest && (
              <div>
                <dt>いちばん 長く いる子</dt>
                <dd>
                  {stats.longest.name}（{formatFuzzy(stats.longest.welcomeDate)}から{stats.longestApprox ? '・だいたい' : ''}）
                </dd>
              </div>
            )}
            {stats.newest && (
              <div>
                <dt>いちばん 新しい なかま</dt>
                <dd>{stats.newest.name}</dd>
              </div>
            )}
            <div>
              <dt>かんけい</dt>
              <dd>{relations.filter((r) => idSet.has(r.from) && idSet.has(r.to)).length}こ</dd>
            </div>
            <div>
              <dt>思い出</dt>
              <dd>{mems.length}こ</dd>
            </div>
          </dl>
          {stats.population.length > 1 && (
            <table className="book-table">
              <thead>
                <tr>
                  <th>年</th>
                  <th>来た 子</th>
                  <th>村人の 数</th>
                </tr>
              </thead>
              <tbody>
                {stats.population.map((r) => (
                  <tr key={r.year}>
                    <td>{r.year}年</td>
                    <td>{r.added}</td>
                    <td>{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
      {sections.has('list') &&
        chunk(list, 12).map((part, i) => (
          <section key={`l${i}`} className="bpage">
            <h2 className="bh">👥 村人 いちらん{i ? `（${i + 1}）` : ''}</h2>
            <div className="book-grid">
              {part.map((p) => (
                <div key={p.id} className="book-cell">
                  <PlushPhoto plush={p} round size={96} />
                  <b>{p.name}</b>
                  <small>No.{p.residentNo}・{p.species || '？'}</small>
                </div>
              ))}
            </div>
          </section>
        ))}
      {sections.has('profiles') && list.map((p) => <ProfilePage key={p.id} p={p} />)}
      {sections.has('map') && <MapPage list={list} />}
      {sections.has('album') &&
        chunk(mems, 4).map((part, i) => (
          <section key={`a${i}`} className="bpage">
            <h2 className="bh">📷 思い出アルバム{i ? `（${i + 1}）` : ''}</h2>
            <div className="book-album">
              {part.map((m) => (
                <BookMemory key={m.id} m={m} />
              ))}
            </div>
          </section>
        ))}
      {sections.has('history') && timeline.length > 0 && (
        <section className="bpage flow">
          <h2 className="bh">📜 村の れきし</h2>
          {timeline.map((g) => (
            <div key={g.year ?? 'x'} className="book-year">
              <h3>{g.year ? `${g.year}年` : '年が わからない'}</h3>
              <ul>
                {g.items.map((it) => (
                  <li key={it.id}>
                    <span className="muted">{timelineDate(it)}{it.approx ? '（だいたい）' : ''}</span> {KIND_LABEL[it.kind].icon} {it.title}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
      {sections.has('stories') &&
        storyList.map((s) => (
          <section key={s.id} className="bpage flow">
            <h2 className="bh">
              {genreOf(s.genre).icon} {s.title}
            </h2>
            {s.parts.map((pt, i) => (
              <p key={i} className="book-story">
                {pt.text}
              </p>
            ))}
            <p className="muted small">（つくりばなし）</p>
          </section>
        ))}
    </div>
  );
}

function ProfilePage({ p }: { p: Plush }) {
  const { byId, relations } = useVillage();
  const url = usePhotoUrl(p.mainPhotoId, false);
  const c = p.character;
  const rows: [string, string][] = [
    ['しゅるい', p.species],
    ['たんじょう日', p.birthday.m || p.birthday.y ? formatFuzzy(p.birthday) : ''],
    ['おむかえした日', formatFuzzy(p.welcomeDate)],
    ['おむかえした ばしょ', p.welcomePlace],
    ['せいかく', c.personality.join('・')],
    ['すきな 食べもの', c.likeFoods.join('・')],
    ['すきなこと', c.likes.join('・')],
    ['とくいなこと', c.skills.join('・')],
    ['しゅみ', c.hobbies.join('・')],
    ['口ぐせ', c.catchphrase],
    ['しょうらいの ゆめ', c.dream],
    ['おしごと', c.job],
    ['チャームポイント', c.charmPoint],
  ];
  const rels = relations.filter((r) => r.from === p.id || r.to === p.id);
  return (
    <section className="bpage profile">
      <div className="book-prof-head">
        <MediaImage url={url} alt={p.name} className="book-prof-photo" />
        <div>
          <p className="muted">村人ばんごう No.{p.residentNo}</p>
          <h2 className="book-name">{p.name}</h2>
          {p.nickname && <p>「{p.nickname}」</p>}
        </div>
      </div>
      <dl className="info book-info">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        {p.customFields.filter((f) => f.label && f.value).map((f, i) => (
          <div key={i}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
      {rels.length > 0 && (
        <>
          <h3>なかよし</h3>
          <p>
            {rels.map((r) => {
              const o = byId.get(r.from === p.id ? r.to : r.from);
              return o ? `${o.name}（${labelFromViewpoint(r, p.id, o)}）` : '';
            }).filter(Boolean).join('、')}
          </p>
        </>
      )}
      {p.memo && <p className="book-memo">{p.memo}</p>}
    </section>
  );
}

function BookMemory({ m }: { m: Memory }) {
  const url = usePhotoUrl(m.photoIds[0], false);
  return (
    <figure className="book-mem">
      {m.photoIds.length > 0 && <MediaImage url={url} alt="" className="book-mem-photo" />}
      <figcaption>
        <small>{eventIcon(m.eventType)} {formatFuzzy(m.date)}</small>
        <b>{m.title}</b>
        {m.comment && <span>{m.comment}</span>}
      </figcaption>
    </figure>
  );
}

function MapPage({ list }: { list: Plush[] }) {
  const { relations, byId, getMedia, settings, toast } = useVillage();
  const [url, setUrl] = useState<string | null>(null);
  const key = list.map((p) => p.id).join(',');
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    const photos: string[] = [];
    const ids = list.map((p) => p.id);
    const set = new Set(ids);
    const rels = relations.filter((r) => set.has(r.from) && set.has(r.to));
    if (!rels.length) {
      setUrl(null);
      return;
    }
    const linked = ids.filter((id) => rels.some((r) => r.from === id || r.to === id));
    (async () => {
      const saved = settings.mapPositions.all ?? {};
      const centers = forceLayout(linked, rels, { fixed: Object.fromEntries(Object.entries(saved).filter(([id]) => linked.includes(id))) });
      const blob = await renderMapImage({
        centers,
        relations: rels,
        byId,
        title: `${settings.villageName} なかよしマップ`,
        subtitle: new Date().toLocaleDateString('ja-JP'),
        photoUrl: async (p) => {
          if (!p.mainPhotoId) return null;
          const m = await getMedia(p.mainPhotoId);
          if (!m) return null;
          const u = URL.createObjectURL(m.blob);
          photos.push(u);
          return u;
        },
      });
      if (!alive) return;
      made = URL.createObjectURL(blob);
      setUrl(made);
    })().catch((e) => toast(friendlyError(e), 'error'));
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
      photos.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [key, relations]);
  return (
    <section className="bpage">
      <h2 className="bh">💞 なかよしマップ</h2>
      {url ? <img src={url} alt="なかよしマップ" className="book-map" data-testid="book-map" /> : <p className="muted">かんけいを 作ると ここに マップが のるよ</p>}
    </section>
  );
}
