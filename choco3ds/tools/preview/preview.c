// ================================================================
//  PC 用 画面プレビュー（チョコキャッチ 3DS版）
//  main.c の描画処理をそのまま PC で動かし、各場面の上下画面を
//  PPM（図形）＋テキスト一覧に書き出す。compose.py で PNG に合成する。
//  ※実機の見た目を完全に再現するものではない（文字はPCのフォントで代用）
//
//  ビルドと実行（WSL の Ubuntu で）:
//    cd tools/preview && make && ./preview && python3 compose.py out
// ================================================================
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdarg.h>

#define main choco_main
#include "../../source/main.c"
#undef main

// ---------------- 代替実装 ----------------
u32  hidKeysDown(void) { return 0; }
u32  hidKeysHeld(void) { return 0; }
void hidScanInput(void) {}
void hidCircleRead(circlePosition *p) { p->dx = p->dy = 0; }
void hidTouchRead(touchPosition *p) { p->px = p->py = 0; }
u64  osGetTime(void) { return 0; }
bool aptMainLoop(void) { return false; }
void gfxInitDefault(void) {}
void gfxExit(void) {}

bool   audio_init(void) { return false; }
void   audio_exit(void) {}
void   audio_update(void) {}
double audio_now(void) { return 0; }
void   audio_voice(int bus, int wave, double t0, double dur, float f0, float f1, float vol, double env_t) {
  (void)bus; (void)wave; (void)t0; (void)dur; (void)f0; (void)f1; (void)vol; (void)env_t;
}
void   audio_set_bgm_volume(float t) { (void)t; }

// ---------------- ソフトウェアラスタライザ ----------------
static float fb[240][400][3];
static int   fb_w = 400;
static FILE *text_out = NULL;
static int   tri_count = 0, glyph_count = 0;

static void col_unpack(u32 c, float *r, float *g, float *b, float *a) {
  *r = (c & 0xFF) / 255.0f; *g = ((c >> 8) & 0xFF) / 255.0f;
  *b = ((c >> 16) & 0xFF) / 255.0f; *a = ((c >> 24) & 0xFF) / 255.0f;
}

void C2D_DrawTriangle(float x0, float y0, u32 c0, float x1, float y1, u32 c1, float x2, float y2, u32 c2, float depth) {
  (void)depth;
  tri_count++;
  float area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  if (fabsf(area) < 1e-6f) return;
  int minx = (int)floorf(fminf(x0, fminf(x1, x2))), maxx = (int)ceilf(fmaxf(x0, fmaxf(x1, x2)));
  int miny = (int)floorf(fminf(y0, fminf(y1, y2))), maxy = (int)ceilf(fmaxf(y0, fmaxf(y1, y2)));
  if (minx < 0) minx = 0;
  if (miny < 0) miny = 0;
  if (maxx > fb_w - 1) maxx = fb_w - 1;
  if (maxy > 239) maxy = 239;
  float r0, g0, b0, a0, r1, g1, b1, a1, r2, g2, b2, a2;
  col_unpack(c0, &r0, &g0, &b0, &a0); col_unpack(c1, &r1, &g1, &b1, &a1); col_unpack(c2, &r2, &g2, &b2, &a2);
  for (int y = miny; y <= maxy; y++)
    for (int x = minx; x <= maxx; x++) {
      float px = x + 0.5f, py = y + 0.5f;
      float w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) / area;
      float w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) / area;
      float w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      if ((w0 == 0 && !(area > 0 ? (y2 > y1 || (y2 == y1 && x2 < x1)) : (y1 > y2 || (y1 == y2 && x1 < x2)))) ||
          (w1 == 0 && !(area > 0 ? (y0 > y2 || (y0 == y2 && x0 < x2)) : (y2 > y0 || (y2 == y0 && x2 < x0)))) ||
          (w2 == 0 && !(area > 0 ? (y1 > y0 || (y1 == y0 && x1 < x0)) : (y0 > y1 || (y0 == y1 && x0 < x1)))))
        continue;
      float a = w0 * a0 + w1 * a1 + w2 * a2;
      float r = w0 * r0 + w1 * r1 + w2 * r2, g = w0 * g0 + w1 * g1 + w2 * g2, b = w0 * b0 + w1 * b1 + w2 * b2;
      float *d = fb[y][x];
      d[0] = d[0] * (1 - a) + r * a; d[1] = d[1] * (1 - a) + g * a; d[2] = d[2] * (1 - a) + b * a;
    }
}

struct PvTextBuf { int dummy; };
static struct PvTextBuf the_buf;
C2D_TextBuf C2D_TextBufNew(size_t n) { (void)n; return &the_buf; }
void C2D_TextBufDelete(C2D_TextBuf b) { (void)b; }
void C2D_TextBufClear(C2D_TextBuf b) { (void)b; }
const char *C2D_TextParse(C2D_Text *t, C2D_TextBuf b, const char *s) { (void)b; t->str = s; return s + strlen(s); }
void C2D_TextOptimize(const C2D_Text *t) { (void)t; }

// 3DS 内蔵フォントの字幅をおおまかに近似（全角≒25, 半角≒13）
static float text_w(const char *s) {
  float w = 0;
  const unsigned char *p = (const unsigned char *)s;
  while (*p) {
    if (*p < 0x80) { w += (*p == ' ') ? 7.0f : 13.0f; p++; glyph_count++; }
    else {
      int n = (*p >= 0xF0) ? 4 : (*p >= 0xE0) ? 3 : 2;
      w += 25.0f; p += n; glyph_count++;
    }
  }
  return w;
}
void C2D_TextGetDimensions(const C2D_Text *t, float sx, float sy, float *w, float *h) {
  int sv = glyph_count;
  *w = text_w(t->str) * sx;
  glyph_count = sv;
  *h = 30.0f * sy;
}
void C2D_DrawText(const C2D_Text *t, u32 flags, float x, float y, float z, float sx, float sy, ...) {
  (void)flags; (void)z;
  va_list ap; va_start(ap, sy); u32 c = va_arg(ap, u32); va_end(ap);
  float w = text_w(t->str) * sx;
  if (text_out) fprintf(text_out, "%.2f\t%.2f\t%.4f\t%.2f\t%08X\t%s\n", x, y, sx, w, c, t->str);
}
bool C3D_Init(size_t n) { (void)n; return true; }
bool C2D_Init(size_t n) { (void)n; return true; }
void C2D_Prepare(void) {}
C3D_RenderTarget *C2D_CreateScreenTarget(gfxScreen_t s, gfx3dSide_t side) { (void)s; (void)side; return NULL; }
void C2D_TargetClear(C3D_RenderTarget *t, u32 c) { (void)t; (void)c; }
void C2D_SceneBegin(C3D_RenderTarget *t) { (void)t; }
bool C3D_FrameBegin(u8 f) { (void)f; return true; }
void C3D_FrameEnd(u8 f) { (void)f; }
void C2D_Fini(void) {}
void C3D_Fini(void) {}

// ---------------- 出力 ----------------
static void begin_screen(int w) {
  fb_w = w;
  for (int y = 0; y < 240; y++) for (int x = 0; x < 400; x++) fb[y][x][0] = fb[y][x][1] = fb[y][x][2] = 0;
}
static void write_ppm(const char *path) {
  FILE *f = fopen(path, "wb");
  fprintf(f, "P6\n%d 240\n255\n", fb_w);
  for (int y = 0; y < 240; y++)
    for (int x = 0; x < fb_w; x++)
      for (int k = 0; k < 3; k++) {
        float v = fb[y][x][k];
        fputc((int)(v < 0 ? 0 : v > 1 ? 255 : v * 255 + 0.5f), f);
      }
  fclose(f);
}

static void render(const char *name) {
  char path[256];
  dr_frame_begin();
  begin_screen(400);
  snprintf(path, sizeof(path), "out/%s_top.txt", name);
  text_out = fopen(path, "w");
  tri_count = glyph_count = 0;
  draw_top();
  fclose(text_out);
  int tt = tri_count, tg = glyph_count;
  snprintf(path, sizeof(path), "out/%s_top.ppm", name);
  write_ppm(path);
  begin_screen(320);
  snprintf(path, sizeof(path), "out/%s_bot.txt", name);
  text_out = fopen(path, "w");
  tri_count = glyph_count = 0;
  draw_bottom();
  fclose(text_out);
  snprintf(path, sizeof(path), "out/%s_bot.ppm", name);
  write_ppm(path);
  text_out = NULL;
  printf("%-16s top: %5d tris %4d glyphs | bottom: %5d tris %4d glyphs\n", name, tt, tg, tri_count, glyph_count);
}

static void step(float sec) {
  int n = (int)(sec * 60);
  for (int i = 0; i < n; i++) { anim_time += 1.0f / 60; update(1.0f / 60, 0); }
}

static void add_item(int cat, int base, int color, bool rare, float x, float y) {
  Item *it = &items[n_items++];
  it->cat = cat; it->base = base; it->color = color; it->rare = rare;
  it->x = x; it->y = y; it->speed = 0;
}

int main(void) {
  dr_init();
  save_load();
  select_lucky();
  rng_state = 12345;
  init_decos();
  player.x = CANVAS_W / 2; player.y = GROUND_Y;
  player.hat_base = player.held_base = -1;
  player.blink_visible = true; player.leg_swing_dir = 1;

  // ベスト5の見本（男の子・女の子・引き継いだ記録が混ざった状態）
  save.rank_count = 0;
  save_record_score(58, CHAR_GIRL);
  save_record_score(47, CHAR_BOY);
  save_record_score(41, CHAR_GIRL);
  save.rank[save.rank_count].score = 30; save.rank[save.rank_count].character = RANK_CHAR_UNKNOWN; save.rank_count++;
  save.high_score = 58;

  anim_time = 1.0f;
  render("01_title");

  game_state = ST_TITLE; open_ranking();
  render("02_ranking_title");
  close_ranking();

  // プレイ中（地面の草花の前にプレイヤー）
  reset_game();
  n_items = 0;
  add_item(CAT_BROWN, 0, 0, false, 200, 150);
  add_item(CAT_PURPLE, 0, 0, false, 520, 260);
  add_item(CAT_DUMBBELL, 0, 0, false, 660, 120);
  add_item(CAT_HAT, HAT_CROWN, COL_GOLD, true, 320, 300);
  add_item(CAT_HELD, HELD_UMBRELLA, COL_BLUE, false, 120, 340);
  player.x = 430; player.hat_base = HAT_BERET; player.hat_color = COL_RED;
  player.held_base = HELD_STAR_WAND; player.held_color = COL_GREEN;
  time_left = 18.3f; score = 24;
  render("03_playing");
  anim_time += 0.9f;
  render("03b_playing_sway");

  // 結果（ベスト5の2位に入った）
  character_type = CHAR_BOY;
  score = 52; time_left = 0.001f;
  sess_hats[n_sess_hats++] = item_idx(HAT_BERET, COL_RED);
  step(0.05f);
  render("04_gameover");
  open_ranking();
  anim_time = 0.1f;
  render("05_ranking_after");
  return 0;
}
