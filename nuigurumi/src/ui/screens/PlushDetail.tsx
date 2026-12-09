// ぬいぐるみのプロフィール
import { useMemo, useState } from 'react';
import { usePhotoUrl, useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Confirm, Empty, MediaImage, PlushPhoto, TopBar } from '../parts/common';
import { formatFuzzy, daysSince, roughSince, daysUntilNext } from '../../logic/fuzzyDate';
import { CATEGORY_STYLE, labelFromViewpoint, relationInfo } from '../../logic/relations';
import type { Plush } from '../../data/types';
import { VoicePanel } from '../parts/VoicePanel';
import { MemoryCard } from './Album';
import { memoriesOf } from '../../logic/memories';
import { clothesOf } from '../../logic/closet';
import { careIcon, careOf } from '../../logic/care';
import { roomsOf, sortRooms } from '../../logic/ouchi';

export function PlushDetail({ id }: { id: string }) {
  const { byId, relations, memories, voices, savePlush, deletePlush, toast } = useVillage();
  const p = byId.get(id);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [confirmDel, setConfirmDel] = useState(false);
  const today = useMemo(() => new Date(), []);
  const myRels = useMemo(() => relations.filter((r) => r.from === id || r.to === id), [relations, id]);
  const myMemories = useMemo(() => memoriesOf(memories, id), [memories, id]);
  const myVoices = voices.filter((v) => v.plushId === id).length;

  if (!p) {
    return (
      <div className="screen">
        <TopBar title="ずかん" parent="zukan" />
        <Empty>この子は 見つからなかったよ</Empty>
      </div>
    );
  }
  const photos = [p.mainPhotoId, ...p.photoIds].filter((x): x is string => !!x);
  const since = daysSince(p.welcomeDate, today);
  const rough = roughSince(p.welcomeDate, today);
  const bday = daysUntilNext(p.birthday, today);
  const c = p.character;
  const charRows: [string, string | string[]][] = [
    ['せいべつ', c.gender],
    ['年れい', c.age],
    ['せいかく', c.personality],
    ['すきな 食べもの', c.likeFoods],
    ['にがてな 食べもの', c.dislikeFoods],
    ['すきなこと', c.likes],
    ['にがてなこと', c.dislikes],
    ['とくいなこと', c.skills],
    ['しゅみ', c.hobbies],
    ['口ぐせ', c.catchphrase],
    ['しょうらいの ゆめ', c.dream],
    ['おしごと・やくわり', c.job],
    ['チャームポイント', c.charmPoint],
    ['ひみつ', c.secret],
    ['じゆうせってい', c.free],
  ];
  const basicRows: [string, string][] = [
    ['しゅるい', p.species],
    ['たんじょう日', p.birthday.m || p.birthday.y ? formatFuzzy(p.birthday) : ''],
    ['おむかえした日', formatFuzzy(p.welcomeDate)],
    ['おむかえした ばしょ', p.welcomePlace],
    ['おむかえの しかた', p.welcomeMethod],
    ['メーカー', p.maker],
    ['大きさ', p.size],
    ['グループ', p.groups.join('、')],
  ];

  const toggleFav = async () => {
    try {
      await savePlush({ ...p, favorite: !p.favorite });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  return (
    <div className="screen detail">
      <TopBar
        title={p.name}
        parent="zukan"
        right={
          <button className={`iconbtn fav ${p.favorite ? 'on' : ''}`} onClick={toggleFav} aria-label={p.favorite ? 'お気に入りを やめる' : 'お気に入りに する'} aria-pressed={p.favorite}>
            ♥
          </button>
        }
      />
      <div className="hero">
        <BigPhoto id={photos[photoIdx] ?? null} name={p.name} />
        <span className="hero-no">村人ばんごう No.{p.residentNo}</span>
        {photos.length > 1 && (
          <div className="thumbs">
            {photos.map((ph, i) => (
              <button key={ph} className={i === photoIdx ? 'on' : ''} onClick={() => setPhotoIdx(i)} aria-label={`しゃしん ${i + 1}`}>
                <SmallPhoto id={ph} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="namecard felt butter">
        <h2 className="pname" data-testid="detail-name">{p.name}</h2>
        {p.nickname && <p className="nick">「{p.nickname}」</p>}
        {c.catchphrase && <p className="catch">💬 {c.catchphrase}</p>}
        <div className="facts">
          {since !== null && since >= 0 && <span className="fact">おうちに 来て <b>{since}</b>日</span>}
          {since === null && rough && <span className="fact">おうちに 来て <b>{rough}</b></span>}
          {bday !== null && <span className="fact">{bday === 0 ? '🎂 今日が おたんじょう日！' : `たんじょう日まで あと${bday}日`}</span>}
        </div>
        <div className="btnrow">
          <button className="btn small" onClick={() => go(`zukan/${id}/card`)} data-testid="go-idcard">🪪 みぶんしょう</button>
          {bday === 0 && <button className="btn small" onClick={() => go(`oiwai?card=${id}`)}>🎂 カード</button>}
        </div>
      </div>

      <section className="felt pink panel">
        <h2>なかよし</h2>
        {myRels.length ? (
          <ul className="rel-list">
            {myRels.map((r) => {
              const otherId = r.from === id ? r.to : r.from;
              const other = byId.get(otherId);
              const cat = relationInfo(r.type).category;
              return (
                <li key={r.id}>
                  <button onClick={() => go(`zukan/${otherId}`)}>
                    <PlushPhoto plush={other} round size={48} />
                    <span className="rel-name">{other?.name}</span>
                    <span className="rel-tag" style={{ background: CATEGORY_STYLE[cat].color }}>
                      {labelFromViewpoint(r, id, other)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">まだ かんけいが ないよ</p>
        )}
        <div className="btnrow">
          <button className="btn" onClick={() => go(`map?focus=${id}`)}>マップで 見る</button>
          <button className="btn primary" onClick={() => go(`map?connect=${id}`)}>かんけいを ふやす</button>
        </div>
      </section>

      <section className="felt butter panel">
        <h2>思い出・おでかけ <span className="muted small">{myMemories.length ? `${myMemories.length}こ` : ''}</span></h2>
        {myMemories.length ? (
          <div className="mem-grid small">
            {myMemories.slice(0, 4).map((m) => (
              <MemoryCard key={m.id} m={m} />
            ))}
          </div>
        ) : (
          <p className="muted">まだ 思い出が ないよ</p>
        )}
        <div className="btnrow">
          {myMemories.length > 4 && <button className="btn" onClick={() => go(`album?who=${id}`)}>ぜんぶ 見る</button>}
          <button className="btn primary" onClick={() => go(`album/new?with=${id}`)}>思い出を 書く</button>
        </div>
      </section>

      <VoicePanel plush={p} />

      <LifePanel id={id} />

      <InfoTable title="きほん" rows={basicRows} color="mint" />
      <section className="felt sky panel">
        <h2>キャラクター</h2>
        <dl className="info">
          {charRows.filter(([, v]) => (Array.isArray(v) ? v.length : v)).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{Array.isArray(v) ? <span className="chips">{v.map((x) => <span key={x} className="chip static">{x}</span>)}</span> : v}</dd>
            </div>
          ))}
          {p.customFields.filter((f) => f.label && f.value).map((f, i) => (
            <div key={i}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
        {charRows.every(([, v]) => (Array.isArray(v) ? !v.length : !v)) && !p.customFields.length && <p className="muted">まだ 書いてないよ。「なおす」から 書いてみよう</p>}
      </section>
      {p.memo && (
        <section className="felt lilac panel">
          <h2>メモ</h2>
          <p className="memo">{p.memo}</p>
        </section>
      )}
      <div className="btnrow bottom">
        <button className="btn danger ghost" onClick={() => setConfirmDel(true)}>おわかれ（けす）</button>
        <button className="btn primary big" onClick={() => go(`zukan/${id}/edit`)}>なおす</button>
      </div>
      <Confirm
        open={confirmDel}
        title={`${p.name} を けしますか？`}
        okText="けす"
        danger
        onCancel={() => setConfirmDel(false)}
        onOk={async () => {
          setConfirmDel(false);
          try {
            await deletePlush(id);
            toast(`${p.name} を けしました`);
            go('zukan');
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      >
        <DeleteSummary p={p} relCount={myRels.length} voiceCount={myVoices} memoryCount={myMemories.length} />
      </Confirm>
    </div>
  );
}

function DeleteSummary({ p, relCount, voiceCount, memoryCount }: { p: Plush; relCount: number; voiceCount: number; memoryCount: number }) {
  const photos = [p.mainPhotoId, ...p.photoIds].filter(Boolean).length;
  return (
    <>
      <p>いっしょに つぎのものも きえます。もとに もどせません。</p>
      <ul className="del-list">
        <li>しゃしん {photos}まい</li>
        <li>かんけい {relCount}こ</li>
        <li>こえ {voiceCount}こ</li>
      </ul>
      {memoryCount > 0 && <p className="muted">思い出 {memoryCount}こは のこります（{p.name}の 名前だけ 外れます）。</p>}
      <p className="muted">しんぱいなら、先に せっていから バックアップを とってね。</p>
    </>
  );
}

function InfoTable({ title, rows, color }: { title: string; rows: [string, string][]; color: string }) {
  const shown = rows.filter(([, v]) => v);
  return (
    <section className={`felt ${color} panel`}>
      <h2>{title}</h2>
      <dl className="info">
        {shown.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function BigPhoto({ id, name }: { id: string | null; name: string }) {
  const url = usePhotoUrl(id, false);
  return <MediaImage url={url} alt={name} className="big" />;
}
function SmallPhoto({ id }: { id: string }) {
  const url = usePhotoUrl(id, true);
  return <MediaImage url={url} alt="" />;
}

/** この子の くらし（おしゃれ・おせわ・おへや・おはなし） */
function LifePanel({ id }: { id: string }) {
  const { clothes, careLogs, rooms, stories } = useVillage();
  const cl = clothesOf(clothes, id);
  const care = careOf(careLogs, id);
  const myRooms = sortRooms(roomsOf(rooms, id));
  const myStories = stories.filter((s) => s.castIds.includes(id));
  return (
    <section className="felt mint panel life">
      <h2>この子の くらし</h2>
      <ul className="mini-list">
        <li>
          <button onClick={() => go(`oshare?who=${id}`)} data-testid="life-oshare">
            <span className="life-icon">🎀</span>
            <span>おしゃれ</span>
            <b className="days">{cl.own.length ? `じぶんの ${cl.own.length}こ` : ''}{cl.wearable.length ? `・きられる ${cl.wearable.length}こ` : cl.own.length ? '' : 'まだ ないよ'}</b>
          </button>
        </li>
        <li>
          <button onClick={() => go(`byouin?who=${id}`)} data-testid="life-byouin">
            <span className="life-icon">🏥</span>
            <span>カルテ</span>
            <b className="days">{care[0] ? `${careIcon(care[0].kind)} ${formatFuzzy(care[0].date)}` : 'まだ ないよ'}</b>
          </button>
        </li>
        <li>
          <button onClick={() => go(myRooms[0] ? `ouchi/${myRooms[0].id}` : 'ouchi')} data-testid="life-ouchi">
            <span className="life-icon">🏠</span>
            <span>いる へや</span>
            <b className="days">{myRooms.length ? myRooms.map((r) => r.name).join('・') : 'まだ ないよ'}</b>
          </button>
        </li>
        <li>
          <button onClick={() => go(`monogatari/new?hero=${id}`)} data-testid="life-story">
            <span className="life-icon">📖</span>
            <span>しゅやくの おはなしを 作る</span>
            <b className="days">{myStories.length ? `${myStories.length}さつ 出ているよ` : ''}</b>
          </button>
        </li>
      </ul>
    </section>
  );
}
