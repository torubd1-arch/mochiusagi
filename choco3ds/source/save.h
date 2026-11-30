// セーブデータ（SDカード: sdmc:/3ds/chococatch/save.bin）
// Web版の localStorage（chocoGame_highScore / collection_v3）に相当
// 第4版でハイスコア ベスト5（スコアとキャラクター）を追加
#pragma once
#include <3ds.h>
#include <stdbool.h>
#include "data.h"

#define RANK_MAX          5
#define RANK_CHAR_UNKNOWN 0xFF  // 第3版から引き継いだ記録など、キャラ不明

typedef struct {
  u32 normal, rare;
} CollEntry;

typedef struct {
  s32 score;
  u8  character;   // CHAR_GIRL / CHAR_BOY / RANK_CHAR_UNKNOWN
  u8  pad[3];
} RankEntry;

typedef struct {
  u32 magic;            // 'CHC3'
  u32 version;          // 4
  s32 high_score;       // chocoGame_highScore
  s32 best_score;       // collection.meta.bestScore
  s32 plays;            // collection.meta.plays
  u32 full_complete_once;
  CollEntry hats[NUM_IDS];
  CollEntry held[NUM_IDS];
  // ---- ここから第4版 ----
  u32 rank_count;
  RankEntry rank[RANK_MAX];   // スコアの高い順
} SaveData;

extern SaveData save;

void save_load(void);
void save_write(void);
void save_reset_collection(void); // ずかんリセット（bestScore・highScore・ベスト5は保持）

// ベスト5に記録する。入った順位（1〜5）を返す。入らなければ 0
// 同点のときは先に出した記録を上にする。0点は記録しない
int  save_record_score(s32 score, u8 character);
