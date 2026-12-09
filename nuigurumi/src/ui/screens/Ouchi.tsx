// みんなのおうち：えほんの ような へやに ぬいぐるみと かぐを ならべる（ゆびで うごかす）
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useVillage, friendlyError } from '../store';
import { go } from '../router';
import { Confirm, Empty, PlushPhoto, Sheet, TextField, TopBar } from '../parts/common';
import { PlushMultiPicker } from '../parts/pickers';
import { ROOM_THEMES, THINGS, clamp01, defaultRooms, placeItem, sortRooms, themeOf, thingOf } from '../../logic/ouchi';
import { newId, type Room, type RoomItem } from '../../data/types';

function roomBg(theme: string) {
  const t = themeOf(theme);
  return { background: `linear-gradient(transparent 64%, ${t.floor} 64%), ${t.pattern}, ${t.wall}` };
}

export function OuchiScreen() {
  const { rooms, plushies, settings, saveRecord, patchSettings, toast } = useVillage();
  const made = useRef(false);
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [theme, setTheme] = useState('living');
  // はじめて きたときに 6つの へやを 用意する
  useEffect(() => {
    if (rooms.length || made.current || settings.roomsMade) return;
    made.current = true;
    (async () => {
      try {
        for (const r of defaultRooms()) await saveRecord('rooms', r);
        await patchSettings({ roomsMade: true });
      } catch (e) {
        toast(friendlyError(e), 'error');
      }
    })();
  }, [rooms.length, settings.roomsMade, saveRecord, patchSettings, toast]);
  const list = sortRooms(rooms);
  return (
    <div className="screen ouchi">
      <TopBar
        title="みんなのおうち"
        parent=""
        right={
          <button className="iconbtn plus" onClick={() => setAddOpen(true)} aria-label="へやを ふやす" data-testid="room-add">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        }
      />
      {!plushies.length && <p className="hint">ぬいぐるみを むかえると、へやに ならべられるよ</p>}
      {list.length ? (
        <div className="room-grid">
          {list.map((r) => {
            const who = r.items.filter((it) => it.kind === 'plush');
            return (
              <button key={r.id} className="room-card" onClick={() => go(`ouchi/${r.id}`)} data-testid="room-card">
                <span className="room-mini" style={roomBg(r.theme)}>
                  {r.items.slice(0, 8).map((it) =>
                    it.kind === 'thing' ? (
                      <span key={it.id} className="mini-thing" style={{ left: `${it.x * 100}%`, top: `${it.y * 100}%` }}>
                        {thingOf(it.ref)?.icon}
                      </span>
                    ) : (
                      <span key={it.id} className="mini-plush" style={{ left: `${it.x * 100}%`, top: `${it.y * 100}%` }}>
                        <MiniFace id={it.ref} />
                      </span>
                    ),
                  )}
                </span>
                <strong>{r.name}</strong>
                <small className="muted">{who.length ? `${who.length}にん いるよ` : 'だれも いないよ'}</small>
              </button>
            );
          })}
        </div>
      ) : (
        <Empty>{settings.roomsMade ? '右上の ＋ から へやを 作ってね' : 'へやを じゅんび しているよ…'}</Empty>
      )}
      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="へやを ふやす">
        <TextField label="へやの 名前" value={name} onChange={setName} placeholder="れい：おふろば・うちゅう ステーション" />
        <ThemePicker value={theme} onChange={setTheme} />
        <div className="btnrow">
          <button className="btn" onClick={() => setAddOpen(false)}>やめる</button>
          <button
            className="btn primary"
            disabled={!name.trim()}
            data-testid="room-add-ok"
            onClick={async () => {
              const now = new Date().toISOString();
              const r: Room = { id: newId(), name: name.trim(), theme, order: list.length, items: [], createdAt: now, updatedAt: now };
              try {
                await saveRecord('rooms', r);
                setAddOpen(false);
                setName('');
                go(`ouchi/${r.id}`);
              } catch (e) {
                toast(friendlyError(e), 'error');
              }
            }}
          >
            作る
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function MiniFace({ id }: { id: string }) {
  const { byId } = useVillage();
  return <PlushPhoto plush={byId.get(id)} round size={22} />;
}

function ThemePicker({ value, onChange }: { value: string; onChange: (k: string) => void }) {
  return (
    <div className="theme-pick" role="group" aria-label="かべと ゆか">
      {ROOM_THEMES.map((t) => (
        <button key={t.key} className={value === t.key ? 'on' : ''} aria-pressed={value === t.key} onClick={() => onChange(t.key)}>
          <span className="theme-swatch" style={roomBg(t.key)} />
          <small>{t.name}</small>
        </button>
      ))}
    </div>
  );
}

export function RoomScreen({ id }: { id: string }) {
  const { rooms, byId, saveRecord, deleteRecord, toast } = useVillage();
  const saved = rooms.find((r) => r.id === id);
  const [room, setRoom] = useState<Room | null>(saved ?? null);
  const [sel, setSel] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'' | 'plush' | 'thing' | 'theme' | 'name'>('');
  const [del, setDel] = useState(false);
  const [name, setName] = useState(saved?.name ?? '');
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const latest = useRef<Room | null>(room);
  latest.current = room;
  // ほかで かわったら（けした子が はずれた など）あわせる
  useEffect(() => {
    if (saved && !drag.current) setRoom(saved);
  }, [saved]);

  const plushInRoom = useMemo(() => new Set(room?.items.filter((it) => it.kind === 'plush').map((it) => it.ref)), [room]);

  if (!room) {
    return (
      <div className="screen">
        <TopBar title="へや" parent="ouchi" />
        <Empty>この へやは 見つからなかったよ</Empty>
      </div>
    );
  }

  const persist = async (r: Room) => {
    setRoom(r);
    try {
      await saveRecord('rooms', { ...r, updatedAt: new Date().toISOString() });
    } catch (e) {
      toast(friendlyError(e), 'error');
    }
  };
  const update = (itemId: string, f: (it: RoomItem) => RoomItem | null) =>
    persist({ ...room, items: room.items.flatMap((it) => (it.id === itemId ? [f(it)].filter((x): x is RoomItem => !!x) : [it])) });

  const pos = (e: RPointerEvent) => {
    const b = stage.current!.getBoundingClientRect();
    return { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height };
  };
  const onDown = (e: RPointerEvent, it: RoomItem) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = pos(e);
    drag.current = { id: it.id, dx: it.x - p.x, dy: it.y - p.y, moved: false };
  };
  const onMove = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = pos(e);
    const x = clamp01(p.x + d.dx);
    const y = clamp01(p.y + d.dy);
    d.moved = true;
    setRoom((r) => (r ? { ...r, items: r.items.map((it) => (it.id === d.id ? { ...it, x, y } : it)) } : r));
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) setSel((s) => (s === d.id ? null : d.id));
    else if (latest.current) void persist(latest.current);
  };
  const selected = room.items.find((it) => it.id === sel);

  return (
    <div className="screen room">
      <TopBar title={room.name} parent="ouchi" />
      <div
        ref={stage}
        className="room-stage"
        style={roomBg(room.theme)}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClick={(e) => e.target === e.currentTarget && setSel(null)}
        data-testid="room-stage"
      >
        {room.items.map((it) => {
          const p = it.kind === 'plush' ? byId.get(it.ref) : undefined;
          const t = it.kind === 'thing' ? thingOf(it.ref) : undefined;
          if (it.kind === 'plush' && !p) return null;
          return (
            <button
              key={it.id}
              className={`room-item ${it.kind} ${sel === it.id ? 'sel' : ''}`}
              style={{ left: `${it.x * 100}%`, top: `${it.y * 100}%`, ['--s' as string]: it.scale, ['--flip' as string]: it.flip ? -1 : 1 }}
              onPointerDown={(e) => onDown(e, it)}
              aria-label={p ? p.name : t?.name}
              data-testid={it.kind === 'plush' ? 'room-plush' : 'room-thing'}
            >
              {p ? (
                <>
                  <PlushPhoto plush={p} round size={64} />
                  <span className="room-name">{p.name}</span>
                </>
              ) : (
                <span className="thing-icon">{t?.icon ?? '❓'}</span>
              )}
            </button>
          );
        })}
      </div>
      {selected ? (
        <div className="room-tools" data-testid="room-tools">
          <button className="btn small" onClick={() => update(selected.id, (it) => ({ ...it, scale: Math.max(0.5, +(it.scale - 0.2).toFixed(1)) }))}>小さく</button>
          <button className="btn small" onClick={() => update(selected.id, (it) => ({ ...it, scale: Math.min(2.4, +(it.scale + 0.2).toFixed(1)) }))}>大きく</button>
          <button className="btn small" onClick={() => update(selected.id, (it) => ({ ...it, flip: !it.flip }))}>はんてん</button>
          <button className="btn small" onClick={() => persist({ ...room, items: [...room.items.filter((x) => x.id !== selected.id), selected] })}>まえへ</button>
          <button
            className="btn small danger ghost"
            onClick={() => {
              setSel(null);
              void update(selected.id, () => null);
            }}
            data-testid="room-remove"
          >
            はずす
          </button>
        </div>
      ) : (
        <p className="hint center">ゆびで うごかしてね。タップすると 大きさを かえられるよ</p>
      )}
      <div className="btnrow wrap">
        <button className="btn primary" onClick={() => setSheet('plush')} data-testid="room-add-plush">＋ ぬいぐるみ</button>
        <button className="btn" onClick={() => setSheet('thing')} data-testid="room-add-thing">＋ かぐ・こもの</button>
        <button className="btn" onClick={() => setSheet('theme')}>🎨 かべ・ゆか</button>
        <button className="btn" onClick={() => setSheet('name')}>✏️ 名前</button>
      </div>
      <p className="center">
        <button className="btn link danger" onClick={() => setDel(true)}>この へやを けす</button>
      </p>

      <Sheet open={sheet === 'plush'} onClose={() => setSheet('')} title="へやに よぶ子" wide>
        <PlushMultiPicker
          label="えらんだ子が へやに 来るよ"
          value={[...plushInRoom]}
          onChange={(ids) => {
            const keep = room.items.filter((it) => it.kind !== 'plush' || ids.includes(it.ref));
            const add = ids.filter((pid) => !plushInRoom.has(pid)).map((pid, i) => placeItem('plush', pid, 0.2 + ((i * 0.17) % 0.6), 0.62 + (i % 2) * 0.12));
            void persist({ ...room, items: [...keep, ...add] });
          }}
        />
        <div className="btnrow">
          <button className="btn primary" onClick={() => setSheet('')} data-testid="room-plush-ok">きめた</button>
        </div>
      </Sheet>
      <Sheet open={sheet === 'thing'} onClose={() => setSheet('')} title="かぐ・こもの" wide>
        <div className="thing-pick">
          {THINGS.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                void persist({ ...room, items: [...room.items, placeItem('thing', t.key, 0.5, 0.5)] });
                setSheet('');
              }}
              data-testid="thing-opt"
            >
              <span>{t.icon}</span>
              <small>{t.name}</small>
            </button>
          ))}
        </div>
      </Sheet>
      <Sheet open={sheet === 'theme'} onClose={() => setSheet('')} title="かべと ゆか">
        <ThemePicker value={room.theme} onChange={(k) => void persist({ ...room, theme: k })} />
        <div className="btnrow">
          <button className="btn primary" onClick={() => setSheet('')}>きめた</button>
        </div>
      </Sheet>
      <Sheet open={sheet === 'name'} onClose={() => setSheet('')} title="へやの 名前">
        <TextField label="名前" value={name} onChange={setName} />
        <div className="btnrow">
          <button className="btn" onClick={() => setSheet('')}>やめる</button>
          <button
            className="btn primary"
            disabled={!name.trim()}
            onClick={() => {
              void persist({ ...room, name: name.trim() });
              setSheet('');
            }}
          >
            きめる
          </button>
        </div>
      </Sheet>
      <Confirm
        open={del}
        title={`「${room.name}」を けしますか？`}
        okText="けす"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false);
          try {
            await deleteRecord('rooms', room.id);
            go('ouchi');
          } catch (e) {
            toast(friendlyError(e), 'error');
          }
        }}
      >
        <p>へやと ならべた かぐが きえます。ぬいぐるみは ずかんに のこるよ。</p>
      </Confirm>
    </div>
  );
}
