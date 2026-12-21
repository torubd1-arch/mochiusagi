// 接続先（Project URL・鍵）の検査と、ログイン・登録のエラー文
import { describe, expect, it } from 'vitest';
import { authMessage, checkPublicKey, normalizeProjectUrl } from '../../src/data/supabase';

describe('Project URL を そろえる', () => {
  it('正しい形は そのまま（後ろの / は 取る）', () => {
    expect(normalizeProjectUrl('https://abcdefghijklmnop.supabase.co')).toEqual({ url: 'https://abcdefghijklmnop.supabase.co' });
    expect(normalizeProjectUrl('  https://abcdefghijklmnop.supabase.co/  ')).toEqual({ url: 'https://abcdefghijklmnop.supabase.co' });
  });

  it('後ろに付いた /rest/v1/ などは 取る', () => {
    expect(normalizeProjectUrl('https://abcdefghijklmnop.supabase.co/rest/v1/')).toEqual({ url: 'https://abcdefghijklmnop.supabase.co' });
  });

  it('ダッシュボードの URL は プロジェクトの URL に 直す', () => {
    expect(normalizeProjectUrl('https://supabase.com/dashboard/project/abcdefghijklmnop')).toEqual({ url: 'https://abcdefghijklmnop.supabase.co' });
    expect(normalizeProjectUrl('https://supabase.com/dashboard/project/AbcdefghijklmnoP/settings/api-keys')).toEqual({ url: 'https://abcdefghijklmnop.supabase.co' });
  });

  it('明らかに ちがう URL は はじく', () => {
    expect(normalizeProjectUrl('https://supabase.com/dashboard/projects')).toHaveProperty('error');
    expect(normalizeProjectUrl('https://torubd1-arch.github.io/mochiusagi/appkobo/app/')).toHaveProperty('error');
    expect(normalizeProjectUrl('abcdefghijklmnop.supabase.co')).toHaveProperty('error');
    expect(normalizeProjectUrl('')).toHaveProperty('error');
    expect(normalizeProjectUrl('ftp://example.com')).toHaveProperty('error');
  });

  it('自前の サーバーや テスト用の localhost は 受けつける', () => {
    expect(normalizeProjectUrl('http://127.0.0.1:54321')).toEqual({ url: 'http://127.0.0.1:54321' });
    expect(normalizeProjectUrl('https://supa.example.com/')).toEqual({ url: 'https://supa.example.com' });
  });
});

describe('鍵の検査', () => {
  it('publishable key は 通し、秘密鍵は はじく', () => {
    expect(checkPublicKey('sb_publishable_abc')).toBeNull();
    expect(checkPublicKey('sb_secret_abc')).toMatch(/秘密鍵/);
  });
});

describe('ログイン・登録の エラー文', () => {
  it('フックが はじいたときは 本人専用と わかる文に する', () => {
    expect(authMessage('このアドレスでは登録できません', 'signup')).toMatch(/アカウントを作れません（本人専用）/);
  });

  it('知らない エラーは 登録か ログインかで 書きわける', () => {
    expect(authMessage('something odd', 'signup')).toBe('登録できませんでした（something odd）');
    expect(authMessage('something odd')).toBe('ログインできませんでした（something odd）');
  });

  it('メール送信の 回数制限', () => {
    expect(authMessage('email rate limit exceeded', 'signup')).toMatch(/送信回数の 上限/);
  });

  it('いままでの 文は そのまま', () => {
    expect(authMessage('Invalid login credentials')).toBe('メールアドレスかパスワードが違います。');
    expect(authMessage('Signups not allowed for this instance', 'signup')).toMatch(/新規登録は止めてあります/);
  });
});
