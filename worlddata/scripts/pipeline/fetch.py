"""公的データベースからの取得と、取得元ごとの読み込み処理。

取得したファイルは data_cache/raw/ にキャッシュし、--refresh を付けない限り再取得しない。
取得に失敗した場合は既存のキャッシュをそのまま使う（直前の正常データを保持）。
"""
from __future__ import annotations

import csv
import io
import json
import math
import time
import urllib.parse
import urllib.request
import zipfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "data_cache" / "raw"
MANIFEST = ROOT / "data_cache" / "manifest.json"
UA = "WorldDataBattle-DataBuilder/1.0 (offline static game data build)"


class FetchError(RuntimeError):
    pass


def _load_manifest() -> dict:
    if MANIFEST.exists():
        return json.loads(MANIFEST.read_text(encoding="utf-8"))
    return {}


def _save_manifest(m: dict) -> None:
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps(m, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")


def download(url: str, rel: str, refresh: bool = False, headers: dict | None = None, retries: int = 4, timeout: int = 600) -> Path:
    """url を CACHE/rel に保存する。キャッシュがあり refresh=False ならダウンロードしない。"""
    dest = CACHE / rel
    manifest = _load_manifest()
    if dest.exists() and dest.stat().st_size > 0 and not refresh:
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
            with urllib.request.urlopen(req, timeout=timeout) as resp, open(tmp, "wb") as out:
                while True:
                    chunk = resp.read(1 << 20)
                    if not chunk:
                        break
                    out.write(chunk)
            if tmp.stat().st_size == 0:
                raise FetchError("空のレスポンス")
            tmp.replace(dest)
            manifest[rel] = {"url": url, "fetched": date.today().isoformat()}
            _save_manifest(manifest)
            return dest
        except Exception as e:  # noqa: BLE001 - 取得失敗はリトライ
            last_err = e
            time.sleep(2 * (attempt + 1))
    if tmp.exists():
        tmp.unlink()
    if dest.exists():
        print(f"  ! 取得失敗のため前回のキャッシュを使用: {rel} ({last_err})")
        return dest
    raise FetchError(f"{url} の取得に失敗: {last_err}")


def fetched_date(rel: str) -> str:
    return _load_manifest().get(rel, {}).get("fetched", date.today().isoformat())


def to_float(x) -> float | None:
    if x is None:
        return None
    if isinstance(x, (int, float)):
        v = float(x)
    else:
        s = str(x).strip().replace(",", "")
        if s == "":
            return None
        try:
            v = float(s)
        except ValueError:
            return None
    if math.isnan(v) or math.isinf(v):
        return None
    return v


# ---------------------------------------------------------------- 国名辞書・国マスター用

CLDR = "https://raw.githubusercontent.com/unicode-org/cldr-json/main/cldr-json/"


def fetch_cldr(refresh: bool) -> dict:
    files = {
        "ja": ("cldr-localenames-full/main/ja/territories.json", "cldr/ja_territories.json"),
        "en": ("cldr-localenames-full/main/en/territories.json", "cldr/en_territories.json"),
        "codes": ("cldr-core/supplemental/codeMappings.json", "cldr/codeMappings.json"),
        "contain": ("cldr-core/supplemental/territoryContainment.json", "cldr/territoryContainment.json"),
    }
    out = {}
    for k, (path, rel) in files.items():
        p = download(CLDR + path, rel, refresh)
        out[k] = json.loads(p.read_text(encoding="utf-8"))
    return out


def fetch_capitals(refresh: bool) -> dict[str, list[str]]:
    """Wikidata から首都の日本語名を取得（CC0）。"""
    q = (
        'SELECT ?iso ?capLabel WHERE { ?c wdt:P298 ?iso; wdt:P36 ?cap . '
        '?cap rdfs:label ?capLabel FILTER(lang(?capLabel)="ja") }'
    )
    url = "https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": q, "format": "json"})
    p = download(url, "wikidata/capitals_ja.json", refresh, headers={"Accept": "application/sparql-results+json"}, timeout=120)
    data = json.loads(p.read_text(encoding="utf-8"))
    caps: dict[str, list[str]] = {}
    for b in data["results"]["bindings"]:
        caps.setdefault(b["iso"]["value"], []).append(b["capLabel"]["value"])
    return caps


# ---------------------------------------------------------------- 世界銀行

WB_API = "https://api.worldbank.org/v2"


def fetch_worldbank(code: str, refresh: bool) -> tuple[dict, dict]:
    """戻り値: ({iso3: {year: (value, est)}}, 指標メタデータ)"""
    url = f"{WB_API}/country/all/indicator/{code}?format=json&per_page=20000&date=2005:2026"
    p = download(url, f"worldbank/{code}.json", refresh, timeout=180)
    raw = json.loads(p.read_text(encoding="utf-8"))
    if not isinstance(raw, list) or len(raw) < 2 or raw[1] is None:
        raise FetchError(f"世界銀行 {code}: データなし ({str(raw)[:200]})")
    recs: dict[str, dict[int, tuple[float, bool]]] = {}
    for row in raw[1]:
        iso = row.get("countryiso3code")
        v = to_float(row.get("value"))
        if not iso or v is None:
            continue
        est = bool(row.get("obs_status"))
        recs.setdefault(iso, {})[int(row["date"])] = (v, est)
    mp = download(f"{WB_API}/indicator/{code}?format=json", f"worldbank_meta/{code}.json", refresh, timeout=120)
    meta_raw = json.loads(mp.read_text(encoding="utf-8"))
    meta = {}
    try:
        m = meta_raw[1][0]
        meta = {"sourceOrg": (m.get("sourceOrganization") or "").strip(), "wbSource": (m.get("source") or {}).get("value", "")}
    except Exception:  # noqa: BLE001
        pass
    return recs, meta


# ---------------------------------------------------------------- FAOSTAT

FAO_URL = "https://bulks-faostat.fao.org/production/Production_Crops_Livestock_E_All_Data_(Normalized).zip"


def fetch_faostat(defs: list[dict], m49_to_iso: dict[int, str], refresh: bool) -> dict[str, dict]:
    """FAOSTAT 一括ダウンロード（作物・畜産）から必要な品目だけを読み込む。
    戻り値: {stat_id: {iso3: {year: (value, est)}}, ...}, 加えて '_units' に元の単位"""
    p = download(FAO_URL, "faostat/Production_Crops_Livestock_Normalized.zip", refresh, timeout=1200)
    by_item: dict[tuple[int, str], dict] = {}
    for d in defs:
        el = d.get("element", "production")
        by_item[(d["item"], el)] = d
    out: dict[str, dict] = {d["id"]: {} for d in defs}
    units: dict[str, set] = {d["id"]: set() for d in defs}
    with zipfile.ZipFile(p) as z:
        name = next(n for n in z.namelist() if "All_Data" in n and n.endswith(".csv"))
        with z.open(name) as f:
            reader = csv.DictReader(io.TextIOWrapper(f, encoding="latin-1"))
            for row in reader:
                el_name = row["Element"]
                if el_name == "Production":
                    el = "production"
                elif el_name == "Stocks":
                    el = "stocks"
                else:
                    continue
                try:
                    item = int(row["Item Code"])
                except ValueError:
                    continue
                d = by_item.get((item, el))
                if d is None:
                    continue
                try:
                    m49 = int(row["Area Code (M49)"].strip("'"))
                except ValueError:
                    continue
                iso = m49_to_iso.get(m49)
                if iso is None:
                    continue
                flag = (row.get("Flag") or "").strip()
                if flag == "M":
                    continue  # 欠損（M）は数値として扱わない
                v = to_float(row["Value"])
                if v is None:
                    continue
                unit = row["Unit"].strip()
                # 生産量はトン、飼育数は頭数のみを採用（鶏卵の「個数」など別定義の系列は混ぜない）
                if el == "production" and unit != "t":
                    continue
                if el == "stocks" and unit not in ("An", "1000 An"):
                    continue
                if unit == "1000 An":
                    v *= 1000
                elif unit in ("An", "t", "No"):
                    pass
                elif unit == "1000 No":
                    v *= 1000
                else:
                    raise FetchError(f"FAOSTAT 未知の単位 {unit} ({d['id']})")
                units[d["id"]].add(unit)
                out[d["id"]].setdefault(iso, {})[int(row["Year"])] = (v, flag in ("E", "I"))
    out["_units"] = {k: sorted(v) for k, v in units.items()}  # type: ignore[assignment]
    return out


# ---------------------------------------------------------------- EIA

EIA_URL = "https://www.eia.gov/opendata/bulk/INTL.zip"


def fetch_eia(defs: list[dict], target: set[str], refresh: bool) -> dict[str, dict]:
    p = download(EIA_URL, "eia/INTL.zip", refresh, timeout=1200)
    want: dict[tuple[str, str], dict] = {(d["series"], d["unitCode"]): d for d in defs}
    out: dict[str, dict] = {d["id"]: {} for d in defs}
    with zipfile.ZipFile(p) as z:
        with z.open(z.namelist()[0]) as f:
            for line in f:
                try:
                    s = json.loads(line)
                except json.JSONDecodeError:
                    continue
                sid = s.get("series_id", "")
                if not sid.startswith("INTL.") or not sid.endswith(".A"):
                    continue
                body = sid[5:-2]  # 例: 57-1-SAU-TBPD
                parts = body.split("-")
                if len(parts) != 4:
                    continue
                series = f"{parts[0]}-{parts[1]}"
                iso, unit = parts[2], parts[3]
                d = want.get((series, unit))
                if d is None or iso not in target:
                    continue
                recs = {}
                for y, v in s.get("data", []):
                    fv = to_float(v)
                    if fv is None:
                        continue  # "--" "NA" などは欠損
                    try:
                        recs[int(y)] = (fv, False)
                    except ValueError:
                        continue
                out[d["id"]][iso] = recs
    return out


# ---------------------------------------------------------------- USGS

USGS_URL = "https://www.sciencebase.gov/catalog/file/get/69837e43b66b01367d7ec7c7?f=__disk__d3%2Fac%2F84%2Fd3ac8466552946c5e8caa2c2c6338d9e1aff655d"

USGS_UNITS = {
    "metric tons": ("t", 1),
    "thousand metric tons": ("t", 1e3),
    "thousand metric dry tons": ("t", 1e3),
    "million metric tons": ("t", 1e6),
    "kilograms": ("t", 1e-3),
    "million carats": ("カラット", 1e6),
    "thousands of carats": ("カラット", 1e3),
    "million cubic meters": ("m³", 1e6),
}


def fetch_usgs(defs: list[dict], name_to_iso, year: int, refresh: bool) -> tuple[dict, dict, list]:
    p = download(USGS_URL, "usgs/MCS2026_Commodities_Data.csv", refresh, timeout=300)
    text = p.read_bytes().decode("cp1252")
    rows = list(csv.DictReader(io.StringIO(text)))
    out: dict[str, dict] = {d["id"]: {} for d in defs}
    units: dict[str, str] = {}
    unmapped: set[str] = set()
    key = {(d["commodity"], d["detail"]): d for d in defs}
    for r in rows:
        if "World" not in r["Section"] or r["Statistics"] != "Production":
            continue
        d = key.get((r["Commodity"], r["Statistics_detail"]))
        if d is None:
            continue
        if r["Year"].strip() != str(year):
            continue
        cname = r["Country"].strip()
        if cname in ("World total", "Other countries") or cname.startswith("World"):
            continue
        iso = name_to_iso(cname)
        if iso is None:
            unmapped.add(cname)
            continue
        unit_raw = r["Unit"].strip()
        if unit_raw not in USGS_UNITS:
            raise FetchError(f"USGS 未知の単位 {unit_raw!r} ({d['id']})")
        unit, mul = USGS_UNITS[unit_raw]
        raw = r["Value"].strip()
        if raw in ("—", "—", "-"):
            v = 0.0  # USGS の表記で「—」はゼロ
        else:
            v = to_float(raw)
            if v is None:
                continue  # W（非公表）、NA などは欠損
            v *= mul
        prev = units.setdefault(d["id"], unit)
        if prev != unit:
            raise FetchError(f"USGS 単位不一致 {d['id']}: {prev} / {unit}")
        est = "estimat" in r["Notes"].lower()
        out[d["id"]][iso] = {year: (v, est)}
    return out, units, sorted(unmapped)


# ---------------------------------------------------------------- UNESCO

UNESCO_URL = (
    "https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/exports/json?"
    "select=id_no,name_en,category,iso_codes,states_names,date_inscribed,date_end"
)


def fetch_unesco(target2: dict[str, str], refresh: bool) -> tuple[dict, int, str]:
    """世界遺産の国別件数。リストにない締約国は実際の 0 件（推計ではない）。"""
    p = download(UNESCO_URL, "unesco/whc001.json", refresh, timeout=300)
    meta = download("https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001", "unesco/whc001_meta.json", refresh, timeout=120)
    modified = json.loads(meta.read_text(encoding="utf-8"))["metas"]["default"].get("modified", "")
    rows = json.loads(p.read_text(encoding="utf-8"))
    counts = {k: {iso: 0 for iso in target2.values()} for k in ("all", "Cultural", "Natural", "Mixed")}
    max_year = 0
    for r in rows:
        if r.get("date_end"):
            continue
        cat = r.get("category") or ""
        try:
            max_year = max(max_year, int(r.get("date_inscribed") or 0))
        except ValueError:
            pass
        for a2 in r.get("iso_codes") or []:
            iso = target2.get(a2.upper())
            if iso is None:
                continue
            counts["all"][iso] += 1
            if cat in counts:
                counts[cat][iso] += 1
    return counts, max_year, modified[:10]
