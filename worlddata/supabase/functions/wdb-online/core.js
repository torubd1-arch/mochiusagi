// 自動生成ファイル（npm run online:build）。直接編集しないでください。元: src/online/server/core.ts


// src/game/rng.ts
var Rng = class {
  state;
  constructor(seed) {
    this.state = seed >>> 0;
  }
  next() {
    let t2 = this.state = this.state + 1831565813 >>> 0;
    t2 = Math.imul(t2 ^ t2 >>> 15, t2 | 1);
    t2 ^= t2 + Math.imul(t2 ^ t2 >>> 7, t2 | 61);
    return ((t2 ^ t2 >>> 14) >>> 0) / 4294967296;
  }
  int(n) {
    return Math.floor(this.next() * n);
  }
  pick(arr) {
    if (arr.length === 0) throw new Error("pick from empty array");
    return arr[this.int(arr.length)];
  }
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  weighted(items, weight) {
    let total = 0;
    for (const it of items) total += Math.max(0, weight(it));
    if (total <= 0) return this.pick(items);
    let r = this.next() * total;
    for (const it of items) {
      r -= Math.max(0, weight(it));
      if (r < 0) return it;
    }
    return items[items.length - 1];
  }
};
function newSeed() {
  const a = new Uint32Array(1);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(a);
  else a[0] = Math.floor(Math.random() * 2 ** 32);
  return a[0];
}

// src/game/battle/scoring.ts
function judge(a, b, reverse) {
  if (a === b) return null;
  if (reverse) return a < b ? 0 : 1;
  return a > b ? 0 : 1;
}
function strengthMatrix(data, topics, pool) {
  const out = {};
  for (const iso2 of pool) out[iso2] = [];
  topics.forEach((t2) => {
    const vals = pool.map((iso2) => ({ iso: iso2, v: data.value(t2.statId, iso2) }));
    vals.sort((x, y) => t2.reverse ? x.v - y.v : y.v - x.v);
    const n = vals.length;
    let i = 0;
    while (i < n) {
      let j = i;
      while (j + 1 < n && vals[j + 1].v === vals[i].v) j++;
      const avgRank = (i + j) / 2;
      const score = n > 1 ? 100 * (n - 1 - avgRank) / (n - 1) : 100;
      for (let k = i; k <= j; k++) out[vals[k].iso].push(score);
      i = j + 1;
    }
  });
  return out;
}
function bestAssignment(cards, nTopics, score) {
  if (cards.length < nTopics) throw new Error("\u30AB\u30FC\u30C9\u304C\u304A\u984C\u306E\u6570\u3088\u308A\u5C11\u306A\u3044");
  const full = (1 << nTopics) - 1;
  const NEG = -Infinity;
  let dp = new Array(full + 1).fill(NEG);
  dp[0] = 0;
  const parents = [];
  cards.forEach((card) => {
    const next = dp.slice();
    const par = dp.map((_, mask2) => ({ t: -1, prev: mask2 }));
    for (let mask2 = 0; mask2 <= full; mask2++) {
      if (dp[mask2] === NEG) continue;
      for (let t2 = 0; t2 < nTopics; t2++) {
        if (mask2 & 1 << t2) continue;
        const nm = mask2 | 1 << t2;
        const v = dp[mask2] + score(card, t2);
        if (v > next[nm]) {
          next[nm] = v;
          par[nm] = { t: t2, prev: mask2 };
        }
      }
    }
    parents.push(par);
    dp = next;
  });
  const assign = new Array(nTopics).fill("");
  let mask = full;
  for (let ci = cards.length - 1; ci >= 0; ci--) {
    const p = parents[ci][mask];
    if (p.t >= 0) {
      assign[p.t] = cards[ci];
      mask = p.prev;
    }
  }
  return { total: dp[full], assign };
}
function handPotential(hand, strength, nTopics) {
  return bestAssignment(hand, nTopics, (c, t2) => strength[c][t2]).total;
}

// src/game/battle/types.ts
var ROUNDS = 7;
var HAND_SIZE = 10;
var PICK_SIZE = 7;
var MIN_POOL = 20;

// src/game/battle/deal.ts
var BALANCE_TOLERANCE = 30;
function dealHands(pool, strength, nTopics, rng) {
  if (pool.length < HAND_SIZE * 2) throw new Error("\u914D\u5E03\u3067\u304D\u308B\u56FD\u304C\u4E0D\u8DB3\u3057\u3066\u3044\u307E\u3059");
  const picked = rng.shuffle(pool).slice(0, HAND_SIZE * 2);
  const a = picked.slice(0, HAND_SIZE);
  const b = picked.slice(HAND_SIZE);
  const pot = (h) => handPotential(h, strength, nTopics);
  let pa = pot(a);
  let pb = pot(b);
  let swaps = 0;
  for (let iter = 0; iter < 200 && Math.abs(pa - pb) > BALANCE_TOLERANCE; iter++) {
    const i = rng.int(HAND_SIZE);
    const j = rng.int(HAND_SIZE);
    const na = a.slice();
    const nb = b.slice();
    [na[i], nb[j]] = [nb[j], na[i]];
    const qa = pot(na);
    const qb = pot(nb);
    if (Math.abs(qa - qb) < Math.abs(pa - pb)) {
      a.splice(0, HAND_SIZE, ...na);
      b.splice(0, HAND_SIZE, ...nb);
      pa = qa;
      pb = qb;
      swaps++;
    }
  }
  return { hands: [a, b], potentials: [pa, pb], swaps };
}

// src/game/battle/finish.ts
var WIN_TARGET = Math.floor(ROUNDS / 2) + 1;
function tally(results) {
  const w = [0, 0];
  for (const r of results) if (r.winner !== null) w[r.winner]++;
  return w;
}
function isDecided(results, total = ROUNDS) {
  const left = total - results.length;
  if (left <= 0) return true;
  const [a, b] = tally(results);
  return Math.abs(a - b) > left;
}

// src/i18n/lang.ts
var KEY = "world-data-battle:lang";
function detectLang() {
  if (typeof document === "undefined") return "ja";
  const list = (globalThis.navigator?.languages?.length ? globalThis.navigator.languages : [globalThis.navigator?.language ?? "ja"]) ?? ["ja"];
  return list[0]?.toLowerCase().startsWith("ja") ? "ja" : "en";
}
function loadLang() {
  try {
    const v = globalThis.localStorage?.getItem(KEY);
    if (v === "ja" || v === "en") return v;
  } catch {
  }
  return detectLang();
}
var current = loadLang();
applyDocLang();
function applyDocLang() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = current;
  document.title = current === "en" ? "World Data Battle" : "\u5730\u7403\u30C7\u30FC\u30BF\u30D0\u30C8\u30EB\uFF5CWORLD DATA BATTLE";
}
function t(ja, en) {
  return current === "en" ? en : ja;
}

// src/game/battle/topics.ts
var ANY7 = Array(ROUNDS).fill(null);
var MODES = [
  {
    id: "standard",
    get ja() {
      return t("\u30B9\u30BF\u30F3\u30C0\u30FC\u30C9", "Standard");
    },
    get desc() {
      return t("\u5168\u5206\u91CE\u304B\u3089\u30D0\u30E9\u30F3\u30B9\u3088\u304F\u51FA\u984C", "A balanced mix from every field");
    },
    slots: ["A", "A", "B", "B", "C", "D", "D"],
    filter: () => true,
    weight: (s) => ({ 1: 3, 2: 3, 3: 1 })[s.d],
    reverseCount: 2
  },
  {
    id: "intro",
    get ja() {
      return t("\u5165\u9580", "Beginner");
    },
    get desc() {
      return t("\u4EBA\u53E3\u30FB\u9762\u7A4D\u30FB\u7D4C\u6E08\u306A\u3069\u57FA\u672C\u4E2D\u5FC3", "Mostly basics like population, area and economy");
    },
    slots: ["A", "A", "A", "B", "C", "D", "D"],
    filter: (s) => s.d <= 2,
    weight: (s) => s.d === 1 ? 6 : 1,
    reverseCount: 2
  },
  {
    id: "maniac",
    get ja() {
      return t("\u30DE\u30CB\u30A2\u30C3\u30AF", "Geeky");
    },
    get desc() {
      return t("\u77E5\u540D\u5EA6\u306E\u4F4E\u3044\u7D71\u8A08\u4E2D\u5FC3", "Mostly lesser-known statistics");
    },
    slots: ANY7,
    filter: (s) => s.d >= 2,
    weight: (s) => s.d === 3 ? 4 : 1,
    reverseCount: 2
  },
  {
    id: "agri",
    get ja() {
      return t("\u8FB2\u696D\u738B\u6C7A\u5B9A\u6226", "Farming Kings");
    },
    get desc() {
      return t("\u8FB2\u696D\u30FB\u755C\u7523\u30FB\u6C34\u7523\u9650\u5B9A", "Agriculture, livestock & fishery only");
    },
    slots: ANY7,
    filter: (s, d) => d.groupOf(s.id) === "B",
    weight: () => 1,
    reverseCount: 2
  },
  {
    id: "resource",
    get ja() {
      return t("\u8CC7\u6E90\u738B\u6C7A\u5B9A\u6226", "Resource Kings");
    },
    get desc() {
      return t("\u9271\u7269\u30FB\u30A8\u30CD\u30EB\u30AE\u30FC\u9650\u5B9A", "Minerals & energy only");
    },
    slots: ANY7,
    filter: (s, d) => d.groupOf(s.id) === "C",
    weight: () => 1,
    reverseCount: 2
  },
  {
    id: "economy",
    get ja() {
      return t("\u7D4C\u6E08\u738B\u6C7A\u5B9A\u6226", "Economy Kings");
    },
    get desc() {
      return t("\u7D4C\u6E08\u30FB\u7523\u696D\u30FB\u6210\u9577\u6027\u9650\u5B9A", "Economy, industry & growth only");
    },
    slots: ANY7,
    filter: (s) => s.cat === "economy" || s.cat === "growth",
    weight: () => 1,
    reverseCount: 2
  },
  {
    id: "random",
    get ja() {
      return t("\u5B8C\u5168\u30E9\u30F3\u30C0\u30E0", "Totally Random");
    },
    get desc() {
      return t("\u5BFE\u6226\u306B\u4F7F\u3048\u308B\u5168\u7D71\u8A08\u304B\u3089\u30E9\u30F3\u30C0\u30E0", "Random from every battle statistic");
    },
    slots: ANY7,
    filter: () => true,
    weight: () => 1,
    reverseCount: 2
  }
];
function modeDef(id) {
  const m = MODES.find((x) => x.id === id);
  if (!m) throw new Error(`unknown mode ${id}`);
  return m;
}
var SIMILAR = [
  ["exports", "imports", "trade_pct"],
  ["elec_gen", "elec_cons"],
  ["birth_rate", "fertility", "age014_pct", "pop_growth"],
  ["death_rate", "age65_pct"],
  ["cattle", "beef", "milk"],
  ["pigs", "pork"],
  ["chickens", "chicken_meat", "eggs"],
  ["sheep", "mutton"],
  ["gdp", "manufacturing"],
  ["gdp_growth", "gdp_pc_growth"],
  ["tourist_arrivals", "tourism_receipts"],
  ["departures", "tourism_expend"],
  ["forest_area", "forest_pct"],
  ["cereal_prod", "maize"],
  ["oil_cons", "co2"]
];
var SIM_INDEX = /* @__PURE__ */ new Map();
SIMILAR.forEach((g, i) => g.forEach((id) => SIM_INDEX.set(id, i)));
function battleStats(data, mode) {
  const m = modeDef(mode);
  return data.stats.filter((s) => s.battle && m.filter(s, data));
}
function viablePool(data, statIds) {
  return data.countries.map((c) => c.iso3).filter((iso2) => statIds.every((id) => data.value(id, iso2) !== void 0));
}
function tryGenerate(data, m, cands, rng) {
  const chosen = [];
  const usedSim = /* @__PURE__ */ new Set();
  const catCount = /* @__PURE__ */ new Map();
  for (const slot of m.slots) {
    const options = cands.filter((s2) => {
      if (chosen.includes(s2)) return false;
      if (slot && data.groupOf(s2.id) !== slot) return false;
      const sim2 = SIM_INDEX.get(s2.id);
      if (sim2 !== void 0 && usedSim.has(sim2)) return false;
      if ((catCount.get(s2.cat) ?? 0) >= 2) return false;
      return true;
    });
    if (options.length === 0) return null;
    const s = rng.weighted(options, m.weight);
    chosen.push(s);
    const sim = SIM_INDEX.get(s.id);
    if (sim !== void 0) usedSim.add(sim);
    catCount.set(s.cat, (catCount.get(s.cat) ?? 0) + 1);
  }
  const order = rng.shuffle(chosen);
  const revIdx = rng.shuffle(order.map((s, i) => s.rev ? i : -1).filter((i) => i >= 0)).slice(0, m.reverseCount);
  return order.map((s, i) => ({ statId: s.id, reverse: revIdx.includes(i) }));
}
function isModeAvailable(data, mode) {
  const c = battleStats(data, mode);
  if (c.length < ROUNDS) return { ok: false, reason: t(`\u5BFE\u6226\u306B\u4F7F\u3048\u308B\u7D71\u8A08\u304C\u4E0D\u8DB3\uFF08${c.length}\u7A2E\u985E\uFF09`, `Not enough battle statistics (${c.length})`) };
  return { ok: true };
}
var MAX_ATTEMPTS = 60;
function generateTopics(data, mode, rng, needPool = MIN_POOL * 1.5) {
  const m = modeDef(mode);
  const cands = battleStats(data, mode);
  let best = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const topics2 = tryGenerate(data, m, cands, rng);
    if (!topics2) continue;
    const pool2 = viablePool(data, topics2.map((t2) => t2.statId));
    if (pool2.length >= needPool) return { topics: topics2, pool: pool2, attempts: attempt, fallback: false };
    if (pool2.length >= MIN_POOL && (!best || pool2.length > best.pool.length)) best = { topics: topics2, pool: pool2 };
  }
  if (best) return { ...best, attempts: MAX_ATTEMPTS, fallback: false };
  const sorted = data.stats.filter((s) => s.battle).sort((a, b) => b.n - a.n);
  const picked = [];
  const usedSim = /* @__PURE__ */ new Set();
  for (const s of sorted) {
    const sim = SIM_INDEX.get(s.id);
    if (sim !== void 0 && usedSim.has(sim)) continue;
    picked.push(s);
    if (sim !== void 0) usedSim.add(sim);
    if (picked.length === ROUNDS) break;
  }
  if (picked.length < ROUNDS) throw new Error("\u304A\u984C\u3092\u6210\u7ACB\u3055\u305B\u3089\u308C\u308B\u30C7\u30FC\u30BF\u304C\u3042\u308A\u307E\u305B\u3093");
  const topics = rng.shuffle(picked).map((s) => ({ statId: s.id, reverse: false }));
  const pool = viablePool(data, topics.map((t2) => t2.statId));
  if (pool.length < MIN_POOL) throw new Error("\u304A\u984C\u3092\u6210\u7ACB\u3055\u305B\u3089\u308C\u308B\u30C7\u30FC\u30BF\u304C\u3042\u308A\u307E\u305B\u3093");
  return { topics, pool, attempts: MAX_ATTEMPTS, fallback: true };
}

// src/game/battle/engine.ts
function createBattle(data, opt) {
  const rng = new Rng(opt.seed);
  const { topics, pool } = generateTopics(data, opt.mode, rng);
  const strengthAll = strengthMatrix(data, topics, pool);
  const deal = dealHands(pool, strengthAll, topics.length, rng);
  const cards = [...deal.hands[0], ...deal.hands[1]];
  const snapshot = {};
  for (const t2 of topics) {
    snapshot[t2.statId] = {};
    for (const iso2 of cards) snapshot[t2.statId][iso2] = data.value(t2.statId, iso2);
  }
  const strength = {};
  for (const iso2 of cards) strength[iso2] = strengthAll[iso2];
  return {
    version: 1,
    dataVersion: data.meta.dataVersion,
    seed: opt.seed,
    mode: opt.mode,
    kind: opt.kind,
    cpuLevel: opt.cpuLevel,
    players: opt.players,
    topics,
    poolSize: pool.length,
    hands: deal.hands,
    selected: [null, null],
    pending: [null, null],
    round: 0,
    phase: "intro",
    activePlayer: 0,
    results: [],
    snapshot,
    strength,
    startedAt: opt.now ?? (/* @__PURE__ */ new Date()).toISOString()
  };
}
function firstPlayer(round) {
  return round % 2;
}
function usedCards(s, p) {
  return s.results.map((r) => r.cards[p]);
}
function remainingCards(s, p) {
  const used = new Set(usedCards(s, p));
  return (s.selected[p] ?? []).filter((c) => !used.has(c));
}
function scores(s) {
  const wins = [0, 0];
  let draws = 0;
  for (const r of s.results) {
    if (r.winner === null) draws++;
    else wins[r.winner]++;
  }
  return { wins, draws };
}
var BattleError = class extends Error {
};
function assert(cond, msg) {
  if (!cond) throw new BattleError(msg);
}
function applyAction(s, a) {
  switch (a.type) {
    case "start":
      assert(s.phase === "intro", "\u3059\u3067\u306B\u958B\u59CB\u3057\u3066\u3044\u307E\u3059");
      return { ...s, phase: "select", activePlayer: 0 };
    case "confirmSelection": {
      assert(s.phase === "select", "\u9078\u629C\u30D5\u30A7\u30FC\u30BA\u3067\u306F\u3042\u308A\u307E\u305B\u3093");
      assert(a.player === 0 || a.player === 1, "\u30D7\u30EC\u30A4\u30E4\u30FC\u304C\u4E0D\u6B63\u3067\u3059");
      if (s.kind !== "online") assert(a.player === s.activePlayer, "\u624B\u756A\u3067\u306F\u3042\u308A\u307E\u305B\u3093");
      assert(s.selected[a.player] === null, "\u3059\u3067\u306B\u9078\u629C\u6E08\u307F\u3067\u3059");
      const uniq = new Set(a.cards);
      assert(a.cards.length === PICK_SIZE && uniq.size === PICK_SIZE, `${PICK_SIZE}\u679A\u3061\u3087\u3046\u3069\u9078\u3093\u3067\u304F\u3060\u3055\u3044`);
      assert(a.cards.every((c) => s.hands[a.player].includes(c)), "\u914D\u3089\u308C\u3066\u3044\u306A\u3044\u30AB\u30FC\u30C9\u306F\u9078\u3079\u307E\u305B\u3093");
      const selected = s.selected.slice();
      selected[a.player] = a.cards.slice();
      if (s.kind === "online") {
        if (!selected[0] || !selected[1]) return { ...s, selected };
        return { ...s, selected, phase: "play", round: 0, activePlayer: firstPlayer(0) };
      }
      if (a.player === 0) return { ...s, selected, activePlayer: 1 };
      return { ...s, selected, phase: "play", round: 0, activePlayer: firstPlayer(0) };
    }
    case "playCard": {
      assert(s.phase === "play", "\u30AB\u30FC\u30C9\u3092\u51FA\u3059\u30D5\u30A7\u30FC\u30BA\u3067\u306F\u3042\u308A\u307E\u305B\u3093");
      assert(a.player === 0 || a.player === 1, "\u30D7\u30EC\u30A4\u30E4\u30FC\u304C\u4E0D\u6B63\u3067\u3059");
      if (s.kind !== "online") assert(a.player === s.activePlayer, "\u624B\u756A\u3067\u306F\u3042\u308A\u307E\u305B\u3093");
      assert(s.pending[a.player] === null, "\u3053\u306E\u30E9\u30A6\u30F3\u30C9\u306F\u3059\u3067\u306B\u78BA\u5B9A\u6E08\u307F\u3067\u3059");
      assert(remainingCards(s, a.player).includes(a.card), "\u4F7F\u7528\u6E08\u307F\u3001\u307E\u305F\u306F\u9078\u629C\u3057\u3066\u3044\u306A\u3044\u30AB\u30FC\u30C9\u3067\u3059");
      const pending = s.pending.slice();
      pending[a.player] = a.card;
      const other = 1 - a.player;
      if (pending[other] === null) return s.kind === "online" ? { ...s, pending } : { ...s, pending, activePlayer: other };
      const topic = s.topics[s.round];
      const cards = [pending[0], pending[1]];
      const values = [s.snapshot[topic.statId][cards[0]], s.snapshot[topic.statId][cards[1]]];
      const winner = judge(values[0], values[1], topic.reverse);
      const gap = Math.abs(s.strength[cards[0]][s.round] - s.strength[cards[1]][s.round]);
      const result = { round: s.round, topic, cards, values, winner, gap };
      const next = { ...s, pending: [null, null], results: [...s.results, result], phase: "reveal" };
      if (s.kind === "online") next.acks = [false, false];
      return next;
    }
    case "nextRound": {
      assert(s.phase === "reveal", "\u516C\u958B\u30D5\u30A7\u30FC\u30BA\u3067\u306F\u3042\u308A\u307E\u305B\u3093");
      if (s.kind === "online") {
        assert(a.player === 0 || a.player === 1, "\u30D7\u30EC\u30A4\u30E4\u30FC\u304C\u4E0D\u6B63\u3067\u3059");
        const acks = (s.acks ?? [false, false]).slice();
        acks[a.player] = true;
        if (!acks[0] || !acks[1]) return { ...s, acks };
        const r = s.round + 1;
        if (r >= ROUNDS || isDecided(s.results)) return { ...s, acks: [false, false], phase: "finished" };
        return { ...s, acks: [false, false], round: r, phase: "play", activePlayer: firstPlayer(r) };
      }
      const round = s.round + 1;
      if (round >= ROUNDS || isDecided(s.results)) return { ...s, phase: "finished" };
      return { ...s, round, phase: "play", activePlayer: firstPlayer(round) };
    }
    case "markRecorded":
      return { ...s, recorded: true };
  }
}

// src/game/battle/view.ts
function getPlayerView(s, me) {
  const opp = 1 - me;
  const sc = scores(s);
  return {
    me,
    mode: s.mode,
    kind: s.kind,
    playerNames: [s.players[0].name, s.players[1].name],
    topics: s.topics.map((t2) => ({ ...t2 })),
    poolSize: s.poolSize,
    round: s.round,
    phase: s.phase,
    isMyTurn: (s.phase === "select" || s.phase === "play") && s.activePlayer === me,
    myHand: s.hands[me].slice(),
    mySelected: s.selected[me] ? s.selected[me].slice() : null,
    myRemaining: remainingCards(s, me),
    myPending: s.pending[me],
    opponentReady: s.pending[opp] !== null,
    opponentSelected: s.selected[opp] !== null,
    myAck: s.acks?.[me] ?? false,
    opponentAck: s.acks?.[opp] ?? false,
    results: s.results.map((r) => ({ ...r, cards: [...r.cards], values: [...r.values] })),
    opponentUsed: s.results.map((r) => r.cards[opp]),
    wins: sc.wins,
    draws: sc.draws
  };
}

// src/online/protocol.ts
var NAME_MAX = 12;
var GRACE_SECONDS = 5 * 60;
var ROOM_TTL_HOURS = 24;
var SELECT_SECONDS = 90;
var PLAY_SECONDS = 30;
var TIMEOUT_GRACE_SECONDS = 3;
var ERROR_MESSAGES = {
  UNAUTHORIZED: "\u63A5\u7D9A\u306E\u78BA\u8A8D\u304C\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F\u3002\u30DA\u30FC\u30B8\u3092\u518D\u8AAD\u307F\u8FBC\u307F\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  BAD_REQUEST: "\u5165\u529B\u5185\u5BB9\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  RATE_LIMITED: "\u64CD\u4F5C\u304C\u591A\u3059\u304E\u307E\u3059\u3002\u3057\u3070\u3089\u304F\u5F85\u3063\u3066\u304B\u3089\u3082\u3046\u4E00\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002",
  NOT_FOUND: "\u305D\u306E\u30EB\u30FC\u30E0\u306F\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3002\u30EB\u30FC\u30E0\u30B3\u30FC\u30C9\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  EXPIRED: "\u3053\u306E\u30EB\u30FC\u30E0\u306F\u6709\u52B9\u671F\u9650\u304C\u5207\u308C\u3066\u3044\u307E\u3059\u3002\u65B0\u3057\u3044\u30EB\u30FC\u30E0\u3092\u4F5C\u3063\u3066\u304F\u3060\u3055\u3044\u3002",
  FULL: "\u3053\u306E\u30EB\u30FC\u30E0\u306F\u6E80\u54E1\u3067\u3059\uFF082\u4EBA\u307E\u3067\uFF09\u3002",
  CLOSED: "\u3053\u306E\u30EB\u30FC\u30E0\u306F\u9589\u3058\u3089\u308C\u307E\u3057\u305F\u3002",
  NOT_MEMBER: "\u3053\u306E\u30EB\u30FC\u30E0\u306E\u53C2\u52A0\u8005\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002",
  NOT_HOST: "\u30EB\u30FC\u30E0\u3092\u4F5C\u3063\u305F\u4EBA\u3060\u3051\u304C\u64CD\u4F5C\u3067\u304D\u307E\u3059\u3002",
  NOT_READY: "2\u4EBA\u3068\u3082\u6E96\u5099\u5B8C\u4E86\u306B\u306A\u3063\u3066\u304B\u3089\u958B\u59CB\u3067\u304D\u307E\u3059\u3002",
  NAME_TAKEN: "\u76F8\u624B\u3068\u540C\u3058\u540D\u524D\u306F\u4F7F\u3048\u307E\u305B\u3093\u3002\u5225\u306E\u540D\u524D\u306B\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  BAD_STATE: "\u3044\u307E\u306F\u305D\u306E\u64CD\u4F5C\u304C\u3067\u304D\u307E\u305B\u3093\u3002\u753B\u9762\u3092\u6700\u65B0\u306E\u72B6\u614B\u306B\u3057\u307E\u3059\u3002",
  INVALID_MOVE: "\u305D\u306E\u30AB\u30FC\u30C9\u306F\u4F7F\u3048\u307E\u305B\u3093\u3002",
  STALE: "\u753B\u9762\u306E\u60C5\u5831\u304C\u53E4\u304F\u306A\u3063\u3066\u3044\u307E\u3059\u3002\u6700\u65B0\u306E\u72B6\u614B\u306B\u3057\u307E\u3059\u3002",
  TOO_EARLY: "\u76F8\u624B\u306E\u5FA9\u5E30\u3092\u5F85\u3063\u3066\u3044\u307E\u3059\u3002",
  MODE_UNAVAILABLE: "\u305D\u306E\u5BFE\u6226\u30E2\u30FC\u30C9\u306F\u73FE\u5728\u306E\u30C7\u30FC\u30BF\u3067\u306F\u904A\u3079\u307E\u305B\u3093\u3002",
  SERVER_ERROR: "\u30B5\u30FC\u30D0\u30FC\u3067\u30A8\u30E9\u30FC\u304C\u8D77\u304D\u307E\u3057\u305F\u3002\u3057\u3070\u3089\u304F\u3057\u3066\u304B\u3089\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002"
};
function normalizeName(raw) {
  if (typeof raw !== "string") return null;
  const n = raw.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (n.length < 1 || [...n].length > NAME_MAX) return null;
  return n;
}
function isRoomCode(x) {
  return typeof x === "string" && /^[0-9]{6}$/.test(x);
}
function isUuid(x) {
  return typeof x === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
}

// src/online/server/core.ts
var Fail = class extends Error {
  constructor(code, message, waitSeconds) {
    super(message ?? ERROR_MESSAGES[code]);
    this.code = code;
    this.waitSeconds = waitSeconds;
  }
  code;
  waitSeconds;
};
var TTL = `${ROOM_TTL_HOURS} hours`;
var MODE_IDS = new Set(MODES.map((m) => m.id));
async function rateLimit(db, limits) {
  const over = await db.tx(async (q) => {
    for (const l of limits) {
      const rows = await q(
        `insert into public.wdb_rate_limits as r (key, window_start, count) values ($1, now(), 1)
         on conflict (key) do update set
           count = case when r.window_start < now() - make_interval(secs => $2::double precision) then 1 else r.count + 1 end,
           window_start = case when r.window_start < now() - make_interval(secs => $2::double precision) then now() else r.window_start end
         returning count`,
        [l.key, l.windowSec]
      );
      if (Number(rows[0].count) > l.max) return true;
    }
    return false;
  });
  if (over) throw new Fail("RATE_LIMITED");
}
var iso = (v) => v == null ? null : v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString();
async function lockRoom(q, roomId) {
  const rows = await q(
    `select id, code, host_id, mode, status, match_no, data_version, end_reason, loser_seat, started_at, rev,
            expires_at, (expires_at < now()) as expired
       from public.wdb_rooms where id = $1 for update`,
    [roomId]
  );
  if (!rows.length) throw new Fail("NOT_FOUND");
  const r = rows[0];
  return {
    ...r,
    match_no: Number(r.match_no),
    rev: Number(r.rev),
    loser_seat: r.loser_seat == null ? null : Number(r.loser_seat),
    started_at: iso(r.started_at),
    expires_at: iso(r.expires_at),
    expired: Boolean(r.expired)
  };
}
async function loadPlayers(q, roomId) {
  const rows = await q(
    `select user_id, seat, name, ready, rematch_mode, (left_at is not null) as left,
            extract(epoch from (now() - last_seen))::int as idle_seconds
       from public.wdb_players where room_id = $1 order by seat`,
    [roomId]
  );
  return rows.map((r) => ({
    user_id: String(r.user_id),
    seat: Number(r.seat),
    name: String(r.name),
    ready: Boolean(r.ready),
    rematch_mode: r.rematch_mode ?? null,
    left: Boolean(r.left),
    idle_seconds: Number(r.idle_seconds)
  }));
}
async function loadState(q, roomId) {
  const rows = await q(`select state from public.wdb_private_state where room_id = $1`, [roomId]);
  if (!rows.length) return null;
  const s = rows[0].state;
  return typeof s === "string" ? JSON.parse(s) : s;
}
async function enter(q, roomId, userId, opts = {}) {
  if (!isUuid(roomId)) throw new Fail("BAD_REQUEST");
  const room = await lockRoom(q, roomId);
  const players = await loadPlayers(q, roomId);
  const me = players.find((p) => p.user_id === userId);
  if (!me) throw new Fail("NOT_MEMBER");
  if (room.expired && !opts.allowExpired) throw new Fail("EXPIRED");
  await q(`update public.wdb_players set last_seen = now() where room_id = $1 and user_id = $2`, [roomId, userId]);
  return { room, players, me };
}
async function saveState(q, roomId, matchNo, s) {
  await q(
    `insert into public.wdb_private_state (room_id, match_no, state, updated_at) values ($1, $2, $3::text::jsonb, now())
     on conflict (room_id) do update set match_no = excluded.match_no, state = excluded.state, updated_at = now()`,
    [roomId, matchNo, JSON.stringify(s)]
  );
}
async function writeHands(q, roomId, players, matchNo, s) {
  for (const p of players) {
    await q(
      `insert into public.wdb_hands (room_id, user_id, match_no, dealt, selected, remaining, pending_card, pending_locked, updated_at)
       values ($1, $2, $3, $4::text::jsonb, $5::text::jsonb, $6::text::jsonb, $7, $8, now())
       on conflict (room_id, user_id) do update set match_no = excluded.match_no, dealt = excluded.dealt, selected = excluded.selected,
         remaining = excluded.remaining, pending_card = excluded.pending_card, pending_locked = excluded.pending_locked, updated_at = now()`,
      [
        roomId,
        p.user_id,
        matchNo,
        JSON.stringify(s.hands[p.seat]),
        s.selected[p.seat] ? JSON.stringify(s.selected[p.seat]) : null,
        JSON.stringify(remainingCards(s, p.seat)),
        s.pending[p.seat],
        s.pending[p.seat] !== null
      ]
    );
  }
}
function buildView(room, players, state, me) {
  return {
    roomId: room.id,
    code: room.code,
    rev: room.rev,
    status: room.status,
    mode: room.mode,
    matchNo: room.match_no,
    me: me.seat,
    isHost: room.host_id === me.user_id,
    players: players.map((p) => ({ seat: p.seat, name: p.name, ready: p.ready, rematch: p.rematch_mode, left: p.left })),
    dataVersion: room.data_version,
    startedAt: room.started_at,
    battle: state ? getPlayerView(state, me.seat) : null,
    end: room.end_reason ? { reason: room.end_reason, loser: room.loser_seat } : null,
    expiresAt: room.expires_at,
    deadline: state?.deadlineAt ?? null
  };
}
async function commit(q, roomId, state) {
  await q(
    `update public.wdb_rooms set rev = rev + 1, updated_at = now(), expires_at = now() + interval '${TTL}' where id = $1`,
    [roomId]
  );
  const room = await lockRoom(q, roomId);
  const players = await loadPlayers(q, roomId);
  const s = state === void 0 ? await loadState(q, roomId) : state;
  for (const p of players) {
    const view = buildView(room, players, s, p);
    await q(
      `insert into public.wdb_views (room_id, user_id, rev, view, updated_at) values ($1, $2, $3, $4::text::jsonb, now())
       on conflict (room_id, user_id) do update set rev = excluded.rev, view = excluded.view, updated_at = now()`,
      [roomId, p.user_id, room.rev, JSON.stringify(view)]
    );
  }
  return room.rev;
}
async function newMatch(q, data, room, players, mode) {
  const p0 = players.find((p) => p.seat === 0);
  const p1 = players.find((p) => p.seat === 1);
  if (!p0 || !p1) throw new Fail("NOT_READY");
  let s = createBattle(data, {
    seed: newSeed(),
    mode,
    kind: "online",
    players: [{ name: p0.name, isCpu: false }, { name: p1.name, isCpu: false }]
  });
  s = stampDeadline(null, applyAction(s, { type: "start" }));
  const matchNo = room.match_no + 1;
  await q(
    `update public.wdb_rooms set status = 'playing', mode = $2, match_no = $3, round = 0, topics = $4::text::jsonb,
       data_version = $5, end_reason = null, loser_seat = null, started_at = now() where id = $1`,
    [room.id, mode, matchNo, JSON.stringify(s.topics), s.dataVersion]
  );
  await q(`update public.wdb_players set wins = 0, rematch_mode = null, ready = false where room_id = $1`, [room.id]);
  await q(`delete from public.wdb_round_results where room_id = $1 and match_no < $2`, [room.id, matchNo]);
  await saveState(q, room.id, matchNo, s);
  await writeHands(q, room.id, players, matchNo, s);
  return s;
}
function stampDeadline(prev, next, nowMs = Date.now()) {
  if (next.phase !== "select" && next.phase !== "play") return { ...next, deadlineAt: null };
  const same = prev && prev.phase === next.phase && prev.round === next.round && prev.deadlineAt;
  if (same) return { ...next, deadlineAt: prev.deadlineAt };
  const sec = next.phase === "select" ? SELECT_SECONDS : PLAY_SECONDS;
  return { ...next, deadlineAt: new Date(nowMs + sec * 1e3).toISOString() };
}
function randomPick(items, n) {
  const a = items.slice();
  const r = new Uint32Array(a.length);
  crypto.getRandomValues(r);
  for (let i = a.length - 1; i > 0; i--) {
    const j = r[i] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}
function forceTimeout(s) {
  let next = s;
  for (const seat of [0, 1]) {
    if (next.phase === "select" && !next.selected[seat]) {
      next = applyAction(next, { type: "confirmSelection", player: seat, cards: randomPick(next.hands[seat], PICK_SIZE) });
    } else if (next.phase === "play" && next.round === s.round && next.pending[seat] === null) {
      next = applyAction(next, { type: "playCard", player: seat, card: randomPick(remainingCards(next, seat), 1)[0] });
    }
  }
  return next;
}
async function applyBattle(q, room, players, s, raw) {
  const next = stampDeadline(s, raw);
  if (next.results.length > s.results.length) {
    const r = next.results[next.results.length - 1];
    await q(
      `insert into public.wdb_round_results (room_id, match_no, round, stat_id, reverse, cards, stat_values, winner)
       values ($1, $2, $3, $4, $5, $6::text::jsonb, $7::text::jsonb, $8) on conflict do nothing`,
      [room.id, room.match_no, r.round, r.topic.statId, r.topic.reverse, JSON.stringify(r.cards), JSON.stringify(r.values), r.winner]
    );
    if (r.winner !== null) {
      await q(`update public.wdb_players set wins = wins + 1 where room_id = $1 and seat = $2`, [room.id, r.winner]);
    }
  }
  await q(`update public.wdb_rooms set round = $2 where id = $1`, [room.id, next.round]);
  if (next.phase === "finished") {
    await q(`update public.wdb_rooms set status = 'finished', end_reason = 'complete', loser_seat = null where id = $1`, [room.id]);
  }
  await saveState(q, room.id, room.match_no, next);
  await writeHands(q, room.id, players, room.match_no, next);
  return next;
}
function engine(s, a) {
  try {
    return applyAction(s, a);
  } catch (e) {
    if (e instanceof BattleError) throw new Fail("INVALID_MOVE", e.message);
    throw e;
  }
}
function requirePlaying(room, matchNo) {
  if (room.status !== "playing") throw new Fail("BAD_STATE");
  if (matchNo !== room.match_no) throw new Fail("STALE");
}
var sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
function genCode() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return String(a[0] % 1e6).padStart(6, "0");
}
async function handle(ctx, raw) {
  try {
    if (!isUuid(ctx.userId)) throw new Fail("UNAUTHORIZED");
    if (typeof raw !== "object" || raw === null) throw new Fail("BAD_REQUEST");
    const body = raw;
    const action = body.action;
    const uid = ctx.userId;
    const limits = [{ key: `u:${uid}`, max: 120, windowSec: 60 }];
    if (action === "create") {
      limits.push({ key: `c:${uid}`, max: 10, windowSec: 600 });
      if (ctx.ip) limits.push({ key: `cip:${ctx.ip}`, max: 40, windowSec: 600 });
    }
    if (action === "join") {
      limits.push({ key: `j:${uid}`, max: 15, windowSec: 600 });
      if (ctx.ip) limits.push({ key: `jip:${ctx.ip}`, max: 60, windowSec: 600 });
    }
    if (action !== "ping" && action !== "view") await rateLimit(ctx.db, limits);
    const result = await dispatch(ctx, action, body);
    if (result.notify) await ctx.db.notify(result.roomId, result.rev).catch(() => void 0);
    return { ok: true, roomId: result.roomId, view: result.view, waitSeconds: result.waitSeconds };
  } catch (e) {
    if (e instanceof Fail) return { ok: false, error: e.code, message: e.message, waitSeconds: e.waitSeconds };
    console.error("[wdb-online]", e);
    return { ok: false, error: "SERVER_ERROR", message: ERROR_MESSAGES.SERVER_ERROR };
  }
}
async function ownView(q, roomId, uid) {
  const rows = await q(`select view from public.wdb_views where room_id = $1 and user_id = $2`, [roomId, uid]);
  if (!rows.length) return void 0;
  const v = rows[0].view;
  return typeof v === "string" ? JSON.parse(v) : v;
}
async function dispatch(ctx, action, b) {
  const { db, userId: uid } = ctx;
  const done = async (q, roomId, state) => {
    const rev = await commit(q, roomId, state);
    return { roomId, rev, notify: true, view: await ownView(q, roomId, uid) };
  };
  switch (action) {
    case "create": {
      const name = normalizeName(b.name);
      if (!name || typeof b.mode !== "string" || !MODE_IDS.has(b.mode)) throw new Fail("BAD_REQUEST");
      const mode = b.mode;
      const data = await ctx.loadData();
      if (!isModeAvailable(data, mode).ok) throw new Fail("MODE_UNAVAILABLE");
      return db.tx(async (q) => {
        await q(`delete from public.wdb_rooms where expires_at < now()`);
        let roomId = null;
        for (let i = 0; i < 20 && !roomId; i++) {
          const rows = await q(
            `insert into public.wdb_rooms (code, host_id, mode, expires_at) values ($1, $2, $3, now() + interval '${TTL}')
             on conflict (code) do nothing returning id`,
            [genCode(), uid, mode]
          );
          if (rows.length) roomId = String(rows[0].id);
        }
        if (!roomId) throw new Fail("SERVER_ERROR");
        await q(`insert into public.wdb_players (room_id, user_id, seat, name) values ($1, $2, 0, $3)`, [roomId, uid, name]);
        return done(q, roomId, null);
      });
    }
    case "join": {
      const name = normalizeName(b.name);
      if (!name || !isRoomCode(b.code)) throw new Fail("BAD_REQUEST");
      const code = b.code;
      return db.tx(async (q) => {
        const rows = await q(`select id from public.wdb_rooms where code = $1`, [code]);
        if (!rows.length) throw new Fail("NOT_FOUND");
        const room = await lockRoom(q, String(rows[0].id));
        if (room.expired) throw new Fail("EXPIRED");
        if (room.status === "closed") throw new Fail("CLOSED");
        const players = await loadPlayers(q, room.id);
        const mine = players.find((p) => p.user_id === uid);
        if (mine) {
          await q(`update public.wdb_players set last_seen = now() where room_id = $1 and user_id = $2`, [room.id, uid]);
          return { roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) };
        }
        if (players.length >= 2 || room.status !== "lobby") throw new Fail("FULL");
        if (players.some((p) => p.name === name)) throw new Fail("NAME_TAKEN");
        const seat = players[0]?.seat === 0 ? 1 : 0;
        await q(`insert into public.wdb_players (room_id, user_id, seat, name) values ($1, $2, $3, $4)`, [room.id, uid, seat, name]);
        return done(q, room.id);
      });
    }
    case "ready":
      return db.tx(async (q) => {
        const { room } = await enter(q, b.roomId, uid);
        if (room.status !== "lobby") throw new Fail("BAD_STATE");
        await q(`update public.wdb_players set ready = $3 where room_id = $1 and user_id = $2`, [room.id, uid, b.ready === true]);
        return done(q, room.id);
      });
    case "start": {
      const data = await ctx.loadData();
      return db.tx(async (q) => {
        const { room, players } = await enter(q, b.roomId, uid);
        if (room.host_id !== uid) throw new Fail("NOT_HOST");
        if (room.status !== "lobby") throw new Fail("BAD_STATE");
        if (players.length !== 2 || !players.every((p) => p.ready)) throw new Fail("NOT_READY");
        if (!isModeAvailable(data, room.mode).ok) throw new Fail("MODE_UNAVAILABLE");
        const s = await newMatch(q, data, room, players, room.mode);
        return done(q, room.id, s);
      });
    }
    case "select":
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid);
        requirePlaying(room, b.matchNo);
        const cards = b.cards;
        if (!Array.isArray(cards) || !cards.every((c) => typeof c === "string")) throw new Fail("BAD_REQUEST");
        const s = await loadState(q, room.id);
        const already = s.selected[me.seat];
        if (already) {
          if (sameSet(already, cards)) return { roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) };
          throw new Fail("BAD_STATE", "\u3059\u3067\u306B7\u679A\u3092\u6C7A\u5B9A\u3057\u3066\u3044\u307E\u3059");
        }
        if (s.phase !== "select") throw new Fail("BAD_STATE");
        const next = engine(s, { type: "confirmSelection", player: me.seat, cards });
        return done(q, room.id, await applyBattle(q, room, players, s, next));
      });
    case "play":
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid);
        requirePlaying(room, b.matchNo);
        if (typeof b.card !== "string" || typeof b.round !== "number") throw new Fail("BAD_REQUEST");
        const s = await loadState(q, room.id);
        const past = s.results.find((r) => r.round === b.round);
        if (past) {
          if (past.cards[me.seat] === b.card) return { roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) };
          throw new Fail("STALE");
        }
        if (s.phase !== "play" || s.round !== b.round) throw new Fail("STALE");
        const pending = s.pending[me.seat];
        if (pending) {
          if (pending === b.card) return { roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) };
          throw new Fail("BAD_STATE", "\u3053\u306E\u30E9\u30A6\u30F3\u30C9\u306E\u30AB\u30FC\u30C9\u306F\u6C7A\u5B9A\u6E08\u307F\u3067\u3059");
        }
        const next = engine(s, { type: "playCard", player: me.seat, card: b.card });
        return done(q, room.id, await applyBattle(q, room, players, s, next));
      });
    case "ack":
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid);
        if (b.matchNo !== room.match_no || typeof b.round !== "number") throw new Fail("STALE");
        const s = await loadState(q, room.id);
        const noop = async () => ({ roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) });
        if (!s || room.status !== "playing" || s.phase !== "reveal" || s.round !== b.round || s.acks?.[me.seat]) return noop();
        const next = engine(s, { type: "nextRound", player: me.seat });
        return done(q, room.id, await applyBattle(q, room, players, s, next));
      });
    case "timeout":
      return db.tx(async (q) => {
        const { room, players } = await enter(q, b.roomId, uid);
        if (b.matchNo !== room.match_no || b.phase !== "select" && b.phase !== "play" || typeof b.round !== "number") throw new Fail("STALE");
        const s = await loadState(q, room.id);
        const noop = async () => ({ roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) });
        if (!s || room.status !== "playing" || s.phase !== b.phase || s.round !== b.round || !s.deadlineAt) return noop();
        const wait = Math.ceil((Date.parse(s.deadlineAt) + TIMEOUT_GRACE_SECONDS * 1e3 - Date.now()) / 1e3);
        if (wait > 0) throw new Fail("TOO_EARLY", ERROR_MESSAGES.TOO_EARLY, wait);
        return done(q, room.id, await applyBattle(q, room, players, s, forceTimeout(s)));
      });
    case "resign":
      return db.tx(async (q) => {
        const { room, me } = await enter(q, b.roomId, uid);
        requirePlaying(room, b.matchNo);
        await q(`update public.wdb_rooms set status = 'finished', end_reason = 'resign', loser_seat = $2 where id = $1`, [room.id, me.seat]);
        return done(q, room.id);
      });
    case "claimAbandon":
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid);
        requirePlaying(room, b.matchNo);
        const opp = players.find((p) => p.seat !== me.seat);
        if (!opp) throw new Fail("BAD_STATE");
        if (opp.idle_seconds < GRACE_SECONDS) {
          const wait = GRACE_SECONDS - opp.idle_seconds;
          throw new Fail("TOO_EARLY", `\u76F8\u624B\u306E\u5FA9\u5E30\u3092\u5F85\u3063\u3066\u3044\u307E\u3059\uFF08\u3042\u3068${Math.ceil(wait / 60)}\u5206\uFF09`, wait);
        }
        await q(`update public.wdb_rooms set status = 'finished', end_reason = 'disconnect', loser_seat = $2 where id = $1`, [room.id, opp.seat]);
        return done(q, room.id);
      });
    case "rematch": {
      const mode = b.mode === null ? null : typeof b.mode === "string" && MODE_IDS.has(b.mode) ? b.mode : void 0;
      if (mode === void 0) throw new Fail("BAD_REQUEST");
      const data = mode ? await ctx.loadData() : null;
      if (data && mode && !isModeAvailable(data, mode).ok) throw new Fail("MODE_UNAVAILABLE");
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid);
        if (room.status !== "finished") throw new Fail("BAD_STATE");
        if (players.some((p) => p.left)) throw new Fail("BAD_STATE", "\u76F8\u624B\u306F\u30EB\u30FC\u30E0\u304B\u3089\u9000\u51FA\u3057\u307E\u3057\u305F");
        await q(`update public.wdb_players set rematch_mode = $3 where room_id = $1 and user_id = $2`, [room.id, uid, mode]);
        const after = players.map((p) => p.seat === me.seat ? { ...p, rematch_mode: mode } : p);
        if (data && after.length === 2 && after.every((p) => p.rematch_mode === mode)) {
          const s = await newMatch(q, data, room, after, mode);
          return done(q, room.id, s);
        }
        return done(q, room.id);
      });
    }
    case "leave":
      return db.tx(async (q) => {
        const { room, players, me } = await enter(q, b.roomId, uid, { allowExpired: true });
        if (room.status === "lobby") {
          if (room.host_id === uid) {
            await q(`update public.wdb_rooms set status = 'closed' where id = $1`, [room.id]);
          } else {
            await q(`delete from public.wdb_players where room_id = $1 and user_id = $2`, [room.id, uid]);
            await q(`delete from public.wdb_views where room_id = $1 and user_id = $2`, [room.id, uid]);
            await q(`update public.wdb_players set ready = false where room_id = $1`, [room.id]);
          }
        } else if (room.status === "playing") {
          await q(`update public.wdb_rooms set status = 'finished', end_reason = 'resign', loser_seat = $2 where id = $1`, [room.id, me.seat]);
          await q(`update public.wdb_players set left_at = now(), rematch_mode = null where room_id = $1 and user_id = $2`, [room.id, uid]);
        } else {
          await q(`update public.wdb_players set left_at = now(), rematch_mode = null where room_id = $1 and user_id = $2`, [room.id, uid]);
          await q(`update public.wdb_players set rematch_mode = null where room_id = $1`, [room.id]);
          if (players.every((p) => p.left || p.user_id === uid)) await q(`update public.wdb_rooms set status = 'closed' where id = $1`, [room.id]);
        }
        const rev = await commit(q, room.id);
        return { roomId: room.id, rev, notify: true };
      });
    case "ping":
      return db.tx(async (q) => {
        const { room } = await enter(q, b.roomId, uid, { allowExpired: true });
        return { roomId: room.id, rev: room.rev, notify: false };
      });
    case "view":
      return db.tx(async (q) => {
        const { room } = await enter(q, b.roomId, uid, { allowExpired: true });
        return { roomId: room.id, rev: room.rev, notify: false, view: await ownView(q, room.id, uid) };
      });
    default:
      throw new Fail("BAD_REQUEST");
  }
}

// src/i18n/enData.ts
var STAT_EN = {
  population: "Population",
  area: "Land area",
  density: "Population density",
  urban_pct: "Urban population share",
  age65_pct: "Share of people aged 65+",
  age014_pct: "Share of children aged 0-14",
  female_pct: "Female population share",
  migrants: "Immigrant population",
  gdp: "GDP",
  gdp_pc: "GDP per capita",
  exports: "Exports (goods & services)",
  imports: "Imports (goods & services)",
  manufacturing: "Manufacturing output",
  agri_value: "Agriculture, forestry & fishing output",
  inflation: "Inflation rate",
  trade_pct: "Trade (% of GDP)",
  remittances: "Remittances received",
  reserves: "Foreign reserves",
  fdi_in: "Foreign direct investment (inflows)",
  services_pct: "Services (% of GDP)",
  gdp_growth: "Economic growth rate",
  pop_growth: "Population growth rate",
  gdp_pc_growth: "GDP per capita growth",
  life_exp: "Life expectancy",
  fertility: "Fertility rate",
  unemployment: "Unemployment rate",
  birth_rate: "Birth rate (per 1,000 people)",
  death_rate: "Death rate (per 1,000 people)",
  infant_mort: "Infant mortality (per 1,000 births)",
  female_labor: "Female labor participation",
  tertiary_enroll: "University enrollment rate",
  physicians: "Doctors (per 1,000 people)",
  health_exp_pct: "Health spending (% of GDP)",
  internet: "Internet users",
  mobile: "Mobile subscriptions (per 100 people)",
  broadband: "Broadband subscriptions (per 100 people)",
  patents: "Patent applications (residents)",
  rd_pct: "R&D spending (% of GDP)",
  researchers: "Researchers (per million people)",
  articles: "Scientific articles",
  hightech_exports: "High-tech exports",
  tourist_arrivals: "International tourist arrivals",
  tourism_receipts: "Tourism revenue",
  departures: "Outbound travelers",
  tourism_expend: "Spending on travel abroad",
  air_passengers: "Air passengers (domestic airlines)",
  forest_area: "Forest area",
  forest_pct: "Forest cover",
  precipitation: "Annual precipitation",
  agri_land_pct: "Farmland share",
  arable_land: "Arable land",
  freshwater: "Renewable freshwater resources",
  protected_pct: "Protected land share",
  cereal_prod: "Cereal production (total)",
  cereal_yield: "Cereal yield (per hectare)",
  fish_capture: "Fish catch (wild)",
  fish_aqua: "Aquaculture production",
  renewable_pct: "Renewable energy share",
  electricity_access: "Access to electricity",
  co2: "CO2 emissions",
  resource_rents: "Natural resource rents (% of GDP)",
  mineral_rents: "Mineral rents (% of GDP)",
  ore_exports_pct: "Ores & metals (% of exports)",
  fuel_exports_pct: "Fuels (% of exports)",
  rice: "Rice production",
  wheat: "Wheat production",
  maize: "Corn production",
  barley: "Barley production",
  sorghum: "Sorghum production",
  millet: "Millet production",
  oats: "Oat production",
  rye: "Rye production",
  buckwheat: "Buckwheat production",
  quinoa: "Quinoa production",
  potatoes: "Potato production",
  sweet_potatoes: "Sweet potato production",
  cassava: "Cassava production",
  yams: "Yam production",
  taro: "Taro production",
  carrots: "Carrot & turnip production",
  tomatoes: "Tomato production",
  onions: "Onion production",
  cabbages: "Cabbage production",
  cucumbers: "Cucumber production",
  eggplants: "Eggplant production",
  chillies: "Chili & pepper production",
  garlic: "Garlic production",
  spinach: "Spinach production",
  lettuce: "Lettuce production",
  pumpkins: "Pumpkin & squash production",
  cauliflower: "Cauliflower & broccoli production",
  asparagus: "Asparagus production",
  green_peas: "Green pea production",
  mushrooms: "Mushroom production",
  ginger: "Ginger production",
  bananas: "Banana production",
  apples: "Apple production",
  grapes: "Grape production",
  mangoes: "Mango production",
  oranges: "Orange production",
  tangerines: "Tangerine production",
  lemons: "Lemon & lime production",
  grapefruit: "Grapefruit & pomelo production",
  pineapples: "Pineapple production",
  strawberries: "Strawberry production",
  watermelons: "Watermelon production",
  melons: "Melon production",
  avocados: "Avocado production",
  dates: "Date production",
  papayas: "Papaya production",
  pears: "Pear production",
  peaches: "Peach production",
  cherries: "Cherry production",
  kiwi: "Kiwi production",
  persimmons: "Persimmon production",
  plums: "Plum production",
  plantains: "Plantain production",
  soybeans: "Soybean production",
  sugarcane: "Sugarcane production",
  sugarbeet: "Sugar beet production",
  cotton: "Cotton production",
  rubber: "Natural rubber production",
  oil_palm: "Oil palm fruit production",
  groundnuts: "Peanut production",
  sunflower: "Sunflower seed production",
  rapeseed: "Rapeseed production",
  olives: "Olive production",
  coconuts: "Coconut production",
  tobacco: "Tobacco production",
  sesame: "Sesame production",
  almonds: "Almond production",
  walnuts: "Walnut production",
  cashews: "Cashew production",
  pistachios: "Pistachio production",
  chickpeas: "Chickpea production",
  lentils: "Lentil production",
  dry_beans: "Dry bean production",
  jute: "Jute production",
  coffee: "Coffee production",
  tea: "Tea production",
  cocoa: "Cocoa production",
  wine: "Wine production",
  beer: "Beer production",
  vanilla: "Vanilla production",
  pepper: "Black pepper production",
  cinnamon: "Cinnamon production",
  cloves: "Clove production",
  hops: "Hop production",
  honey: "Honey production",
  cattle: "Cattle",
  pigs: "Pigs",
  sheep: "Sheep",
  goats: "Goats",
  chickens: "Chickens",
  ducks: "Ducks",
  camels: "Camels",
  horses: "Horses",
  buffalo: "Water buffalo",
  milk: "Milk production",
  eggs: "Egg production",
  beef: "Beef production",
  pork: "Pork production",
  chicken_meat: "Chicken meat production",
  mutton: "Mutton production",
  wool: "Wool production",
  oil_prod: "Crude oil production",
  gas_prod: "Natural gas production",
  coal_prod: "Coal production",
  elec_gen: "Electricity generation",
  elec_cons: "Electricity consumption",
  hydro_gen: "Hydropower generation",
  nuclear_gen: "Nuclear power generation",
  solar_gen: "Solar power generation",
  wind_gen: "Wind power generation",
  oil_cons: "Oil consumption",
  gas_cons: "Natural gas consumption",
  coal_cons: "Coal consumption",
  gold: "Gold mining",
  silver: "Silver mining",
  copper: "Copper mining",
  iron_ore: "Iron ore mining",
  lithium: "Lithium mining",
  nickel: "Nickel mining",
  cobalt: "Cobalt mining",
  zinc: "Zinc mining",
  lead: "Lead mining",
  tin: "Tin mining",
  bauxite: "Bauxite mining",
  aluminum: "Aluminum smelting",
  platinum: "Platinum mining",
  rare_earths: "Rare earth mining",
  graphite: "Graphite mining",
  manganese: "Manganese mining",
  tungsten: "Tungsten mining",
  molybdenum: "Molybdenum mining",
  chromium: "Chromium mining",
  titanium: "Titanium ore (ilmenite) mining",
  phosphate: "Phosphate rock mining",
  potash: "Potash mining",
  salt: "Salt production",
  diamond_ind: "Industrial diamond mining",
  gemstones: "Gemstone mining",
  cement: "Cement production",
  steel: "Steel production",
  helium: "Helium production",
  gallium: "Gallium production",
  antimony: "Antimony mining",
  fluorspar: "Fluorspar mining",
  gypsum: "Gypsum mining",
  iodine: "Iodine production",
  whc_total: "World Heritage Sites",
  whc_cultural: "World Heritage Sites (cultural)",
  whc_natural: "World Heritage Sites (natural)"
};
var NOTE_EN = {
  "USGS \u304C\u56FD\u5225\u306B\u793A\u3057\u3066\u3044\u308B\u4E3B\u8981\u7523\u51FA\u56FD\u306E\u307F\u3092\u53CE\u9332\uFF08\u305D\u306E\u4ED6\u306E\u56FD\u306F\u30C7\u30FC\u30BF\u306A\u3057\u6271\u3044\uFF09": "Only major producers listed by USGS are included (other countries are treated as no data).",
  "\u8907\u6570\u56FD\u306B\u307E\u305F\u304C\u308B\u907A\u7523\u306F\u3001\u305D\u308C\u305E\u308C\u306E\u56FD\u30671\u4EF6\u3068\u3057\u3066\u6570\u3048\u308B": "Sites shared by several countries count once for each country.",
  "\u5973\u60271\u4EBA\u304C\u751F\u6DAF\u306B\u7523\u3080\u5B50\u3069\u3082\u306E\u6570\u306E\u63A8\u8A08": "Estimated number of children born per woman."
};
function yearLabelEn(label) {
  const m = label.match(/^(\d{4}-\d{2}-\d{2}) 時点（(\d{4})年の登録まで）$/);
  if (m) return `As of ${m[1]} (through ${m[2]} listings)`;
  return label;
}
var COUNTRY_EN_OVERRIDE = {
  USA: "United States",
  GBR: "United Kingdom",
  COG: "Congo",
  COD: "DR Congo",
  BIH: "Bosnia and Herzegovina",
  ATG: "Antigua and Barbuda",
  KNA: "St. Kitts and Nevis",
  VCT: "St. Vincent and the Grenadines",
  STP: "S\xE3o Tom\xE9 and Pr\xEDncipe",
  TTO: "Trinidad and Tobago",
  CIV: "C\xF4te d'Ivoire"
};
var CAPITAL_EN = {
  AFG: "Kabul",
  ALB: "Tirana",
  DZA: "Algiers",
  AND: "Andorra la Vella",
  AGO: "Luanda",
  ATG: "St. John's",
  ARG: "Buenos Aires",
  ARM: "Yerevan",
  AUS: "Canberra",
  AUT: "Vienna",
  AZE: "Baku",
  BHS: "Nassau",
  BHR: "Manama",
  BGD: "Dhaka",
  BRB: "Bridgetown",
  BLR: "Minsk",
  BEL: "Brussels",
  BLZ: "Belmopan",
  BEN: "Porto-Novo",
  BTN: "Thimphu",
  BOL: "Sucre",
  BIH: "Sarajevo",
  BWA: "Gaborone",
  BRA: "Bras\xEDlia",
  BRN: "Bandar Seri Begawan",
  BGR: "Sofia",
  BFA: "Ouagadougou",
  BDI: "Gitega",
  CPV: "Praia",
  KHM: "Phnom Penh",
  CMR: "Yaound\xE9",
  CAN: "Ottawa",
  CAF: "Bangui",
  TCD: "N'Djamena",
  CHL: "Santiago",
  CHN: "Beijing",
  COL: "Bogot\xE1",
  COM: "Moroni",
  COG: "Brazzaville",
  CRI: "San Jos\xE9",
  CIV: "Yamoussoukro",
  HRV: "Zagreb",
  CUB: "Havana",
  CYP: "Nicosia",
  CZE: "Prague",
  PRK: "Pyongyang",
  COD: "Kinshasa",
  DNK: "Copenhagen",
  DJI: "Djibouti",
  DMA: "Roseau",
  DOM: "Santo Domingo",
  ECU: "Quito",
  EGY: "Cairo",
  SLV: "San Salvador",
  GNQ: "Ciudad de la Paz",
  ERI: "Asmara",
  EST: "Tallinn",
  SWZ: "Mbabane",
  ETH: "Addis Ababa",
  FJI: "Suva",
  FIN: "Helsinki",
  FRA: "Paris",
  GAB: "Libreville",
  GMB: "Banjul",
  GEO: "Tbilisi",
  DEU: "Berlin",
  GHA: "Accra",
  GRC: "Athens",
  GRD: "St. George's",
  GTM: "Guatemala City",
  GIN: "Conakry",
  GNB: "Bissau",
  GUY: "Georgetown",
  HTI: "Port-au-Prince",
  HND: "Tegucigalpa",
  HUN: "Budapest",
  ISL: "Reykjav\xEDk",
  IND: "New Delhi",
  IDN: "Jakarta",
  IRN: "Tehran",
  IRQ: "Baghdad",
  IRL: "Dublin",
  ISR: "Jerusalem (international recognition disputed)",
  ITA: "Rome",
  JAM: "Kingston",
  JPN: "Tokyo",
  JOR: "Amman",
  KAZ: "Astana",
  KEN: "Nairobi",
  KIR: "Tarawa",
  KWT: "Kuwait City",
  KGZ: "Bishkek",
  LAO: "Vientiane",
  LVA: "Riga",
  LBN: "Beirut",
  LSO: "Maseru",
  LBR: "Monrovia",
  LBY: "Tripoli",
  LIE: "Vaduz",
  LTU: "Vilnius",
  LUX: "Luxembourg",
  MDG: "Antananarivo",
  MWI: "Lilongwe",
  MYS: "Kuala Lumpur",
  MDV: "Mal\xE9",
  MLI: "Bamako",
  MLT: "Valletta",
  MHL: "Majuro",
  MRT: "Nouakchott",
  MUS: "Port Louis",
  MEX: "Mexico City",
  FSM: "Palikir",
  MCO: "Monaco",
  MNG: "Ulaanbaatar",
  MNE: "Podgorica",
  MAR: "Rabat",
  MOZ: "Maputo",
  MMR: "Naypyidaw",
  NAM: "Windhoek",
  NRU: "Yaren (seat of government)",
  NPL: "Kathmandu",
  NLD: "Amsterdam",
  NZL: "Wellington",
  NIC: "Managua",
  NER: "Niamey",
  NGA: "Abuja",
  MKD: "Skopje",
  NOR: "Oslo",
  OMN: "Muscat",
  PAK: "Islamabad",
  PLW: "Ngerulmud",
  PAN: "Panama City",
  PNG: "Port Moresby",
  PRY: "Asunci\xF3n",
  PER: "Lima",
  PHL: "Manila",
  POL: "Warsaw",
  PRT: "Lisbon",
  QAT: "Doha",
  KOR: "Seoul",
  MDA: "Chi\u0219in\u0103u",
  ROU: "Bucharest",
  RUS: "Moscow",
  RWA: "Kigali",
  KNA: "Basseterre",
  LCA: "Castries",
  VCT: "Kingstown",
  WSM: "Apia",
  SMR: "San Marino",
  STP: "S\xE3o Tom\xE9",
  SAU: "Riyadh",
  SEN: "Dakar",
  SRB: "Belgrade",
  SYC: "Victoria",
  SLE: "Freetown",
  SGP: "Singapore",
  SVK: "Bratislava",
  SVN: "Ljubljana",
  SLB: "Honiara",
  SOM: "Mogadishu",
  ZAF: "Pretoria",
  SSD: "Juba",
  ESP: "Madrid",
  LKA: "Sri Jayawardenepura Kotte",
  SDN: "Khartoum",
  SUR: "Paramaribo",
  SWE: "Stockholm",
  CHE: "Bern",
  SYR: "Damascus",
  TJK: "Dushanbe",
  THA: "Bangkok",
  TLS: "Dili",
  TGO: "Lom\xE9",
  TON: "Nuku'alofa",
  TTO: "Port of Spain",
  TUN: "Tunis",
  TUR: "Ankara",
  TKM: "Ashgabat",
  TUV: "Funafuti",
  UGA: "Kampala",
  UKR: "Kyiv",
  ARE: "Abu Dhabi",
  GBR: "London",
  TZA: "Dodoma",
  USA: "Washington, D.C.",
  URY: "Montevideo",
  UZB: "Tashkent",
  VUT: "Port Vila",
  VEN: "Caracas",
  VNM: "Hanoi",
  YEM: "Sana'a",
  ZMB: "Lusaka",
  ZWE: "Harare",
  VAT: "Vatican City",
  PSE: "Ramallah (seat of the Palestinian Authority)"
};
var CONTINENT_EN = {
  "\u30A2\u30B8\u30A2": "Asia",
  "\u30A2\u30D5\u30EA\u30AB": "Africa",
  "\u30AA\u30BB\u30A2\u30CB\u30A2": "Oceania",
  "\u30E8\u30FC\u30ED\u30C3\u30D1": "Europe",
  "\u5317\u30A2\u30E1\u30EA\u30AB": "North America",
  "\u5357\u30A2\u30E1\u30EA\u30AB": "South America"
};
var REGION_EN = {
  "\u30AA\u30FC\u30B9\u30C8\u30E9\u30E9\u30B7\u30A2": "Australasia",
  "\u30AB\u30EA\u30D6": "Caribbean",
  "\u30DD\u30EA\u30CD\u30B7\u30A2": "Polynesia",
  "\u30DF\u30AF\u30ED\u30CD\u30B7\u30A2": "Micronesia",
  "\u30E1\u30E9\u30CD\u30B7\u30A2": "Melanesia",
  "\u4E2D\u592E\u30A2\u30B8\u30A2": "Central Asia",
  "\u4E2D\u592E\u30A2\u30E1\u30EA\u30AB": "Central America",
  "\u4E2D\u90E8\u30A2\u30D5\u30EA\u30AB": "Middle Africa",
  "\u5317\u30A2\u30D5\u30EA\u30AB": "Northern Africa",
  "\u5317\u30A2\u30E1\u30EA\u30AB": "Northern America",
  "\u5317\u30E8\u30FC\u30ED\u30C3\u30D1": "Northern Europe",
  "\u5357\u30A2\u30B8\u30A2": "Southern Asia",
  "\u5357\u30A2\u30E1\u30EA\u30AB": "South America",
  "\u5357\u30E8\u30FC\u30ED\u30C3\u30D1": "Southern Europe",
  "\u5357\u90E8\u30A2\u30D5\u30EA\u30AB": "Southern Africa",
  "\u6771\u30A2\u30B8\u30A2": "Eastern Asia",
  "\u6771\u30A2\u30D5\u30EA\u30AB": "Eastern Africa",
  "\u6771\u30E8\u30FC\u30ED\u30C3\u30D1": "Eastern Europe",
  "\u6771\u5357\u30A2\u30B8\u30A2": "South-eastern Asia",
  "\u897F\u30A2\u30B8\u30A2": "Western Asia",
  "\u897F\u30A2\u30D5\u30EA\u30AB": "Western Africa",
  "\u897F\u30E8\u30FC\u30ED\u30C3\u30D1": "Western Europe"
};
var CATEGORY_EN = {
  basic: "Basics",
  economy: "Economy",
  growth: "Growth",
  grain: "Grains",
  vegetable: "Vegetables & tubers",
  fruit: "Fruit",
  crop: "Crops",
  luxury: "Beverages & spices",
  livestock: "Livestock",
  fishery: "Fishery",
  mineral: "Minerals",
  energy: "Energy",
  society: "Society",
  tech: "Technology",
  tourism: "Tourism",
  nature: "Nature"
};
var GROUP_EN = {
  A: "Population, area & economy",
  B: "Agriculture, livestock & fishery",
  C: "Minerals & energy",
  D: "Society, technology, tourism & nature"
};
var AXIS_EN = {
  scale: "Size",
  economy: "Economy",
  agri: "Farming",
  resource: "Resources",
  tech: "Tech",
  tourism: "Tourism"
};
var SOURCE_EN = {
  worldbank: { name: "World Bank, World Development Indicators (WDI)", license: "CC BY 4.0 (some indicators follow the terms of the original source)" },
  faostat: { name: "FAO FAOSTAT (crop and livestock production)", license: "CC BY 4.0" },
  eia: { name: "U.S. Energy Information Administration (EIA), International Energy Data", license: "U.S. government work (public domain, attribution required)" },
  usgs: { name: "U.S. Geological Survey (USGS), Mineral Commodity Summaries 2026 data release", license: "U.S. government work (public domain, attribution required)" },
  unesco: { name: "UNESCO World Heritage List (UNESCO Open Data: whc001)", license: "CC BY-SA 4.0" }
};

// src/i18n/localizeData.ts
function localizeRaw(raw, lang) {
  if (lang === "ja") return raw;
  const meta = raw.meta;
  return {
    values: raw.values,
    countries: raw.countries.map((c) => ({
      ...c,
      ja: COUNTRY_EN_OVERRIDE[c.iso3] ?? c.en,
      capital: c.capital === null ? null : CAPITAL_EN[c.iso3] ?? c.capital,
      continent: CONTINENT_EN[c.continent] ?? c.continent,
      region: REGION_EN[c.region] ?? c.region
    })),
    stats: raw.stats.map((s) => ({
      ...s,
      ja: STAT_EN[s.id] ?? s.en,
      note: s.note ? NOTE_EN[s.note] ?? s.note : s.note,
      yearLabel: s.yearLabel ? yearLabelEn(s.yearLabel) : s.yearLabel
    })),
    meta: {
      ...meta,
      radarAxes: meta.radarAxes.map((a) => ({ ...a, ja: AXIS_EN[a.id] ?? a.ja })),
      categories: meta.categories.map((c) => ({ ...c, ja: CATEGORY_EN[c.id] ?? c.ja })),
      groups: Object.fromEntries(Object.entries(meta.groups).map(([k, v]) => [k, GROUP_EN[k] ?? v])),
      sources: Object.fromEntries(Object.entries(meta.sources).map(([k, v]) => [k, { ...v, ja: SOURCE_EN[k]?.name ?? v.ja, license: SOURCE_EN[k]?.license ?? v.license }]))
    }
  };
}

// src/data/dataset.ts
var DataSet = class _DataSet {
  meta;
  countries;
  stats;
  values;
  countryMap = /* @__PURE__ */ new Map();
  statMap = /* @__PURE__ */ new Map();
  categoryMap = /* @__PURE__ */ new Map();
  rankCache = /* @__PURE__ */ new Map();
  raw;
  constructor(raw) {
    this.raw = raw;
    this.meta = raw.meta;
    this.countries = raw.countries;
    this.stats = raw.stats;
    this.values = raw.values;
    for (const c of raw.countries) this.countryMap.set(c.iso3, c);
    for (const s of raw.stats) this.statMap.set(s.id, s);
    for (const c of raw.meta.categories) this.categoryMap.set(c.id, c);
  }
  /** 表示名を指定の言語に置き換えた DataSet（日本語ならそのまま） */
  localized(lang) {
    return lang === "ja" ? this : new _DataSet(localizeRaw(this.raw, lang));
  }
  country(iso2) {
    const c = this.countryMap.get(iso2);
    if (!c) throw new Error(`unknown country ${iso2}`);
    return c;
  }
  stat(id) {
    const s = this.statMap.get(id);
    if (!s) throw new Error(`unknown stat ${id}`);
    return s;
  }
  /** 丸め前の値。欠損は undefined（0 とは区別する） */
  value(statId, iso2) {
    return this.values[statId]?.v[iso2];
  }
  isEstimated(statId, iso2) {
    return this.values[statId]?.e?.includes(iso2) ?? false;
  }
  /** 大きい順のランキング（欠損国は含まない） */
  ranking(statId) {
    return this.rankData(statId).list;
  }
  rank(statId, iso2) {
    const d = this.rankData(statId);
    const e = d.byIso.get(iso2);
    return e ? { rank: e.rank, n: d.list.length } : null;
  }
  rankData(statId) {
    let d = this.rankCache.get(statId);
    if (!d) {
      const v = this.values[statId]?.v ?? {};
      const items = Object.entries(v).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
      const list = [];
      let prevVal = null;
      let prevRank = 0;
      items.forEach(([iso2, value], i) => {
        const rank = prevVal !== null && value === prevVal ? prevRank : i + 1;
        list.push({ iso: iso2, value, rank });
        prevVal = value;
        prevRank = rank;
      });
      d = { list, byIso: new Map(list.map((e) => [e.iso, e])) };
      this.rankCache.set(statId, d);
    }
    return d;
  }
  categoryJa(cat) {
    return this.categoryMap.get(cat)?.ja ?? cat;
  }
  groupOf(statId) {
    return this.categoryMap.get(this.stat(statId).cat)?.group ?? "D";
  }
  sourceLabel(s) {
    const base = this.meta.sources[s.src]?.ja ?? s.src;
    if (!(s.srcOrg && s.src === "worldbank")) return base;
    let org = s.srcOrg.replace(/,?\s*(url|uri):?\s*\S+/gi, "").replace(/\s+/g, " ").trim().replace(/[.,;]$/, "");
    if (org.length > 70) org = org.slice(0, 68) + "\u2026";
    return t(`${base}\uFF08\u539F\u51FA\u5178: ${org}\uFF09`, `${base} (original source: ${org})`);
  }
  yearLabel(s) {
    return s.yearLabel || t(`${s.year}\u5E74`, String(s.year));
  }
};
export {
  DataSet,
  handle
};
