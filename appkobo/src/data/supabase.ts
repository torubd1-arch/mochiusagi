// Supabase との接続（データの同期・画像・ログイン）。
// フロントエンドに置くのは 公開用の publishable key（または legacy anon key）だけ。秘密鍵（service_role / sb_secret_）は置かない。
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { PushRow, Remote, RemoteRow } from './remote';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

/** 画面から入れた 接続先（ビルドに 入っていないとき 用。公開してよい値だけ） */
const LS_KEY = 'appkobo.supa';
function savedConfig(): { url: string; key: string } | null {
  try {
    const o = JSON.parse(globalThis.localStorage?.getItem(LS_KEY) ?? 'null');
    return o && typeof o.url === 'string' && typeof o.key === 'string' ? o : null;
  } catch {
    return null;
  }
}

/** ビルド時に 接続先が 入っている（画面から 変えられない） */
export const supabaseBuiltIn = !!((env.VITE_SUPABASE_URL) && (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY));

export const SUPA = supabaseBuiltIn
  ? { url: env.VITE_SUPABASE_URL!, key: (env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY)! }
  : (savedConfig() ?? { url: '', key: '' });
/** 同期の設定がある（なければ「この端末だけ」で動く） */
export const supabaseConfigured = !!(SUPA.url && SUPA.key);

/** 秘密鍵らしいものを はじく（フロントエンドに 置いてはいけない） */
export function checkPublicKey(key: string): string | null {
  const k = key.trim();
  if (!k) return 'キーを入れてください。';
  if (/^sb_secret_/.test(k)) return 'これは秘密鍵（sb_secret_）です。publishable key（sb_publishable_…）を入れてください。';
  if (k.split('.').length === 3) {
    try {
      const p = JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (p.role === 'service_role') return 'これは service_role key（秘密鍵）です。anon / publishable key を入れてください。';
    } catch {
      /* JWT でなければ そのまま */
    }
  }
  return null;
}

/**
 * 入れられた Project URL を 「https://xxxx.supabase.co」の形に そろえる。
 * ・ダッシュボードの URL（supabase.com/dashboard/project/xxxx）は プロジェクトの URL に 直す
 * ・後ろに付いた /rest/v1/ などは 取る
 * ・明らかに ちがう URL（公開ページ・supabase.com の ほかのページ）は はじく
 * ・それ以外の ホスト（自前の サーバー・テスト用の localhost）は そのまま 受けつける
 */
export function normalizeProjectUrl(input: string): { url: string } | { error: string } {
  const NEED = 'Project URL（https://xxxx.supabase.co）を入れてください。';
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return { error: NEED };
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { error: NEED };
  const host = u.hostname.toLowerCase();
  if (host === 'supabase.com' || host.endsWith('.supabase.com')) {
    const m = /\/project\/([a-z0-9]{10,40})(?:\/|$)/i.exec(u.pathname);
    if (m) return { url: `https://${m[1].toLowerCase()}.supabase.co` };
    return { error: `これは Supabase の ページの URL です。${NEED}` };
  }
  if (host.endsWith('.github.io')) return { error: `これは 公開ページの URL です。${NEED}` };
  return { url: u.origin };
}

export function saveConfig(url: string, key: string): string | null {
  const n = normalizeProjectUrl(url);
  if ('error' in n) return n.error;
  const bad = checkPublicKey(key);
  if (bad) return bad;
  localStorage.setItem(LS_KEY, JSON.stringify({ url: n.url, key: key.trim() }));
  return null;
}
export function clearConfig() {
  localStorage.removeItem(LS_KEY);
}

const TABLE = 'kobo_records';
const BUCKET = 'kobo-images';

let client: SupabaseClient | null = null;
export function supa(): SupabaseClient {
  if (!client) client = createClient(SUPA.url, SUPA.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'appkobo.auth' } });
  return client;
}

export class SupabaseRemote implements Remote {
  constructor(private sb: SupabaseClient, private userId: string) {}

  async pull(sinceRev: number, limit: number): Promise<RemoteRow[]> {
    const { data, error } = await this.sb.from(TABLE).select('id,kind,data,deleted,updated_at,rev').gt('rev', sinceRev).order('rev', { ascending: true }).limit(limit);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({ ...r, rev: Number(r.rev) })) as RemoteRow[];
  }

  async push(rows: PushRow[]): Promise<void> {
    if (!rows.length) return;
    const { error } = await this.sb.from(TABLE).upsert(rows, { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }

  async uploadImage(id: string, blob: Blob, mime: string): Promise<void> {
    const body = await blob.arrayBuffer();
    const { error } = await this.sb.storage.from(BUCKET).upload(`${this.userId}/${id}`, body, { contentType: mime, upsert: true });
    if (error) throw new Error(error.message);
  }

  async downloadImage(id: string): Promise<Blob | null> {
    const { data, error } = await this.sb.storage.from(BUCKET).download(`${this.userId}/${id}`);
    if (error) return null;
    return data;
  }
}

// ---- ログイン ----

export async function currentSession(): Promise<Session | null> {
  const { data } = await supa().auth.getSession();
  return data.session;
}

export async function signIn(email: string, password: string): Promise<Session> {
  const { data, error } = await supa().auth.signInWithPassword({ email: email.trim(), password });
  if (error || !data.session) throw new Error(authMessage(error?.message));
  return data.session;
}

/** 最初の1回だけ使う（自分のアカウントを作る）。そのあとは Supabase の設定（新規登録の停止、または README のフック）で 他人の登録を止める */
export async function signUp(email: string, password: string): Promise<Session | null> {
  // 確認メールの リンクから この アプリに 戻る（Supabase の Redirect URLs に 入っていないと Site URL に 戻る）
  const emailRedirectTo = typeof location === 'undefined' ? undefined : location.href.split('#')[0];
  const { data, error } = await supa().auth.signUp({ email: email.trim(), password, options: { emailRedirectTo } });
  if (error) throw new Error(authMessage(error.message, 'signup'));
  return data.session;
}

export async function signOut(): Promise<void> {
  await supa().auth.signOut();
}

export function onAuthChange(fn: (s: Session | null) => void): () => void {
  const { data } = supa().auth.onAuthStateChange((_e, s) => fn(s));
  return () => data.subscription.unsubscribe();
}

export function authMessage(m?: string, action: 'signin' | 'signup' = 'signin'): string {
  const fail = action === 'signup' ? '登録できませんでした' : 'ログインできませんでした';
  if (!m) return `${fail}。`;
  // README の フック（Before User Created）が 本人以外の アドレスを はじいたとき
  if (/このアドレスでは登録できません/.test(m)) return 'このアドレスでは アカウントを作れません（本人専用）。登録した アドレスで ログインしてください。';
  if (/Invalid login credentials/i.test(m)) return 'メールアドレスかパスワードが違います。';
  if (/Email not confirmed/i.test(m)) return 'メールアドレスの確認が終わっていません。届いたメールのリンクを開いてください。';
  if (/Signups not allowed|signup.*disabled/i.test(m)) return '新規登録は止めてあります（本人専用）。登録済みのアカウントでログインしてください。';
  if (/Password should be/i.test(m)) return 'パスワードは6文字以上にしてください。';
  if (/rate limit/i.test(m)) return `${fail}。メールの 送信回数の 上限に なりました。しばらく（1時間ほど）待ってから ためしてください。`;
  if (/Failed to fetch|network/i.test(m)) return 'ネットワークにつながりません。';
  return `${fail}（${m}）`;
}
