// セーブデータ（ベスト5・旧形式からの引き継ぎ）のテスト
// 実行: make -C tests（WSL の Ubuntu で gcc を使う）
#include <stdio.h>
#include <string.h>
#include <stddef.h>
#include <sys/stat.h>
#include "../source/save.h"

#define TMP_PARENT "tmp"
#define TMP_PATH   TMP_PARENT "/chococatch/save.bin"

static int fails = 0, checks = 0;
#define CHECK(cond) do { checks++; if (!(cond)) { fails++; printf("NG %s:%d  %s\n", __FILE__, __LINE__, #cond); } } while (0)

static void clear_all(void) {
  remove(TMP_PATH);
  memset(&save, 0, sizeof(save));
  save_load(); // ファイルが無いので空の状態になる
}

static void test_ranking_order(void) {
  clear_all();
  CHECK(save.version == 4 && save.rank_count == 0);
  CHECK(save_record_score(100, CHAR_GIRL) == 1);
  CHECK(save_record_score(50, CHAR_BOY) == 2);
  CHECK(save_record_score(200, CHAR_BOY) == 1);
  CHECK(save.rank_count == 3);
  CHECK(save.rank[0].score == 200 && save.rank[0].character == CHAR_BOY);
  CHECK(save.rank[1].score == 100 && save.rank[1].character == CHAR_GIRL);
  CHECK(save.rank[2].score == 50 && save.rank[2].character == CHAR_BOY);

  // 同点は先に出した記録が上
  CHECK(save_record_score(100, CHAR_BOY) == 3);
  CHECK(save.rank[1].character == CHAR_GIRL && save.rank[2].score == 100 && save.rank[2].character == CHAR_BOY);

  // 0点は記録しない
  CHECK(save_record_score(0, CHAR_GIRL) == 0);
  CHECK(save.rank_count == 4);

  // 5件目まで入る
  CHECK(save_record_score(10, CHAR_GIRL) == 5);
  CHECK(save.rank_count == 5);
  // 一番下と同点・それより下は入らない
  CHECK(save_record_score(10, CHAR_BOY) == 0);
  CHECK(save_record_score(5, CHAR_BOY) == 0);
  CHECK(save.rank_count == 5 && save.rank[4].score == 10 && save.rank[4].character == CHAR_GIRL);
  // 上に入ると一番下が押し出される
  CHECK(save_record_score(150, CHAR_GIRL) == 2);
  CHECK(save.rank_count == 5);
  const s32 want[5] = { 200, 150, 100, 100, 50 };
  for (int i = 0; i < 5; i++) CHECK(save.rank[i].score == want[i]);
}

static void test_write_load(void) {
  clear_all();
  save_record_score(300, CHAR_BOY);
  save_record_score(120, CHAR_GIRL);
  save.high_score = 300;
  save.hats[3].normal = 2;
  save.held[89].rare = 1;
  save_write();
  memset(&save, 0, sizeof(save));
  save_load();
  CHECK(save.version == 4);
  CHECK(save.rank_count == 2);
  CHECK(save.rank[0].score == 300 && save.rank[0].character == CHAR_BOY);
  CHECK(save.rank[1].score == 120 && save.rank[1].character == CHAR_GIRL);
  CHECK(save.high_score == 300 && save.hats[3].normal == 2 && save.held[89].rare == 1);
}

static void test_migrate_v3(void) {
  // 第3版のファイル（ベスト5の部分が無い）を作る
  SaveData v3;
  memset(&v3, 0, sizeof(v3));
  v3.magic = 0x33434843u;
  v3.version = 3;
  v3.high_score = 321;
  v3.best_score = 321;
  v3.plays = 7;
  v3.hats[0].normal = 4;
  mkdir(TMP_PARENT, 0777);
  mkdir(TMP_PARENT "/chococatch", 0777);
  FILE *fp = fopen(TMP_PATH, "wb");
  fwrite(&v3, 1, offsetof(SaveData, rank_count), fp);
  fclose(fp);

  save_load();
  CHECK(save.version == 4);
  CHECK(save.high_score == 321 && save.plays == 7 && save.hats[0].normal == 4);
  CHECK(save.rank_count == 1);
  CHECK(save.rank[0].score == 321 && save.rank[0].character == RANK_CHAR_UNKNOWN);

  // 第3版で記録0点だったときはベスト5は空
  v3.high_score = 0;
  fp = fopen(TMP_PATH, "wb");
  fwrite(&v3, 1, offsetof(SaveData, rank_count), fp);
  fclose(fp);
  save_load();
  CHECK(save.rank_count == 0);
}

static void test_broken_file(void) {
  // 大きさの合わないファイルは読まずに空から始める
  FILE *fp = fopen(TMP_PATH, "wb");
  fputs("broken", fp);
  fclose(fp);
  save_load();
  CHECK(save.version == 4 && save.rank_count == 0 && save.high_score == 0);
}

static void test_recover_from_tmp(void) {
  // save.bin を消した直後で止まった状態（.tmp だけが残っている）
  clear_all();
  save_record_score(77, CHAR_BOY);
  save.high_score = 77;
  save_write();
  remove(TMP_PATH ".tmp");
  CHECK(rename(TMP_PATH, TMP_PATH ".tmp") == 0);
  memset(&save, 0, sizeof(save));
  save_load();
  CHECK(save.high_score == 77 && save.rank_count == 1 && save.rank[0].character == CHAR_BOY);
  // 読み直したあとは save.bin に戻っている
  FILE *fp = fopen(TMP_PATH, "rb");
  CHECK(fp != NULL);
  if (fp) fclose(fp);
  fp = fopen(TMP_PATH ".tmp", "rb");
  CHECK(fp == NULL);
  if (fp) fclose(fp);

  // save.bin が壊れていて .tmp が正しいとき
  save_write();
  CHECK(rename(TMP_PATH, TMP_PATH ".tmp") == 0);
  fp = fopen(TMP_PATH, "wb");
  fputs("broken", fp);
  fclose(fp);
  memset(&save, 0, sizeof(save));
  save_load();
  CHECK(save.high_score == 77 && save.rank_count == 1);

  // .tmp も壊れていたら空から始める
  fp = fopen(TMP_PATH, "wb"); fputs("x", fp); fclose(fp);
  fp = fopen(TMP_PATH ".tmp", "wb"); fputs("y", fp); fclose(fp);
  save_load();
  CHECK(save.version == 4 && save.high_score == 0 && save.rank_count == 0);
  remove(TMP_PATH ".tmp");
}

static void test_reset_keeps_ranking(void) {
  clear_all();
  save_record_score(90, CHAR_GIRL);
  save_record_score(40, CHAR_BOY);
  save.high_score = 90; save.best_score = 90; save.plays = 3;
  save.hats[5].normal = 1;
  save_reset_collection();
  CHECK(save.hats[5].normal == 0 && save.plays == 0);
  CHECK(save.high_score == 90 && save.best_score == 90);
  CHECK(save.rank_count == 2 && save.rank[0].score == 90 && save.rank[1].character == CHAR_BOY);
}

int main(void) {
  mkdir(TMP_PARENT, 0777);
  test_ranking_order();
  test_write_load();
  test_migrate_v3();
  test_broken_file();
  test_recover_from_tmp();
  test_reset_keeps_ranking();
  printf("%d checks, %d failed\n", checks, fails);
  return fails ? 1 : 0;
}
