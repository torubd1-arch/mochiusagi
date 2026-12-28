// データの形（Zod で検証する。インポートにも使う）
import { z } from 'zod';
import { CLUBS, CURVES, FREQUENCIES, LEVELS, SOURCE_TYPES, START_DIRS, SYMPTOMS, THEMES } from './options';

/** http / https だけを許す（javascript: などを開かせない） */
export const httpUrl = z.string().trim().max(500).refine((u) => u === '' || /^https?:\/\/[^\s]+$/i.test(u), 'URL は http(s):// で始めてください');

const id = z.string().min(1).max(80);
const text = z.string().max(2000);

export const Coach = z.object({
  id, displayName: z.string().trim().min(1, '表示名を入れてください').max(60), officialUrl: httpUrl,
  description: text, createdAt: z.string(), updatedAt: z.string(),
});
export const Source = z.object({
  id, coachId: id, title: z.string().trim().min(1, '資料のタイトルを入れてください').max(200), url: httpUrl,
  type: z.enum(SOURCE_TYPES), publishedDate: z.string().max(20),
  locator: z.object({ startSec: z.number().int().min(0).nullable(), endSec: z.number().int().min(0).nullable(), note: z.string().max(200) }),
  rightsNote: text, checkedAt: z.string().max(30),
});
export const Card = z.object({
  id, coachId: id, sourceId: z.string().max(80), topic: z.enum(THEMES),
  clubTags: z.array(z.enum(CLUBS)), symptomTags: z.array(z.enum(SYMPTOMS)), avoidTags: z.array(z.enum(SYMPTOMS)),
  conditionTags: z.array(z.string().max(40)).max(20), levelTags: z.array(z.enum(LEVELS)),
  summary: z.string().trim().min(1, '指導の要約を入れてください').max(600),
  hypothesis: text, recommendedAction: text, drill: text, drillReps: z.string().max(100), drillSuccess: z.string().max(200),
  applicableWhen: text, avoidWhen: text, priority: z.number().int().min(1).max(5),
  status: z.enum(['draft', 'approved', 'archived']), updatedAt: z.string(),
});

export const Questionnaire = z.object({
  handed: z.enum(['right', 'left']),
  level: z.enum(['', ...LEVELS]), score: z.string().max(20),
  club: z.enum(CLUBS), theme: z.enum(THEMES),
  misses: z.array(z.string().max(20)),
  /** ボールのある場所。前の版のデータには無い */
  lies: z.array(z.string().max(20)).default([]),
  startDir: z.enum(START_DIRS), curve: z.enum(CURVES), frequency: z.enum(FREQUENCIES),
  distance: z.string().max(50), carryRun: z.string().max(100), conditions: text,
  thought: text, tried: text, change: text, detail: text, pain: z.boolean(),
});

const sourced = z.object({ text: z.string(), sourceIds: z.array(id) });
export const Advice = z.object({
  observations: z.array(z.string()),
  hypotheses: z.array(sourced),
  priorityAction: sourced.nullable(),
  drill: z.object({ method: z.string(), reps: z.string(), success: z.string(), sourceIds: z.array(id) }).nullable(),
  otherConditions: z.array(sourced),
  cautions: z.array(z.string()),
  followupQuestions: z.array(z.string()).max(3),
  sources: z.array(z.object({
    cardId: id, summary: z.string(), title: z.string(), type: z.string(), url: z.string(), where: z.string(), checkedAt: z.string(),
  })),
  evidenceCoverage: z.enum(['資料あり', '不足']),
  mode: z.enum(['rules', 'ai']),
});

export const Consultation = z.object({
  id, at: z.string(), coachId: id, coachName: z.string(), questionnaire: Questionnaire, advice: Advice,
  practiced: z.boolean(), result: z.enum(['', 'better', 'same', 'worse']), memo: text,
});

export const Focus = z.object({ text: z.string(), coachName: z.string(), at: z.string() });

export const AppData = z.object({
  app: z.literal('my-golf-coach'), schema: z.literal(1),
  coaches: z.array(Coach), sources: z.array(Source), cards: z.array(Card), consultations: z.array(Consultation),
  settings: z.object({ last: Questionnaire.nullable(), focus: Focus.nullable(), library: z.number().int().min(0).default(0) }),
});

export type Coach = z.infer<typeof Coach>;
export type Source = z.infer<typeof Source>;
export type Card = z.infer<typeof Card>;
export type Questionnaire = z.infer<typeof Questionnaire>;
export type Advice = z.infer<typeof Advice>;
export type Consultation = z.infer<typeof Consultation>;
export type AppData = z.infer<typeof AppData>;
