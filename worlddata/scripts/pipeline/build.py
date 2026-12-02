"""国コード統一・年度決定・順位・レーダーチャート・品質レポート・ゲーム用 JSON 生成。"""
from __future__ import annotations

import hashlib
import json
import math
import statistics
from datetime import date
from pathlib import Path

from . import fetch

ROOT = fetch.ROOT
CONFIG = ROOT / "config"

SOURCES = {
    "worldbank": {
        "ja": "世界銀行 世界開発指標（WDI）",
        "url": "https://data.worldbank.org/",
        "api": "https://datahelpdesk.worldbank.org/knowledgebase/articles/889392",
        "license": "CC BY 4.0（一部指標は原出典の条件に従う）",
        "licenseUrl": "https://datacatalog.worldbank.org/public-licenses",
    },
    "faostat": {
        "ja": "国連食糧農業機関 FAOSTAT（作物・畜産物の生産）",
        "url": "https://www.fao.org/faostat/",
        "api": "https://www.fao.org/faostat/en/docs/redoc-static.html",
        "license": "CC BY 4.0",
        "licenseUrl": "https://www.fao.org/contact-us/terms/db-terms-of-use/",
    },
    "eia": {
        "ja": "米国エネルギー情報局（EIA）International Energy Data",
        "url": "https://www.eia.gov/international/data/world",
        "api": "https://www.eia.gov/opendata/bulkfiles.php",
        "license": "米国政府著作物（パブリックドメイン、出典明記）",
        "licenseUrl": "https://www.eia.gov/about/copyrights_reuse.php",
    },
    "usgs": {
        "ja": "米国地質調査所（USGS）Mineral Commodity Summaries 2026 データリリース",
        "url": "https://www.usgs.gov/centers/national-minerals-information-center/mineral-commodity-summaries",
        "api": "https://www.sciencebase.gov/catalog/item/69837e43b66b01367d7ec7c7",
        "license": "米国政府著作物（パブリックドメイン、出典明記）",
        "licenseUrl": "https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits",
    },
    "unesco": {
        "ja": "UNESCO 世界遺産リスト（UNESCO Open Data: whc001）",
        "url": "https://whc.unesco.org/en/list/",
        "api": "https://data.unesco.org/explore/dataset/whc001/",
        "license": "CC BY-SA 4.0",
        "licenseUrl": "https://data.unesco.org/",
    },
}

UNIT_BY_CMP_DEFAULT = "many"


def load_json(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


# ======================================================================== 国マスター

USGS_ALIASES = {
    "Burma": "MMR", "Congo (Kinshasa)": "COD", "Congo (Brazzaville)": "COG", "Korea, North": "PRK",
    "Korea, Republic of": "KOR", "Laos": "LAO", "Russia": "RUS", "Syria": "SYR", "Iran": "IRN",
    "Turkey": "TUR", "Vietnam": "VNM", "Bolivia": "BOL", "Tanzania": "TZA", "Venezuela": "VEN",
    "Côte d’Ivoire": "CIV", "Cote d'Ivoire": "CIV", "Czechia": "CZE", "Moldova": "MDA", "Brunei": "BRN",
    "Eswatini": "SWZ", "United States": "USA", "United Kingdom": "GBR", "Kyrgyzstan": "KGZ",
    "North Macedonia": "MKD", "Slovakia": "SVK", "Micronesia": "FSM", "Bahamas, The": "BHS",
}


def build_countries(cldr: dict, capitals: dict[str, list[str]], cfg: dict) -> tuple[list[dict], dict]:
    targets = cfg["un_members"] + cfg["observers"]
    assert len(cfg["un_members"]) == 193, f"国連加盟国の数が193ではない: {len(cfg['un_members'])}"
    assert len(set(targets)) == len(targets), "国コードが重複"
    codes = cldr["codes"]["supplemental"]["codeMappings"]
    a3_to_a2, a3_to_num = {}, {}
    for a2, m in codes.items():
        a3 = m.get("_alpha3")
        if a3 and len(a2) == 2 and a2.isalpha():
            a3_to_a2[a3] = a2
            if "_numeric" in m:
                a3_to_num[a3] = int(m["_numeric"])
    ja = cldr["ja"]["main"]["ja"]["localeDisplayNames"]["territories"]
    en = cldr["en"]["main"]["en"]["localeDisplayNames"]["territories"]
    contain = cldr["contain"]["supplemental"]["territoryContainment"]
    sub_codes = {k: v for k, v in cfg["continent_by_subregion"].items() if not k.startswith("_")}
    a2_to_sub = {}
    for sub in sub_codes:
        for a2 in contain.get(sub, {}).get("_contains", []):
            a2_to_sub[a2] = sub
    cap_override = {k: v for k, v in cfg["capital_ja_override"].items() if not k.startswith("_")}
    issues = []
    countries = []
    for iso in targets:
        a2 = a3_to_a2.get(iso)
        if a2 is None:
            raise RuntimeError(f"{iso} の alpha-2 が見つからない")
        name_ja = cfg["name_ja_override"].get(iso) or ja.get(f"{a2}-alt-short") or ja[a2]
        name_en = en.get(f"{a2}-alt-short") or en[a2]
        sub = a2_to_sub.get(a2)
        if sub is None:
            raise RuntimeError(f"{iso} の地域区分が見つからない")
        cap = cap_override.get(iso)
        if cap is None:
            cands = sorted(set(capitals.get(iso, [])))
            if len(cands) == 1:
                cap = cands[0]
            elif cands:
                cap = cands[0]
                issues.append(f"{iso}: 首都候補が複数 {cands} → {cap}")
            else:
                issues.append(f"{iso}: 首都が取得できない")
        countries.append({
            "iso3": iso, "iso2": a2, "num": a3_to_num.get(iso),
            "ja": name_ja, "en": name_en,
            "capital": cap,
            "continent": sub_codes[sub],
            "region": ja.get(sub, sub),
            "unMember": iso in cfg["un_members"],
        })
    en_index = {}
    for c in countries:
        en_index[c["en"].lower()] = c["iso3"]
        en_index[en[c["iso2"]].lower()] = c["iso3"]
    lookup = {"a3_to_a2": a3_to_a2, "en_index": en_index, "issues": issues}
    return countries, lookup


def make_name_to_iso(lookup: dict):
    idx = lookup["en_index"]

    def f(name: str):
        if name in USGS_ALIASES:
            return USGS_ALIASES[name]
        return idx.get(name.lower())

    return f


# ======================================================================== 統計の組み立て

def choose_year(recs: dict[str, dict[int, tuple]], targets: list[str], rules: dict) -> tuple[int | None, dict]:
    cov: dict[int, int] = {}
    for iso in targets:
        for y in recs.get(iso, {}):
            cov[y] = cov.get(y, 0) + 1
    if not cov:
        return None, {}
    max_y = max(cov)
    lb = rules["year_selection"]["lookback_years"]
    window = {y: n for y, n in cov.items() if y >= max_y - lb}
    best = max(window.values())
    for y in sorted(window, reverse=True):
        if window[y] >= best * rules["year_selection"]["coverage_ratio"]:
            return y, window
    return max_y, window


def rank_values(values: dict[str, float]) -> tuple[dict[str, int], dict[str, float]]:
    """大きい順の順位。表示用は同値同順位（1,2,2,4）、スコア用は平均順位。"""
    items = sorted(values.items(), key=lambda kv: (-kv[1], kv[0]))
    comp, avg = {}, {}
    i = 0
    n = len(items)
    while i < n:
        j = i
        while j + 1 < n and items[j + 1][1] == items[i][1]:
            j += 1
        a = (i + 1 + j + 1) / 2
        for k in range(i, j + 1):
            comp[items[k][0]] = i + 1
            avg[items[k][0]] = a
        i = j + 1
    return comp, avg


def percentile_scores(values: dict[str, float]) -> dict[str, float]:
    """首位100・最下位0。同値は平均順位で同じスコア。"""
    _, avg = rank_values(values)
    n = len(values)
    if n <= 1:
        return {k: 100.0 for k in values}
    return {k: 100.0 * (n - r) / (n - 1) for k, r in avg.items()}


def finalize_stat(sdef: dict, recs: dict, targets: list[str], rules: dict, fixed_year: int | None = None) -> dict:
    if fixed_year is not None:
        year, cov = fixed_year, {}
    else:
        year, cov = choose_year(recs, targets, rules)
    values, est = {}, []
    if year is not None:
        for iso in targets:
            r = recs.get(iso, {}).get(year)
            if r is None:
                continue
            v, e = r
            v = v * sdef.get("scale", 1)
            values[iso] = v
            if e:
                est.append(iso)
    return {**sdef, "year": year, "values": values, "est": sorted(est), "coverageByYear": cov}


def assess(stat: dict, rules: dict, n_targets: int) -> dict:
    vals = list(stat["values"].values())
    n = len(vals)
    zeros = sum(1 for v in vals if v == 0)
    neg = sum(1 for v in vals if v < 0)
    distinct = len(set(vals))
    tie_share = 0.0
    if n:
        counts = {}
        for v in vals:
            counts[v] = counts.get(v, 0) + 1
        tie_share = max(counts.values()) / n
    zero_share = zeros / n if n else 1.0
    anomalies = []
    if n >= 10:
        pos = [math.log10(v) for v in vals if v > 0]
        if len(pos) >= 10:
            med = statistics.median(pos)
            mad = statistics.median([abs(x - med) for x in pos]) or 1e-9
            for iso, v in stat["values"].items():
                if v > 0 and abs(math.log10(v) - med) / (1.4826 * mad) > rules["anomaly"]["robust_z"]:
                    anomalies.append(iso)
    q = rules["quiz"]
    b = rules["battle"]
    quiz_ok = n >= q["min_countries"] and distinct >= q["min_distinct"]
    battle_ok = quiz_ok and n >= b["min_countries"] and zero_share <= b["max_zero_share"] and tie_share <= b["max_tie_share"]
    rev_ok = bool(stat.get("rev")) and zero_share <= rules["reverse"]["max_zero_share"]
    reasons = []
    if not quiz_ok:
        reasons.append(f"データのある国が少ない（{n}か国）")
    elif not battle_ok:
        if n < b["min_countries"]:
            reasons.append(f"カードバトルには国数不足（{n}か国 < {b['min_countries']}）")
        if zero_share > b["max_zero_share"]:
            reasons.append(f"ゼロの国が多い（{zero_share:.0%}）")
        if tie_share > b["max_tie_share"]:
            reasons.append(f"同値の国が多い（{tie_share:.0%}）")
    if stat.get("rev") and not rev_ok:
        reasons.append("ゼロが多いため逆転ルール対象外")
    return {
        "n": n, "missingRate": round(1 - n / n_targets, 4), "zeros": zeros, "negatives": neg, "distinct": distinct,
        "zeroShare": round(zero_share, 4), "tieShare": round(tie_share, 4), "anomalies": sorted(anomalies),
        "quiz": quiz_ok, "battle": battle_ok, "reverse": rev_ok, "reasons": reasons,
    }


# ======================================================================== レーダー・意外な特徴

def compute_radar(stats: dict[str, dict], radar_cfg: dict, targets: list[str]) -> tuple[dict, list]:
    out = {iso: {} for iso in targets}
    problems = []
    for ax in radar_cfg["axes"]:
        total_w = sum(s["w"] for s in ax["stats"])
        scores = {}
        for s in ax["stats"]:
            st = stats.get(s["id"])
            if st is None or not st["values"]:
                problems.append(f"レーダー軸 {ax['id']} の統計 {s['id']} が無い")
                continue
            scores[s["id"]] = percentile_scores(st["values"])
        for iso in targets:
            acc, w = 0.0, 0.0
            for s in ax["stats"]:
                sc = scores.get(s["id"], {}).get(iso)
                if sc is None:
                    continue
                acc += sc * s["w"]
                w += s["w"]
            if w >= total_w * radar_cfg["min_weight_ratio"] and w > 0:
                out[iso][ax["id"]] = round(acc / w, 1)
            else:
                out[iso][ax["id"]] = None  # 評価不能
    return out, problems


def compute_facts(stats: dict[str, dict], targets: list[str], rules: dict) -> dict[str, list]:
    fr = rules["facts"]
    pop = percentile_scores(stats["population"]["values"]) if "population" in stats else {}
    cands: dict[str, list] = {iso: [] for iso in targets}
    for sid, st in stats.items():
        if not st["quality"]["quiz"] or st["quality"]["n"] < fr["min_countries"]:
            continue
        if st["cat"] in ("basic",) or sid in ("gdp", "gdp_pc", "population", "area"):
            continue
        comp, _ = rank_values(st["values"])
        pct = percentile_scores(st["values"])
        same = {}
        for v in st["values"].values():
            same[v] = same.get(v, 0) + 1
        for iso, r in comp.items():
            if r > fr["max_rank"] or st["values"][iso] <= 0:
                continue
            if same[st["values"][iso]] > 2:
                continue  # 多くの国が同値（例：電気普及率100%）の順位は特徴として扱わない
            surprise = pct[iso] - pop.get(iso, 50)
            score = surprise + (fr["max_rank"] + 1 - r) * 4 + st.get("d", 2) * 3
            cands[iso].append((score, sid, r))
    out = {}
    for iso, lst in cands.items():
        lst.sort(reverse=True)
        seen_cat = {}
        picked = []
        for score, sid, r in lst:
            cat = stats[sid]["cat"]
            if seen_cat.get(cat, 0) >= 3:
                continue
            seen_cat[cat] = seen_cat.get(cat, 0) + 1
            picked.append({"s": sid, "r": r})
            if len(picked) >= fr["per_country"]:
                break
        out[iso] = picked
    return out


# ======================================================================== 出力

def unit_for(src: str, sdef: dict, extra_units: dict) -> str:
    if "unit" in sdef:
        return sdef["unit"]
    if src == "faostat":
        if sdef.get("element") == "stocks":
            return "羽" if sdef["id"] in ("chickens", "ducks") else "頭"
        return "t"
    if src == "usgs":
        return extra_units.get(sdef["id"], "t")
    if src == "unesco":
        return "件"
    return ""


def write_outputs(out_dir: Path, countries, stats: dict, radar, facts, radar_cfg, cat_cfg, quality, meta) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)

    def dump(name, obj):
        (out_dir / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    c_out = []
    for c in countries:
        c_out.append({**{k: c[k] for k in ("iso3", "iso2", "ja", "en", "capital", "continent", "region", "unMember")},
                      "radar": radar[c["iso3"]], "facts": facts.get(c["iso3"], [])})
    dump("countries.json", c_out)
    s_out, v_out = [], {}
    for sid, st in stats.items():
        q = st["quality"]
        s_out.append({
            "id": sid, "ja": st["ja"], "en": st["en"], "cat": st["cat"], "unit": st["unitFinal"],
            "src": st["src"], "srcCode": st["srcCode"], "srcOrg": st.get("sourceOrg", ""),
            "year": st["year"], "fetched": st["fetched"], "d": st.get("d", 2),
            "cmp": st.get("cmp", UNIT_BY_CMP_DEFAULT), "rev": q["reverse"], "battle": q["battle"], "quiz": q["quiz"],
            "n": q["n"], "missingRate": q["missingRate"], "note": st.get("note", ""), "yearLabel": st.get("yearLabel", ""),
        })
        v_out[sid] = {"y": st["year"], "v": st["values"]}
        if st["est"]:
            v_out[sid]["e"] = st["est"]
    dump("stats.json", s_out)
    dump("values.json", v_out)
    dump("meta.json", {**meta, "radarAxes": [{"id": a["id"], "ja": a["ja"], "stats": a["stats"]} for a in radar_cfg["axes"]],
                       "categoryAxis": {k: v for k, v in radar_cfg["category_axis"].items() if not k.startswith("_")},
                       "categories": cat_cfg["categories"], "groups": cat_cfg["groups"], "sources": SOURCES})
    dump("quality.json", quality)


def data_version(stats: dict) -> str:
    h = hashlib.sha256()
    for sid in sorted(stats):
        h.update(sid.encode())
        h.update(json.dumps(stats[sid]["values"], sort_keys=True).encode())
    return date.today().strftime("%Y%m%d") + "-" + h.hexdigest()[:8]
