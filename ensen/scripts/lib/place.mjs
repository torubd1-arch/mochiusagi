// 城・史跡の位置がどれくらい確かか。data の notes のうち「座標」「位置」のある文から決める
import { plainText } from "./seo.mjs";

// 位置をはっきり確かめていないもの（町の代表点・およその位置など）は、路線図に出さない
const VAGUE = /代表点|目安|住所検索|住所から|およそ|およその|おおよそ|概算|推定|推測|不明|近く|付近|あたり|周辺|ふもと|候補|大字|となり|とは限らない|ではない|確かめて(?:いない|いません)|確かめられ|確認できな|駅の位置|駅からの|小学校|公園の位置|仮の/;
const UNKNOWN = /推定|推測|不明|候補|とは限らない|確かめて(?:いない|いません)|確かめられ|確認できな/;
export const positionNote = (x) => (x.notes || "").split(/(?<=。)/).filter((s) => /座標|位置/.test(s)).join("");
export const placeKnown = (x) => !positionNote(x).split(/(?<=。)/).some((s) => VAGUE.test(s));

export const PLACE_LEVEL = { ok: "確認済み", plain: "根拠の記録なし", approx: "だいたいの位置", unknown: "未確認" };
export function placeLevel(x) {
  const s = positionNote(x);
  return placeKnown(x) ? (s ? "ok" : "plain") : UNKNOWN.test(s) ? "unknown" : "approx";
}
// 城・史跡のページに出す文
export function placeLevelText(model, x) {
  const v = placeLevel(x);
  return `${PLACE_LEVEL[v]}${v === "plain" ? "（どの資料で位置を決めたかを、まだ記録していません）" : `。${plainText(model, positionNote(x))}`}`;
}
