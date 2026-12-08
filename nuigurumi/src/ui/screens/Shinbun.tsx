// 新聞社：ぬいぐるみ新聞（1日 1ごう・とくべつごう・むかしの 新聞・お気に入り・画像で ほぞん）
import { useEffect, useMemo, useState } from 'react';
import { loadPhotoUrl, usePhotoUrl, useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Empty, MediaImage, Sheet, TextField, TopBar } from '../parts/common';
import { Faces } from '../parts/pickers';
import { Confetti } from '../parts/celebrate';
import { useSound } from '../parts/sound';
import { makePaper, nextPaperNo } from '../../logic/newspaper';
import { dayString } from '../../logic/random';
import { kindLabel, paperDate, paperNo, renderPaperImage } from '../paperImage';
import { saveFile } from '../mapImage';
import type { Article, Newspaper } from '../../data/types';

export function ShinbunScreen({ id }: { id?: string }) {
  const { papers, plushies, relations, memories, careLogs, clothes, stories, settings, saveRecord, patchSettings, getMedia, toast } = useVillage();
  const play = useSound();
  const today = dayString(new Date());
  const sorted = useMemo(() => [...papers].sort((a, b) => b.day.localeCompare(a.day) || b.no - a.no), [papers]);
  const paper = id ? papers.find((p) => p.id === id) : sorted.find((p) => p.day === today && !p.special) ?? sorted[0];
  const [listOpen, setListOpen] = useState(false);
  const [onlyFav, setOnlyFav] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);
  const [name, setName] = useState(settings.paperName);
  const [busy, setBusy] = useState(false);
  // その日 はじめて 読むときは 新聞が とどく 演出
  const [arrive, setArrive] = useState(false);
  useEffect(() => {
    if (paper && !id && settings.paperSeenDay !== today) {
      setArrive(true);
      play('fanfare');
      void patchSettings({ paperSeenDay: today });
      const t = setTimeout(() => setArrive(false), 2200);
      return () => clearTimeout(t);
    }
  }, [paper?.id]);

  const special = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const p = makePaper({ plushies, relations, memories, careLogs, clothes, stories }, { day: today, no: nextPaperNo(papers), name: settings.paperName, special: true });
      const sp = { ...p, id: `${p.id}-${Date.now().toString(36)}` };
      await saveRecord('papers', sp);
      play('fanfare');
      toast('とくべつごうを はっこう したよ！');
      go(`shinbun/${sp.id}`);
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const saveImage = async () => {
    if (!paper || busy) return;
    setBusy(true);
    try {
      const blob = await renderPaperImage(paper, (mid) => loadPhotoUrl(getMedia, mid, false));
      const r = await saveFile(blob, `${paper.name}-${paper.day}.png`);
      if (r === 'downloaded') toast('がぞうを ほぞん したよ');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleFav = async (p: Newspaper) => {
    try {
      await saveRecord('papers', { ...p, favorite: !p.favorite });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };

  const list = sorted.filter((p) => !onlyFav || p.favorite);

  return (
    <div className="screen shinbun">
      <TopBar
        title="新聞社"
        parent={id ? 'shinbun' : ''}
        right={
          paper && (
            <button className={`iconbtn fav ${paper.favorite ? 'on' : ''}`} onClick={() => toggleFav(paper)} aria-label={paper.favorite ? 'お気に入りを やめる' : 'お気に入りに する'} aria-pressed={paper.favorite} data-testid="paper-fav">
              ★
            </button>
          )
        }
      />
      {!paper ? (
        <Empty>
          <p>ぬいぐるみを むかえると、まい日 新聞が とどくよ</p>
          <button className="btn primary" onClick={() => go('zukan/new')}>なかまを むかえる</button>
        </Empty>
      ) : (
        <>
          <PaperView paper={paper} arrive={arrive} />
          {arrive && <Confetti n={24} />}
          <div className="btnrow wrap no-print">
            <button className="btn" onClick={() => setListOpen(true)} data-testid="paper-list">📚 むかしの 新聞</button>
            <button className="btn" onClick={saveImage} disabled={busy} data-testid="paper-save">🖼️ がぞうで ほぞん</button>
            <button className="btn" onClick={() => window.print()}>🖨️ いんさつ</button>
            <button className="btn primary" onClick={special} disabled={busy || !plushies.length} data-testid="paper-special">✨ とくべつごうを 作る</button>
          </div>
          <p className="center no-print">
            <button className="btn link" onClick={() => setNameOpen(true)} data-testid="paper-name">新聞の 名前を かえる</button>
          </p>
        </>
      )}

      <Sheet open={listOpen} onClose={() => setListOpen(false)} title="むかしの 新聞" wide>
        <div className="seg">
          <button className={!onlyFav ? 'on' : ''} aria-pressed={!onlyFav} onClick={() => setOnlyFav(false)}>ぜんぶ（{papers.length}）</button>
          <button className={onlyFav ? 'on' : ''} aria-pressed={onlyFav} onClick={() => setOnlyFav(true)}>★ お気に入り</button>
        </div>
        {list.length ? (
          <ul className="mini-list paper-list">
            {list.map((p) => {
              const top = p.articles.find((a) => a.size === 'top') ?? p.articles[0];
              return (
                <li key={p.id}>
                  <button
                    onClick={() => {
                      setListOpen(false);
                      go(`shinbun/${p.id}`);
                    }}
                  >
                    <span className="paper-mini">{p.special ? '✨' : '📰'}</span>
                    <span>
                      <small className="muted">{paperDate(p.day)}・{paperNo(p)}</small>
                      <br />
                      {top?.headline}
                    </span>
                    {p.favorite && <b className="days">★</b>}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">まだ ないよ</p>
        )}
      </Sheet>

      <Sheet open={nameOpen} onClose={() => setNameOpen(false)} title="新聞の 名前">
        <TextField label="名前" value={name} onChange={setName} placeholder="れい：もこもこ タイムズ" />
        <p className="muted small">つぎに 作る 新聞から この 名前に なるよ。</p>
        <div className="btnrow">
          <button className="btn" onClick={() => setNameOpen(false)}>やめる</button>
          <button
            className="btn primary"
            disabled={!name.trim()}
            onClick={async () => {
              await patchSettings({ paperName: name.trim().slice(0, 24) });
              setNameOpen(false);
              toast('新聞の 名前を かえたよ');
            }}
          >
            きめる
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function PaperView({ paper, arrive }: { paper: Newspaper; arrive: boolean }) {
  const top = paper.articles.find((a) => a.size === 'top');
  const mids = paper.articles.filter((a) => a.size === 'mid');
  const smalls = paper.articles.filter((a) => a.size === 'small');
  return (
    <article className={`paper printable ${arrive ? 'arrive' : ''}`} data-testid="paper">
      <header className="paper-head">
        <h2 className="paper-name">{paper.name}</h2>
        <div className="paper-meta">
          <span>{paperDate(paper.day)}</span>
          <span data-testid="paper-no">{paperNo(paper)}</span>
        </div>
        <p className="paper-legend">
          <span className="ktag real">ほんとうの ニュース</span> は 村の きろくから、<span className="ktag fiction">おはなし ニュース</span> は つくりばなしだよ
        </p>
      </header>
      {top && <ArticleView a={top} big />}
      {mids.length > 0 && (
        <div className="paper-cols">
          {mids.map((a) => (
            <ArticleView key={a.id} a={a} />
          ))}
        </div>
      )}
      {smalls.length > 0 && (
        <section className="paper-smalls">
          <h3>小さな ニュース</h3>
          <ul>
            {smalls.map((a) => (
              <li key={a.id} className={a.kind} data-testid={`article-${a.kind}`}>
                <span className={`ktag ${a.kind}`}>{a.kind === 'real' ? 'ほんとう' : 'おはなし'}</span> {a.icon} {a.headline}
                {a.body && <small> — {a.body}</small>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

function ArticleView({ a, big = false }: { a: Article; big?: boolean }) {
  const url = usePhotoUrl(a.photoId, !big);
  return (
    <section className={`article ${a.kind} ${big ? 'top' : ''}`} data-testid={`article-${a.kind}`}>
      <span className={`ktag ${a.kind}`}>{kindLabel(a)}</span>
      <h3 className="headline">
        {a.icon} {a.headline}
      </h3>
      {a.photoId && <MediaImage url={url} alt="" className="article-photo" />}
      {a.body && <p>{a.body}</p>}
      {a.plushIds.length > 0 && (
        <button className="article-who" onClick={() => go(`zukan/${a.plushIds[0]}`)} aria-label="この子の プロフィール">
          <Faces ids={a.plushIds} max={4} size={28} />
        </button>
      )}
    </section>
  );
}
