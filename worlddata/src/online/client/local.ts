// ローカル疑似サーバー（online-dev/emulator.ts）につなぐ通信層。自動テスト・開発用
import type { ClientRequest, OnlineView, ServerResponse } from '../protocol';
import { NetworkError, type OnlineBackend, type RoomConnection, type RoomHandlers } from './backend';
import { t } from '../../i18n/lang';

const KEY = 'world-data-battle:online-local-auth';

export class LocalBackend implements OnlineBackend {
  readonly kind = 'local' as const;
  private auth: { userId: string; token: string } | null = null;

  constructor(private base: string) {
    try {
      const s = localStorage.getItem(KEY);
      if (s) this.auth = JSON.parse(s);
    } catch { /* なし */ }
  }

  private async req(path: string, init?: RequestInit): Promise<Response> {
    try {
      return await fetch(`${this.base}${path}`, init);
    } catch (e) {
      throw new NetworkError(e instanceof Error ? e.message : String(e));
    }
  }

  async ensureUser(): Promise<string> {
    if (this.auth) return this.auth.userId;
    const r = await this.req('/auth/v1/anon', { method: 'POST' });
    if (!r.ok) throw new NetworkError(t(`匿名ログインに失敗しました (${r.status})`, `Anonymous sign-in failed (${r.status})`));
    this.auth = (await r.json()) as { userId: string; token: string };
    localStorage.setItem(KEY, JSON.stringify(this.auth));
    return this.auth.userId;
  }

  private headers() {
    return { 'content-type': 'application/json', authorization: `Bearer ${this.auth?.token ?? ''}` };
  }

  async call(body: ClientRequest): Promise<ServerResponse> {
    await this.ensureUser();
    const r = await this.req('/functions/v1/wdb-online', { method: 'POST', headers: this.headers(), body: JSON.stringify(body) });
    if (r.status >= 500) throw new NetworkError(`HTTP ${r.status}`);
    return (await r.json()) as ServerResponse;
  }

  async fetchView(roomId: string): Promise<OnlineView | null> {
    await this.ensureUser();
    const r = await this.req(`/rest/v1/wdb_views?room_id=${encodeURIComponent(roomId)}`, { headers: this.headers() });
    if (!r.ok) throw new NetworkError(`HTTP ${r.status}`);
    const rows = (await r.json()) as { view: OnlineView }[];
    return rows[0]?.view ?? null;
  }

  connect(roomId: string, seat: number, h: RoomHandlers): RoomConnection {
    let es: EventSource | null = null;
    let closed = false;
    let timer = 0;
    const open = () => {
      if (closed) return;
      es?.close();
      h.onStatus('connecting');
      const q = new URLSearchParams({ room: roomId, seat: String(seat), token: this.auth?.token ?? '' });
      const e = new EventSource(`${this.base}/realtime/v1/events?${q}`);
      es = e;
      e.onopen = () => { h.onStatus('connected'); h.onChange(-1); };
      e.addEventListener('changed', (ev) => h.onChange(Number(JSON.parse((ev as MessageEvent).data).rev)));
      e.addEventListener('presence', (ev) => h.onPresence(JSON.parse((ev as MessageEvent).data).seats));
      e.onerror = () => {
        h.onStatus('reconnecting');
        if (e.readyState === EventSource.CLOSED) {
          window.clearTimeout(timer);
          timer = window.setTimeout(open, 1500);
        }
      };
    };
    void this.ensureUser().then(open, () => h.onStatus('reconnecting'));
    return {
      close: () => { closed = true; window.clearTimeout(timer); es?.close(); },
      poke: () => {
        if (closed) return;
        if (!es || es.readyState === EventSource.CLOSED) open();
        else h.onChange(-1);
      },
    };
  }
}
