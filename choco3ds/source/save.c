#include "save.h"
#include <stdio.h>
#include <stddef.h>
#include <string.h>
#include <sys/stat.h>

// PC プレビュー・テストでは保存先を差し替えられるようにしている
#ifndef SAVE_PARENT
#define SAVE_PARENT "sdmc:/3ds"
#endif
#define SAVE_DIR   SAVE_PARENT "/chococatch"
#define SAVE_PATH  SAVE_DIR "/save.bin"
#define SAVE_MAGIC 0x33434843u  // 'CHC3'
#define SAVE_V3_SIZE offsetof(SaveData, rank_count)

SaveData save;

static void make_empty(void) {
  memset(&save, 0, sizeof(save));
  save.magic = SAVE_MAGIC;
  save.version = 4;
}

// 1つのファイルを読み、正しい内容なら save に入れて true を返す
static bool load_file(const char *path) {
  FILE *fp = fopen(path, "rb");
  if (!fp) return false;
  SaveData tmp;
  memset(&tmp, 0, sizeof(tmp));
  size_t n = fread(&tmp, 1, sizeof(tmp), fp);
  fclose(fp);
  if (tmp.magic != SAVE_MAGIC) return false;
  if (tmp.version == 4 && n == sizeof(tmp)) {
    save = tmp;
    if (save.rank_count > RANK_MAX) save.rank_count = RANK_MAX;
    return true;
  }
  if (tmp.version == 3 && n == SAVE_V3_SIZE) {
    // 第3版 → 第4版：これまでの最高スコアをベスト5の1位として引き継ぐ
    save = tmp;
    save.version = 4;
    save.rank_count = 0;
    memset(save.rank, 0, sizeof(save.rank));
    if (save.high_score > 0) {
      save.rank[0].score = save.high_score;
      save.rank[0].character = RANK_CHAR_UNKNOWN;
      save.rank_count = 1;
    }
    return true;
  }
  return false;
}

void save_load(void) {
  make_empty();
  if (load_file(SAVE_PATH)) return;
  // save.bin が無い・壊れているとき：置き換えの途中で止まった場合に残る .tmp を使う
  if (load_file(SAVE_PATH ".tmp")) {
    remove(SAVE_PATH);
    rename(SAVE_PATH ".tmp", SAVE_PATH);
    return;
  }
  make_empty();
}

void save_write(void) {
  mkdir(SAVE_PARENT, 0777);
  mkdir(SAVE_DIR, 0777);
  // 書き込み途中で電源が切れても元のデータが残るよう、一時ファイルに書いてから置き換える。
  // 置き換えの途中（save.bin を消した直後）で止まっても、次の起動時に .tmp から読み直す
  FILE *fp = fopen(SAVE_PATH ".tmp", "wb");
  if (!fp) return;
  size_t n = fwrite(&save, 1, sizeof(save), fp);
  bool ok = (n == sizeof(save)) && fflush(fp) == 0;
  if (fclose(fp) != 0) ok = false;  // 残りのデータは fclose のときに書かれるので結果を確認する
  if (!ok) { remove(SAVE_PATH ".tmp"); return; }
  remove(SAVE_PATH);
  if (rename(SAVE_PATH ".tmp", SAVE_PATH) != 0) {
    // 名前を変えられなかったときは .tmp を残す（save_load が .tmp から読む）
    return;
  }
}

void save_reset_collection(void) {
  s32 best = save.best_score, high = save.high_score;
  u32 rc = save.rank_count;
  RankEntry rk[RANK_MAX];
  memcpy(rk, save.rank, sizeof(rk));
  make_empty();
  save.best_score = best;
  save.high_score = high;
  save.rank_count = rc;
  memcpy(save.rank, rk, sizeof(rk));
  save_write();
}

int save_record_score(s32 score, u8 character) {
  if (score <= 0) return 0;
  int n = (int)save.rank_count;
  int pos = n;
  for (int i = 0; i < n; i++) {
    if (score > save.rank[i].score) { pos = i; break; }
  }
  if (pos >= RANK_MAX) return 0;
  int last = (n < RANK_MAX) ? n : RANK_MAX - 1;
  for (int i = last; i > pos; i--) save.rank[i] = save.rank[i - 1];
  memset(&save.rank[pos], 0, sizeof(save.rank[pos]));
  save.rank[pos].score = score;
  save.rank[pos].character = character;
  if (n < RANK_MAX) save.rank_count = n + 1;
  return pos + 1;
}
