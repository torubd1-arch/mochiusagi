// ものがたりの家：おはなしを 作る・読む・なおす（つくりばなし。プロフィールや かんけいは かわらない）
import { useMemo, useState } from 'react';
import { useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Confirm, Empty, PlushPhoto, TextField, TopBar } from '../parts/common';
import { Faces, PlushMultiPicker } from '../parts/pickers';
import { Confetti } from '../parts/celebrate';
import { useSound } from '../parts/sound';
import { GENRES, genreOf, makeStory, pickCast } from '../../logic/story';
import { makeRng } from '../../logic/random';
import { newId, type Story, type StoryPart } from '../../data/types';

const PART_NAMES = ['はじまり', 'じけん', 'みんなで', 'かいけつ', 'おしまい'];

export function MonogatariScreen() {
  const { stories, plushies } = useVillage();
  const [fav, setFav] = useState(false);
  const list = useMemo(() => [...stories].filter((s) => !fav || s.favorite).sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.createdAt.localeCompare(a.createdAt)), [stories, fav]);
  return (
    <div className="screen monogatari">
      <TopBar title="ものがたりの家" parent="" />
      <section className="felt lilac panel story-intro">
        <p>村の みんなが 出てくる おはなしを 作ろう。せいかく・とくいな こと・なかよしの かんけいが おはなしに 出てくるよ。</p>
        <button className="btn primary big wide" disabled={!plushies.length} onClick={() => go('monogatari/new')} data-testid="story-new">
          📖 おはなしを 作る
        </button>
        {!plushies.length && <p className="muted small">ぬいぐるみを むかえると 作れるよ</p>}
      </section>
      {stories.length > 0 && (
        <div className="seg">
          <button className={!fav ? 'on' : ''} aria-pressed={!fav} onClick={() => setFav(false)}>ぜんぶ（{stories.length}）</button>
          <button className={fav ? 'on' : ''} aria-pressed={fav} onClick={() => setFav(true)}>★ お気に入り</button>
        </div>
      )}
      {list.length ? (
        <ul className="story-list">
          {list.map((s) => (
            <li key={s.id}>
              <button onClick={() => go(`monogatari/${s.id}`)} data-testid="story-item">
                <span className="story-icon">{genreOf(s.genre).icon}</span>
                <span className="story-body">
                  <strong>{s.title}</strong>
                  <small className="muted">{genreOf(s.genre).name}・{new Date(s.createdAt).toLocaleDateString('ja-JP')}</small>
                  <Faces ids={s.castIds} max={4} size={26} />
                </span>
                {s.favorite && <b className="star">★</b>}
              </button>
            </li>
          ))}
        </ul>
      ) : stories.length ? (
        <Empty>お気に入りは まだ ないよ</Empty>
      ) : null}
    </div>
  );
}

export function StoryMaker({ heroId }: { heroId?: string }) {
  const { plushies, relations, settings, byId, saveRecord, toast } = useVillage();
  const play = useSound();
  const [genre, setGenre] = useState('omakase');
  const [hero, setHero] = useState(heroId && byId.has(heroId) ? heroId : '');
  const [friends, setFriends] = useState<string[]>([]);
  const [size, setSize] = useState(3);
  const [draft, setDraft] = useState<Omit<Story, 'id'> | null>(null);
  const [busy, setBusy] = useState(false);
  const sortedPl = useMemo(() => [...plushies].sort((a, b) => a.residentNo - b.residentNo), [plushies]);

  const make = () => {
    const rng = makeRng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
    const input = { plushies, relations, villageName: settings.villageName };
    let cast: string[];
    if (friends.length) {
      const h = hero || friends[0];
      cast = [h, ...friends.filter((x) => x !== h)];
    } else cast = pickCast(input, hero || null, Math.min(size, plushies.length), rng);
    try {
      setDraft(makeStory(input, genre, cast, rng));
      play('pop');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const save = async () => {
    if (!draft || busy) return;
    setBusy(true);
    try {
      const st: Story = { ...draft, id: newId() };
      await saveRecord('stories', st);
      play('fanfare');
      toast('おはなしを ほぞん したよ');
      go(`monogatari/${st.id}`);
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!plushies.length) {
    return (
      <div className="screen">
        <TopBar title="おはなしを 作る" parent="monogatari" />
        <Empty>ぬいぐるみを むかえると 作れるよ</Empty>
      </div>
    );
  }

  if (draft) {
    return (
      <div className="screen monogatari">
        <TopBar title="できたよ！" onBack={() => setDraft(null)} />
        <StoryBook story={draft} />
        <div className="savebar">
          <button className="btn" onClick={make} data-testid="story-again">🎲 もう いちど</button>
          <button className="btn primary big" onClick={save} disabled={busy} data-testid="story-save">ほぞんする</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen monogatari">
      <TopBar title="おはなしを 作る" parent="monogatari" />
      <section className="felt lilac panel">
        <h2>どんな おはなし？</h2>
        <div className="chips">
          {GENRES.map((g) => (
            <button key={g.key} className={`chip ${genre === g.key ? 'on' : ''}`} aria-pressed={genre === g.key} onClick={() => setGenre(g.key)} data-testid={`genre-${g.key}`}>
              {g.icon} {g.name}
            </button>
          ))}
        </div>
      </section>
      <section className="felt butter panel">
        <h2>しゅじんこう</h2>
        <div className="hero-pick">
          <button className={`hero-opt ${hero === '' ? 'on' : ''}`} onClick={() => setHero('')} aria-pressed={hero === ''}>
            <span className="dice">🎲</span>
            <small>おまかせ</small>
          </button>
          {sortedPl.map((p) => (
            <button key={p.id} className={`hero-opt ${hero === p.id ? 'on' : ''}`} onClick={() => setHero(p.id)} aria-pressed={hero === p.id} data-testid="story-hero">
              <PlushPhoto plush={p} round size={56} />
              <small>{p.name}</small>
            </button>
          ))}
        </div>
      </section>
      <section className="felt mint panel">
        <PlushMultiPicker label="いっしょに 出る子（えらばないと おまかせ）" value={friends} onChange={setFriends} />
        {!friends.length && (
          <div className="stepper">
            <span>出てくる 数</span>
            <button className="iconbtn" onClick={() => setSize(Math.max(1, size - 1))} disabled={size <= 1} aria-label="へらす">－</button>
            <b>{Math.min(size, plushies.length)}</b>
            <button className="iconbtn" onClick={() => setSize(Math.min(4, size + 1))} disabled={size >= Math.min(4, plushies.length)} aria-label="ふやす">＋</button>
          </div>
        )}
        <p className="muted small">おまかせの ときは、親友や なかよしが いっしょに 出やすいよ。</p>
      </section>
      <div className="savebar">
        <button className="btn primary big" onClick={make} data-testid="story-make">✨ おはなしを 作る</button>
      </div>
    </div>
  );
}

/** えほんの ように 読む */
function StoryBook({ story }: { story: Pick<Story, 'title' | 'genre' | 'parts' | 'castIds'> }) {
  return (
    <article className="storybook printable" data-testid="storybook">
      <header>
        <span className="story-genre">{genreOf(story.genre).icon} {genreOf(story.genre).name}</span>
        <h2 data-testid="story-title">{story.title}</h2>
        <Faces ids={story.castIds} max={6} size={44} />
      </header>
      {story.parts.map((p, i) => (
        <section key={i} className="story-part">
          <span className="part-no">{PART_NAMES[i] ?? i + 1}</span>
          {p.plushIds.length > 0 && <Faces ids={p.plushIds} max={4} size={i === 0 || i === 3 ? 64 : 36} />}
          <p>{p.text}</p>
        </section>
      ))}
      <p className="muted small center">この おはなしは つくりばなし。ほんとうの プロフィールや かんけいは かわらないよ。</p>
    </article>
  );
}

export function StoryView({ id }: { id: string }) {
  const { stories, saveRecord, deleteRecord, toast } = useVillage();
  const s = stories.find((x) => x.id === id);
  const [del, setDel] = useState(false);
  const [party, setParty] = useState(false);
  if (!s) {
    return (
      <div className="screen">
        <TopBar title="おはなし" parent="monogatari" />
        <Empty>この おはなしは 見つからなかったよ</Empty>
      </div>
    );
  }
  const fav = async () => {
    try {
      await saveRecord('stories', { ...s, favorite: !s.favorite });
      if (!s.favorite) {
        setParty(true);
        setTimeout(() => setParty(false), 1600);
      }
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };
  return (
    <div className="screen monogatari">
      <TopBar
        title="おはなし"
        parent="monogatari"
        right={
          <button className={`iconbtn fav ${s.favorite ? 'on' : ''}`} onClick={fav} aria-label={s.favorite ? 'お気に入りを やめる' : 'お気に入りに する'} aria-pressed={s.favorite} data-testid="story-fav">
            ★
          </button>
        }
      />
      {party && <Confetti n={20} />}
      <StoryBook story={s} />
      <div className="btnrow bottom no-print">
        <button className="btn danger ghost" onClick={() => setDel(true)}>けす</button>
        <button className="btn" onClick={() => window.print()}>🖨️ いんさつ</button>
        <button className="btn primary big" onClick={() => go(`monogatari/${s.id}/edit`)} data-testid="story-edit">なおす</button>
      </div>
      <Confirm
        open={del}
        title="この おはなしを けしますか？"
        okText="けす"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false);
          try {
            await deleteRecord('stories', s.id);
            toast('おはなしを けしました');
            go('monogatari');
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      >
        <p>「{s.title}」が きえます。もとに もどせません。</p>
      </Confirm>
    </div>
  );
}

export function StoryEdit({ id }: { id: string }) {
  const { stories, saveRecord, toast } = useVillage();
  const s = stories.find((x) => x.id === id);
  const [title, setTitle] = useState(s?.title ?? '');
  const [parts, setParts] = useState<StoryPart[]>(s?.parts ?? []);
  const [busy, setBusy] = useState(false);
  if (!s) {
    return (
      <div className="screen">
        <TopBar title="おはなし" parent="monogatari" />
        <Empty>この おはなしは 見つからなかったよ</Empty>
      </div>
    );
  }
  const save = async () => {
    setBusy(true);
    try {
      await saveRecord('stories', { ...s, title: title.trim() || s.title, parts: parts.map((p) => ({ ...p, text: p.text.trim() })), updatedAt: new Date().toISOString() });
      toast('ほぞん しました');
      go(`monogatari/${s.id}`);
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="screen edit">
      <TopBar title="おはなしを なおす" parent={`monogatari/${s.id}`} />
      <section className="felt lilac panel">
        <TextField label="タイトル" value={title} onChange={setTitle} required />
      </section>
      {parts.map((p, i) => (
        <section key={i} className="felt butter panel">
          <TextField label={PART_NAMES[i] ?? `${i + 1}`} value={p.text} multiline onChange={(v) => setParts((ps) => ps.map((x, j) => (j === i ? { ...x, text: v } : x)))} />
        </section>
      ))}
      <div className="savebar">
        <button className="btn primary big" onClick={save} disabled={busy || !title.trim()} data-testid="story-edit-save">
          ほぞんする
        </button>
      </div>
    </div>
  );
}
