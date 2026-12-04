// Supabase を使う通信層（本番）
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { ClientRequest, OnlineView, ServerResponse } from '../protocol';
import { NetworkError, type OnlineBackend, type RoomConnection, type RoomHandlers } from './backend';
import { t } from '../../i18n/lang';

export class SupabaseBackend implements OnlineBackend {
  readonly kind = 'supabase' as const;
  private sb: SupabaseClient;
  private userPromise: Promise<string> | null = null;

  constructor(url: string, key: string, private fn: string) {
    this.sb = createClient(url, key, {
      // セッションは端末に保存し、再読み込み後も同じ匿名ユーザーで復帰する
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'world-data-battle:online-auth' },
    });
  }

  ensureUser(): Promise<string> {
    if (!this.userPromise) {
      this.userPromise = (async () => {
        const { data } = await this.sb.auth.getSession();
        if (data.session?.user) return data.session.user.id;
        const r = await this.sb.auth.signInAnonymously();
        if (r.error || !r.data.user) throw new NetworkError(r.error?.message ?? t('匿名ログインに失敗しました', 'Anonymous sign-in failed'));
        return r.data.user.id;
      })();
      this.userPromise.catch(() => { this.userPromise = null; });
    }
    return this.userPromise;
  }

  async call(req: ClientRequest): Promise<ServerResponse> {
    await this.ensureUser();
    const { data, error } = await this.sb.functions.invoke(this.fn, { body: req });
    if (!error) return data as ServerResponse;
    // HTTP エラーでも本文に { ok:false, error } が入っていればそれを返す
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      try {
        const body = (await ctx.json()) as ServerResponse;
        if (body && typeof body === 'object' && 'ok' in body) return body;
      } catch { /* 本文なし */ }
      if (ctx.status === 401) return { ok: false, error: 'UNAUTHORIZED', message: t('接続の確認ができませんでした。', 'Could not verify the connection.') };
    }
    throw new NetworkError(error.message);
  }

  async fetchView(roomId: string): Promise<OnlineView | null> {
    await this.ensureUser();
    const { data, error } = await this.sb.from('wdb_views').select('view').eq('room_id', roomId).maybeSingle();
    if (error) throw new NetworkError(error.message);
    const v = data?.view as OnlineView | string | undefined;
    // 念のため、文字列で保存されていた場合も読めるようにする
    return (typeof v === 'string' ? (JSON.parse(v) as OnlineView) : v) ?? null;
  }

  connect(roomId: string, seat: number, h: RoomHandlers): RoomConnection {
    let ch: RealtimeChannel | null = null;
    let closed = false;
    const open = async () => {
      if (closed) return;
      h.onStatus('connecting');
      await this.ensureUser();
      await this.sb.realtime.setAuth();
      if (closed) return;
      // 非公開チャンネル：参加者だけが購読できる（realtime.messages の RLS）
      const c = this.sb.channel(`wdb:${roomId}`, { config: { private: true, presence: { key: String(seat) } } });
      ch = c;
      c.on('broadcast', { event: 'changed' }, (m) => h.onChange(Number((m.payload as { rev?: number } | undefined)?.rev ?? -1)))
        .on('presence', { event: 'sync' }, () => {
          h.onPresence(Object.keys(c.presenceState()).map(Number).filter((n) => n === 0 || n === 1));
        })
        .subscribe(async (status) => {
          if (closed) return;
          if (status === 'SUBSCRIBED') {
            h.onStatus('connected');
            h.onChange(-1);
            await c.track({ seat, at: Date.now() });
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            h.onStatus('reconnecting');
          }
        });
    };
    void open().catch(() => h.onStatus('reconnecting'));
    return {
      close: () => {
        closed = true;
        if (ch) void this.sb.removeChannel(ch);
      },
      poke: () => {
        if (closed) return;
        // 切れていればチャンネルを作り直す
        if (!ch || ch.state === 'closed' || ch.state === 'errored') {
          if (ch) void this.sb.removeChannel(ch);
          ch = null;
          void open().catch(() => h.onStatus('reconnecting'));
        } else {
          h.onChange(-1);
        }
      },
    };
  }
}
