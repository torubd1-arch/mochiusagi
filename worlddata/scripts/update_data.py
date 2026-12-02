"""地球データバトル：統計データ更新コマンド

使い方:
  python scripts/update_data.py            # キャッシュを使って加工・検証・JSON生成
  python scripts/update_data.py --refresh  # 取得元から再取得してから実行
  python scripts/update_data.py --refresh-source worldbank  # 特定の取得元だけ再取得

処理: 取得 → 国コード統一 → 単位正規化 → 年度決定 → 欠損・異常値検査 → 世界順位
      → レーダーチャート → ゲーム用 JSON → データ品質レポート
検証に失敗した場合は public/data を書き換えない（直前の正常データを保持）。
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from pipeline import build, fetch  # noqa: E402

ROOT = build.ROOT
OUT = ROOT / "public" / "data"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true", help="すべての取得元を再取得")
    ap.add_argument("--refresh-source", action="append", default=[], help="指定した取得元だけ再取得（worldbank/faostat/eia/usgs/unesco/cldr/wikidata）")
    args = ap.parse_args()

    def rf(src: str) -> bool:
        return args.refresh or src in args.refresh_source

    cfg_c = build.load_json(build.CONFIG / "countries.json")
    cfg_s = build.load_json(build.CONFIG / "stats.json")
    radar_cfg = build.load_json(build.CONFIG / "radar.json")
    rules = build.load_json(build.CONFIG / "rules.json")

    print("[1/7] 国マスター")
    cldr = fetch.fetch_cldr(rf("cldr"))
    caps = fetch.fetch_capitals(rf("wikidata"))
    countries, lookup = build.build_countries(cldr, caps, cfg_c)
    targets = [c["iso3"] for c in countries]
    print(f"  対象国 {len(targets)}（国連加盟 {sum(c['unMember'] for c in countries)}）")
    num_to_iso = {c["num"]: c["iso3"] for c in countries if c["num"] is not None}
    a2_to_iso = {c["iso2"]: c["iso3"] for c in countries}
    tset = set(targets)

    errors: list[str] = []
    warnings: list[str] = list(lookup["issues"])
    stats: dict[str, dict] = {}

    def add(src: str, sdef: dict, recs: dict, fixed_year=None, src_code="", fetched="", extra=None):
        st = build.finalize_stat(sdef, recs, targets, rules, fixed_year)
        st["src"] = src
        st["srcCode"] = src_code
        st["fetched"] = fetched
        st.update(extra or {})
        if st["year"] is None or not st["values"]:
            warnings.append(f"{sdef['id']}: データが取得できなかったため収録しない")
            return
        if sdef["id"] in stats:
            errors.append(f"統計ID重複: {sdef['id']}")
        stats[sdef["id"]] = st

    print("[2/7] 世界銀行")
    for d in cfg_s["worldbank"]:
        try:
            recs, meta = fetch.fetch_worldbank(d["code"], rf("worldbank"))
        except fetch.FetchError as e:
            warnings.append(str(e))
            continue
        add("worldbank", d, recs, src_code=d["code"], fetched=fetch.fetched_date(f"worldbank/{d['code']}.json"),
            extra={"sourceOrg": meta.get("sourceOrg", "")})
    print(f"  {sum(1 for s in stats.values() if s['src']=='worldbank')} 項目")

    print("[3/7] FAOSTAT")
    fao = fetch.fetch_faostat(cfg_s["faostat"], num_to_iso, rf("faostat"))
    fao_units = fao.pop("_units")
    for d in cfg_s["faostat"]:
        el = d.get("element", "production")
        add("faostat", d, fao[d["id"]], src_code=f"QCL item {d['item']} / {'Stocks' if el=='stocks' else 'Production'}",
            fetched=fetch.fetched_date("faostat/Production_Crops_Livestock_Normalized.zip"))
        if d["id"] in stats:
            stats[d["id"]]["origUnits"] = fao_units.get(d["id"], [])
    print(f"  {sum(1 for s in stats.values() if s['src']=='faostat')} 項目")

    print("[4/7] EIA・USGS・UNESCO")
    eia = fetch.fetch_eia(cfg_s["eia"], tset, rf("eia"))
    for d in cfg_s["eia"]:
        add("eia", d, eia[d["id"]], src_code=f"INTL.{d['series']}-*-{d['unitCode']}.A", fetched=fetch.fetched_date("eia/INTL.zip"))
    usgs, usgs_units, unmapped = fetch.fetch_usgs(cfg_s["usgs"], build.make_name_to_iso(lookup), rules["usgs_year"], rf("usgs"))
    if unmapped:
        warnings.append("USGS: 対象外または未対応の国・地域名（収録しない）: " + ", ".join(unmapped))
    for d in cfg_s["usgs"]:
        d2 = {**d, "cat": "mineral", "cmp": "many", "rev": False, "unit": usgs_units.get(d["id"], "t")}
        add("usgs", d2, usgs[d["id"]], fixed_year=rules["usgs_year"], src_code=f"{d['commodity']} / {d['detail']}",
            fetched=fetch.fetched_date("usgs/MCS2026_Commodities_Data.csv"),
            extra={"note": "USGS が国別に示している主要産出国のみを収録（その他の国はデータなし扱い）"})
    whc, whc_year, whc_mod = fetch.fetch_unesco(a2_to_iso, rf("unesco"))
    snap_year = int(whc_mod[:4]) if whc_mod else date.today().year
    for d in cfg_s["unesco"]:
        recs = {iso: {snap_year: (float(n), False)} for iso, n in whc[d["kind"]].items()}
        add("unesco", {**d, "cat": "tourism", "cmp": "many", "rev": False, "unit": "件"}, recs, fixed_year=snap_year,
            src_code=f"whc001 category={d['kind']}", fetched=fetch.fetched_date("unesco/whc001.json"),
            extra={"yearLabel": f"{whc_mod} 時点（{whc_year}年の登録まで）", "note": "複数国にまたがる遺産は、それぞれの国で1件として数える"})

    print("[5/7] 単位・年度・欠損・異常値の検査")
    cat_ids = {c["id"] for c in cfg_s["categories"]}
    for sid, st in stats.items():
        st["unitFinal"] = st.get("unit") or build.unit_for(st["src"], st, usgs_units)
        if st["cat"] not in cat_ids:
            errors.append(f"{sid}: 未知の分類 {st['cat']}")
        for iso, v in st["values"].items():
            if v is None:
                errors.append(f"{sid}/{iso}: 欠損値が数値として残っている")
        st["quality"] = build.assess(st, rules, len(targets))
        if st["src"] == "faostat" and len(st.get("origUnits", [])) > 1 and st["unitFinal"] == "t":
            errors.append(f"{sid}: 単位が混在 {st['origUnits']}")
        if st["quality"]["negatives"] and st["unitFinal"] in ("t", "頭", "羽", "件", "人", "km²"):
            errors.append(f"{sid}: 負の値がある（{st['quality']['negatives']}件）")

    print("[6/7] 世界順位・レーダーチャート・意外な特徴")
    radar, rproblems = build.compute_radar(stats, radar_cfg, targets)
    errors.extend(rproblems)
    facts = build.compute_facts(stats, targets, rules)

    # バトル用お題の組み合わせ検証：各モードで成立するか（20か国以上の共通データ）
    battle_ids = [s for s, st in stats.items() if st["quality"]["battle"]]
    groups = {c["id"]: c["group"] for c in cfg_s["categories"]}
    by_group = {}
    for s in battle_ids:
        by_group.setdefault(groups[stats[s]["cat"]], []).append(s)

    dv = build.data_version(stats)
    meta = {
        "dataVersion": dv, "generated": date.today().isoformat(), "countryCount": len(targets),
        "statCount": len(stats), "battleStatCount": len(battle_ids),
        "battleByGroup": {g: len(v) for g, v in sorted(by_group.items())},
    }
    quality = {
        "dataVersion": dv, "generated": meta["generated"], "errors": errors, "warnings": warnings,
        "stats": {sid: {"ja": st["ja"], "src": st["src"], "year": st["year"], "unit": st["unitFinal"],
                        "coverageByYear": st["coverageByYear"], "estimated": len(st["est"]), **st["quality"]}
                  for sid, st in stats.items()},
    }

    print("[7/7] 出力")
    if errors:
        print("検証エラーのため public/data を更新しません:")
        for e in errors:
            print("  ✗", e)
        return 1
    tmp = OUT.parent / "data.tmp"
    if tmp.exists():
        shutil.rmtree(tmp)
    build.write_outputs(tmp, countries, stats, radar, facts, radar_cfg, cfg_s, quality, meta)
    # 既存の flags などの他ファイルは残し、JSON だけ置き換える
    OUT.mkdir(parents=True, exist_ok=True)
    for f in tmp.iterdir():
        shutil.copy2(f, OUT / f.name)
    shutil.rmtree(tmp)
    write_report(stats, quality, meta, countries)
    print(f"完了: 国 {len(targets)} / 統計 {len(stats)} / バトル用 {len(battle_ids)} / データ版 {dv}")
    for w in warnings:
        print("  ! ", w)
    return 0


def write_report(stats, quality, meta, countries) -> None:
    cats = {c["id"]: c["ja"] for c in build.load_json(build.CONFIG / "stats.json")["categories"]}
    lines = [
        "# データ品質レポート",
        "",
        f"- データ版: `{meta['dataVersion']}`（生成日 {meta['generated']}）",
        f"- 対象国: {meta['countryCount']}（国連加盟193＋オブザーバー2）",
        f"- 収録統計: {meta['statCount']} 項目／カードバトル利用可: {meta['battleStatCount']} 項目",
        "- 『クイズ』『バトル』『逆転』は自動判定（config/rules.json）。図鑑・ランキングはすべての収録統計で利用できます。",
        "",
        "## 分野別の項目数",
        "",
        "| 分野 | 収録 | クイズ | バトル |",
        "|---|---:|---:|---:|",
    ]
    for cid, cja in cats.items():
        ss = [s for s in stats.values() if s["cat"] == cid]
        lines.append(f"| {cja} | {len(ss)} | {sum(s['quality']['quiz'] for s in ss)} | {sum(s['quality']['battle'] for s in ss)} |")
    lines += ["", "## 統計ごとの状況", "", "| ID | 統計 | 出典 | 年度 | 国数 | 欠損率 | 推計値 | クイズ | バトル | 逆転 | 備考 |", "|---|---|---|---:|---:|---:|---:|:-:|:-:|:-:|---|"]
    for sid, st in stats.items():
        q = st["quality"]
        note = "；".join(q["reasons"])
        if q["anomalies"]:
            note += ("；" if note else "") + "外れ値候補: " + ",".join(q["anomalies"][:6])
        ok = lambda b: "○" if b else "－"  # noqa: E731
        lines.append(f"| {sid} | {st['ja']} | {st['src']} | {st['year']} | {q['n']} | {q['missingRate']:.0%} | {len(st['est'])} | {ok(q['quiz'])} | {ok(q['battle'])} | {ok(q['reverse'])} | {note} |")
    if quality["warnings"]:
        lines += ["", "## 警告", ""] + [f"- {w}" for w in quality["warnings"]]
    (ROOT / "docs" / "data-quality.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
