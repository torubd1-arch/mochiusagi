// ぬいぐるみの 身分証（5 しゅるいの デザイン。画像で 保存・いんさつ）
import { useEffect, useState } from 'react';
import { useVillage, friendlyError } from '../store';
import { Empty, TopBar } from '../parts/common';
import { CARD_STYLES, canvasToBlob, renderIdCard, type CardStyle } from '../cards';
import { saveFile } from '../mapImage';

export function IdCardScreen({ id }: { id: string }) {
  const { byId, relations, settings, getMedia, toast } = useVillage();
  const p = byId.get(id);
  const [style, setStyle] = useState<CardStyle>(() => (localStorage.getItem('nui.cardStyle') as CardStyle) || 'resident');
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const friends = relations.filter((r) => r.from === id || r.to === id).length;

  useEffect(() => {
    if (!p) return;
    let alive = true;
    let made: string | null = null;
    let photo: string | null = null;
    (async () => {
      const m = p.mainPhotoId ? await getMedia(p.mainPhotoId) : undefined;
      photo = m ? URL.createObjectURL(m.blob) : null;
      const canvas = await renderIdCard(style, { plush: p, photoUrl: photo, villageName: settings.villageName, friends });
      const b = await canvasToBlob(canvas);
      canvas.width = canvas.height = 0;
      if (!alive) return;
      made = URL.createObjectURL(b);
      setBlob(b);
      setUrl(made);
    })().catch((e) => toast(friendlyError(e), 'error'));
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
      if (photo) URL.revokeObjectURL(photo);
    };
  }, [p, style, settings.villageName, friends, getMedia, toast]);

  if (!p) {
    return (
      <div className="screen">
        <TopBar title="みぶんしょう" parent="zukan" />
        <Empty>この子は 見つからなかったよ</Empty>
      </div>
    );
  }

  const pick = (s: CardStyle) => {
    setStyle(s);
    localStorage.setItem('nui.cardStyle', s);
  };

  return (
    <div className="screen idcard">
      <TopBar title="みぶんしょう" parent={`zukan/${id}`} />
      <div className="chips scroll center-chips" role="group" aria-label="デザイン">
        {CARD_STYLES.map((s) => (
          <button key={s.key} className={`chip ${style === s.key ? 'on' : ''}`} aria-pressed={style === s.key} onClick={() => pick(s.key)}>
            {s.name}
          </button>
        ))}
      </div>
      <div className={`card-preview ${style === 'trading' ? 'tall' : ''} printable`}>
        {url ? <img src={url} alt={`${p.name}の みぶんしょう`} data-testid="idcard-img" /> : <div className="card-wait">かいています…</div>}
      </div>
      <div className="btnrow no-print">
        <button className="btn" onClick={() => window.print()} disabled={!url}>いんさつ</button>
        <button
          className="btn primary"
          disabled={!blob}
          data-testid="idcard-save"
          onClick={async () => {
            const r = await saveFile(blob!, `${p.name}-みぶんしょう.png`);
            if (r === 'downloaded') toast('がぞうを ほぞん したよ');
          }}
        >
          がぞうで ほぞん
        </button>
      </div>
      <p className="hint no-print">プロフィールを なおすと、みぶんしょうも 新しく なるよ。いんさつして ほんものの ぬいぐるみ あそびにも つかってね。</p>
    </div>
  );
}
