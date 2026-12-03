// オンライン対戦の接続先。ビルド時の環境変数で決まる（.env.example を参照）。
// フロントエンドに置くのは公開用の publishable key（または legacy anon key）だけ。秘密鍵は置かない。
import type { OnlineBackend } from './backend';

const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

export const ONLINE_CONFIG = {
  localUrl: env.VITE_ONLINE_LOCAL_URL || '',
  supabaseUrl: env.VITE_SUPABASE_URL || '',
  supabaseKey: env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '',
  functionName: env.VITE_ONLINE_FUNCTION || 'wdb-online',
};

export const onlineConfigured = !!(ONLINE_CONFIG.localUrl || (ONLINE_CONFIG.supabaseUrl && ONLINE_CONFIG.supabaseKey));

let backend: Promise<OnlineBackend> | null = null;

/** 通信層を読み込む（Supabase のライブラリはオンライン対戦を開いたときだけ読み込む） */
export function getBackend(): Promise<OnlineBackend> {
  if (!backend) {
    backend = ONLINE_CONFIG.localUrl
      ? import('./local').then((m) => new m.LocalBackend(ONLINE_CONFIG.localUrl))
      : import('./supabase').then((m) => new m.SupabaseBackend(ONLINE_CONFIG.supabaseUrl, ONLINE_CONFIG.supabaseKey, ONLINE_CONFIG.functionName));
    backend.catch(() => { backend = null; });
  }
  return backend;
}
