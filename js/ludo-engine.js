/**
 * Pure deterministic Ludo game engine.
 * No DOM or browser globals so it runs identically in browser and Node.js tests.
 */

export const COLORS = ['ruby', 'emerald', 'saffron', 'sapphire'];

export const COLOR_META = {
  ruby: {
    id: 'ruby',
    name: 'Red',
    shape: 'diamond',
    startIndex: 0,
    yardCells: [
      [1.5, 1.5],
      [3.5, 1.5],
      [1.5, 3.5],
      [3.5, 3.5],
    ],
    homeEntryFrom: [0, 7],
    homeColumn: [
      [1, 7],
      [2, 7],
      [3, 7],
      [4, 7],
      [5, 7],
    ],
    finishCluster: [
      [6.42, 7.0],
      [6.42, 6.62],
      [6.42, 7.38],
      [6.78, 7.0],
    ],
    arrowFrom: [0, 7],
    arrowDir: 'right',
    trianglePoints: '6,6 7.5,7.5 6,9',
  },
  emerald: {
    id: 'emerald',
    name: 'Green',
    shape: 'triangle',
    startIndex: 13,
    yardCells: [
      [10.5, 1.5],
      [12.5, 1.5],
      [10.5, 3.5],
      [12.5, 3.5],
    ],
    homeEntryFrom: [7, 0],
    homeColumn: [
      [7, 1],
      [7, 2],
      [7, 3],
      [7, 4],
      [7, 5],
    ],
    finishCluster: [
      [7.5, 6.42],
      [7.12, 6.42],
      [7.88, 6.42],
      [7.5, 6.78],
    ],
    arrowFrom: [7, 0],
    arrowDir: 'down',
    trianglePoints: '6,6 9,6 7.5,7.5',
  },
  saffron: {
    id: 'saffron',
    name: 'Yellow',
    shape: 'circle',
    startIndex: 26,
    yardCells: [
      [10.5, 10.5],
      [12.5, 10.5],
      [10.5, 12.5],
      [12.5, 12.5],
    ],
    homeEntryFrom: [14, 7],
    homeColumn: [
      [13, 7],
      [12, 7],
      [11, 7],
      [10, 7],
      [9, 7],
    ],
    finishCluster: [
      [8.58, 7.0],
      [8.58, 6.62],
      [8.58, 7.38],
      [8.22, 7.0],
    ],
    arrowFrom: [14, 7],
    arrowDir: 'left',
    trianglePoints: '9,6 9,9 7.5,7.5',
  },
  sapphire: {
    id: 'sapphire',
    name: 'Blue',
    shape: 'square',
    startIndex: 39,
    yardCells: [
      [1.5, 10.5],
      [3.5, 10.5],
      [1.5, 12.5],
      [3.5, 12.5],
    ],
    homeEntryFrom: [7, 14],
    homeColumn: [
      [7, 13],
      [7, 12],
      [7, 11],
      [7, 10],
      [7, 9],
    ],
    finishCluster: [
      [7.5, 8.58],
      [7.12, 8.58],
      [7.88, 8.58],
      [7.5, 8.22],
    ],
    arrowFrom: [7, 14],
    arrowDir: 'up',
    trianglePoints: '6,9 9,9 7.5,7.5',
  },
};

// 52-cell clockwise outer track on a 15x15 grid (col, row).
export const MAIN_TRACK = [
  // Ruby arm (0..4)
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  // Emerald left side going up (5..10)
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  // Top middle (11)
  [7, 0],
  // Emerald right side going down (12..17)
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  // Saffron top side going right (18..23)
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  // Right middle (24)
  [14, 7],
  // Saffron bottom side going left (25..30)
  [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  // Sapphire right side going down (31..36)
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  // Bottom middle (37)
  [7, 14],
  // Sapphire left side going up (38..43)
  [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  // Ruby bottom side going left (44..49)
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  // Left middle (50) & wrap (51)
  [0, 7], [0, 6],
];

// 4 start squares + 4 star squares (8 steps ahead of each start).
export const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_TRACK_INDICES = new Set([8, 21, 34, 47]);

export const FINISH_POS = 56;
export const HOME_COL_START = 51;
export const TOKENS_PER_PLAYER = 4;

export const DICE_MODES = ['bag', 'fair', 'director'];
export const MATCH_FORMATS = ['classic', 'open', 'sprint', 'rush'];
export const BOT_STYLES = ['hunter', 'sprinter', 'guardian'];
export const RUSH_DURATION_SEC = 300;

export const DICE_MODE_LABELS = {
  bag: 'Smooth Bag',
  fair: 'Classic Fair',
  director: 'Party Director',
};

export const MATCH_FORMAT_LABELS = {
  classic: 'Classic (4 tokens)',
  open: 'Fast Start (1 out)',
  sprint: 'Sprint (2 tokens)',
  rush: '5m Rush (Score)',
};

export const BOT_STYLE_LABELS = {
  hunter: 'Hunter',
  sprinter: 'Sprinter',
  guardian: 'Guardian',
};

export const DEFAULT_RULES = {
  tripleSixForfeit: true,
  autoMoveSingle: true,
  captureBonus: true,
  finishBonus: true,
  turnTimerSec: 10, // 0 = off, or 10 / 15 / 20 / 30
  diceMode: 'bag',
  matchFormat: 'classic',
  captureToHome: false,
  chargeEnabled: false,
  blockadeEnabled: false,
  firstWinnerEnds: false,
  teamMode: false,
  seatsLocked: false,
  allowBots: false,
};

export const TEAM_PARTNER = {
  ruby: 'saffron',
  saffron: 'ruby',
  emerald: 'sapphire',
  sapphire: 'emerald',
};

export function areTeammates(state, colorA, colorB) {
  if (!state?.rules?.teamMode || !colorA || !colorB || colorA === colorB) return false;
  return TEAM_PARTNER[colorA] === colorB;
}

const DEFAULT_BOT_STYLE_BY_COLOR = {
  ruby: 'hunter',
  emerald: 'hunter',
  saffron: 'sprinter',
  sapphire: 'guardian',
};

export const MAX_CHARGE = 3;

export function getFormatTokenCount(state) {
  return state?.rules?.matchFormat === 'sprint' ? 2 : TOKENS_PER_PLAYER;
}

export function getFinishedTokenCount(state, color) {
  const limit = getFormatTokenCount(state);
  let count = 0;
  for (let i = 0; i < limit; i += 1) {
    if (state.tokens[color][i] === FINISH_POS) count += 1;
  }
  return count;
}

export function getPlayerProgress(state, color) {
  const limit = getFormatTokenCount(state);
  let sum = 0;
  for (let i = 0; i < limit; i += 1) {
    const pos = state.tokens[color][i];
    sum += pos < 0 ? 0 : pos + 1;
  }
  return sum;
}

function createEmptyHistogram() {
  return {
    ruby: [0, 0, 0, 0, 0, 0],
    emerald: [0, 0, 0, 0, 0, 0],
    saffron: [0, 0, 0, 0, 0, 0],
    sapphire: [0, 0, 0, 0, 0, 0],
  };
}

function createEmptyZeroMap() {
  return { ruby: 0, emerald: 0, saffron: 0, sapphire: 0 };
}

function createEmptyNemesis() {
  return {
    ruby: createEmptyZeroMap(),
    emerald: createEmptyZeroMap(),
    saffron: createEmptyZeroMap(),
    sapphire: createEmptyZeroMap(),
  };
}

function shuffleInPlace(arr, rng) {
  const rand = rng || Math.random;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function createFreshDiceBags(rng = null) {
  const bags = {};
  for (const c of COLORS) {
    bags[c] = shuffleInPlace([1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6], rng);
  }
  return bags;
}

function createFreshDirector() {
  return {
    mode: 'build', // 'build' | 'peak' | 'cooldown'
    cooldownTurns: 0,
    turnsSinceEvent: 0,
  };
}

function createFreshTelemetry() {
  return {
    rollHistogram: createEmptyHistogram(),
    yardDrought: createEmptyZeroMap(),
    longestDrought: createEmptyZeroMap(),
    nemesis: createEmptyNemesis(),
    lastCapturer: { ruby: null, emerald: null, saffron: null, sapphire: null },
    leaderColor: null,
    leadChanges: 0,
    minRankWhilePlaying: { ruby: 1, emerald: 1, saffron: 1, sapphire: 1 },
    captureStreak: createEmptyZeroMap(),
    biggestHeartbreak: null,
    score: createEmptyZeroMap(),
    stakes: {
      hunterTargets: [],
      preyTokens: [],
      matchPointDice: [],
      homePointDice: [],
      escapeNeeded: false,
      clutchSix: false,
      level: 'normal',
    },
  };
}

function ensureSeatBotStyles(state) {
  for (const c of COLORS) {
    const seat = state.seats[c];
    if (seat && !BOT_STYLES.includes(seat.botStyle)) {
      seat.botStyle = DEFAULT_BOT_STYLE_BY_COLOR[c];
    }
  }
}

function ensureExtendedState(state) {
  if (!state.rules) state.rules = { ...DEFAULT_RULES };
  for (const [k, v] of Object.entries(DEFAULT_RULES)) {
    if (state.rules[k] === undefined) state.rules[k] = v;
  }
  if (!state.diceBags) state.diceBags = createFreshDiceBags();
  if (!state.charge) state.charge = createEmptyZeroMap();
  if (!state.director) state.director = createFreshDirector();
  if (!state.telemetry) state.telemetry = createFreshTelemetry();
  if (state.pendingChoice === undefined) state.pendingChoice = null;
  ensureSeatBotStyles(state);
}

/**
 * Returns global track index (0..51) for a player's relative token position,
 * or null if the token is in the yard, home column, or finished.
 */
export function getGlobalTrackIndex(color, pos) {
  if (pos < 0 || pos >= HOME_COL_START) return null;
  return (COLOR_META[color].startIndex + pos) % 52;
}

/**
 * Returns [col, row] center coordinates (in 0..15 board grid space) for a token.
 * Note: yardCells and finishCluster already represent cell centers.
 * Track and homeColumn cells are integers whose centers are (col + 0.5, row + 0.5).
 */
export function getTokenGridCoords(color, tokenIndex, pos) {
  const meta = COLOR_META[color];
  if (pos < 0) {
    const [cx, cy] = meta.yardCells[tokenIndex];
    return [cx + 0.5, cy + 0.5];
  }
  if (pos >= FINISH_POS) {
    return meta.finishCluster[tokenIndex];
  }
  if (pos >= HOME_COL_START) {
    const [c, r] = meta.homeColumn[pos - HOME_COL_START];
    return [c + 0.5, r + 0.5];
  }
  const idx = getGlobalTrackIndex(color, pos);
  const [c, r] = MAIN_TRACK[idx];
  return [c + 0.5, r + 0.5];
}

/**
 * Builds the exact ordered path of grid coordinates between fromPos and toPos
 * so the UI can animate step-by-step hops.
 */
export function getMovePathCoords(color, tokenIndex, fromPos, toPos) {
  const steps = [];
  if (fromPos < 0 && toPos === 0) {
    steps.push(getTokenGridCoords(color, tokenIndex, 0));
    return steps;
  }
  if (fromPos >= 0 && toPos >= 0 && toPos < fromPos) {
    const startIdx = COLOR_META[color].startIndex;
    for (let p = fromPos + 1; p <= 51; p += 1) {
      const [c, r] = MAIN_TRACK[(startIdx + p) % 52];
      steps.push([c + 0.5, r + 0.5]);
    }
    for (let p = 0; p <= toPos; p += 1) {
      steps.push(getTokenGridCoords(color, tokenIndex, p));
    }
    return steps;
  }
  for (let p = fromPos + 1; p <= toPos; p += 1) {
    steps.push(getTokenGridCoords(color, tokenIndex, p));
  }
  return steps;
}

export function createLobbyState(ownerId = 'local-owner') {
  return {
    phase: 'lobby', // 'lobby' | 'playing' | 'finished'
    seq: 1,
    rules: { ...DEFAULT_RULES },
    seats: {
      ruby: { color: 'ruby', type: 'human', ownerId, label: '', botStyle: 'hunter' },
      emerald: { color: 'emerald', type: 'empty', ownerId: null, label: '', botStyle: 'hunter' },
      saffron: { color: 'saffron', type: 'bot', ownerId: null, label: 'Bot', botStyle: 'sprinter' },
      sapphire: { color: 'sapphire', type: 'empty', ownerId: null, label: '', botStyle: 'guardian' },
    },
    tokens: createFreshTokens(),
    turnOrder: [],
    currentColor: 'ruby',
    turnPhase: 'roll', // 'roll' | 'choose_die' | 'move'
    dice: null,
    pendingChoice: null,
    consecutiveSixes: 0,
    rankings: [],
    lastEvent: null,
    lastMove: null,
    rollCount: 0,
    capturesCount: createEmptyZeroMap(),
    charge: createEmptyZeroMap(),
    diceBags: createFreshDiceBags(),
    director: createFreshDirector(),
    telemetry: createFreshTelemetry(),
  };
}

export function createFreshTokens(format = 'classic') {
  const mk = () => {
    if (format === 'open' || format === 'rush') return [0, -1, -1, -1];
    if (format === 'sprint') return [-1, -1, FINISH_POS, FINISH_POS];
    return [-1, -1, -1, -1];
  };
  return {
    ruby: mk(),
    emerald: mk(),
    saffron: mk(),
    sapphire: mk(),
  };
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function activeSeatColors(state) {
  return COLORS.filter((c) => state.seats[c].type !== 'empty');
}

function getRankOrderByProgress(state) {
  const order = state.turnOrder.length ? state.turnOrder : activeSeatColors(state);
  const scored = order.map((c) => ({
    color: c,
    rankIdx: state.rankings.indexOf(c),
    prog: getPlayerProgress(state, c),
  }));
  scored.sort((a, b) => {
    if (a.rankIdx !== -1 || b.rankIdx !== -1) {
      if (a.rankIdx === -1) return 1;
      if (b.rankIdx === -1) return -1;
      return a.rankIdx - b.rankIdx;
    }
    return b.prog - a.prog;
  });
  return scored;
}

function updateLeaderAndRanks(state) {
  const ranked = getRankOrderByProgress(state);
  if (ranked.length === 0) return false;
  const top = ranked[0];
  const prevLeader = state.telemetry.leaderColor;
  let leadChanged = false;
  if (top.prog > 0) {
    if (prevLeader !== null && prevLeader !== top.color) {
      state.telemetry.leadChanges += 1;
      leadChanged = true;
    }
    state.telemetry.leaderColor = top.color;
  }
  if (state.rollCount >= state.turnOrder.length * 2 && top.prog > 0) {
    let currentRank = 1;
    ranked.forEach((entry, idx) => {
      if (idx > 0) {
        const prev = ranked[idx - 1];
        const tied = entry.rankIdx === -1 && prev.rankIdx === -1 && entry.prog === prev.prog;
        if (!tied) currentRank = idx + 1;
      }
      if (currentRank > (state.telemetry.minRankWhilePlaying[entry.color] || 1)) {
        state.telemetry.minRankWhilePlaying[entry.color] = currentRank;
      }
    });
  }
  return leadChanged;
}

export function startGame(state, rng = null) {
  const next = cloneState(state);
  ensureExtendedState(next);
  const active = activeSeatColors(next);
  if (active.length < 2) {
    return { state, error: 'At least 2 active seats are needed to start.' };
  }
  if (next.rules.teamMode) {
    const teamA = active.filter((c) => c === 'ruby' || c === 'saffron');
    const teamB = active.filter((c) => c === 'emerald' || c === 'sapphire');
    if (active.length !== 4 || teamA.length !== 2 || teamB.length !== 2) {
      return { state, error: 'Team 2v2 mode requires all 4 seats active (Red & Yellow vs Green & Blue).' };
    }
  }
  next.phase = 'playing';
  next.tokens = createFreshTokens(next.rules.matchFormat);
  next.turnOrder = active;
  next.currentColor = active[0];
  next.turnPhase = 'roll';
  next.dice = null;
  next.pendingChoice = null;
  next.consecutiveSixes = 0;
  next.rankings = [];
  next.lastMove = null;
  next.rollCount = 0;
  next.capturesCount = createEmptyZeroMap();
  next.charge = createEmptyZeroMap();
  next.diceBags = createFreshDiceBags(rng);
  next.director = createFreshDirector();
  next.telemetry = createFreshTelemetry();
  if (next.rules.matchFormat === 'open' || next.rules.matchFormat === 'rush') {
    for (const c of active) {
      next.telemetry.score[c] = 1;
    }
  }
  next.telemetry.stakes = getRollStakes(next, next.currentColor);
  const formatLabel = MATCH_FORMAT_LABELS[next.rules.matchFormat] || 'Classic';
  const diceLabel = DICE_MODE_LABELS[next.rules.diceMode] || 'Smooth Bag';
  next.lastEvent = {
    type: 'game_start',
    color: next.currentColor,
    message: `${COLOR_META[next.currentColor].name} starts (${formatLabel}, ${diceLabel}).`,
  };
  next.seq += 1;
  return { state: next, error: null };
}

export function resetToLobby(state) {
  const next = cloneState(state);
  ensureExtendedState(next);
  next.phase = 'lobby';
  next.tokens = createFreshTokens(next.rules.matchFormat);
  next.turnOrder = [];
  next.currentColor = activeSeatColors(next)[0] || COLORS[0];
  next.turnPhase = 'roll';
  next.dice = null;
  next.pendingChoice = null;
  next.consecutiveSixes = 0;
  next.rankings = [];
  next.lastMove = null;
  next.rollCount = 0;
  next.capturesCount = createEmptyZeroMap();
  next.charge = createEmptyZeroMap();
  next.diceBags = createFreshDiceBags();
  next.director = createFreshDirector();
  next.telemetry = createFreshTelemetry();
  next.lastEvent = {
    type: 'lobby',
    color: null,
    message: 'Back in the lobby. Configure seats and start when ready.',
  };
  next.seq += 1;
  return next;
}

function getOpponentCountsAtGlobal(state, color, gIdx) {
  const hits = [];
  const countsByColor = {};
  const limit = getFormatTokenCount(state);
  for (const other of activeSeatColors(state)) {
    if (other === color || areTeammates(state, color, other)) continue;
    let c = 0;
    for (let i = 0; i < limit; i += 1) {
      const oPos = state.tokens[other][i];
      if (getGlobalTrackIndex(other, oPos) === gIdx) {
        hits.push({ color: other, tokenIndex: i });
        c += 1;
      }
    }
    if (c > 0) countsByColor[other] = c;
  }
  const hasBlockade = Boolean(state.rules?.blockadeEnabled) &&
    Object.values(countsByColor).some((cnt) => cnt >= 2);
  return { hits, hasBlockade };
}

export function getBlockadedSquares(state) {
  if (!state?.rules?.blockadeEnabled) return [];
  const map = new Map();
  const limit = getFormatTokenCount(state);
  for (const color of activeSeatColors(state)) {
    for (let i = 0; i < limit; i += 1) {
      const pos = state.tokens[color][i];
      const gIdx = getGlobalTrackIndex(color, pos);
      if (gIdx === null || SAFE_TRACK_INDICES.has(gIdx)) continue;
      const key = `${gIdx}:${color}`;
      const entry = map.get(key) || { globalIdx: gIdx, color, count: 0 };
      entry.count += 1;
      map.set(key, entry);
    }
  }
  return [...map.values()].filter((e) => e.count >= 2);
}

function isTargetBlockaded(state, color, targetPos) {
  if (!state.rules?.blockadeEnabled) return false;
  const gIdx = getGlobalTrackIndex(color, targetPos);
  if (gIdx === null || SAFE_TRACK_INDICES.has(gIdx)) return false;
  return getOpponentCountsAtGlobal(state, color, gIdx).hasBlockade;
}

export function isHomeUnlocked(state, color) {
  if (!state?.rules?.captureToHome) return true;
  return (state.capturesCount?.[color] || 0) > 0;
}

export function getLegalMoves(state, color, dice) {
  if (!dice || dice < 1 || dice > 6) return [];
  const list = [];
  const arr = state.tokens[color];
  const limit = getFormatTokenCount(state);
  const homeUnlocked = isHomeUnlocked(state, color);
  for (let i = 0; i < limit; i += 1) {
    const pos = arr[i];
    if (pos === FINISH_POS) continue;
    if (pos === -1) {
      if (dice === 6) {
        if (isTargetBlockaded(state, color, 0)) continue;
        list.push({ tokenIndex: i, fromPos: -1, toPos: 0, entersPlay: true, captures: getCaptureTargets(state, color, 0), finishes: false });
      }
      continue;
    }
    let target = pos + dice;
    if (target >= HOME_COL_START && !homeUnlocked) {
      if (target === HOME_COL_START) continue;
      target -= 52;
    }
    if (target > FINISH_POS) continue;
    if (isTargetBlockaded(state, color, target)) continue;
    list.push({
      tokenIndex: i,
      fromPos: pos,
      toPos: target,
      entersPlay: false,
      captures: getCaptureTargets(state, color, target),
      finishes: target === FINISH_POS,
    });
  }
  return list;
}

function getCaptureTargets(state, color, targetPos) {
  const gIdx = getGlobalTrackIndex(color, targetPos);
  if (gIdx === null || SAFE_TRACK_INDICES.has(gIdx)) return [];
  const { hits, hasBlockade } = getOpponentCountsAtGlobal(state, color, gIdx);
  if (hasBlockade) return [];
  return hits;
}

function allActiveTokensInYard(state, color) {
  const limit = getFormatTokenCount(state);
  let hasActiveUnfinished = false;
  for (let i = 0; i < limit; i += 1) {
    const pos = state.tokens[color][i];
    if (pos === FINISH_POS) continue;
    hasActiveUnfinished = true;
    if (pos >= 0) return false;
  }
  return hasActiveUnfinished;
}

function canOpponentReachStep(state, other, oPos, dist) {
  if (oPos < 0 || oPos >= HOME_COL_START) return false;
  const target = oPos + dist;
  if (target < HOME_COL_START) return true;
  return Boolean(state.rules?.captureToHome) && !isHomeUnlocked(state, other) && target !== HOME_COL_START;
}

/**
 * Pure pre-roll stakes scanner so every player (and voice room) sees live
 * capture opportunities, revenge setups, threats, and match-point rolls.
 */
export function getRollStakes(state, color = state.currentColor) {
  const empty = {
    hunterTargets: [],
    preyTokens: [],
    matchPointDice: [],
    homePointDice: [],
    escapeNeeded: false,
    clutchSix: false,
    level: 'normal',
  };
  if (!state || state.phase !== 'playing' || !color || !state.seats?.[color]) return empty;
  if (state.seats[color].type === 'empty') return empty;

  const limit = getFormatTokenCount(state);
  const finishedBefore = getFinishedTokenCount(state, color);
  const lastCap = state.telemetry?.lastCapturer?.[color] || null;
  const hunterTargets = [];
  const matchPointDice = new Set();
  const homePointDice = new Set();
  const seenTargets = new Set();

  const sixForfeits = Boolean(state.rules?.tripleSixForfeit) && (state.consecutiveSixes || 0) >= 2;
  for (let d = 1; d <= 6; d += 1) {
    if (d === 6 && sixForfeits) continue;
    const legal = getLegalMoves(state, color, d);
    for (const move of legal) {
      if (move.finishes) {
        homePointDice.add(d);
        if (finishedBefore + 1 >= limit) {
          matchPointDice.add(d);
        }
      }
      if (move.captures.length > 0) {
        for (const hit of move.captures) {
          const targetPos = state.tokens[hit.color][hit.tokenIndex];
          const targetGlobalIdx = getGlobalTrackIndex(hit.color, targetPos);
          const key = `${d}:${hit.color}:${hit.tokenIndex}`;
          if (!seenTargets.has(key)) {
            seenTargets.add(key);
            hunterTargets.push({
              die: d,
              tokenIndex: move.tokenIndex,
              targetColor: hit.color,
              targetTokenIndex: hit.tokenIndex,
              targetGlobalIdx,
              targetPos,
              isRevenge: lastCap === hit.color,
            });
          }
        }
      }
    }
  }

  const preyTokens = [];
  const myStackCounts = new Map();
  if (state.rules?.blockadeEnabled) {
    for (let i = 0; i < limit; i += 1) {
      const p = state.tokens[color][i];
      if (p >= 0 && p < HOME_COL_START) {
        const g = getGlobalTrackIndex(color, p);
        myStackCounts.set(g, (myStackCounts.get(g) || 0) + 1);
      }
    }
  }
  for (let i = 0; i < limit; i += 1) {
    const pos = state.tokens[color][i];
    if (pos < 0 || pos >= HOME_COL_START) continue;
    const gIdx = getGlobalTrackIndex(color, pos);
    if (gIdx === null || SAFE_TRACK_INDICES.has(gIdx)) continue;
    if (state.rules?.blockadeEnabled && (myStackCounts.get(gIdx) || 0) >= 2) continue;
    let threatCount = 0;
    let nearestDie = 7;
    for (const other of activeSeatColors(state)) {
      if (other === color || areTeammates(state, color, other) || state.rankings?.includes(other)) continue;
      for (let j = 0; j < limit; j += 1) {
        const oPos = state.tokens[other][j];
        if (oPos < 0 || oPos >= HOME_COL_START) continue;
        const oIdx = getGlobalTrackIndex(other, oPos);
        const dist = (gIdx - oIdx + 52) % 52;
        if (dist >= 1 && dist <= 6 && canOpponentReachStep(state, other, oPos, dist)) {
          threatCount += 1;
          if (dist < nearestDie) nearestDie = dist;
        }
      }
    }
    if (threatCount > 0) {
      preyTokens.push({ tokenIndex: i, globalIdx: gIdx, threatCount, nearestDie });
    }
  }

  const escapeNeeded = allActiveTokensInYard(state, color);
  const clutchSix = Boolean(state.rules?.tripleSixForfeit) && state.consecutiveSixes >= 2;
  const drought = state.telemetry?.yardDrought?.[color] || 0;
  const mpArr = [...matchPointDice].sort((a, b) => a - b);
  const hpArr = [...homePointDice].sort((a, b) => a - b);

  let level = 'normal';
  if (mpArr.length > 0 || clutchSix || hunterTargets.some((t) => t.isRevenge)) {
    level = 'clutch';
  } else if (hunterTargets.length > 0 || hpArr.length > 0 || (escapeNeeded && drought >= 3)) {
    level = 'high';
  }

  return {
    hunterTargets,
    preyTokens,
    matchPointDice: mpArr,
    homePointDice: hpArr,
    escapeNeeded,
    clutchSix,
    level,
  };
}

export function isPlayerFinished(state, color) {
  const limit = getFormatTokenCount(state);
  for (let i = 0; i < limit; i += 1) {
    if (state.tokens[color][i] !== FINISH_POS) return false;
  }
  return true;
}

function nextActiveColor(state, afterColor) {
  const order = state.turnOrder.length ? state.turnOrder : activeSeatColors(state);
  const start = order.indexOf(afterColor);
  for (let offset = 1; offset <= order.length; offset += 1) {
    const candidate = order[(start + offset) % order.length];
    if (!state.rankings.includes(candidate)) return candidate;
  }
  return afterColor;
}

function advanceTurn(next, color) {
  next.dice = null;
  next.pendingChoice = null;
  next.consecutiveSixes = 0;
  next.telemetry.captureStreak[color] = 0;
  next.turnPhase = 'roll';
  next.currentColor = nextActiveColor(next, color);
}

function pickWeightedFace(weights, rng) {
  const rand = rng || Math.random;
  let total = 0;
  for (let i = 0; i < 6; i += 1) total += Math.max(0, weights[i]);
  let r = rand() * total;
  for (let i = 0; i < 6; i += 1) {
    r -= Math.max(0, weights[i]);
    if (r <= 0) return i + 1;
  }
  return 6;
}

function drawDieValue(next, color, rng = null) {
  const rand = rng || Math.random;
  const mode = next.rules?.diceMode || 'bag';

  if (mode === 'fair') {
    return Math.floor(rand() * 6) + 1;
  }

  if (mode === 'bag') {
    if (!next.diceBags) next.diceBags = createFreshDiceBags(rand);
    if (!Array.isArray(next.diceBags[color]) || next.diceBags[color].length === 0) {
      next.diceBags[color] = shuffleInPlace([1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6], rand);
    } else if (next.diceBags[color].length <= 3) {
      next.diceBags[color].push(1, 2, 3, 4, 5, 6);
      shuffleInPlace(next.diceBags[color], rand);
    }
    return next.diceBags[color].pop();
  }

  // 'director' (Party Director mode)
  const dir = next.director;
  const preStakes = getRollStakes(next, color);
  const drought = next.telemetry.yardDrought[color] || 0;

  // Hard escape safety valve (Party Director only): never leave a trapped player past 8 rolls.
  if (preStakes.escapeNeeded && drought >= 8) {
    return 6;
  }

  if (dir.cooldownTurns > 0) {
    dir.mode = 'cooldown';
    dir.cooldownTurns -= 1;
    return Math.floor(rand() * 6) + 1;
  }

  if (preStakes.escapeNeeded && drought >= 4) {
    const chance = Math.min(0.65, 0.24 + (drought - 4) * 0.11);
    if (rand() < chance) return 6;
  }

  const ranked = getRankOrderByProgress(next).filter((e) => e.rankIdx === -1);
  const leaderProg = ranked.length > 0 ? ranked[0].prog : 0;
  const myProg = getPlayerProgress(next, color);
  const trailingGap = leaderProg - myProg;

  const isPeak = dir.turnsSinceEvent >= 7 || trailingGap >= 45;
  dir.mode = isPeak ? 'peak' : 'build';

  if (!isPeak) {
    return Math.floor(rand() * 6) + 1;
  }

  // Bounded nudges only; never removes any face or breaks triple-6 cliffhanger.
  const weights = [1, 1, 1, 1, 1, 1];
  for (const t of preStakes.hunterTargets) {
    weights[t.die - 1] += t.isRevenge ? 0.35 : 0.28;
  }
  if (trailingGap >= 30 && next.consecutiveSixes < 2) {
    weights[5] += 0.32;
  }
  return pickWeightedFace(weights, rand);
}

function detectNearMiss(preStakes, rolledValue) {
  if (!preStakes) return null;
  if (preStakes.matchPointDice.length > 0 && !preStakes.matchPointDice.includes(rolledValue)) {
    const close = preStakes.matchPointDice.find((d) => Math.abs(d - rolledValue) === 1);
    if (close !== undefined) {
      return { kind: 'match_point', needed: close, rolled: rolledValue };
    }
  }
  if (preStakes.hunterTargets.length > 0 && !preStakes.hunterTargets.some((t) => t.die === rolledValue)) {
    const close = preStakes.hunterTargets.find((t) => Math.abs(t.die - rolledValue) === 1);
    if (close) {
      return { kind: 'capture', needed: close.die, targetColor: close.targetColor, rolled: rolledValue };
    }
  }
  return null;
}

function awardCharge(next, color, amount = 1) {
  if (!next.rules?.chargeEnabled) return false;
  const prev = next.charge[color] || 0;
  const updated = Math.min(MAX_CHARGE, prev + amount);
  next.charge[color] = updated;
  return prev < MAX_CHARGE && updated >= MAX_CHARGE;
}

export function applyChoiceRoll(state, rng = null) {
  if (state.phase !== 'playing' || state.turnPhase !== 'roll') {
    return { state, error: 'Cannot use Focus Roll right now.', event: null };
  }
  if (!state.rules?.chargeEnabled) {
    return { state, error: 'Focus Charge is disabled for this match.', event: null };
  }
  const color = state.currentColor;
  if ((state.charge?.[color] || 0) < MAX_CHARGE) {
    return { state, error: 'Need 3 Focus Charge to roll two dice.', event: null };
  }
  const next = cloneState(state);
  ensureExtendedState(next);
  next.charge[color] = 0;
  const prevCooldown = next.director?.cooldownTurns || 0;
  const preStakes = getRollStakes(next, color);
  const drought = next.telemetry?.yardDrought?.[color] || 0;
  const d1 = drawDieValue(next, color, rng);
  let d2 = drawDieValue(next, color, rng);
  if (next.rules?.diceMode === 'director') {
    if (prevCooldown > 0) {
      next.director.cooldownTurns = prevCooldown - 1;
    }
    if (d1 === 6 && d2 === 6 && preStakes.escapeNeeded && drought >= 8) {
      const rand = rng || Math.random;
      d2 = Math.floor(rand() * 6) + 1;
    }
  }
  const sixForfeits = Boolean(next.rules?.tripleSixForfeit) && (next.consecutiveSixes || 0) >= 2;
  const legal1 = d1 === 6 && sixForfeits ? [] : getLegalMoves(next, color, d1);
  const legal2 = d2 === 6 && sixForfeits ? [] : getLegalMoves(next, color, d2);
  next.pendingChoice = {
    dice: [d1, d2],
    legalCounts: [legal1.length, legal2.length],
    hasCapture: [
      legal1.some((m) => m.captures.length > 0),
      legal2.some((m) => m.captures.length > 0),
    ],
    hasFinish: [
      legal1.some((m) => m.finishes),
      legal2.some((m) => m.finishes),
    ],
  };
  next.turnPhase = 'choose_die';
  const event = {
    type: 'choice_roll',
    color,
    diceOptions: [d1, d2],
    message: `${COLOR_META[color].name} used Focus Roll: choose ${d1} or ${d2}.`,
  };
  next.lastEvent = event;
  next.seq += 1;
  return { state: next, error: null, event };
}

export function selectChoiceDie(state, optionIndex) {
  if (state.phase !== 'playing' || state.turnPhase !== 'choose_die' || !state.pendingChoice) {
    return { state, error: 'No die choice is active.', event: null };
  }
  if (optionIndex !== 0 && optionIndex !== 1) {
    return { state, error: 'Invalid die choice.', event: null };
  }
  const chosenValue = state.pendingChoice.dice[optionIndex];
  const prepared = cloneState(state);
  prepared.pendingChoice = null;
  prepared.turnPhase = 'roll';
  return applyRollInternal(prepared, chosenValue, null, true);
}

export function applyRoll(state, rollValue, rng = null) {
  return applyRollInternal(state, rollValue, rng, false);
}

function applyRollInternal(state, rollValue, rng = null, fromChoice = false) {
  if (state.phase !== 'playing' || state.turnPhase !== 'roll') {
    return { state, error: 'Cannot roll right now.', event: null };
  }
  const next = cloneState(state);
  ensureExtendedState(next);
  const color = next.currentColor;
  const name = COLOR_META[color].name;
  const preStakes = getRollStakes(next, color);

  const value =
    typeof rollValue === 'number' && rollValue >= 1 && rollValue <= 6
      ? Math.floor(rollValue)
      : drawDieValue(next, color, rng);

  next.dice = value;
  next.rollCount += 1;
  next.telemetry.rollHistogram[color][value - 1] += 1;
  next.director.turnsSinceEvent += 1;

  if (preStakes.escapeNeeded) {
    if (value === 6) {
      next.telemetry.yardDrought[color] = 0;
    } else {
      const nextDrought = (next.telemetry.yardDrought[color] || 0) + 1;
      next.telemetry.yardDrought[color] = nextDrought;
      if (nextDrought > (next.telemetry.longestDrought[color] || 0)) {
        next.telemetry.longestDrought[color] = nextDrought;
      }
    }
  } else {
    next.telemetry.yardDrought[color] = 0;
  }

  const nearMiss = detectNearMiss(preStakes, value);
  const sixCount = value === 6 ? next.consecutiveSixes + 1 : 0;
  next.consecutiveSixes = sixCount;

  if (next.rules.tripleSixForfeit && sixCount >= 3) {
    next.director.cooldownTurns = Math.max(next.director.cooldownTurns, next.turnOrder.length * 2);
    next.director.turnsSinceEvent = 0;
    const event = {
      type: 'triple_six',
      color,
      dice: value,
      suspense: preStakes.level,
      nearMiss: null,
      message: `${name} rolled three 6s in a row. Turn passes.`,
    };
    advanceTurn(next, color);
    next.telemetry.stakes = getRollStakes(next, next.currentColor);
    next.lastEvent = event;
    next.seq += 1;
    return { state: next, error: null, event };
  }

  const legal = getLegalMoves(next, color, value);
  if (legal.length === 0) {
    const chargeReady = !fromChoice ? awardCharge(next, color, 1) : false;
    let message = `${name} rolled ${value}, no legal moves. Turn passes.`;
    if (nearMiss) {
      message =
        nearMiss.kind === 'match_point'
          ? `${name} rolled ${value} (missed the winning ${nearMiss.needed} by 1).`
          : `${name} rolled ${value} (missed ${COLOR_META[nearMiss.targetColor].name} by 1).`;
    } else if (chargeReady) {
      message = `${name} rolled ${value}, no moves. Focus Roll charged.`;
    }
    const event = {
      type: 'no_moves',
      color,
      dice: value,
      suspense: preStakes.level,
      nearMiss,
      chargeReady,
      message,
    };
    advanceTurn(next, color);
    next.telemetry.stakes = getRollStakes(next, next.currentColor);
    next.lastEvent = event;
    next.seq += 1;
    return { state: next, error: null, event };
  }

  next.turnPhase = 'move';
  let message =
    legal.length === 1
      ? `${name} rolled ${value}. Move token ${legal[0].tokenIndex + 1}.`
      : `${name} rolled ${value}. Choose a highlighted token.`;
  if (nearMiss) {
    message =
      nearMiss.kind === 'match_point'
        ? `${name} rolled ${value} (missed winning ${nearMiss.needed} by 1).`
        : `${name} rolled ${value} (missed capturing ${COLOR_META[nearMiss.targetColor].name} by 1).`;
  }
  const event = {
    type: 'rolled',
    color,
    dice: value,
    suspense: preStakes.level,
    nearMiss,
    legalTokenIndices: legal.map((m) => m.tokenIndex),
    message,
  };
  next.lastEvent = event;
  next.seq += 1;
  return { state: next, error: null, event };
}

export function applyMove(state, tokenIndex) {
  if (state.phase !== 'playing' || state.turnPhase !== 'move' || !state.dice) {
    return { state, error: 'Cannot move right now.', event: null };
  }
  const color = state.currentColor;
  const legal = getLegalMoves(state, color, state.dice);
  const chosen = legal.find((m) => m.tokenIndex === tokenIndex);
  if (!chosen) {
    return { state, error: 'That token cannot make a legal move.', event: null };
  }

  const next = cloneState(state);
  ensureExtendedState(next);
  const name = COLOR_META[color].name;
  const rolledValue = next.dice;
  const stepsMoved =
    chosen.fromPos < 0
      ? 1
      : chosen.toPos < chosen.fromPos
        ? chosen.toPos + 52 - chosen.fromPos
        : chosen.toPos - chosen.fromPos;

  next.tokens[color][tokenIndex] = chosen.toPos;
  next.telemetry.score[color] = (next.telemetry.score[color] || 0) + stepsMoved;

  const capturedNames = [];
  let isRevenge = false;
  let chargeReadyVictim = false;
  const victimPrevPositions = [];

  if (chosen.captures.length > 0) {
    for (const hit of chosen.captures) {
      const lostPos = next.tokens[hit.color][hit.tokenIndex];
      victimPrevPositions.push({ color: hit.color, tokenIndex: hit.tokenIndex, fromPos: lostPos });
      if (!next.telemetry.biggestHeartbreak || lostPos > next.telemetry.biggestHeartbreak.lostPos) {
        next.telemetry.biggestHeartbreak = {
          attacker: color,
          victim: hit.color,
          lostPos,
        };
      }
      if (next.telemetry.lastCapturer[color] === hit.color) {
        isRevenge = true;
        next.telemetry.lastCapturer[color] = null;
      }
      next.telemetry.lastCapturer[hit.color] = color;
      next.telemetry.nemesis[color][hit.color] = (next.telemetry.nemesis[color][hit.color] || 0) + 1;
      next.tokens[hit.color][hit.tokenIndex] = -1;
      next.capturesCount[color] = (next.capturesCount[color] || 0) + 1;
      next.telemetry.score[color] = (next.telemetry.score[color] || 0) + 15;
      if (awardCharge(next, hit.color, 1)) {
        chargeReadyVictim = true;
      }
      capturedNames.push(COLOR_META[hit.color].name);
      if (lostPos >= 35) {
        next.director.cooldownTurns = Math.max(next.director.cooldownTurns, next.turnOrder.length * 2);
      }
    }
    next.telemetry.captureStreak[color] = (next.telemetry.captureStreak[color] || 0) + 1;
    next.director.turnsSinceEvent = 0;
  }

  if (chosen.finishes) {
    next.telemetry.score[color] = (next.telemetry.score[color] || 0) + 25;
    next.director.turnsSinceEvent = 0;
    const finCount = getFinishedTokenCount(next, color);
    if (finCount >= getFormatTokenCount(next) - 1) {
      next.director.cooldownTurns = Math.max(next.director.cooldownTurns, next.turnOrder.length);
    }
  }

  const isRush = next.rules?.matchFormat === 'rush';
  const playerDone = isPlayerFinished(next, color);
  if (playerDone && !next.rankings.includes(color)) {
    if (isRush) {
      next.telemetry.score[color] = (next.telemetry.score[color] || 0) + 50;
    }
    next.rankings.push(color);
  }

  const leadChanged = updateLeaderAndRanks(next);
  if (leadChanged) {
    next.director.turnsSinceEvent = 0;
  }

  const captureStreak = next.telemetry.captureStreak[color] || 0;

  next.lastMove = {
    color,
    tokenIndex,
    fromPos: chosen.fromPos,
    toPos: chosen.toPos,
    dice: rolledValue,
    captured: chosen.captures,
    capturedFrom: victimPrevPositions,
    finishedToken: chosen.finishes,
    isRevenge,
    captureStreak,
    seq: next.seq + 1,
  };

  // Check if match is over (first winner, team completion, or <= 1 unfinished player).
  const unfinished = next.turnOrder.filter((c) => !next.rankings.includes(c));
  const partner = TEAM_PARTNER[color];
  const quickWon = Boolean(next.rules?.firstWinnerEnds) && next.rankings.length >= 1;
  const teamWon =
    Boolean(next.rules?.teamMode) &&
    Boolean(partner) &&
    ((playerDone && next.rankings.includes(partner)) || quickWon);

  if (quickWon || teamWon || unfinished.length <= 1) {
    if (teamWon && partner && !next.rankings.includes(partner)) {
      next.rankings.push(partner);
    }
    const remainingUnfinished = next.turnOrder.filter((c) => !next.rankings.includes(c));
    const remainingSorted = remainingUnfinished
      .slice()
      .sort((a, b) =>
        isRush
          ? (next.telemetry.score[b] || 0) - (next.telemetry.score[a] || 0) ||
            getPlayerProgress(next, b) - getPlayerProgress(next, a)
          : getPlayerProgress(next, b) - getPlayerProgress(next, a)
      );
    for (const rem of remainingSorted) {
      next.rankings.push(rem);
    }
    next.phase = 'finished';
    next.turnPhase = 'roll';
    next.dice = null;
    next.pendingChoice = null;
    next.telemetry.stakes = getRollStakes(next, next.rankings[0]);
    const winner = COLOR_META[next.rankings[0]].name;
    const partnerName = partner ? COLOR_META[partner].name : '';
    const event = {
      type: 'match_finished',
      color: next.rankings[0],
      rankings: next.rankings,
      teamWon,
      leadChanged,
      isRevenge,
      captureStreak,
      message: teamWon
        ? `${winner} & ${partnerName} win the 2v2 match.`
        : `${winner} wins the match.`,
    };
    next.lastEvent = event;
    next.seq += 1;
    return { state: next, error: null, event };
  }

  const bonusReasons = [];
  if (rolledValue === 6 && !playerDone) bonusReasons.push('rolled 6');
  if (chosen.captures.length > 0 && next.rules.captureBonus && !playerDone) bonusReasons.push('capture');
  if (chosen.finishes && next.rules.finishBonus && !playerDone) bonusReasons.push('home');

  const gIdx = getGlobalTrackIndex(color, chosen.toPos);
  const landedSafe = gIdx !== null && STAR_TRACK_INDICES.has(gIdx);

  let eventType = 'moved';
  let summary = `${name} moved ${rolledValue}.`;
  if (playerDone) {
    eventType = 'player_finished';
    summary = `${name} brought all tokens home.`;
  } else if (chosen.captures.length > 0) {
    eventType = 'capture';
    summary = isRevenge
      ? `${name} got revenge on ${capturedNames.join(' and ')}. Bonus roll.`
      : `${name} captured ${capturedNames.join(' and ')}. Bonus roll.`;
    if (captureStreak >= 2) {
      summary = `${name} ${captureStreak}x capture streak on ${capturedNames.join(' and ')}. Bonus roll.`;
    }
  } else if (chosen.finishes) {
    eventType = 'home';
    summary = `${name} reached home. Bonus roll.`;
  } else if (chosen.entersPlay) {
    eventType = 'enter';
    summary = `${name} entered the track. Roll again.`;
  } else if (landedSafe) {
    eventType = 'safe';
    summary = `${name} landed on a safe star.`;
  }
  if (leadChanged && eventType === 'moved') {
    summary = `${name} moved ${rolledValue} and took the lead.`;
  }

  if (bonusReasons.length > 0 && !playerDone) {
    next.dice = null;
    next.turnPhase = 'roll';
    if (rolledValue !== 6) {
      next.consecutiveSixes = 0;
    }
  } else {
    advanceTurn(next, color);
  }

  next.telemetry.stakes = getRollStakes(next, next.currentColor);

  const event = {
    type: eventType,
    color,
    dice: rolledValue,
    bonus: bonusReasons.length > 0 && !playerDone,
    captured: chosen.captures,
    capturedFrom: victimPrevPositions,
    landedSafe,
    isRevenge,
    captureStreak,
    leadChanged,
    chargeReadyVictim,
    message: summary,
  };
  next.lastEvent = event;
  next.seq += 1;
  return { state: next, error: null, event };
}

export function finishRushMatch(state) {
  if (!state || state.phase !== 'playing') {
    return { state, error: 'Match is not active.', event: null };
  }
  const next = cloneState(state);
  ensureExtendedState(next);
  const teamMode = Boolean(next.rules?.teamMode);
  const unfinished = next.turnOrder.filter((c) => !next.rankings.includes(c));
  const getTeamScore = (c) => {
    const p = TEAM_PARTNER[c];
    return (next.telemetry.score[c] || 0) + (p ? next.telemetry.score[p] || 0 : 0);
  };
  unfinished.sort((a, b) => {
    if (teamMode) {
      const tDiff = getTeamScore(b) - getTeamScore(a);
      if (tDiff !== 0) return tDiff;
    }
    const sDiff = (next.telemetry.score[b] || 0) - (next.telemetry.score[a] || 0);
    if (sDiff !== 0) return sDiff;
    const pDiff = getPlayerProgress(next, b) - getPlayerProgress(next, a);
    if (pDiff !== 0) return pDiff;
    return (next.capturesCount[b] || 0) - (next.capturesCount[a] || 0);
  });
  for (const rem of unfinished) {
    next.rankings.push(rem);
  }
  next.phase = 'finished';
  next.turnPhase = 'roll';
  next.dice = null;
  next.pendingChoice = null;
  const winnerColor = next.rankings[0];
  next.telemetry.stakes = getRollStakes(next, winnerColor);
  const winner = COLOR_META[winnerColor].name;
  const partner = TEAM_PARTNER[winnerColor];
  const partnerName = partner ? COLOR_META[partner].name : '';
  const topScore = teamMode ? getTeamScore(winnerColor) : next.telemetry.score[winnerColor] || 0;
  const event = {
    type: 'match_finished',
    color: winnerColor,
    rankings: next.rankings,
    teamWon: teamMode,
    rushExpired: true,
    message: teamMode
      ? `Time up! ${winner} & ${partnerName} win Rush (${topScore} pts).`
      : `Time up! ${winner} wins Rush with ${topScore} pts.`,
  };
  next.lastEvent = event;
  next.seq += 1;
  return { state: next, error: null, event };
}

/**
 * Computes the exact probability that at least one active opponent can capture
 * `color`'s token at `gIdx` on their next single roll (without peeking at hidden bags).
 */
function getExactCaptureProbability(state, color, gIdx, myCountAtSquare = 1) {
  if (gIdx === null || SAFE_TRACK_INDICES.has(gIdx)) return 0;
  if (state.rules?.blockadeEnabled && myCountAtSquare >= 2) return 0;

  let probSafe = 1;
  for (const other of activeSeatColors(state)) {
    if (other === color || areTeammates(state, color, other) || state.rankings?.includes(other)) continue;
    const hitFaces = new Set();
    for (const oPos of state.tokens[other]) {
      if (oPos < 0 || oPos >= HOME_COL_START) continue;
      const oIdx = getGlobalTrackIndex(other, oPos);
      const dist = (gIdx - oIdx + 52) % 52;
      if (dist >= 1 && dist <= 6 && canOpponentReachStep(state, other, oPos, dist)) {
        hitFaces.add(dist);
      }
    }
    if (hitFaces.size > 0) {
      probSafe *= 1 - hitFaces.size / 6;
    }
  }
  return 1 - probSafe;
}

function getOpponentBlockadeSet(state, color) {
  const blocked = new Set();
  if (!state.rules?.blockadeEnabled) return blocked;
  const counts = new Map();
  for (const other of activeSeatColors(state)) {
    if (other === color || areTeammates(state, color, other) || state.rankings?.includes(other)) continue;
    for (const oPos of state.tokens[other]) {
      if (oPos < 0 || oPos >= HOME_COL_START) continue;
      const gIdx = getGlobalTrackIndex(other, oPos);
      if (gIdx === null || SAFE_TRACK_INDICES.has(gIdx)) continue;
      const key = `${gIdx}:${other}`;
      const n = (counts.get(key) || 0) + 1;
      counts.set(key, n);
      if (n >= 2) blocked.add(gIdx);
    }
  }
  return blocked;
}

/**
 * Shallow-clones only fields mutated during fast bot lookahead.
 */
function cloneForSim(state) {
  return {
    phase: state.phase,
    rules: state.rules,
    seats: state.seats,
    turnOrder: state.turnOrder,
    rankings: state.rankings ? state.rankings.slice() : [],
    currentColor: state.currentColor,
    turnPhase: state.turnPhase,
    dice: state.dice,
    consecutiveSixes: state.consecutiveSixes || 0,
    capturesCount: state.capturesCount ? { ...state.capturesCount } : createEmptyZeroMap(),
    charge: state.charge ? { ...state.charge } : createEmptyZeroMap(),
    tokens: {
      ruby: state.tokens.ruby.slice(),
      emerald: state.tokens.emerald.slice(),
      saffron: state.tokens.saffron.slice(),
      sapphire: state.tokens.sapphire.slice(),
    },
    telemetry: state.telemetry,
  };
}

function applyMoveFast(state, color, move) {
  const next = cloneForSim(state);
  next.tokens[color][move.tokenIndex] = move.toPos;

  if (move.captures.length > 0) {
    next.capturesCount[color] = (next.capturesCount[color] || 0) + move.captures.length;
    for (const hit of move.captures) {
      next.tokens[hit.color][hit.tokenIndex] = -1;
      if (next.rules?.chargeEnabled) {
        next.charge[hit.color] = Math.min(MAX_CHARGE, (next.charge[hit.color] || 0) + 1);
      }
    }
  }

  const limit = getFormatTokenCount(next);
  let finishedCount = 0;
  for (let i = 0; i < limit; i += 1) {
    if (next.tokens[color][i] === FINISH_POS) finishedCount += 1;
  }
  const playerDone = finishedCount >= limit;
  if (playerDone && !next.rankings.includes(color)) {
    next.rankings.push(color);
  }

  const unfinished = next.turnOrder.filter((c) => !next.rankings.includes(c));
  const partner = TEAM_PARTNER[color];
  const quickWon = Boolean(next.rules?.firstWinnerEnds) && next.rankings.length >= 1;
  const teamWon =
    Boolean(next.rules?.teamMode) &&
    Boolean(partner) &&
    ((playerDone && next.rankings.includes(partner)) || quickWon);
  if (quickWon || teamWon || unfinished.length <= 1) {
    next.phase = 'finished';
    next.dice = null;
    next.turnPhase = 'roll';
    return {
      state: next,
      grantsBonus: false,
      playerDone,
      matchWon: teamWon ? true : next.rankings[0] === color,
    };
  }

  const rolled = state.dice;
  const grantsBonus =
    !playerDone &&
    (rolled === 6 ||
      (move.captures.length > 0 && Boolean(next.rules?.captureBonus)) ||
      (move.finishes && Boolean(next.rules?.finishBonus)));

  if (grantsBonus) {
    next.dice = null;
    next.turnPhase = 'roll';
    if (rolled !== 6) next.consecutiveSixes = 0;
  } else {
    next.dice = null;
    next.consecutiveSixes = 0;
    next.turnPhase = 'roll';
    next.currentColor = nextActiveColor(next, color);
  }
  return { state: next, grantsBonus, playerDone, matchWon: false };
}

/**
 * Monotonic pip-equivalent bot profiles (1 unit = 1 square of progress):
 *   Yard = 0, Track 0..50 = 21..71, Home col 51..55 = 78..85.5, Finish = 92..94.
 * Strictly increasing values ensure entering home column and finishing always
 * dominate risky track camping, while keeping Hunter/Sprinter/Guardian distinct.
 */
const BOT_WEIGHTS = {
  hunter: {
    yardVal: 21,
    bonusTempo: 6.0,
    riskMult: 0.85,
    finishedValue: 92,
    homeColBase: 77,
    homeColStep: 1.5,
    safeBonus: 4.5,
    shieldBonus: 5.8,
    safeAmbush: 0.45,
    riskAmbush: 0.08,
    spreadBonus: 1.55,
    oppDamageWeight: 1.04,
    leaderFocus: 1.24,
    revengeBonus: 2.2,
    bonusLeafValue: 5.5,
  },
  sprinter: {
    yardVal: 21,
    bonusTempo: 5.5,
    riskMult: 0.8,
    finishedValue: 94,
    homeColBase: 79,
    homeColStep: 1.6,
    safeBonus: 4.2,
    shieldBonus: 5.2,
    safeAmbush: 0.18,
    riskAmbush: 0.0,
    spreadBonus: 1.45,
    oppDamageWeight: 1.0,
    leaderFocus: 1.15,
    revengeBonus: 0.6,
    bonusLeafValue: 5.5,
  },
  guardian: {
    yardVal: 21,
    bonusTempo: 6.5,
    riskMult: 1.08,
    finishedValue: 92,
    homeColBase: 78,
    homeColStep: 1.5,
    safeBonus: 5.6,
    shieldBonus: 7.4,
    safeAmbush: 0.28,
    riskAmbush: 0.0,
    spreadBonus: 1.5,
    oppDamageWeight: 1.0,
    leaderFocus: 1.15,
    revengeBonus: 0.7,
    bonusLeafValue: 5.0,
  },
};

function evaluateColorEquity(state, color, w) {
  const limit = getFormatTokenCount(state);
  const tokens = state.tokens[color];
  const oppBlockades = getOpponentBlockadeSet(state, color);
  const chargeRelief =
    state.rules?.chargeEnabled && (state.charge?.[color] || 0) < MAX_CHARGE ? 1.5 : 0;

  // Count friendly stacks per global track index for Pair Shield safety.
  const myCounts = new Map();
  for (let i = 0; i < limit; i += 1) {
    const pos = tokens[i];
    if (pos >= 0 && pos < HOME_COL_START) {
      const gIdx = getGlobalTrackIndex(color, pos);
      myCounts.set(gIdx, (myCounts.get(gIdx) || 0) + 1);
    }
  }

  // Build lookup of capturable enemy pip value at each global track index.
  const activeOpps = activeSeatColors(state).filter(
    (c) => c !== color && !areTeammates(state, color, c) && !state.rankings?.includes(c)
  );
  const enemyValueAtGlobal = new Map();
  for (const other of activeOpps) {
    for (const oPos of state.tokens[other]) {
      if (oPos < 0 || oPos >= HOME_COL_START) continue;
      const gIdx = getGlobalTrackIndex(other, oPos);
      if (gIdx === null || SAFE_TRACK_INDICES.has(gIdx) || oppBlockades.has(gIdx)) continue;
      const prev = enemyValueAtGlobal.get(gIdx) || 0;
      enemyValueAtGlobal.set(gIdx, prev + (w.yardVal + oPos + 4));
    }
  }

  let value = 0;
  let activeOutCount = 0;
  let homeSinkFaces = 0;
  const shieldedSquares = new Set();

  for (let i = 0; i < limit; i += 1) {
    const pos = tokens[i];
    if (pos < 0) continue;

    if (pos === FINISH_POS) {
      value += w.finishedValue;
      continue;
    }

    activeOutCount += 1;

    if (pos >= HOME_COL_START) {
      value += w.homeColBase + (pos - HOME_COL_START) * w.homeColStep;
      homeSinkFaces += Math.max(0, FINISH_POS - pos);
      continue;
    }

    const gIdx = getGlobalTrackIndex(color, pos);
    const myStack = myCounts.get(gIdx) || 1;
    const isSafe = SAFE_TRACK_INDICES.has(gIdx);
    const isShielded = Boolean(state.rules?.blockadeEnabled) && !isSafe && myStack >= 2;

    // Strictly linear pip progress from 21 (pos 0) to 71 (pos 50).
    value += w.yardVal + pos;

    // Only pay for safety or shields when at least one enemy is within 12 valid track steps.
    let enemyNear = false;
    for (const other of activeOpps) {
      for (const oPos of state.tokens[other]) {
        if (oPos < 0 || oPos >= HOME_COL_START) continue;
        const oIdx = getGlobalTrackIndex(other, oPos);
        const dist = (gIdx - oIdx + 52) % 52;
        if (dist >= 1 && dist <= 12 && (oPos + dist < HOME_COL_START || (Boolean(state.rules?.captureToHome) && !isHomeUnlocked(state, other) && oPos + dist !== HOME_COL_START))) {
          enemyNear = true;
          break;
        }
      }
      if (enemyNear) break;
    }

    if (isSafe) {
      value += enemyNear ? w.safeBonus : w.safeBonus * 0.2;
    } else if (isShielded) {
      if (!shieldedSquares.has(gIdx)) {
        shieldedSquares.add(gIdx);
        value += enemyNear ? w.shieldBonus : 0.4;
      }
    } else {
      const pCap = getExactCaptureProbability(state, color, gIdx, myStack);
      if (pCap > 0) {
        const lossCost = Math.max(4, w.yardVal + pos + w.bonusTempo - chargeRelief);
        value -= pCap * lossCost * w.riskMult;
      }
    }

    // Reward stalking unshielded enemies 1..6 steps ahead (much stronger from safe squares).
    const needCaptureUnlock = Boolean(state.rules?.captureToHome) && !isHomeUnlocked(state, color);
    const ambushWeight = (isSafe || isShielded ? w.safeAmbush : w.riskAmbush) + (needCaptureUnlock ? 0.25 : 0);
    if (ambushWeight > 0) {
      let ambushEV = 0;
      for (let d = 1; d <= 6; d += 1) {
        if (pos + d >= HOME_COL_START) break;
        const tgtVal = enemyValueAtGlobal.get((gIdx + d) % 52);
        if (tgtVal) ambushEV += (1 / 6) * tgtVal;
      }
      value += ambushEV * ambushWeight;
    }
  }

  if (state.rules?.captureToHome && !isHomeUnlocked(state, color)) {
    value -= 12;
  }

  // Gentle spread bonus keeps multiple playable tokens out without feeding thin captures.
  if (activeOutCount >= 2) {
    value += Math.min(activeOutCount, 3) * w.spreadBonus;
  }

  // Slight tie-breaker for keeping roll-sink flexibility inside the home column.
  value += Math.min(homeSinkFaces, 6) * 0.15;

  if (state.rules?.chargeEnabled) {
    value += (state.charge?.[color] || 0) * 1.4;
  }

  return value;
}

function evaluateFullPosition(state, color, w) {
  const myEquity = evaluateColorEquity(state, color, w);
  const activeOpps = activeSeatColors(state).filter((c) => c !== color && !areTeammates(state, color, c));
  const partner = TEAM_PARTNER[color];
  const partnerBonus =
    state.rules?.teamMode && partner && state.seats?.[partner]?.type !== 'empty'
      ? evaluateColorEquity(state, partner, w) * 0.45
      : 0;
  if (activeOpps.length === 0) return myEquity + partnerBonus;

  // Identify the leading opponent so smart bots naturally check runaway leaders.
  let leaderOpp = null;
  let leaderProg = -1;
  for (const opp of activeOpps) {
    if (state.rankings?.includes(opp)) continue;
    const p = getPlayerProgress(state, opp);
    if (p > leaderProg) {
      leaderProg = p;
      leaderOpp = opp;
    }
  }

  let oppSum = 0;
  for (const opp of activeOpps) {
    const oppEq = evaluateColorEquity(state, opp, w);
    const weight = opp === leaderOpp ? w.leaderFocus : 1.0;
    oppSum += oppEq * weight;
  }
  const avgOpp = oppSum / activeOpps.length;
  return myEquity + partnerBonus - avgOpp * w.oppDamageWeight;
}

function scoreMoveExpectiminimax(state, color, move, w, depthRemaining) {
  const sim = applyMoveFast(state, color, move);
  if (sim.matchWon) return 1_000_000;
  if (sim.playerDone) return 500_000;

  const after = sim.state;
  const lastCap = state.telemetry?.lastCapturer?.[color] || null;
  let flavor = 0;
  if (move.captures.length > 0 && move.captures.some((hit) => hit.color === lastCap)) {
    flavor += w.revengeBonus;
  }

  // Bonus roll (6, capture, or finish): compute exact 1-step expectiminimax over next die 1..6.
  if (sim.grantsBonus) {
    if (depthRemaining <= 0) {
      return evaluateFullPosition(after, color, w) + w.bonusLeafValue + flavor;
    }

    let expected = 0;
    const tripleRisk = Boolean(after.rules?.tripleSixForfeit) && after.consecutiveSixes >= 2;
    for (let d = 1; d <= 6; d += 1) {
      if (d === 6 && tripleRisk) {
        const forfeited = cloneForSim(after);
        forfeited.dice = null;
        forfeited.consecutiveSixes = 0;
        forfeited.currentColor = nextActiveColor(forfeited, color);
        expected += evaluateFullPosition(forfeited, color, w);
        continue;
      }

      const rollState = cloneForSim(after);
      rollState.dice = d;
      rollState.turnPhase = 'move';
      rollState.consecutiveSixes = d === 6 ? after.consecutiveSixes + 1 : 0;

      const legalNext = getLegalMoves(rollState, color, d);
      if (legalNext.length === 0) {
        const passed = cloneForSim(after);
        passed.dice = null;
        passed.consecutiveSixes = 0;
        passed.currentColor = nextActiveColor(passed, color);
        if (passed.rules?.chargeEnabled) {
          passed.charge[color] = Math.min(MAX_CHARGE, (passed.charge[color] || 0) + 1);
        }
        expected += evaluateFullPosition(passed, color, w);
        continue;
      }

      let bestNext = -Infinity;
      for (const m2 of legalNext) {
        const s2 = scoreMoveExpectiminimax(rollState, color, m2, w, depthRemaining - 1);
        if (s2 > bestNext) bestNext = s2;
      }
      expected += bestNext;
    }
    return expected / 6 + flavor;
  }

  return evaluateFullPosition(after, color, w) + flavor;
}

/**
 * Decides whether a bot with full 3/3 Focus Charge should spend it on this roll
 * (saving it on calm zero-stakes turns or spending it to evade triple-6, escape, kill, or win).
 */
export function shouldBotUseCharge(state, color = state.currentColor) {
  if (!state?.rules?.chargeEnabled || state.phase !== 'playing' || state.turnPhase !== 'roll') {
    return false;
  }
  if ((state.charge?.[color] || 0) < MAX_CHARGE) return false;
  if (state.rules?.tripleSixForfeit && state.consecutiveSixes >= 2) return true;

  const stakes = getRollStakes(state, color);
  if (
    stakes.matchPointDice.length > 0 ||
    stakes.homePointDice.length > 0 ||
    stakes.hunterTargets.length > 0 ||
    stakes.preyTokens.length > 0 ||
    stakes.escapeNeeded
  ) {
    return true;
  }

  const limit = getFormatTokenCount(state);
  let hasLatePiece = false;
  for (let i = 0; i < limit; i += 1) {
    if (state.tokens[color][i] >= 36 && state.tokens[color][i] < FINISH_POS) {
      hasLatePiece = true;
      break;
    }
  }
  return hasLatePiece;
}

/**
 * Chooses the highest-EV move using 1-ply expectiminimax, exact capture risk,
 * leader-targeting, Pair Shield awareness, and safe-star ambush evaluation.
 */
export function chooseBotMove(state, color = state.currentColor, rng = null) {
  const legal = getLegalMoves(state, color, state.dice);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0].tokenIndex;

  const style = state.seats?.[color]?.botStyle || DEFAULT_BOT_STYLE_BY_COLOR[color] || 'hunter';
  const w = BOT_WEIGHTS[style] || BOT_WEIGHTS.hunter;
  const scored = legal
    .map((move) => ({
      move,
      score: scoreMoveExpectiminimax(state, color, move, w, 1),
    }))
    .sort((a, b) => b.score - a.score);

  // Only tie-break randomly when two options are virtually indistinguishable.
  if (rng && scored.length >= 2 && Math.abs(scored[0].score - scored[1].score) < 0.12 && rng() < 0.25) {
    return scored[1].move.tokenIndex;
  }
  return scored[0].move.tokenIndex;
}

export function chooseBotDieOption(state, color = state.currentColor) {
  if (!state.pendingChoice || !Array.isArray(state.pendingChoice.dice)) return 0;
  const style = state.seats?.[color]?.botStyle || DEFAULT_BOT_STYLE_BY_COLOR[color] || 'hunter';
  const w = BOT_WEIGHTS[style] || BOT_WEIGHTS.hunter;

  let bestIdx = 0;
  let bestScore = -Infinity;
  const tripleRisk = Boolean(state.rules?.tripleSixForfeit) && state.consecutiveSixes >= 2;

  for (let i = 0; i < 2; i += 1) {
    const die = state.pendingChoice.dice[i];
    if (die === 6 && tripleRisk) {
      const forfeited = cloneForSim(state);
      forfeited.dice = null;
      forfeited.consecutiveSixes = 0;
      forfeited.currentColor = nextActiveColor(forfeited, color);
      const s = evaluateFullPosition(forfeited, color, w) - 10;
      if (s > bestScore) {
        bestScore = s;
        bestIdx = i;
      }
      continue;
    }

    const rollState = cloneForSim(state);
    rollState.dice = die;
    rollState.turnPhase = 'move';
    rollState.consecutiveSixes = die === 6 ? state.consecutiveSixes + 1 : 0;

    const legal = getLegalMoves(rollState, color, die);
    let score;
    if (legal.length === 0) {
      const passed = cloneForSim(state);
      passed.dice = null;
      passed.consecutiveSixes = 0;
      passed.currentColor = nextActiveColor(passed, color);
      score = evaluateFullPosition(passed, color, w) - 6;
    } else {
      score = Math.max(
        ...legal.map((m) => scoreMoveExpectiminimax(rollState, color, m, w, 1))
      );
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function getTotalRollHistogram(state) {
  const totals = [0, 0, 0, 0, 0, 0];
  const hist = state?.telemetry?.rollHistogram;
  if (!hist) return totals;
  for (const c of COLORS) {
    const row = hist[c];
    if (!Array.isArray(row)) continue;
    for (let i = 0; i < 6; i += 1) {
      totals[i] += row[i] || 0;
    }
  }
  return totals;
}

export function computeMatchAwards(state) {
  const awards = [];
  if (!state || !state.telemetry) return awards;
  const active = activeSeatColors(state);

  let topHunter = null;
  let topCaps = 0;
  for (const c of active) {
    const caps = state.capturesCount?.[c] || 0;
    if (caps > topCaps) {
      topCaps = caps;
      topHunter = c;
    }
  }
  if (topHunter && topCaps > 0) {
    awards.push({
      id: 'hunter',
      label: 'Biggest Hunter',
      color: topHunter,
      detail: `${COLOR_META[topHunter].name} (${topCaps} capture${topCaps === 1 ? '' : 's'})`,
    });
  }

  const winner = state.rankings?.[0];
  if (winner) {
    const lowRank = state.telemetry.minRankWhilePlaying?.[winner] || 1;
    if (lowRank >= 2 && (active.length >= 3 ? lowRank >= 3 : lowRank >= 2)) {
      awards.push({
        id: 'comeback',
        label: 'Comeback Winner',
        color: winner,
        detail: `${COLOR_META[winner].name} climbed from #${lowRank}`,
      });
    }
  }

  const hb = state.telemetry.biggestHeartbreak;
  if (hb && hb.lostPos >= 15) {
    awards.push({
      id: 'heartbreak',
      label: 'Biggest Heartbreak',
      color: hb.victim,
      detail: `${COLOR_META[hb.victim].name} lost step ${hb.lostPos}`,
    });
  }

  let droughtColor = null;
  let maxDrought = 0;
  for (const c of active) {
    const d = state.telemetry.longestDrought?.[c] || 0;
    if (d > maxDrought) {
      maxDrought = d;
      droughtColor = c;
    }
  }
  if (droughtColor && maxDrought >= 3) {
    awards.push({
      id: 'drought',
      label: 'Longest Yard Wait',
      color: droughtColor,
      detail: `${COLOR_META[droughtColor].name} (${maxDrought} rolls for 6)`,
    });
  }

  awards.push({
    id: 'leads',
    label: 'Lead Changes',
    color: winner || active[0] || 'ruby',
    detail: `${state.telemetry.leadChanges || 0} flip${state.telemetry.leadChanges === 1 ? '' : 's'}`,
  });

  return awards;
}
