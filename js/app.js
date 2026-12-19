/**
 * Ludo Game application controller.
 * Coordinates pure Ludo engine, SVG board renderer, Web Audio feedback,
 * and Free4Talk OWNER-authoritative TCP synchronization.
 */

import {
  COLORS,
  COLOR_META,
  DEFAULT_RULES,
  FINISH_POS,
  TOKENS_PER_PLAYER,
  DICE_MODE_LABELS,
  TEAM_PARTNER,
  MAX_CHARGE,
  RUSH_DURATION_SEC,
  createLobbyState,
  createFreshTokens,
  startGame,
  resetToLobby,
  finishRushMatch,
  isHomeUnlocked,
  getLegalMoves,
  getFormatTokenCount,
  getFinishedTokenCount,
  getRollStakes,
  applyRoll,
  applyChoiceRoll,
  selectChoiceDie,
  applyMove,
  chooseBotMove,
  chooseBotDieOption,
  shouldBotUseCharge,
  getTotalRollHistogram,
  computeMatchAwards,
  activeSeatColors,
} from './ludo-engine.js?v=20261219l';
import { createBoardRenderer } from './ui-board.js?v=20261219l';
import { createFree4TalkBridge, ROLE, DISPLAY_MODE } from './free4talk.js?v=20261219l';
import { createSoundEngine } from './sound.js?v=20261219l';

const STORAGE_THEME = 'royal_ludo_theme';
const STORAGE_MUTED = 'royal_ludo_muted';
const STORAGE_VOLUME = 'royal_ludo_volume';
const STORAGE_ROTATION = 'royal_ludo_rotation';
const STORAGE_RULES = 'royal_ludo_rules';
const STORAGE_STATS = 'royal_ludo_stats';
const STORAGE_HOST_SNAPSHOT = 'royal_ludo_host_snapshot';
const HOST_SNAPSHOT_TTL_MS = 20 * 60 * 1000;

const PIP_LAYOUTS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

function renderDieSvg(value) {
  const safeVal = value >= 1 && value <= 6 ? value : 0;
  if (safeVal === 0) {
    return `<svg viewBox="0 0 100 100" aria-hidden="true">
      <rect x="20" y="20" width="60" height="60" rx="12" fill="none" stroke="#6D7B8C" stroke-width="6" stroke-dasharray="10 8"/>
      <circle cx="50" cy="50" r="8" fill="#6D7B8C"/>
    </svg>`;
  }
  const pips = PIP_LAYOUTS[safeVal]
    .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="9.5" fill="#16202E"/>`)
    .join('');
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${pips}</svg>`;
}

function renderShapeSvg(shape) {
  if (shape === 'diamond') {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,3 20,12 12,21 4,12" fill="currentColor"/></svg>`;
  }
  if (shape === 'triangle') {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,4 21,19 3,19" fill="currentColor"/></svg>`;
  }
  if (shape === 'square') {
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5" fill="currentColor"/></svg>`;
}

function renderIconSvg(name) {
  if (name === 'sound-on') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9 9 0 0 1 0 14"/></svg>`;
  }
  if (name === 'sound-off') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
  }
  if (name === 'moon') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>`;
  }
  if (name === 'sun') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.9" y1="4.9" x2="6.3" y2="6.3"/><line x1="17.7" y1="17.7" x2="19.1" y2="19.1"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="22" y2="12"/><line x1="4.9" y1="19.1" x2="6.3" y2="17.7"/><line x1="17.7" y1="6.3" x2="19.1" y2="4.9"/></svg>`;
  }
  if (name === 'lobby') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`;
  }
  if (name === 'rotate') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>`;
  }
  if (name === 'settings') {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.5 2.5 0 0 1 4.9.8c0 1.8-2.4 2.2-2.4 3.8"/><circle cx="12" cy="17.2" r="0.8" fill="currentColor"/></svg>`;
}

const REACTION_LABELS = {
  nice: 'Nice!',
  oops: 'Oops',
  revenge: 'Revenge',
  clutch: 'Clutch!',
};

const dom = {
  matchModeBadge: document.getElementById('match-mode-badge'),
  connStatus: document.getElementById('conn-status'),
  btnSound: document.getElementById('btn-sound'),
  soundIcon: document.getElementById('sound-icon'),
  soundLabel: document.getElementById('sound-label'),
  soundVolume: document.getElementById('sound-volume'),
  btnRotate: document.getElementById('btn-rotate'),
  rotateIcon: document.getElementById('rotate-icon'),
  btnTheme: document.getElementById('btn-theme'),
  themeIcon: document.getElementById('theme-icon'),
  themeLabel: document.getElementById('theme-label'),
  btnRules: document.getElementById('btn-rules'),
  rulesIcon: document.getElementById('rules-icon'),
  btnSettings: document.getElementById('btn-settings'),
  settingsIcon: document.getElementById('settings-icon'),
  btnResync: document.getElementById('btn-resync'),
  resyncIcon: document.getElementById('resync-icon'),
  btnLobby: document.getElementById('btn-lobby'),
  lobbyIcon: document.getElementById('lobby-icon'),
  noticeBanner: document.getElementById('notice-banner'),
  noticeText: document.getElementById('notice-text'),
  noticeAction: document.getElementById('notice-action'),
  noticeDismiss: document.getElementById('notice-dismiss'),
  minimizedView: document.getElementById('minimized-view'),
  minEmblem: document.getElementById('min-emblem'),
  minTitle: document.getElementById('min-title'),
  minSub: document.getElementById('min-sub'),
  minDie: document.getElementById('min-die'),
  boardMount: document.getElementById('board-mount'),
  boardCaption: document.getElementById('board-caption'),
  tableRail: document.getElementById('table-rail'),
  loadingPanel: document.getElementById('loading-panel'),
  btnPlayLocalNow: document.getElementById('btn-play-local-now'),
  turnPanel: document.getElementById('turn-panel'),
  turnEmblem: document.getElementById('turn-emblem'),
  turnPlayer: document.getElementById('turn-player'),
  turnMeta: document.getElementById('turn-meta'),
  rushClock: document.getElementById('rush-clock'),
  rushClockVal: document.getElementById('rush-clock-val'),
  stakesBanner: document.getElementById('stakes-banner'),
  diceZone: document.getElementById('dice-zone'),
  btnRoll: document.getElementById('btn-roll'),
  dieFace: document.getElementById('die-face'),
  rollPrimary: document.getElementById('roll-primary'),
  rollSecondary: document.getElementById('roll-secondary'),
  choiceZone: document.getElementById('choice-zone'),
  btnChoice0: document.getElementById('btn-choice-0'),
  btnChoice1: document.getElementById('btn-choice-1'),
  choiceFace0: document.getElementById('choice-face-0'),
  choiceFace1: document.getElementById('choice-face-1'),
  choiceMeta0: document.getElementById('choice-meta-0'),
  choiceMeta1: document.getElementById('choice-meta-1'),
  chargeZone: document.getElementById('charge-zone'),
  chargePips: document.getElementById('charge-pips'),
  btnFocusRoll: document.getElementById('btn-focus-roll'),
  turnTimer: document.getElementById('turn-timer'),
  turnTimerVal: document.getElementById('turn-timer-val'),
  turnTimerFill: document.getElementById('turn-timer-fill'),
  turnHint: document.getElementById('turn-hint'),
  btnUndo: document.getElementById('btn-undo'),
  reactionsRow: document.getElementById('reactions-row'),
  lobbyPanel: document.getElementById('lobby-panel'),
  lobbyModeStep: document.getElementById('lobby-mode-step'),
  lobbySetupStep: document.getElementById('lobby-setup-step'),
  btnChoosePass: document.getElementById('btn-choose-pass'),
  btnChooseBots: document.getElementById('btn-choose-bots'),
  btnLobbyBack: document.getElementById('btn-lobby-back'),
  lobbySetupTitle: document.getElementById('lobby-setup-title'),
  btnSeatRoom: document.getElementById('btn-seat-room'),
  lobbyNote: document.getElementById('lobby-note'),
  playerCountGroup: document.getElementById('player-count-group'),
  playerCountRow: document.getElementById('player-count-row'),
  localPresets: document.getElementById('local-presets'),
  formatPresetRow: document.getElementById('format-preset-row'),
  lobbySeats: document.getElementById('lobby-seats'),
  rulesAccordion: document.getElementById('rules-accordion'),
  rulesSummaryPill: document.getElementById('rules-summary-pill'),
  rulesFieldset: document.getElementById('rules-fieldset'),
  btnPartyMix: document.getElementById('btn-party-mix'),
  optDiceMode: document.getElementById('opt-dice-mode'),
  optCaptureToHome: document.getElementById('opt-capture-to-home'),
  optTripleSix: document.getElementById('opt-triple-six'),
  optAutoMove: document.getElementById('opt-auto-move'),
  optCaptureBonus: document.getElementById('opt-capture-bonus'),
  optFinishBonus: document.getElementById('opt-finish-bonus'),
  optTeamMode: document.getElementById('opt-team-mode'),
  optFirstWinner: document.getElementById('opt-first-winner'),
  optCharge: document.getElementById('opt-charge'),
  optBlockade: document.getElementById('opt-blockade'),
  optBounty: document.getElementById('opt-bounty'),
  optMysteryTiles: document.getElementById('opt-mystery-tiles'),
  optGreedPenalty: document.getElementById('opt-greed-penalty'),
  rowSeatsLocked: document.getElementById('row-seats-locked'),
  optSeatsLocked: document.getElementById('opt-seats-locked'),
  rowEnableBots: document.getElementById('row-enable-bots'),
  optEnableBots: document.getElementById('opt-enable-bots'),
  optTurnTimer: document.getElementById('opt-turn-timer'),
  lobbyError: document.getElementById('lobby-error'),
  lobbyStats: document.getElementById('lobby-stats'),
  btnStart: document.getElementById('btn-start'),
  bottomPlayersBar: document.getElementById('bottom-players-bar'),
  playersPanel: document.getElementById('players-panel'),
  playerList: document.getElementById('player-list'),
  roomRosterPanel: document.getElementById('room-roster-panel'),
  roomRosterCount: document.getElementById('room-roster-count'),
  roomRosterNote: document.getElementById('room-roster-note'),
  roomRosterList: document.getElementById('room-roster-list'),
  logPanel: document.getElementById('log-panel'),
  moveLogCount: document.getElementById('move-log-count'),
  moveLog: document.getElementById('move-log'),
  victoryDialog: document.getElementById('victory-dialog'),
  victoryTitle: document.getElementById('victory-title'),
  victorySub: document.getElementById('victory-sub'),
  standingsList: document.getElementById('standings-list'),
  victoryAwards: document.getElementById('victory-awards'),
  victoryHistogram: document.getElementById('victory-histogram'),
  victoryStats: document.getElementById('victory-stats'),
  btnPlayAgain: document.getElementById('btn-play-again'),
  btnVictoryLobby: document.getElementById('btn-victory-lobby'),
  btnVictoryClose: document.getElementById('btn-victory-close'),
  rulesDialog: document.getElementById('rules-dialog'),
  btnRulesClose: document.getElementById('btn-rules-close'),
  settingsDialog: document.getElementById('settings-dialog'),
  btnSettingsClose: document.getElementById('btn-settings-close'),
  setTheme: document.getElementById('set-theme'),
  setRotation: document.getElementById('set-rotation'),
  setMuted: document.getElementById('set-muted'),
  setVolume: document.getElementById('set-volume'),
  setVolumeVal: document.getElementById('set-volume-val'),
  settingsMatchRules: document.getElementById('settings-match-rules'),
  settingsRulesSummary: document.getElementById('settings-rules-summary'),
  btnResetPrefs: document.getElementById('btn-reset-prefs'),
  settingsNote: document.getElementById('settings-note'),
  confirmLobbyDialog: document.getElementById('confirm-lobby-dialog'),
  btnConfirmLobbyYes: document.getElementById('btn-confirm-lobby-yes'),
  btnConfirmLobbyNo: document.getElementById('btn-confirm-lobby-no'),
  liveAnnouncer: document.getElementById('live-announcer'),
};

function createCleanUiLobbyState() {
  const s = createLobbyState('local-owner');
  s.seats.saffron.type = 'empty';
  s.seats.saffron.ownerId = null;
  s.seats.saffron.label = '';
  s.rules.allowBots = false;
  return s;
}

const sound = createSoundEngine();

const app = {
  mode: 'connecting', // 'connecting' | 'f4t' | 'local'
  me: { id: 'local-owner', role: ROLE.OWNER },
  rawParticipants: [],
  participants: [],
  participantsReceived: false,
  declinedAutoSeatIds: new Set(),
  lastPresentIds: new Set(),
  helloRetryTimers: [],
  restoredSnapshotChecked: false,
  browserOffline: false,
  displayMode: DISPLAY_MODE.NORMAL,
  ownerMissing: false,
  state: createCleanUiLobbyState(),
  moveHistory: [],
  botTimer: null,
  autoMoveTimer: null,
  turnTimerInterval: null,
  turnDeadline: 0,
  turnDurationMs: 0,
  lastTickSec: -1,
  rushTimerInterval: null,
  rushEndsAt: 0,
  rollingAnim: false,
  diceRollToken: 0,
  moveAnimToken: 0,
  displayDice: 0,
  lastVictorySeq: -1,
  lastNoticeAction: null,
  theme: 'light',
  boardRotation: 0,
  rotationOffset: 0,
  localMatchType: 'pass',
  localLobbyStep: 'mode', // 'mode' | 'setup'
  botsEnabled: false,
  autoDefaultBotColor: null,
  undoStack: [],
  consecutiveTimeouts: {},
  stats: { games: 0, wins: 0, captures: 0 },
  lastTurnSoundSeq: -1,
  meReceived: false,
  readyPending: false,
  hostSessionId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  lastSyncedSessionId: '',
  syncedFromOwner: false,
  guestReceivedRollStart: false,
  guestSyncQueue: Promise.resolve(),
  lastQueuedSyncSeq: -1,
  lastQueuedSyncPhase: '',
  lastProcessedRollKey: '',
  rollRecoveryTimer: null,
  deferredOwnerAction: null,
  lastReactionSentAt: 0,
  reactionCooldownByPeer: new Map(),
};

const iframeCache = new Map();

function readStorage(key, fallback) {
  try {
    const val = window.localStorage.getItem(key);
    return val === null ? fallback : val;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / iframe restrictions.
  }
}

function readJsonStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  writeStorage(key, JSON.stringify(value));
}

function loadSavedRules() {
  const saved = readJsonStorage(STORAGE_RULES, null);
  if (!saved || typeof saved !== 'object') return { ...DEFAULT_RULES };
  return {
    ...DEFAULT_RULES,
    diceMode: ['bag', 'fair', 'director'].includes(saved.diceMode) ? saved.diceMode : DEFAULT_RULES.diceMode,
    matchFormat: ['classic', 'open', 'sprint', 'rush'].includes(saved.matchFormat) ? saved.matchFormat : DEFAULT_RULES.matchFormat,
    captureToHome: Boolean(saved.captureToHome),
    tripleSixForfeit: typeof saved.tripleSixForfeit === 'boolean' ? saved.tripleSixForfeit : DEFAULT_RULES.tripleSixForfeit,
    autoMoveSingle: typeof saved.autoMoveSingle === 'boolean' ? saved.autoMoveSingle : DEFAULT_RULES.autoMoveSingle,
    captureBonus: typeof saved.captureBonus === 'boolean' ? saved.captureBonus : DEFAULT_RULES.captureBonus,
    finishBonus: typeof saved.finishBonus === 'boolean' ? saved.finishBonus : DEFAULT_RULES.finishBonus,
    teamMode: Boolean(saved.teamMode),
    firstWinnerEnds: Boolean(saved.firstWinnerEnds),
    chargeEnabled: Boolean(saved.chargeEnabled),
    blockadeEnabled: Boolean(saved.blockadeEnabled),
    bountyEnabled: Boolean(saved.bountyEnabled),
    mysteryTilesEnabled: Boolean(saved.mysteryTilesEnabled),
    greedPenaltyEnabled: Boolean(saved.greedPenaltyEnabled),
    turnTimerSec: [0, 10, 15, 20, 30].includes(Number(saved.turnTimerSec)) ? Number(saved.turnTimerSec) : DEFAULT_RULES.turnTimerSec,
    seatsLocked: false,
    allowBots: false,
  };
}

function isBotsEnabled() {
  if (app.mode === 'local') {
    return app.localMatchType === 'bots' && Boolean(app.botsEnabled);
  }
  return Boolean(app.botsEnabled || app.state.rules?.allowBots);
}

function saveRulesToStorage() {
  if (!isAuthority()) return;
  const { seatsLocked: _ignoredLocked, allowBots: _ignoredBots, ...persistable } = app.state.rules;
  writeJsonStorage(STORAGE_RULES, persistable);
}

function applySavedRulesToLobby(state) {
  state.rules = loadSavedRules();
  state.tokens = createFreshTokens(state.rules.matchFormat);
  return state;
}

function pushUndoSnapshot() {
  if (app.mode !== 'local' || app.state.phase !== 'playing') return;
  const seat = app.state.seats[app.state.currentColor];
  if (!seat || seat.type !== 'human') return;
  app.undoStack.push({
    state: JSON.parse(JSON.stringify(app.state)),
    moveHistory: app.moveHistory.slice(),
    displayDice: app.displayDice,
  });
  if (app.undoStack.length > 10) app.undoStack.shift();
}

function executeUndo() {
  if (app.mode !== 'local' || app.state.phase !== 'playing' || app.undoStack.length === 0) return;
  clearTimers();
  cancelAnimations();
  const snap = app.undoStack.pop();
  app.state = snap.state;
  app.moveHistory = snap.moveHistory;
  app.displayDice = snap.displayDice;
  renderAll();
  scheduleAutomation();
}

function recordMatchStats(state) {
  if (!state || state.phase !== 'finished') return;
  const winner = state.rankings?.[0];
  let myWon = false;
  let myCaps = 0;
  for (const c of COLORS) {
    const seat = state.seats?.[c];
    if (!seat || seat.type !== 'human') continue;
    if (app.mode === 'local' || seat.ownerId === app.me.id) {
      myCaps += state.capturesCount?.[c] || 0;
      if (winner === c || (state.rules?.teamMode && state.rankings?.slice(0, 2).includes(c))) {
        myWon = true;
      }
    }
  }
  app.stats = {
    games: (app.stats.games || 0) + 1,
    wins: (app.stats.wins || 0) + (myWon ? 1 : 0),
    captures: (app.stats.captures || 0) + myCaps,
  };
  writeJsonStorage(STORAGE_STATS, app.stats);
}

function applyTheme(theme) {
  app.theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', app.theme);
  writeStorage(STORAGE_THEME, app.theme);
  iframeCache.clear(); // Refresh Free4Talk name iframe color for dark/light readability.
  updateToolbarButtons();
  renderAll();
}

function updateToolbarButtons() {
  const isDark = app.theme === 'dark';
  dom.themeIcon.innerHTML = renderIconSvg(isDark ? 'sun' : 'moon');
  dom.themeLabel.textContent = isDark ? 'Daylight' : 'Evening';
  dom.btnTheme.setAttribute('aria-pressed', String(isDark));
  dom.btnTheme.setAttribute('aria-label', isDark ? 'Switch to daylight theme' : 'Switch to evening theme');

  const userMuted = sound.isUserMuted();
  const minMuted = app.displayMode === DISPLAY_MODE.MINIMIZED;
  dom.soundIcon.innerHTML = renderIconSvg(userMuted || minMuted ? 'sound-off' : 'sound-on');
  dom.soundLabel.textContent = userMuted ? 'Muted' : 'Sound';
  dom.btnSound.setAttribute('aria-pressed', String(userMuted));
  dom.btnSound.setAttribute('aria-label', userMuted ? 'Unmute sound effects' : 'Mute sound effects');

  dom.rulesIcon.innerHTML = renderIconSvg('help');
  dom.lobbyIcon.innerHTML = renderIconSvg('lobby');
  if (dom.rotateIcon) dom.rotateIcon.innerHTML = renderIconSvg('rotate');
  if (dom.settingsIcon) dom.settingsIcon.innerHTML = renderIconSvg('settings');
  if (dom.resyncIcon) dom.resyncIcon.innerHTML = renderIconSvg('rotate');
  const volPct = Math.round(sound.getVolume() * 100);
  if (dom.soundVolume) dom.soundVolume.value = String(volPct);
  if (dom.setTheme) dom.setTheme.value = app.theme;
  if (dom.setRotation) dom.setRotation.value = String(getEffectiveBoardRotation());
  if (dom.setMuted) dom.setMuted.checked = userMuted;
  if (dom.setVolume) dom.setVolume.value = String(volPct);
  if (dom.setVolumeVal) dom.setVolumeVal.textContent = `${volPct}%`;
}

function renderSettingsDialog() {
  updateToolbarButtons();
  const isActive = app.state.phase === 'playing' || app.state.phase === 'finished';
  dom.settingsMatchRules.hidden = !isActive;
  if (isActive) {
    const r = app.state.rules;
    const parts = [
      DICE_MODE_LABELS[r.diceMode] || 'Smooth Bag',
      r.matchFormat === 'sprint'
        ? 'Sprint (2 tokens)'
        : r.matchFormat === 'open'
          ? 'Fast Start (1 out)'
          : r.matchFormat === 'rush'
            ? '5m Rush (Score)'
            : 'Classic (4 tokens)',
      r.turnTimerSec > 0 ? `${r.turnTimerSec}s timer` : 'Timer off',
    ];
    if (r.captureToHome) parts.push('Kill-to-home');
    if (r.teamMode) parts.push('Team 2v2');
    if (r.firstWinnerEnds) parts.push('Quick win');
    if (r.chargeEnabled) parts.push('Focus Charge');
    if (r.blockadeEnabled) parts.push('Pair Shield');
    if (r.tripleSixForfeit) parts.push('Triple-6 forfeit');
    dom.settingsRulesSummary.textContent = parts.join(' | ');
  }
}

function announce(text) {
  if (!text) return;
  dom.liveAnnouncer.textContent = '';
  window.setTimeout(() => {
    dom.liveAnnouncer.textContent = text;
  }, 20);
}

function pushLog(message) {
  if (!message) return;
  if (app.moveHistory[0] === message) return;
  app.moveHistory.unshift(message);
  if (app.moveHistory.length > 30) {
    app.moveHistory.length = 30;
  }
}

function saveHostMatchSnapshot() {
  if (!isAuthority() || app.mode !== 'f4t') return;
  if (app.state.phase !== 'playing') {
    clearHostMatchSnapshot();
    return;
  }
  writeJsonStorage(STORAGE_HOST_SNAPSHOT, {
    hostId: app.me.id,
    savedAt: Date.now(),
    sessionId: app.hostSessionId,
    state: app.state,
    moveHistory: app.moveHistory.slice(0, 30),
    rushEndsAt: app.rushEndsAt || 0,
  });
}

function clearHostMatchSnapshot() {
  try {
    window.localStorage.removeItem(STORAGE_HOST_SNAPSHOT);
  } catch {
    // Ignore storage restrictions.
  }
}

function tryRestoreHostMatchSnapshot(hostId) {
  if (app.restoredSnapshotChecked) return false;
  app.restoredSnapshotChecked = true;
  const snap = readJsonStorage(STORAGE_HOST_SNAPSHOT, null);
  if (!snap || typeof snap !== 'object') return false;
  if (String(snap.hostId || '') !== String(hostId)) return false;
  if (typeof snap.savedAt !== 'number' || Date.now() - snap.savedAt > HOST_SNAPSHOT_TTL_MS) {
    clearHostMatchSnapshot();
    return false;
  }
  if (!snap.state || snap.state.phase !== 'playing' || !snap.state.seats) {
    clearHostMatchSnapshot();
    return false;
  }
  app.state = snap.state;
  app.moveHistory = Array.isArray(snap.moveHistory) ? snap.moveHistory.slice(0, 30) : [];
  app.botsEnabled = Boolean(snap.state.rules?.allowBots);
  app.displayDice = snap.state.dice || 0;
  app.rushEndsAt = Number(snap.rushEndsAt) || 0;
  app.consecutiveTimeouts = {};
  if (snap.state.rules?.matchFormat === 'rush' && app.rushEndsAt > Date.now()) {
    startRushTimer(app.rushEndsAt);
  }
  showNotice('Resumed your active match after reconnect.', {
    tone: 'info',
    actionLabel: 'New Lobby',
    onAction: performReturnToLobby,
  });
  return true;
}

function clearHelloRetryTimers() {
  if (!Array.isArray(app.helloRetryTimers) || app.helloRetryTimers.length === 0) return;
  for (const id of app.helloRetryTimers) {
    window.clearTimeout(id);
  }
  app.helloRetryTimers = [];
}

function requestResyncFromOwner({ retry = true } = {}) {
  if (app.mode !== 'f4t' || isAuthority()) return;
  clearHelloRetryTimers();
  const sendHello = () => {
    if (app.mode !== 'f4t' || isAuthority() || app.ownerMissing) return;
    const ownerId = findOwnerId();
    if (ownerId) {
      bridge.sendTcp(ownerId, { type: 'HELLO_REQUEST' });
    }
  };
  sendHello();
  if (retry) {
    for (const delay of [1800, 3800, 6500]) {
      app.helloRetryTimers.push(window.setTimeout(sendHello, delay));
    }
  }
}

function clearTimers() {
  clearHelloRetryTimers();
  app.diceRollToken += 1;
  app.rollingAnim = false;
  app.guestReceivedRollStart = false;
  dom.dieFace.classList.remove('is-rolling');
  if (app.botTimer !== null) {
    window.clearTimeout(app.botTimer);
    app.botTimer = null;
  }
  if (app.autoMoveTimer !== null) {
    window.clearTimeout(app.autoMoveTimer);
    app.autoMoveTimer = null;
  }
  stopTurnTimer();
}

function cancelAnimations() {
  app.diceRollToken += 1;
  app.moveAnimToken += 1;
  app.rollingAnim = false;
  app.guestReceivedRollStart = false;
  app.deferredOwnerAction = null;
  clearRollRecoveryTimer();
  dom.dieFace.classList.remove('is-rolling', 'is-six', 'is-miss');
  board.cancelAnimation();
}

function stopTurnTimer() {
  if (app.turnTimerInterval !== null) {
    window.clearInterval(app.turnTimerInterval);
    app.turnTimerInterval = null;
  }
  app.turnDeadline = 0;
  app.turnDurationMs = 0;
  app.lastTickSec = -1;
  dom.turnTimer.hidden = true;
  dom.turnTimer.classList.remove('is-warning', 'is-urgent');
}

function updateTurnTimerBar() {
  if (!app.turnDeadline || !app.turnDurationMs) {
    dom.turnTimer.hidden = true;
    return;
  }
  const remainMs = Math.max(0, app.turnDeadline - Date.now());
  const remainSec = Math.ceil(remainMs / 1000);
  const pct = Math.max(0, Math.min(100, (remainMs / app.turnDurationMs) * 100));

  dom.turnTimer.hidden = false;
  dom.turnTimerVal.textContent = `${remainSec}s`;
  dom.turnTimerFill.style.width = `${pct.toFixed(1)}%`;
  dom.turnTimer.classList.toggle('is-warning', remainSec <= 6 && remainSec > 3);
  dom.turnTimer.classList.toggle('is-urgent', remainSec <= 3);

  if (remainSec > 0 && remainSec <= 5 && remainSec !== app.lastTickSec) {
    app.lastTickSec = remainSec;
    if (isLocalUsersTurn()) {
      sound.playTick(remainSec <= 3);
    }
  }

  if (remainMs <= 0) {
    stopTurnTimer();
    if (!isAuthority() || app.state.phase !== 'playing' || app.rollingAnim || board.isAnimating()) {
      return;
    }
    const color = app.state.currentColor;
    const seat = app.state.seats[color];
    app.consecutiveTimeouts[color] = (app.consecutiveTimeouts[color] || 0) + 1;
    if (
      app.mode === 'f4t' &&
      isBotsEnabled() &&
      seat?.type === 'human' &&
      seat.ownerId &&
      seat.ownerId !== app.me.id &&
      app.consecutiveTimeouts[color] >= 2
    ) {
      replaceSeatWithBot(color, { reason: 'AFK' });
      return;
    }
    if (app.state.turnPhase === 'roll') {
      board.showCallout('Time up, auto-roll', 'miss');
      executeRoll();
    } else if (app.state.turnPhase === 'choose_die') {
      const optIdx = chooseBotDieOption(app.state);
      board.showCallout('Time up, auto-pick', 'miss');
      executeSelectDie(optIdx);
    } else if (app.state.turnPhase === 'move') {
      const choice = chooseBotMove(app.state);
      if (choice !== null) {
        board.showCallout('Time up, auto-move', 'miss');
        executeMove(choice);
      }
    }
  }
}

function clearRollRecoveryTimer() {
  if (app.rollRecoveryTimer !== null) {
    window.clearTimeout(app.rollRecoveryTimer);
    app.rollRecoveryTimer = null;
  }
}

function startGuestRollRecovery() {
  clearRollRecoveryTimer();
  app.rollRecoveryTimer = window.setTimeout(() => {
    app.rollRecoveryTimer = null;
    if (app.mode !== 'f4t' || isAuthority()) return;
    app.rollingAnim = false;
    app.guestReceivedRollStart = false;
    dom.dieFace.classList.remove('is-rolling');
    renderAll();
    const ownerId = findOwnerId();
    if (ownerId) {
      requestResyncFromOwner({ retry: false });
    }
  }, 3500);
}

function startTurnTimer(syncedDeadlineMs = 0) {
  stopTurnTimer();
  const limitSec = Number(app.state.rules.turnTimerSec) || 0;
  if (limitSec <= 0) return;
  if (app.state.phase !== 'playing' || app.ownerMissing) return;
  if (app.rollingAnim || board.isAnimating()) return;
  const seat = app.state.seats[app.state.currentColor];
  if (!seat || seat.type !== 'human') return;
  if (!isAuthority() && syncedDeadlineMs <= 0) return;

  const maxMs = limitSec * 1000;
  app.turnDurationMs = maxMs;
  if (syncedDeadlineMs > Date.now()) {
    app.turnDeadline = Math.min(syncedDeadlineMs, Date.now() + maxMs);
  } else if (isAuthority()) {
    app.turnDeadline = Date.now() + maxMs;
  } else {
    return;
  }
  app.lastTickSec = -1;
  updateTurnTimerBar();
  app.turnTimerInterval = window.setInterval(updateTurnTimerBar, 150);
}

function isAuthority() {
  if (app.mode === 'local') return true;
  if (app.mode === 'f4t') return app.me.role === ROLE.OWNER;
  return false;
}

function getOtherParticipants() {
  return app.participants.map((p) => p.id).filter((id) => id && id !== app.me.id);
}

function findOwnerId() {
  const owner = app.participants.find((p) => p.role === ROLE.OWNER);
  return owner ? owner.id : null;
}

function sanitizeStateForGuest(state) {
  if (!state || typeof state !== 'object') return state;
  const { diceBags: _hiddenBags, director: _hiddenDirector, ...publicState } = state;
  return publicState;
}

function stopRushTimer() {
  if (app.rushTimerInterval !== null) {
    window.clearInterval(app.rushTimerInterval);
    app.rushTimerInterval = null;
  }
  app.rushEndsAt = 0;
  dom.rushClock.hidden = true;
  dom.rushClock.classList.remove('is-urgent');
}

function updateRushClockDisplay() {
  if (app.state.phase !== 'playing' || app.state.rules?.matchFormat !== 'rush' || !app.rushEndsAt) {
    dom.rushClock.hidden = true;
    return;
  }
  const remainMs = Math.max(0, app.rushEndsAt - Date.now());
  const remainSec = Math.ceil(remainMs / 1000);
  const mins = Math.floor(remainSec / 60);
  const secs = remainSec % 60;
  dom.rushClock.hidden = false;
  dom.rushClockVal.textContent = app.state.rushDoublePoints
    ? `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')} 2x`
    : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  dom.rushClock.classList.toggle('is-urgent', remainSec <= 60);

  if (remainSec <= 60 && remainMs > 0 && isAuthority() && !app.state.rushDoublePoints) {
    app.state.rushDoublePoints = true;
    app.state.seq += 1;
    board.showCallout('Final minute! 2x points', 'six');
    pushLog('Final minute started: all Rush points are doubled!');
    announce('Final minute started: double points.');
    broadcastState();
  }

  if (remainMs <= 0 && isAuthority() && !app.rollingAnim && !board.isAnimating()) {
    clearTimers();
    stopRushTimer();
    const ended = finishRushMatch(app.state);
    if (!ended.error) {
      app.state = ended.state;
      app.displayDice = 0;
      pushLog(ended.event ? ended.event.message : '');
      announce(ended.event ? ended.event.message : '');
      sound.playVictory();
      broadcastState();
      renderAll();
    }
  }
}

function startRushTimer(syncedRushEndsAt = 0) {
  if (app.state.phase !== 'playing' || app.state.rules?.matchFormat !== 'rush' || app.ownerMissing) {
    stopRushTimer();
    return;
  }
  if (syncedRushEndsAt > Date.now()) {
    app.rushEndsAt = syncedRushEndsAt;
  } else if (isAuthority() && app.rushEndsAt <= Date.now()) {
    app.rushEndsAt = Date.now() + RUSH_DURATION_SEC * 1000;
  } else if (!app.rushEndsAt) {
    return;
  }
  updateRushClockDisplay();
  if (app.rushTimerInterval === null) {
    app.rushTimerInterval = window.setInterval(updateRushClockDisplay, 250);
  }
}

function broadcastState({ forceSync = false, targetIds = null } = {}) {
  if (app.mode !== 'f4t' || !isAuthority()) return;
  saveHostMatchSnapshot();
  const targets = Array.isArray(targetIds) ? targetIds.filter((id) => id && id !== app.me.id) : getOtherParticipants();
  if (targets.length === 0) return;
  bridge.sendTcp(targets, {
    type: 'STATE_SYNC',
    sessionId: app.hostSessionId,
    forceSync: Boolean(forceSync),
    state: sanitizeStateForGuest(app.state),
    history: app.moveHistory.slice(0, 30),
    turnEndsAt: app.turnDeadline > Date.now() ? app.turnDeadline : 0,
    rushEndsAt: app.state.phase === 'playing' && app.state.rules?.matchFormat === 'rush' && app.rushEndsAt > Date.now() ? app.rushEndsAt : 0,
  });
}

function broadcastTurnTimer() {
  if (app.mode !== 'f4t' || !isAuthority()) return;
  if (app.state.phase !== 'playing' || app.turnDeadline <= Date.now()) return;
  const targets = getOtherParticipants();
  if (targets.length === 0) return;
  bridge.sendTcp(targets, {
    type: 'TURN_TIMER',
    seq: app.state.seq,
    turnEndsAt: app.turnDeadline,
  });
}

function getProfileElement(type, id, styleKey) {
  const cacheKey = `${type}:${id}:${app.theme}:${styleKey}`;
  if (iframeCache.has(cacheKey)) {
    return iframeCache.get(cacheKey);
  }
  const color = app.theme === 'dark' ? '#F4F7FB' : '#16202E';
  const node =
    type === 'avatar'
      ? bridge.createClientIframe('avatar', id, { width: '28px', height: '28px' })
      : bridge.createClientIframe('name', id, {
          fontSize: '13px',
          fontWeight: '600',
          color,
          lineHeight: '20px',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          maxWidth: '140px',
        });
  iframeCache.set(cacheKey, node);
  return node;
}

function seatDisplayName(color) {
  const seat = app.state.seats[color];
  const meta = COLOR_META[color];
  if (seat.type === 'empty') return `${meta.name} (Open)`;
  if (seat.type === 'bot') return `${meta.name} Bot`;
  if (app.mode === 'local') return `${meta.name} Player`;
  if (seat.ownerId === app.me.id) return `${meta.name} (You)`;
  return meta.name;
}

function isLocalUsersTurn() {
  if (app.state.phase !== 'playing') return false;
  if (app.ownerMissing) return false;
  const seat = app.state.seats[app.state.currentColor];
  if (!seat || seat.type !== 'human') return false;
  if (app.mode === 'local') return true;
  return seat.ownerId === app.me.id;
}

function playEventSound(ev, { skipRollFeedback = false } = {}) {
  if (!ev) return;
  switch (ev.type) {
    case 'capture':
      sound.playCapture(ev.captureStreak || 1, Boolean(ev.isRevenge));
      if (ev.chargeReadyVictim) sound.playChargeReady();
      break;
    case 'safe':
      sound.playSafe();
      break;
    case 'home':
    case 'player_finished':
      sound.playHome();
      break;
    case 'match_finished':
      sound.playVictory();
      break;
    case 'triple_six':
      if (!skipRollFeedback) sound.playForfeit();
      break;
    case 'no_moves':
      if (ev.nearMiss) {
        if (!skipRollFeedback) sound.playNearMiss();
      } else if (ev.chargeReady) {
        sound.playChargeReady();
      }
      break;
    case 'rolled':
      if (ev.nearMiss && !skipRollFeedback) sound.playNearMiss();
      break;
    case 'moved':
      if (ev.leadChanged) sound.playLeadChange();
      break;
    default:
      break;
  }
}

function showNotice(
  text,
  { isError = false, tone = '', dismissible = true, actionLabel = '', onAction = null } = {}
) {
  if (!text) {
    dom.noticeBanner.hidden = true;
    dom.noticeBanner.classList.remove('is-error', 'is-info');
    if (dom.noticeDismiss) dom.noticeDismiss.hidden = true;
    app.lastNoticeAction = null;
    return;
  }
  const effectiveTone = tone || (isError ? 'error' : 'warn');
  dom.noticeText.textContent = text;
  dom.noticeBanner.classList.toggle('is-error', effectiveTone === 'error');
  dom.noticeBanner.classList.toggle('is-info', effectiveTone === 'info');
  if (actionLabel && typeof onAction === 'function') {
    dom.noticeAction.textContent = actionLabel;
    dom.noticeAction.hidden = false;
    app.lastNoticeAction = onAction;
  } else {
    dom.noticeAction.hidden = true;
    app.lastNoticeAction = null;
  }
  if (dom.noticeDismiss) {
    dom.noticeDismiss.hidden = !dismissible;
  }
  dom.noticeBanner.hidden = false;
}

function showLobbyError(msg) {
  if (!msg) {
    dom.lobbyError.hidden = true;
    dom.lobbyError.textContent = '';
    return;
  }
  dom.lobbyError.textContent = msg;
  dom.lobbyError.hidden = false;
}

const POV_BASE_ROTATION = {
  ruby: 3,
  emerald: 2,
  saffron: 1,
  sapphire: 0,
};

function getPovColor() {
  if (app.mode === 'f4t') {
    const mine = COLORS.find((c) => {
      const s = app.state.seats[c];
      return (s.type === 'human' && s.ownerId === app.me.id) || s.replacedOwnerId === app.me.id;
    });
    if (mine) return mine;
  } else {
    const firstHuman = COLORS.find((c) => app.state.seats[c].type === 'human');
    if (firstHuman) return firstHuman;
  }
  return 'ruby';
}

function getEffectiveBoardRotation() {
  const base = POV_BASE_ROTATION[getPovColor()] ?? 3;
  return (((base + app.rotationOffset) % 4) + 4) % 4;
}

function shortCornerSeatLabel(color) {
  const seat = app.state.seats[color];
  const meta = COLOR_META[color];
  if (!seat || seat.type === 'empty') return meta.name;
  if (seat.type === 'bot') return `${meta.name} Bot`;
  if (app.mode === 'f4t' && seat.ownerId === app.me.id) return 'You';
  return meta.name;
}

const board = createBoardRenderer(
  dom.boardMount,
  (tokenIndex) => {
    handleMoveRequest(tokenIndex);
  },
  {
    onRollClick: () => handleRollRequest(),
    getSeatLabel: shortCornerSeatLabel,
  }
);

function syncNormalizedParticipants() {
  const seen = new Set();
  const list = [];
  for (const raw of app.rawParticipants) {
    if (!raw || raw.id === undefined || raw.id === null) continue;
    const id = String(raw.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    list.push({ ...raw, id, role: raw.role || ROLE.GUEST });
  }
  if (app.mode === 'f4t' && app.meReceived && app.me.id) {
    const myId = String(app.me.id);
    if (!seen.has(myId)) {
      list.unshift({ id: myId, role: app.me.role || ROLE.OWNER });
    }
  }
  app.participants = list;
}

function getPresentParticipantIds() {
  const presentIds = new Set(app.participants.map((p) => p.id));
  if (app.mode === 'f4t' && app.meReceived && app.me.id) {
    presentIds.add(String(app.me.id));
  }
  return presentIds;
}

function autoSeatNewParticipants() {
  if (!isAuthority() || app.mode !== 'f4t' || !app.meReceived || app.state.phase !== 'lobby') return false;
  if (app.state.rules?.seatsLocked) return false;
  const seated = new Set();
  for (const c of COLORS) {
    const seat = app.state.seats[c];
    if (seat.type === 'human' && seat.ownerId) {
      seated.add(seat.ownerId);
    }
  }
  const preferredOrder = ['ruby', 'saffron', 'emerald', 'sapphire'];
  let seatedAny = false;
  for (const p of app.participants) {
    if (!p || typeof p.id !== 'string') continue;
    if (seated.has(p.id) || app.declinedAutoSeatIds.has(p.id)) continue;
    const openColor =
      preferredOrder.find((c) => app.state.seats[c].type === 'empty') ||
      (app.autoDefaultBotColor && app.state.seats[app.autoDefaultBotColor]?.type === 'bot' ? app.autoDefaultBotColor : null);
    if (!openColor) break;
    if (app.autoDefaultBotColor === openColor) {
      app.autoDefaultBotColor = null;
    }
    const seat = app.state.seats[openColor];
    seat.type = 'human';
    seat.ownerId = p.id;
    seat.ready = false;
    seat.replacedOwnerId = null;
    seated.add(p.id);
    seatedAny = true;
  }
  if (seatedAny) {
    clearDefaultBotIfMultiPlayer();
  }
  return seatedAny;
}

function pruneDepartedSeats(state) {
  if (app.mode !== 'f4t') return false;
  const presentIds = getPresentParticipantIds();
  for (const declinedId of [...app.declinedAutoSeatIds]) {
    if (!presentIds.has(declinedId)) {
      app.declinedAutoSeatIds.delete(declinedId);
    }
  }
  let changed = false;
  for (const color of COLORS) {
    const seat = state.seats[color];
    if (seat.type === 'human' && seat.ownerId && seat.ownerId !== app.me.id && !presentIds.has(seat.ownerId)) {
      seat.type = 'empty';
      seat.ownerId = null;
      changed = true;
    }
  }
  return changed;
}

function syncF4tPresenceAndSeats() {
  if (app.mode !== 'f4t' || !app.meReceived) return;
  const presentIds = getPresentParticipantIds();
  if (isAuthority()) {
    let changed = false;
    let departed = false;
    const rejoinedIds = [];
    if (app.state.phase === 'lobby') {
      departed = pruneDepartedSeats(app.state);
      changed = departed;
      if (autoSeatNewParticipants()) {
        changed = true;
      }
      if (clearDefaultBotIfMultiPlayer()) {
        changed = true;
      }
    } else if (app.state.phase === 'playing' && app.lastPresentIds.size > 0) {
      for (const color of COLORS) {
        const seat = app.state.seats[color];
        if (!seat) continue;
        if (seat.type === 'human' && seat.ownerId && seat.ownerId !== app.me.id) {
          if (presentIds.has(seat.ownerId) && !app.lastPresentIds.has(seat.ownerId)) {
            app.consecutiveTimeouts[color] = 0;
            rejoinedIds.push(seat.ownerId);
            pushLog(`${COLOR_META[color].name} is back online.`);
            board.showCallout(`${COLOR_META[color].name} rejoined`, 'safe');
          }
        } else if (seat.type === 'bot' && seat.replacedOwnerId && seat.replacedOwnerId !== app.me.id) {
          if (presentIds.has(seat.replacedOwnerId) && !app.lastPresentIds.has(seat.replacedOwnerId)) {
            reclaimSeatFromBot(color, seat.replacedOwnerId);
            rejoinedIds.push(seat.replacedOwnerId);
          }
        }
      }
    }
    app.lastPresentIds = new Set(presentIds);
    if (changed) {
      app.state.seq += 1;
      if (departed) {
        pushLog('A participant left the lobby. Their seat is open.');
      }
    }
    if (rejoinedIds.length > 0) {
      broadcastState({ forceSync: true, targetIds: rejoinedIds });
    } else {
      broadcastState();
    }
    return;
  }
  app.lastPresentIds = new Set(presentIds);
  if (app.me.role === ROLE.GUEST && app.participantsReceived) {
    const hasOwner = app.participants.some((p) => p.role === ROLE.OWNER);
    const wasOwnerMissing = app.ownerMissing;
    app.ownerMissing = !hasOwner;
    if (app.ownerMissing) {
      clearHelloRetryTimers();
      clearRollRecoveryTimer();
      stopTurnTimer();
      stopRushTimer();
      app.rollingAnim = false;
      app.guestReceivedRollStart = false;
      dom.dieFace.classList.remove('is-rolling');
      app.lastQueuedSyncSeq = -1;
      app.lastQueuedSyncPhase = '';
      showNotice(
        'The room host closed Ludo Game. Updates are paused until the host reopens the app.',
        {
          isError: false,
          actionLabel: 'Switch to Local Practice',
          onAction: switchToLocalPractice,
        }
      );
    } else if (wasOwnerMissing) {
      showNotice('');
      requestResyncFromOwner({ retry: true });
    }
  }
}

function clearDefaultBotIfMultiPlayer() {
  if (app.state.phase !== 'lobby' || !app.autoDefaultBotColor) return false;
  const botColor = app.autoDefaultBotColor;
  const seat = app.state.seats[botColor];
  if (!seat || seat.type !== 'bot') {
    app.autoDefaultBotColor = null;
    return false;
  }
  let humanCount = 0;
  for (const color of COLORS) {
    if (app.state.seats[color].type === 'human') humanCount += 1;
  }
  const hasMultiplePlayers =
    humanCount >= 2 || (app.mode === 'f4t' && app.participants.length >= 2);
  if (!hasMultiplePlayers) return false;
  seat.type = 'empty';
  seat.ownerId = null;
  seat.ready = false;
  seat.replacedOwnerId = null;
  app.autoDefaultBotColor = null;
  return true;
}

const bridge = createFree4TalkBridge({
  onMe(me) {
    const prevRole = app.me.role;
    const wasConnectedF4t = app.mode === 'f4t';
    const wasOwnerMissing = app.ownerMissing;
    app.me = { id: String(me.id), role: me.role || ROLE.GUEST };
    app.meReceived = true;
    app.mode = 'f4t';
    app.ownerMissing = false;
    syncNormalizedParticipants();
    if (wasOwnerMissing || me.role === ROLE.OWNER) {
      showNotice('');
    }
    if (me.role === ROLE.OWNER && app.state.seats.ruby.ownerId === 'local-owner') {
      if (!tryRestoreHostMatchSnapshot(app.me.id)) {
        app.botsEnabled = false;
        app.declinedAutoSeatIds.clear();
        applySavedRulesToLobby(app.state);
        app.state.rules.allowBots = false;
        app.state.seats.ruby.ownerId = app.me.id;
        app.state.seats.ruby.type = 'human';
        app.state.seats.saffron.type = 'empty';
        app.state.seats.saffron.ownerId = null;
        app.state.seats.saffron.label = '';
        app.autoDefaultBotColor = null;
        app.state.seq += 1;
      }
    } else if (me.role === ROLE.GUEST && !app.syncedFromOwner) {
      // Clear local preview seat IDs so guests see waiting state until OWNER sync arrives.
      app.state.seats.ruby.type = 'empty';
      app.state.seats.ruby.ownerId = null;
      app.state.seats.saffron.type = 'empty';
      app.state.seats.saffron.ownerId = null;
      app.autoDefaultBotColor = null;
    }
    updateConnectionLabel();
    syncF4tPresenceAndSeats();
    if (app.readyPending) {
      app.readyPending = false;
      if (app.me.role === ROLE.OWNER) {
        broadcastState({ forceSync: true });
      } else {
        requestResyncFromOwner({ retry: true });
      }
      scheduleAutomation();
    }
    renderAll();
    // If Free4Talk promotes a guest to OWNER mid-match, resume authority cleanly.
    if (wasConnectedF4t && prevRole === ROLE.GUEST && me.role === ROLE.OWNER && app.state.phase === 'playing') {
      clearRollRecoveryTimer();
      app.rollingAnim = false;
      app.guestReceivedRollStart = false;
      dom.dieFace.classList.remove('is-rolling');
      scheduleAutomation();
      broadcastState();
    }
  },

  onParticipantList(list) {
    app.rawParticipants = Array.isArray(list) ? list : [];
    app.participantsReceived = true;
    syncNormalizedParticipants();
    syncF4tPresenceAndSeats();
    renderAll();
  },

  onDisplayMode(displayMode) {
    app.displayMode = displayMode;
    const isMin = displayMode === DISPLAY_MODE.MINIMIZED;
    document.body.classList.toggle('is-minimized', isMin);
    dom.minimizedView.hidden = !isMin;
    sound.setMinimizedMuted(isMin);
    if (isMin) {
      if (dom.rulesDialog.open) dom.rulesDialog.close();
      if (dom.settingsDialog.open) dom.settingsDialog.close();
      if (dom.victoryDialog.open) dom.victoryDialog.close();
      if (dom.confirmLobbyDialog.open) dom.confirmLobbyDialog.close();
    } else {
      renderAll();
    }
    updateToolbarButtons();
    renderMinimized();
  },

  onReady() {
    app.mode = 'f4t';
    updateConnectionLabel();
    if (!app.meReceived) {
      app.readyPending = true;
      renderAll();
      return;
    }
    if (app.me.role === ROLE.OWNER) {
      broadcastState({ forceSync: true });
    } else {
      requestResyncFromOwner({ retry: true });
    }
    renderAll();
    scheduleAutomation();
  },

  onMessage(from, data) {
    if (!data || typeof data !== 'object') return;
    if (app.mode !== 'f4t') return;

    if (isAuthority()) {
      handleOwnerMessage(from, data);
    } else {
      handleGuestMessage(from, data);
    }
  },

  onStandalone() {
    if (app.mode !== 'connecting') return;
    app.mode = 'local';
    app.me = { id: 'local-owner', role: ROLE.OWNER };
    app.localMatchType = 'pass';
    app.localLobbyStep = 'mode';
    app.botsEnabled = false;
    app.state = applySavedRulesToLobby(createCleanUiLobbyState());
    app.state.seats.saffron.type = 'human';
    app.state.seats.saffron.ownerId = 'local-owner';
    app.autoDefaultBotColor = null;
    app.undoStack = [];
    app.consecutiveTimeouts = {};
    app.displayDice = 0;
    updateConnectionLabel();
    showNotice('');
    renderAll();
  },
});

function switchToLocalPractice() {
  clearTimers();
  clearHostMatchSnapshot();
  stopRushTimer();
  cancelAnimations();
  if (dom.victoryDialog.open) dom.victoryDialog.close();
  if (dom.confirmLobbyDialog.open) dom.confirmLobbyDialog.close();
  if (dom.rulesDialog.open) dom.rulesDialog.close();
  if (dom.settingsDialog.open) dom.settingsDialog.close();
  app.mode = 'local';
  app.ownerMissing = false;
  app.me = { id: 'local-owner', role: ROLE.OWNER };
  app.localMatchType = 'pass';
  app.localLobbyStep = 'mode';
  app.botsEnabled = false;
  app.state = applySavedRulesToLobby(createCleanUiLobbyState());
  app.state.seats.saffron.type = 'human';
  app.state.seats.saffron.ownerId = 'local-owner';
  app.autoDefaultBotColor = null;
  app.moveHistory = [];
  app.undoStack = [];
  app.consecutiveTimeouts = {};
  app.displayDice = 0;
  app.lastVictorySeq = -1;
  app.lastTurnSoundSeq = -1;
  app.lastSyncedSessionId = '';
  app.syncedFromOwner = false;
  app.lastQueuedSyncSeq = -1;
  app.lastQueuedSyncPhase = '';
  app.lastProcessedRollKey = '';
  showNotice('Playing a local practice copy on this device.', { tone: 'info' });
  updateConnectionLabel();
  renderAll();
}

function updateConnectionLabel() {
  if (app.mode === 'connecting') {
    dom.connStatus.textContent = 'Connecting to Free4Talk...';
  } else if (app.mode === 'local') {
    dom.connStatus.textContent = isBotsEnabled() ? 'Practice vs Computer (local)' : 'Pass & play on this device';
  } else if (app.me.role === ROLE.OWNER) {
    dom.connStatus.textContent = 'Free4Talk room (host)';
  } else {
    dom.connStatus.textContent = 'Free4Talk room (guest)';
  }
}

function handleOwnerMessage(from, msg) {
  // Always trust `from` from Free4Talk postMessage, never any sender ID inside `msg`.
  if (msg.type === 'HELLO_REQUEST') {
    if (app.state.phase === 'playing') {
      for (const color of COLORS) {
        const seat = app.state.seats[color];
        if (!seat) continue;
        if (seat.type === 'bot' && seat.replacedOwnerId === from) {
          reclaimSeatFromBot(color, from);
          return;
        }
        if (seat.type === 'human' && seat.ownerId === from) {
          app.consecutiveTimeouts[color] = 0;
        }
      }
    }
    bridge.sendTcp(from, {
      type: 'STATE_SYNC',
      sessionId: app.hostSessionId,
      forceSync: true,
      state: sanitizeStateForGuest(app.state),
      history: app.moveHistory.slice(0, 30),
      turnEndsAt: app.turnDeadline > Date.now() ? app.turnDeadline : 0,
      rushEndsAt: app.state.phase === 'playing' && app.state.rules?.matchFormat === 'rush' && app.rushEndsAt > Date.now() ? app.rushEndsAt : 0,
    });
    return;
  }

  if (msg.type === 'JOIN_SEAT' && app.state.phase === 'lobby') {
    if (app.state.rules?.seatsLocked) return;
    const color = msg.color;
    if (!COLORS.includes(color)) return;
    const seat = app.state.seats[color];
    if (seat.type !== 'empty') return;
    // Remove player from any previous seat first.
    for (const c of COLORS) {
      if (app.state.seats[c].type === 'human' && app.state.seats[c].ownerId === from) {
        app.state.seats[c].type = 'empty';
        app.state.seats[c].ownerId = null;
        app.state.seats[c].ready = false;
      }
    }
    seat.type = 'human';
    seat.ownerId = from;
    seat.ready = false;
    app.declinedAutoSeatIds.delete(from);
    clearDefaultBotIfMultiPlayer();
    app.state.seq += 1;
    pushLog(`A player joined the ${COLOR_META[color].name} seat.`);
    broadcastState();
    renderAll();
    return;
  }

  if (msg.type === 'LEAVE_SEAT' && app.state.phase === 'lobby') {
    const color = msg.color;
    if (!COLORS.includes(color)) return;
    const seat = app.state.seats[color];
    if (seat.type === 'human' && seat.ownerId === from) {
      seat.type = 'empty';
      seat.ownerId = null;
      seat.ready = false;
      app.declinedAutoSeatIds.add(from);
      app.state.seq += 1;
      broadcastState();
      renderAll();
    }
    return;
  }

  if (msg.type === 'TOGGLE_READY' && app.state.phase === 'lobby') {
    const color = msg.color;
    if (!COLORS.includes(color)) return;
    const seat = app.state.seats[color];
    if (seat.type === 'human' && seat.ownerId === from) {
      seat.ready = !seat.ready;
      app.state.seq += 1;
      broadcastState();
      renderAll();
    }
    return;
  }

  if (msg.type === 'RECLAIM_SEAT' && app.state.phase === 'playing') {
    const color = msg.color;
    if (!COLORS.includes(color)) return;
    const seat = app.state.seats[color];
    if (seat && seat.type === 'bot' && seat.replacedOwnerId === from) {
      reclaimSeatFromBot(color, from);
    }
    return;
  }

  if (msg.type === 'HAND_TO_BOT' && app.state.phase === 'playing' && isBotsEnabled()) {
    const color = msg.color;
    if (!COLORS.includes(color)) return;
    const seat = app.state.seats[color];
    if (seat && seat.type === 'human' && seat.ownerId === from) {
      replaceSeatWithBot(color, { reason: 'voluntary' });
    }
    return;
  }

  const runOrDeferOwnerTurnAction = (fn) => {
    if (app.rollingAnim || board.isAnimating()) {
      app.deferredOwnerAction = fn;
    } else {
      fn();
    }
  };

  if (msg.type === 'ROLL_DICE' && app.state.phase === 'playing') {
    const seat = app.state.seats[app.state.currentColor];
    if (seat.type === 'human' && seat.ownerId === from && app.state.turnPhase === 'roll') {
      runOrDeferOwnerTurnAction(() => {
        const curSeat = app.state.seats[app.state.currentColor];
        if (app.state.phase !== 'playing' || app.state.turnPhase !== 'roll') return;
        if (curSeat?.type !== 'human' || curSeat.ownerId !== from) return;
        app.consecutiveTimeouts[app.state.currentColor] = 0;
        executeRoll();
      });
    }
    return;
  }

  if (msg.type === 'CHOICE_ROLL' && app.state.phase === 'playing') {
    const seat = app.state.seats[app.state.currentColor];
    if (seat.type === 'human' && seat.ownerId === from && app.state.turnPhase === 'roll') {
      runOrDeferOwnerTurnAction(() => {
        const curSeat = app.state.seats[app.state.currentColor];
        if (app.state.phase !== 'playing' || app.state.turnPhase !== 'roll') return;
        if (curSeat?.type !== 'human' || curSeat.ownerId !== from) return;
        app.consecutiveTimeouts[app.state.currentColor] = 0;
        executeChoiceRoll();
      });
    }
    return;
  }

  if (msg.type === 'SELECT_DIE' && app.state.phase === 'playing') {
    const seat = app.state.seats[app.state.currentColor];
    const optIdx = Number(msg.optionIndex);
    if (
      seat.type === 'human' &&
      seat.ownerId === from &&
      app.state.turnPhase === 'choose_die' &&
      (optIdx === 0 || optIdx === 1)
    ) {
      runOrDeferOwnerTurnAction(() => {
        const curSeat = app.state.seats[app.state.currentColor];
        if (app.state.phase !== 'playing' || app.state.turnPhase !== 'choose_die') return;
        if (curSeat?.type !== 'human' || curSeat.ownerId !== from) return;
        app.consecutiveTimeouts[app.state.currentColor] = 0;
        executeSelectDie(optIdx);
      });
    }
    return;
  }

  if (msg.type === 'REACTION' && typeof msg.reactionId === 'string') {
    if (!REACTION_LABELS[msg.reactionId]) return;
    const now = Date.now();
    const last = app.reactionCooldownByPeer.get(from) || 0;
    if (now - last < 1500) return;
    app.reactionCooldownByPeer.set(from, now);
    const seatColor = COLORS.find(
      (c) => app.state.seats[c].type === 'human' && app.state.seats[c].ownerId === from
    ) || null;
    showIncomingReaction(seatColor, msg.reactionId);
    const targets = getOtherParticipants().filter((id) => id !== from);
    if (targets.length > 0) {
      bridge.sendUdp(targets, {
        type: 'REACTION',
        color: seatColor,
        reactionId: msg.reactionId,
      });
    }
    return;
  }

  if (msg.type === 'MOVE_TOKEN' && app.state.phase === 'playing') {
    const seat = app.state.seats[app.state.currentColor];
    const idx = Number(msg.tokenIndex);
    if (
      seat.type === 'human' &&
      seat.ownerId === from &&
      app.state.turnPhase === 'move' &&
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < TOKENS_PER_PLAYER
    ) {
      runOrDeferOwnerTurnAction(() => {
        const curSeat = app.state.seats[app.state.currentColor];
        if (app.state.phase !== 'playing' || app.state.turnPhase !== 'move') return;
        if (curSeat?.type !== 'human' || curSeat.ownerId !== from) return;
        app.consecutiveTimeouts[app.state.currentColor] = 0;
        executeMove(idx);
      });
    }
  }
}

function handleGuestMessage(from, msg) {
  const ownerId = findOwnerId();
  if (ownerId && from !== ownerId) return; // Only accept authoritative state from OWNER.

  if (msg.type === 'REACTION' && typeof msg.reactionId === 'string' && REACTION_LABELS[msg.reactionId]) {
    const c = COLORS.includes(msg.color) ? msg.color : null;
    showIncomingReaction(c, msg.reactionId);
    return;
  }

  if (msg.type === 'TURN_TIMER') {
    const turnEndsAt = Number(msg.turnEndsAt) || 0;
    if (
      msg.seq === app.state.seq &&
      app.state.phase === 'playing' &&
      turnEndsAt > Date.now() &&
      !app.rollingAnim &&
      !board.isAnimating()
    ) {
      startTurnTimer(turnEndsAt);
    }
    return;
  }

  if (msg.type === 'ROLL_START' && app.state.phase === 'playing') {
    stopTurnTimer();
    app.rollingAnim = true;
    app.guestReceivedRollStart = true;
    dom.dieFace.classList.remove('is-six', 'is-miss');
    dom.dieFace.classList.add('is-rolling');
    sound.playDiceShake(msg.suspense || 'normal');
    startGuestRollRecovery();
    return;
  }

  if (msg.type === 'STATE_SYNC' && msg.state && typeof msg.state === 'object') {
    clearHelloRetryTimers();
    const incoming = msg.state;
    const isForceSync = Boolean(msg.forceSync);
    const incomingSessionId = typeof msg.sessionId === 'string' ? msg.sessionId : '';
    const isNewHostSession =
      Boolean(incomingSessionId) &&
      Boolean(app.lastSyncedSessionId) &&
      incomingSessionId !== app.lastSyncedSessionId;
    if (isNewHostSession) {
      app.syncedFromOwner = false;
      app.lastQueuedSyncSeq = -1;
      app.lastQueuedSyncPhase = '';
      app.lastProcessedRollKey = '';
    }
    if (
      !isForceSync &&
      app.syncedFromOwner &&
      incoming.seq <= app.lastQueuedSyncSeq &&
      incoming.phase === app.lastQueuedSyncPhase
    ) {
      return;
    }
    const skipStaleAnim = isForceSync && (incoming.seq <= app.lastQueuedSyncSeq || app.rollingAnim || board.isAnimating());
    if (incomingSessionId) {
      app.lastSyncedSessionId = incomingSessionId;
    }
    app.lastQueuedSyncSeq = Math.max(app.lastQueuedSyncSeq, incoming.seq);
    app.lastQueuedSyncPhase = incoming.phase;
    const historyCopy = Array.isArray(msg.history) ? msg.history.slice(0, 30) : null;
    const syncedTurnEndsAt = Number(msg.turnEndsAt) || 0;
    const syncedRushEndsAt = Number(msg.rushEndsAt) || 0;

    app.guestSyncQueue = app.guestSyncQueue
      .then(() => applyGuestStateSync(incoming, historyCopy, syncedTurnEndsAt, isNewHostSession || skipStaleAnim, syncedRushEndsAt))
      .catch(() => {
        clearRollRecoveryTimer();
        app.rollingAnim = false;
        dom.dieFace.classList.remove('is-rolling');
      });
  }
}

async function applyGuestStateSync(incoming, historyCopy, syncedTurnEndsAt, isNewHostSession = false, syncedRushEndsAt = 0) {
  clearRollRecoveryTimer();
  const prevPhase = app.state.phase;
  const prevTurnPhase = app.state.turnPhase;
  const prevMoveSeq = app.state.lastMove ? app.state.lastMove.seq : -1;
  const nextMove = incoming.lastMove;
  const isInitialGuestSync = !app.syncedFromOwner || isNewHostSession;
  if (isNewHostSession) {
    cancelAnimations();
  }
  app.syncedFromOwner = true;

  if (historyCopy) {
    app.moveHistory = historyCopy;
  }

  // Close stale dialogs automatically when host starts a new game or returns to lobby.
  if (incoming.phase !== 'finished') {
    if (dom.victoryDialog.open) dom.victoryDialog.close();
    if (prevPhase === 'finished' || incoming.phase === 'lobby' || isNewHostSession) {
      app.lastVictorySeq = -1;
    }
  }
  if (incoming.phase === 'lobby' && dom.confirmLobbyDialog.open) {
    dom.confirmLobbyDialog.close();
  }

  const ev = incoming.lastEvent;
  const isRollEventType =
    Boolean(ev) &&
    (ev.type === 'rolled' || ev.type === 'no_moves' || ev.type === 'triple_six');
  const rollKey = isRollEventType
    ? `${incoming.seq}:${incoming.rollCount || 0}:${ev.type}:${ev.dice || 0}`
    : '';
  const fromChoice = prevTurnPhase === 'choose_die' && incoming.turnPhase !== 'choose_die';
  const isNewRollEvent =
    !isInitialGuestSync &&
    !fromChoice &&
    isRollEventType &&
    Boolean(ev.dice) &&
    rollKey !== app.lastProcessedRollKey;

  if (isNewRollEvent) {
    app.lastProcessedRollKey = rollKey;
    const quickFinish = Boolean(app.guestReceivedRollStart);
    app.guestReceivedRollStart = false;
    await runDiceTumble(ev.dice, ev.type, quickFinish, ev.suspense || 'normal', ev.nearMiss || null);
  } else {
    if (fromChoice && isRollEventType) {
      app.lastProcessedRollKey = rollKey;
      app.rollingAnim = false;
      app.guestReceivedRollStart = false;
      dom.dieFace.classList.remove('is-rolling');
      sound.playDiceLand(ev.dice, { suppressSixChime: ev.type === 'triple_six' });
      if (ev.type === 'triple_six') {
        board.showCallout('Three 6s, pass', 'miss');
      } else if (ev.type === 'no_moves') {
        board.showCallout(ev.nearMiss ? 'Missed by 1!' : `Rolled ${ev.dice}, no moves`, 'miss');
      } else if (ev.dice === 6) {
        board.showCallout('SIX! Bonus roll', 'six');
      } else if (ev.nearMiss) {
        board.showCallout(ev.nearMiss.kind === 'match_point' ? 'Missed win by 1!' : 'Missed capture by 1!', 'miss');
      }
    } else if (app.rollingAnim && (incoming.turnPhase === 'choose_die' || incoming.phase !== 'playing')) {
      app.rollingAnim = false;
      app.guestReceivedRollStart = false;
      dom.dieFace.classList.remove('is-rolling');
    } else if (isInitialGuestSync && isRollEventType) {
      app.lastProcessedRollKey = rollKey;
    }
    if (!isInitialGuestSync && nextMove && nextMove.seq > prevMoveSeq && incoming.phase !== 'lobby') {
      await board.animateMove(
        nextMove.color,
        nextMove.tokenIndex,
        nextMove.fromPos,
        nextMove.toPos,
        (stepIdx) => sound.playStep(stepIdx),
        {
          captured: nextMove.captured,
          finishedToken: nextMove.finishedToken,
          landedSafe: ev && ev.landedSafe,
          suspense: nextMove.isRevenge || ev?.type === 'match_finished' ? 'clutch' : 'normal',
        }
      );
      if (ev && ev.type !== 'enter') {
        showEventCallout(ev);
      }
    }
  }

  app.state = incoming;
  app.displayDice = incoming.dice || (isRollEventType && ev?.dice ? ev.dice : 0);
  playEventSound(ev, { skipRollFeedback: isNewRollEvent });
  announce(ev ? ev.message : '');
  maybePlayTurnAlert();
  renderAll();
  if (app.state.phase === 'playing' && !app.rollingAnim && !board.isAnimating()) {
    startTurnTimer(syncedTurnEndsAt);
  } else {
    stopTurnTimer();
  }
  if (app.state.phase === 'playing' && app.state.rules?.matchFormat === 'rush') {
    startRushTimer(syncedRushEndsAt);
  } else {
    stopRushTimer();
  }
}

function showIncomingReaction(color, reactionId) {
  const label = REACTION_LABELS[reactionId];
  if (!label) return;
  const prefix = color && COLOR_META[color] ? COLOR_META[color].name : 'Spectator';
  const text = `${prefix}: ${label}`;
  board.showReaction(text, color && COLOR_META[color] ? color : 'neutral');
  sound.playReaction();
  announce(text);
}

function showEventCallout(ev) {
  if (!ev) return;
  if (ev.mystery) {
    const tone = ev.mystery.kind === 'slip' ? 'miss' : ev.mystery.kind === 'swap' ? 'capture' : ev.mystery.kind === 'shield' ? 'safe' : 'six';
    const labelMap = {
      turbo: 'Mystery Turbo +3!',
      slip: 'Mystery Slip -2!',
      jailbreak: 'Mystery Jailbreak!',
      bonus_roll: 'Mystery Bonus Roll!',
      shield: 'Mystery Shield!',
      swap: 'Mystery Swap!',
    };
    board.showCallout(labelMap[ev.mystery.kind] || 'Mystery twist!', tone);
    return;
  }
  if (ev.type === 'capture') {
    if (ev.bountyClaimed) {
      board.showCallout(ev.bountyJailbreakToken !== -1 ? 'Bounty! Jailbreak!' : 'Bounty claimed!', 'capture');
    } else if (ev.isRevenge) {
      board.showCallout('Revenge! Bonus roll', 'capture');
    } else if ((ev.captureStreak || 0) >= 2) {
      board.showCallout(`${ev.captureStreak}x Streak! Bonus roll`, 'capture');
    } else {
      board.showCallout('Captured! Bonus roll', 'capture');
    }
  } else if (ev.type === 'home' || ev.type === 'player_finished') {
    board.showCallout('Home! Bonus roll', 'home');
  } else if (ev.type === 'safe') {
    board.showCallout('Safe star', 'safe');
  } else if (ev.type === 'triple_six') {
    board.showCallout(ev.greedSlip ? 'Greed penalty! -6' : 'Three 6s, pass', 'miss');
  } else if (ev.type === 'no_moves') {
    board.showCallout(ev.nearMiss ? 'Missed by 1!' : 'No legal moves', 'miss');
  } else if (ev.type === 'enter') {
    board.showCallout('In play! Roll again', 'six');
  } else if (ev.type === 'moved' && ev.leadChanged) {
    board.showCallout('New leader!', 'safe');
  }
}

async function runDiceTumble(finalValue, outcomeType = 'rolled', quickFinish = false, suspense = 'normal', nearMiss = null) {
  const token = ++app.diceRollToken;
  board.clearCallout();
  const reduced =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  app.rollingAnim = true;
  dom.btnRoll.disabled = true;
  dom.dieFace.classList.remove('is-six', 'is-miss');
  dom.dieFace.classList.add('is-rolling');
  if (!quickFinish) {
    sound.playDiceShake(suspense);
  }

  if (!reduced) {
    const isTense = suspense === 'high' || suspense === 'clutch';
    const intervals = quickFinish
      ? (isTense ? [60, 85, 110] : [45, 65])
      : (isTense ? [36, 46, 56, 70, 92] : [30, 38, 46, 56]);
    let lastFace = 0;
    for (const ms of intervals) {
      if (token !== app.diceRollToken) return false;
      let face = Math.floor(Math.random() * 6) + 1;
      if (face === lastFace) face = (face % 6) + 1;
      lastFace = face;
      app.displayDice = face;
      dom.dieFace.innerHTML = renderDieSvg(face);
      dom.rollPrimary.textContent = isTense ? 'Big roll...' : 'Rolling...';
      dom.rollSecondary.textContent = isTense ? 'High stakes' : 'Tossing die...';
      await new Promise((r) => window.setTimeout(r, ms));
    }
  }

  if (token !== app.diceRollToken) return false;

  app.displayDice = finalValue;
  dom.dieFace.classList.remove('is-rolling');
  dom.dieFace.innerHTML = renderDieSvg(finalValue);
  sound.playDiceLand(finalValue, { suppressSixChime: outcomeType === 'triple_six' });

  if (outcomeType === 'triple_six') {
    dom.dieFace.classList.add('is-miss');
    sound.playForfeit();
    board.showCallout('Three 6s, pass', 'miss');
    await new Promise((r) => window.setTimeout(r, reduced ? 180 : 420));
  } else if (outcomeType === 'no_moves') {
    dom.dieFace.classList.add('is-miss');
    if (nearMiss) {
      sound.playNearMiss();
      board.showCallout(nearMiss.kind === 'match_point' ? 'Missed win by 1!' : 'Missed capture by 1!', 'miss');
    } else {
      board.showCallout(`Rolled ${finalValue}, no moves`, 'miss');
    }
    await new Promise((r) => window.setTimeout(r, reduced ? 140 : 340));
  } else if (finalValue === 6) {
    dom.dieFace.classList.add('is-six');
    board.showCallout('SIX! Bonus roll', 'six');
    await new Promise((r) => window.setTimeout(r, reduced ? 90 : 180));
  } else if (nearMiss) {
    sound.playNearMiss();
    board.showCallout(nearMiss.kind === 'match_point' ? 'Missed win by 1!' : 'Missed capture by 1!', 'miss');
    await new Promise((r) => window.setTimeout(r, reduced ? 90 : 240));
  } else {
    await new Promise((r) => window.setTimeout(r, reduced ? 40 : 95));
  }

  if (token !== app.diceRollToken) {
    return false;
  }
  app.rollingAnim = false;
  window.setTimeout(() => {
    if (token === app.diceRollToken) {
      dom.dieFace.classList.remove('is-six', 'is-miss');
    }
  }, 420);
  return true;
}

function maybePlayTurnAlert() {
  if (app.mode === 'f4t' && isLocalUsersTurn() && app.state.turnPhase === 'roll') {
    if (app.lastTurnSoundSeq !== app.state.seq) {
      app.lastTurnSoundSeq = app.state.seq;
      sound.playTurnAlert();
    }
  }
}

function handleRollRequest() {
  sound.unlock();
  if (app.state.phase !== 'playing' || app.state.turnPhase !== 'roll') return;
  if (board.isAnimating() || app.rollingAnim) return;
  if (!isLocalUsersTurn()) return;

  if (app.mode === 'f4t' && !isAuthority()) {
    const ownerId = findOwnerId();
    if (ownerId) {
      stopTurnTimer();
      app.rollingAnim = true;
      dom.btnRoll.disabled = true;
      dom.dieFace.classList.add('is-rolling');
      bridge.sendTcp(ownerId, { type: 'ROLL_DICE' });
      startGuestRollRecovery();
    }
    return;
  }

  app.consecutiveTimeouts[app.state.currentColor] = 0;
  pushUndoSnapshot();
  executeRoll();
}

function handleMoveRequest(tokenIndex) {
  sound.unlock();
  if (app.state.phase !== 'playing' || app.state.turnPhase !== 'move') return;
  if (board.isAnimating() || app.rollingAnim) return;
  if (!isLocalUsersTurn()) return;

  if (app.mode === 'f4t' && !isAuthority()) {
    const ownerId = findOwnerId();
    if (ownerId) {
      stopTurnTimer();
      bridge.sendTcp(ownerId, { type: 'MOVE_TOKEN', tokenIndex });
      startGuestRollRecovery();
    }
    return;
  }

  app.consecutiveTimeouts[app.state.currentColor] = 0;
  pushUndoSnapshot();
  executeMove(tokenIndex);
}

function handleChoiceRollRequest() {
  sound.unlock();
  if (app.state.phase !== 'playing' || app.state.turnPhase !== 'roll') return;
  if (!app.state.rules.chargeEnabled) return;
  if ((app.state.charge?.[app.state.currentColor] || 0) < MAX_CHARGE) return;
  if (board.isAnimating() || app.rollingAnim) return;
  if (!isLocalUsersTurn()) return;

  if (app.mode === 'f4t' && !isAuthority()) {
    const ownerId = findOwnerId();
    if (ownerId) {
      stopTurnTimer();
      bridge.sendTcp(ownerId, { type: 'CHOICE_ROLL' });
      startGuestRollRecovery();
    }
    return;
  }

  app.consecutiveTimeouts[app.state.currentColor] = 0;
  pushUndoSnapshot();
  executeChoiceRoll();
}

function handleSelectDieRequest(optionIndex) {
  sound.unlock();
  if (app.state.phase !== 'playing' || app.state.turnPhase !== 'choose_die') return;
  if (board.isAnimating() || app.rollingAnim) return;
  if (!isLocalUsersTurn()) return;

  if (app.mode === 'f4t' && !isAuthority()) {
    const ownerId = findOwnerId();
    if (ownerId) {
      stopTurnTimer();
      bridge.sendTcp(ownerId, { type: 'SELECT_DIE', optionIndex });
      startGuestRollRecovery();
    }
    return;
  }

  app.consecutiveTimeouts[app.state.currentColor] = 0;
  pushUndoSnapshot();
  executeSelectDie(optionIndex);
}

function executeChoiceRoll() {
  if (app.rollingAnim || board.isAnimating()) return;
  clearTimers();
  board.clearCallout();
  const res = applyChoiceRoll(app.state);
  if (res.error) return;
  if (app.mode === 'f4t' && isAuthority()) {
    const targets = getOtherParticipants();
    if (targets.length > 0) {
      bridge.sendTcp(targets, { type: 'ROLL_START', suspense: 'high' });
    }
  }
  sound.playDiceShake('high');
  app.state = res.state;
  pushLog(res.event ? res.event.message : '');
  announce(res.event ? res.event.message : '');
  renderAll();
  scheduleAutomation();
  broadcastState();
  flushDeferredOwnerAction();
}

async function executeSelectDie(optionIndex) {
  if (app.rollingAnim || board.isAnimating()) return;
  clearTimers();
  const res = selectChoiceDie(app.state, optionIndex);
  if (res.error) return;

  const rolledValue = res.event ? res.event.dice : res.state.dice;
  const outcomeType = res.event ? res.event.type : 'rolled';
  const suspense = res.event?.suspense || 'normal';
  const nearMiss = res.event?.nearMiss || null;

  app.state = res.state;
  app.displayDice = res.state.dice || rolledValue;
  sound.playDiceLand(rolledValue, { suppressSixChime: outcomeType === 'triple_six' });
  if (outcomeType === 'triple_six') {
    sound.playForfeit();
    board.showCallout(res.event?.greedSlip ? 'Greed penalty! -6' : 'Three 6s, pass', 'miss');
  } else if (outcomeType === 'no_moves') {
    if (nearMiss) {
      sound.playNearMiss();
      board.showCallout(nearMiss.kind === 'match_point' ? 'Missed win by 1!' : 'Missed capture by 1!', 'miss');
    } else {
      board.showCallout(`Rolled ${rolledValue}, no moves`, 'miss');
    }
  } else if (rolledValue === 6) {
    board.showCallout('SIX! Bonus roll', 'six');
  } else if (nearMiss) {
    sound.playNearMiss();
    board.showCallout(nearMiss.kind === 'match_point' ? 'Missed win by 1!' : 'Missed capture by 1!', 'miss');
  }
  pushLog(res.event ? res.event.message : '');
  announce(res.event ? res.event.message : '');
  renderAll();
  scheduleAutomation();
  broadcastState();
  flushDeferredOwnerAction();
}

function handleReactionClick(reactionId) {
  sound.unlock();
  if (!REACTION_LABELS[reactionId]) return;
  if (app.state.phase === 'lobby' && app.mode === 'connecting') return;
  const now = Date.now();
  if (now - app.lastReactionSentAt < 1500) return;
  app.lastReactionSentAt = now;

  let mySeatColor = null;
  if (app.mode === 'local') {
    mySeatColor = app.state.phase === 'playing'
      ? app.state.currentColor
      : COLORS.find((c) => app.state.seats[c].type === 'human') || 'ruby';
  } else {
    mySeatColor = COLORS.find(
      (c) => app.state.seats[c].type === 'human' && app.state.seats[c].ownerId === app.me.id
    ) || null;
  }

  showIncomingReaction(mySeatColor, reactionId);

  if (app.mode === 'f4t') {
    if (isAuthority()) {
      const targets = getOtherParticipants();
      if (targets.length > 0) {
        bridge.sendUdp(targets, {
          type: 'REACTION',
          color: mySeatColor,
          reactionId,
        });
      }
    } else {
      const ownerId = findOwnerId();
      if (ownerId) {
        bridge.sendUdp(ownerId, { type: 'REACTION', reactionId });
      }
    }
  }
}

async function executeRoll() {
  if (app.rollingAnim || board.isAnimating()) return;
  clearTimers();
  const res = applyRoll(app.state);
  if (res.error) return;
  const suspense = res.event?.suspense || 'normal';
  const nearMiss = res.event?.nearMiss || null;

  if (app.mode === 'f4t' && isAuthority()) {
    const targets = getOtherParticipants();
    if (targets.length > 0) {
      bridge.sendTcp(targets, { type: 'ROLL_START', suspense });
    }
  }

  const rolledValue = res.event ? res.event.dice : res.state.dice;
  const outcomeType = res.event ? res.event.type : 'rolled';

  // Run dramatic dice tumble while showing current player's card before advancing turn.
  const ok = await runDiceTumble(rolledValue, outcomeType, false, suspense, nearMiss);
  if (!ok) return;

  if (res.event?.chargeReady) {
    sound.playChargeReady();
  }
  app.state = res.state;
  app.displayDice = res.state.dice || rolledValue;
  pushLog(res.event ? res.event.message : '');
  announce(res.event ? res.event.message : '');
  renderAll();
  scheduleAutomation();
  broadcastState();
  flushDeferredOwnerAction();
}

function flushDeferredOwnerAction() {
  const deferred = app.deferredOwnerAction;
  if (deferred && !app.rollingAnim && !board.isAnimating()) {
    app.deferredOwnerAction = null;
    deferred();
  }
}

async function executeMove(tokenIndex) {
  if (app.rollingAnim || board.isAnimating()) return;
  clearTimers();
  board.clearCallout();
  const prevState = app.state;
  const color = prevState.currentColor;
  const fromPos = prevState.tokens[color][tokenIndex];
  const res = applyMove(prevState, tokenIndex);
  if (res.error) return;
  const toPos = res.state.tokens[color][tokenIndex];
  const moveInfo = res.state.lastMove;
  const ev = res.event;

  app.state = res.state;
  app.displayDice = 0;
  pushLog(ev ? ev.message : '');
  broadcastState();

  const moveToken = ++app.moveAnimToken;
  const completed = await board.animateMove(color, tokenIndex, fromPos, toPos, (stepIdx) => sound.playStep(stepIdx), {
    captured: moveInfo ? moveInfo.captured : [],
    finishedToken: moveInfo ? moveInfo.finishedToken : false,
    landedSafe: ev ? ev.landedSafe : false,
    suspense: moveInfo?.isRevenge || ev?.type === 'match_finished' ? 'clutch' : 'normal',
  });
  if (!completed || moveToken !== app.moveAnimToken) return;

  if (ev && ev.type !== 'enter') {
    showEventCallout(ev);
  }
  playEventSound(ev);
  announce(ev ? ev.message : '');
  renderAll();
  scheduleAutomation();
  broadcastTurnTimer();
  flushDeferredOwnerAction();
}

function scheduleAutomation() {
  clearTimers();
  if (!isAuthority() || app.state.phase !== 'playing') return;

  const seat = app.state.seats[app.state.currentColor];
  if (seat.type === 'bot') {
    if (app.state.turnPhase === 'roll') {
      app.botTimer = window.setTimeout(() => {
        if (isAuthority() && app.state.phase === 'playing' && app.state.turnPhase === 'roll') {
          if (shouldBotUseCharge(app.state)) {
            executeChoiceRoll();
          } else {
            executeRoll();
          }
        }
      }, 320);
    } else if (app.state.turnPhase === 'choose_die') {
      app.botTimer = window.setTimeout(() => {
        if (isAuthority() && app.state.phase === 'playing' && app.state.turnPhase === 'choose_die') {
          executeSelectDie(chooseBotDieOption(app.state));
        }
      }, 340);
    } else if (app.state.turnPhase === 'move') {
      app.botTimer = window.setTimeout(() => {
        if (isAuthority() && app.state.phase === 'playing' && app.state.turnPhase === 'move') {
          const choice = chooseBotMove(app.state);
          if (choice !== null) executeMove(choice);
        }
      }, 280);
    }
    return;
  }

  // Optional auto-move when human has exactly 1 legal move.
  if (seat.type === 'human' && app.state.turnPhase === 'move' && app.state.rules.autoMoveSingle) {
    const legal = getLegalMoves(app.state, app.state.currentColor, app.state.dice);
    if (legal.length === 1) {
      app.autoMoveTimer = window.setTimeout(() => {
        if (
          isAuthority() &&
          app.state.phase === 'playing' &&
          app.state.turnPhase === 'move' &&
          getLegalMoves(app.state, app.state.currentColor, app.state.dice).length === 1
        ) {
          executeMove(legal[0].tokenIndex);
        }
      }, 240);
      return;
    }
  }

  startTurnTimer();
}

function applyPlayerCountPreset(count) {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.autoDefaultBotColor = null;
  const targetsByCount = {
    2: ['ruby', 'saffron'],
    3: ['ruby', 'emerald', 'saffron'],
    4: ['ruby', 'emerald', 'saffron', 'sapphire'],
  };
  const targets = targetsByCount[count] || targetsByCount[2];
  const targetSet = new Set(targets);

  if (count < 4 && app.state.rules.teamMode) {
    app.state.rules.teamMode = false;
    saveRulesToStorage();
  }

  if (app.mode === 'local') {
    for (const color of COLORS) {
      const seat = app.state.seats[color];
      seat.ready = false;
      seat.replacedOwnerId = null;
      if (!targetSet.has(color)) {
        seat.type = 'empty';
        seat.ownerId = null;
      } else if (color === 'ruby' || app.localMatchType === 'pass') {
        seat.type = 'human';
        seat.ownerId = 'local-owner';
      } else {
        seat.type = 'bot';
        seat.ownerId = null;
      }
    }
  } else {
    // Preserve seated humans (host first, then guests) across active corners.
    const humans = [];
    for (const color of COLORS) {
      const seat = app.state.seats[color];
      if (seat.type === 'human' && seat.ownerId) {
        humans.push({ color, ownerId: seat.ownerId, ready: Boolean(seat.ready) });
      }
    }
    humans.sort((a, b) => (a.ownerId === app.me.id ? -1 : b.ownerId === app.me.id ? 1 : 0));

    const keptByTarget = new Map();
    const overflowHumans = [];
    for (const h of humans) {
      if (targetSet.has(h.color) && !keptByTarget.has(h.color)) {
        keptByTarget.set(h.color, h);
      } else {
        overflowHumans.push(h);
      }
    }
    for (const color of targets) {
      if (!keptByTarget.has(color) && overflowHumans.length > 0 && keptByTarget.size < targets.length) {
        keptByTarget.set(color, overflowHumans.shift());
      }
    }

    const hasMultiplePlayers = app.participants.length >= 2 || humans.length >= 2;
    const botsOn = isBotsEnabled();
    const fillUnfilledWithBot =
      botsOn && (!hasMultiplePlayers || (count === 4 && app.state.rules.teamMode && app.participants.length < 4));
    app.autoDefaultBotColor = botsOn && !hasMultiplePlayers && count === 2 ? 'saffron' : null;

    for (const color of COLORS) {
      const seat = app.state.seats[color];
      seat.replacedOwnerId = null;
      if (!targetSet.has(color)) {
        seat.type = 'empty';
        seat.ownerId = null;
        seat.ready = false;
      } else if (keptByTarget.has(color)) {
        const h = keptByTarget.get(color);
        seat.type = 'human';
        seat.ownerId = h.ownerId;
        seat.ready = h.ready;
      } else {
        seat.type = fillUnfilledWithBot ? 'bot' : 'empty';
        seat.ownerId = null;
        seat.ready = false;
      }
    }
  }

  showLobbyError('');
  app.state.seq += 1;
  broadcastState();
  renderAll();
}

function updateRulesSummaryPill() {
  if (!dom.rulesSummaryPill) return;
  const r = app.state.rules || DEFAULT_RULES;
  const dm = DICE_MODE_LABELS[r.diceMode] || 'Smooth Bag';
  const timer = r.turnTimerSec ? `${r.turnTimerSec}s` : 'No timer';
  let extras = 0;
  if (r.captureToHome) extras += 1;
  if (!r.tripleSixForfeit) extras += 1;
  if (!r.autoMoveSingle) extras += 1;
  if (r.captureBonus === false) extras += 1;
  if (r.finishBonus === false) extras += 1;
  if (r.teamMode) extras += 1;
  if (r.firstWinnerEnds) extras += 1;
  if (r.chargeEnabled) extras += 1;
  if (r.blockadeEnabled) extras += 1;
  if (r.bountyEnabled) extras += 1;
  if (r.mysteryTilesEnabled) extras += 1;
  if (r.greedPenaltyEnabled) extras += 1;
  dom.rulesSummaryPill.textContent = extras > 0 ? `${dm} · ${timer} · +${extras}` : `${dm} · ${timer}`;
}

function getUnseatedParticipants() {
  if (app.mode !== 'f4t') return [];
  const seated = new Set();
  for (const c of COLORS) {
    const seat = app.state.seats[c];
    if (seat.type === 'human' && seat.ownerId) {
      seated.add(seat.ownerId);
    }
  }
  return app.participants.filter((p) => p && typeof p.id === 'string' && !seated.has(p.id));
}

function seatWaitingParticipants() {
  if (!isAuthority() || app.mode !== 'f4t' || app.state.phase !== 'lobby') return;
  app.declinedAutoSeatIds.clear();
  if (autoSeatNewParticipants()) {
    showLobbyError('');
    app.state.seq += 1;
    broadcastState();
    renderAll();
  }
}

function renderLobbyPanel() {
  const isHost = isAuthority();
  const isLocalModeStep = app.mode === 'local' && app.localLobbyStep === 'mode';
  if (dom.lobbyModeStep) dom.lobbyModeStep.hidden = !isLocalModeStep;
  if (dom.lobbySetupStep) dom.lobbySetupStep.hidden = isLocalModeStep;
  if (isLocalModeStep) return;

  if (dom.btnLobbyBack) dom.btnLobbyBack.hidden = app.mode !== 'local';
  if (dom.lobbySetupTitle) {
    dom.lobbySetupTitle.textContent =
      app.mode === 'local'
        ? (app.localMatchType === 'bots' ? 'Practice vs Computer' : 'Play with Friends')
        : 'Match Setup';
  }

  const activeCountNow = activeSeatColors(app.state).length;
  dom.playerCountGroup.hidden = !isHost;
  dom.localPresets.hidden = true;
  for (const btn of dom.playerCountRow.querySelectorAll('button[data-players]')) {
    const isSel = Number(btn.dataset.players) === activeCountNow;
    btn.classList.toggle('is-active', isSel);
    btn.setAttribute('aria-pressed', String(isSel));
  }
  const currentFmt = app.state.rules.matchFormat || 'classic';
  for (const btn of dom.formatPresetRow?.querySelectorAll?.('button[data-format]') || []) {
    const isSel = btn.dataset.format === currentFmt;
    btn.classList.toggle('is-active', isSel);
    btn.setAttribute('aria-pressed', String(isSel));
    btn.disabled = !isHost;
  }
  if (app.mode === 'local') {
    const hasBot = COLORS.some((c) => app.state.seats[c].type === 'bot');
    if (hasBot) {
      app.localMatchType = 'bots';
      app.botsEnabled = true;
    }
  }
  dom.rulesFieldset.disabled = !isHost;
  dom.optDiceMode.value = app.state.rules.diceMode || 'bag';
  dom.optCaptureToHome.checked = Boolean(app.state.rules.captureToHome);
  dom.optTripleSix.checked = app.state.rules.tripleSixForfeit;
  dom.optAutoMove.checked = app.state.rules.autoMoveSingle;
  dom.optCaptureBonus.checked = app.state.rules.captureBonus !== false;
  dom.optFinishBonus.checked = app.state.rules.finishBonus !== false;
  dom.optTeamMode.checked = Boolean(app.state.rules.teamMode);
  dom.optFirstWinner.checked = Boolean(app.state.rules.firstWinnerEnds);
  dom.optCharge.checked = Boolean(app.state.rules.chargeEnabled);
  dom.optBlockade.checked = Boolean(app.state.rules.blockadeEnabled);
  if (dom.optBounty) dom.optBounty.checked = Boolean(app.state.rules.bountyEnabled);
  if (dom.optMysteryTiles) dom.optMysteryTiles.checked = Boolean(app.state.rules.mysteryTilesEnabled);
  if (dom.optGreedPenalty) dom.optGreedPenalty.checked = Boolean(app.state.rules.greedPenaltyEnabled);
  if (dom.btnPartyMix) {
    const isPartyActive =
      app.state.rules.diceMode === 'director' &&
      app.state.rules.bountyEnabled &&
      app.state.rules.mysteryTilesEnabled &&
      app.state.rules.chargeEnabled &&
      app.state.rules.greedPenaltyEnabled;
    dom.btnPartyMix.textContent = isPartyActive ? 'Disable Party Chaos Mix' : 'Turn on Party Chaos Mix';
    dom.btnPartyMix.classList.toggle('is-active', isPartyActive);
    dom.btnPartyMix.setAttribute('aria-pressed', String(isPartyActive));
  }
  const botsOn = isBotsEnabled();
  dom.rowSeatsLocked.hidden = app.mode !== 'f4t';
  dom.optSeatsLocked.checked = Boolean(app.state.rules.seatsLocked);
  if (dom.rowEnableBots) dom.rowEnableBots.hidden = !(app.mode === 'f4t' && isHost);
  if (dom.optEnableBots) dom.optEnableBots.checked = botsOn;
  dom.optTurnTimer.value = String(app.state.rules.turnTimerSec ?? 10);
  updateRulesSummaryPill();

  const waitingGuests = isHost ? getUnseatedParticipants() : [];
  const hasOpenCorner = COLORS.some((c) => app.state.seats[c].type === 'empty');
  if (dom.btnSeatRoom) {
    const showSeatBtn = isHost && app.mode === 'f4t' && waitingGuests.length > 0 && hasOpenCorner;
    dom.btnSeatRoom.hidden = !showSeatBtn;
    if (showSeatBtn) {
      dom.btnSeatRoom.textContent = waitingGuests.length === 1 ? 'Seat Guest' : `Seat Guests (${waitingGuests.length})`;
    }
  }

  if (app.stats && app.stats.games > 0) {
    dom.lobbyStats.hidden = false;
    dom.lobbyStats.textContent = `Local record: ${app.stats.games} match${app.stats.games === 1 ? '' : 'es'}, ${app.stats.wins} win${app.stats.wins === 1 ? '' : 's'}, ${app.stats.captures} capture${app.stats.captures === 1 ? '' : 's'}.`;
  } else {
    dom.lobbyStats.hidden = true;
  }

  if (app.mode === 'local') {
    dom.lobbyNote.hidden = true;
    dom.lobbyNote.textContent = '';
  } else if (isHost) {
    dom.lobbyNote.hidden = false;
    dom.lobbyNote.textContent =
      waitingGuests.length > 0
        ? `${waitingGuests.length} room member${waitingGuests.length === 1 ? ' is' : 's are'} unseated. Tap Seat Guests or let them sit.`
        : activeCountNow >= 2
          ? 'Everyone is seated. Hit Start Match whenever you like.'
          : botsOn
            ? 'Waiting for friends, or choose Bot in any corner to start solo.'
            : 'Waiting for friends in the room to sit at a corner.';
  } else {
    dom.lobbyNote.hidden = false;
    dom.lobbyNote.textContent = app.state.rules.seatsLocked
      ? 'Seats are locked by the host. Match starts soon.'
      : 'Tap Sit Here on any empty corner, then wait for the host to start.';
  }

  const mySeatColor = COLORS.find(
    (c) => app.state.seats[c].type === 'human' && app.state.seats[c].ownerId === app.me.id
  );
  const participantsKey = isHost ? app.participants.map((p) => p.id).join(',') : '';
  const seatsLocked = Boolean(app.state.rules?.seatsLocked);
  const existingRows = new Map();
  for (const row of [...dom.lobbySeats.children]) {
    if (row.dataset?.color) existingRows.set(row.dataset.color, row);
  }

  for (const color of COLORS) {
    const meta = COLOR_META[color];
    const seat = app.state.seats[color];
    const identityKey = `${isHost ? 1 : 0}:${seat.type}:${seat.ownerId || ''}:${seat.botStyle || ''}:${seatsLocked ? 1 : 0}:${botsOn ? 1 : 0}:${app.mode}:${app.localMatchType}:${app.theme}:${mySeatColor || ''}:${participantsKey}`;
    const prevRow = existingRows.get(color);
    if (prevRow && prevRow.dataset.identity === identityKey) {
      continue;
    }

    const row = document.createElement('div');
    row.className = `seat-setup-row seat-setup-row--${color}${seat.type === 'empty' ? ' is-empty' : ''}`;
    row.dataset.color = color;
    row.dataset.identity = identityKey;

    const head = document.createElement('div');
    head.className = 'seat-card-head';

    const emblem = document.createElement('span');
    emblem.className = `seat-emblem seat-emblem--${color}`;
    emblem.setAttribute('aria-hidden', 'true');
    emblem.innerHTML = renderShapeSvg(meta.shape);
    head.appendChild(emblem);

    const title = document.createElement('span');
    title.className = 'seat-setup-title';
    title.textContent = meta.name;
    head.appendChild(title);

    if (app.mode === 'f4t') {
      const badge = document.createElement('span');
      badge.className = 'seat-kind-pill';
      if (seat.type === 'human') {
        badge.textContent = seat.ownerId === app.me.id ? 'You' : 'Player';
        badge.classList.add('is-human');
      } else if (seat.type === 'bot') {
        badge.textContent = 'Bot';
        badge.classList.add('is-bot');
      } else {
        badge.textContent = 'Empty';
      }
      head.appendChild(badge);
    }
    row.appendChild(head);

    if (app.mode === 'f4t' && seat.type === 'human' && seat.ownerId) {
      const sub = document.createElement('div');
      sub.className = 'seat-setup-sub';
      const avSlot = document.createElement('span');
      avSlot.className = 'player-avatar-slot';
      avSlot.appendChild(getProfileElement('avatar', seat.ownerId, 'lobby'));
      const nmSlot = document.createElement('span');
      nmSlot.className = 'player-name-slot';
      nmSlot.appendChild(getProfileElement('name', seat.ownerId, 'lobby'));
      sub.appendChild(avSlot);
      sub.appendChild(nmSlot);
      row.appendChild(sub);
    }

    const actions = document.createElement('div');
    actions.className = 'seat-card-actions';

    if (isHost && app.mode === 'local') {
      const isFriendsOnly = app.localMatchType !== 'bots';
      const seg = document.createElement('div');
      seg.className = `seat-mode-seg${isFriendsOnly ? ' seat-mode-seg--two' : ''}`;
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', `${meta.name} seat mode`);
      const options = isFriendsOnly
        ? [
            { id: 'human', label: 'Play' },
            { id: 'empty', label: 'Off' },
          ]
        : [
            { id: 'human', label: 'You' },
            { id: 'bot', label: 'Bot' },
            { id: 'empty', label: 'Off' },
          ];
      for (const opt of options) {
        const btn = document.createElement('button');
        btn.type = 'button';
        const active = seat.type === opt.id;
        btn.className = `seat-mode-btn${active ? ' is-active' : ''}`;
        btn.textContent = opt.label;
        btn.setAttribute('aria-pressed', String(active));
        btn.addEventListener('click', () => {
          if (app.state.phase !== 'lobby' || seat.type === opt.id) return;
          showLobbyError('');
          if (app.autoDefaultBotColor === color) {
            app.autoDefaultBotColor = null;
          }
          seat.type = opt.id;
          seat.ownerId = opt.id === 'human' ? 'local-owner' : null;
          if (opt.id === 'human') clearDefaultBotIfMultiPlayer();
          app.state.seq += 1;
          broadcastState();
          renderAll();
        });
        seg.appendChild(btn);
      }
      actions.appendChild(seg);
    } else if (isHost) {
      const select = document.createElement('select');
      select.className = 'seat-select';
      select.id = `seat-select-${color}`;
      select.name = `seat-${color}`;
      select.setAttribute('aria-label', `${meta.name} seat assignment`);

      select.add(new Option('Empty', 'empty'));
      if (botsOn || seat.type === 'bot') {
        select.add(new Option('Bot', 'bot'));
      }

      let guestNum = 0;
      let hasMe = false;
      app.participants.forEach((p) => {
        const isMe = p.id === app.me.id;
        if (isMe) hasMe = true;
        else guestNum += 1;
        const label = isMe ? 'You (Host)' : `Guest ${guestNum}`;
        select.add(new Option(label, `p:${p.id}`));
      });
      if (!hasMe && app.me.id) {
        select.add(new Option('You (Host)', `p:${app.me.id}`));
      }
      if (seat.type === 'human' && seat.ownerId) {
        const val = `p:${seat.ownerId}`;
        if (![...select.options].some((o) => o.value === val)) {
          select.add(new Option(seat.ownerId === app.me.id ? 'You (Host)' : 'Seated Guest', val));
        }
        select.value = val;
      } else {
        select.value = seat.type;
      }

      select.addEventListener('change', () => {
        if (app.state.phase !== 'lobby') return;
        showLobbyError('');
        if (app.autoDefaultBotColor === color) {
          app.autoDefaultBotColor = null;
        }
        const val = select.value;
        const prevOwnerId = seat.type === 'human' ? seat.ownerId : null;
        if (val === 'empty' || val === 'bot') {
          if (prevOwnerId) app.declinedAutoSeatIds.add(prevOwnerId);
          seat.type = val;
          seat.ownerId = null;
        } else if (val.startsWith('p:')) {
          const pid = val.slice(2);
          app.declinedAutoSeatIds.delete(pid);
          if (prevOwnerId && prevOwnerId !== pid) {
            app.declinedAutoSeatIds.add(prevOwnerId);
          }
          for (const other of COLORS) {
            if (other !== color && app.state.seats[other].type === 'human' && app.state.seats[other].ownerId === pid) {
              app.state.seats[other].type = 'empty';
              app.state.seats[other].ownerId = null;
            }
          }
          seat.type = 'human';
          seat.ownerId = pid;
          clearDefaultBotIfMultiPlayer();
        }
        app.state.seq += 1;
        broadcastState();
        renderAll();
        document.getElementById(`seat-select-${color}`)?.focus();
      });
      actions.appendChild(select);
    } else {
      // Guest controls: 1-tap sit/switch or leave own seat
      if (seat.type === 'human' && seat.ownerId === app.me.id) {
        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'seat-action-btn';
        actionBtn.textContent = 'Leave Seat';
        actionBtn.addEventListener('click', () => {
          const ownerId = findOwnerId();
          if (ownerId) bridge.sendTcp(ownerId, { type: 'LEAVE_SEAT', color });
        });
        actions.appendChild(actionBtn);
      } else if (seat.type === 'empty' && !seatsLocked) {
        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'seat-action-btn seat-action-btn--sit';
        actionBtn.textContent = mySeatColor ? 'Switch Here' : 'Sit Here';
        actionBtn.addEventListener('click', () => {
          const ownerId = findOwnerId();
          if (ownerId) bridge.sendTcp(ownerId, { type: 'JOIN_SEAT', color });
        });
        actions.appendChild(actionBtn);
      }
    }

    if (actions.children.length > 0) {
      row.appendChild(actions);
    }

    if (prevRow) {
      dom.lobbySeats.replaceChild(row, prevRow);
    } else {
      dom.lobbySeats.appendChild(row);
    }
  }

  if (dom.lobbySeats?.dataset) {
    dom.lobbySeats.dataset.povRot = String(getEffectiveBoardRotation());
  }

  const activeCount = activeSeatColors(app.state).length;
  const botCount = COLORS.filter((c) => app.state.seats[c].type === 'bot').length;
  const isLocalPass = app.mode === 'local' && !botsOn;
  const minNeeded = app.state.rules?.teamMode ? 4 : 2;
  dom.btnStart.hidden = !isHost;
  dom.btnStart.disabled = !botsOn && activeCount < minNeeded;
  if (isHost) {
    if (isLocalPass) {
      dom.btnStart.textContent = activeCount < 2 ? 'Enable at least 2 seats' : `Start Match (${activeCount}P)`;
    } else if (!botsOn) {
      if (activeCount < minNeeded) {
        dom.btnStart.textContent = app.state.rules?.teamMode ? 'Need 4 players for 2v2' : 'Waiting for players (2+)';
      } else {
        dom.btnStart.textContent = `Start Match (${activeCount}P)`;
      }
    } else if (activeCount < 2) {
      dom.btnStart.textContent = activeCount === 0 ? 'Quick Start (1v1 Bot)' : 'Start vs Bot';
    } else if (app.state.rules.teamMode && activeCount < 4) {
      dom.btnStart.textContent = 'Fill Bots & Start 2v2';
    } else if (botCount > 0 && activeCount === 2) {
      dom.btnStart.textContent = 'Start Match (1v1)';
    } else {
      dom.btnStart.textContent = `Start Match (${activeCount}P)`;
    }
  }
  showLobbyError('');
}

function buildStakesText(state) {
  if (state.phase !== 'playing' || state.turnPhase !== 'roll') return { text: '', level: 'normal' };
  const stakes = state.telemetry?.stakes || getRollStakes(state, state.currentColor);
  if (stakes.matchPointDice.length > 0) {
    return { text: `Match point: roll ${stakes.matchPointDice.join(' or ')} to win`, level: 'clutch' };
  }
  if (stakes.clutchSix) {
    return { text: 'Two 6s in a row: a third 6 forfeits the turn', level: 'clutch' };
  }
  const rev = stakes.hunterTargets.find((t) => t.isRevenge);
  if (rev) {
    return { text: `Revenge shot: roll ${rev.die} to capture ${COLOR_META[rev.targetColor].name}`, level: 'clutch' };
  }
  if (stakes.hunterTargets.length > 0) {
    const first = stakes.hunterTargets[0];
    return { text: `In range: roll ${first.die} to capture ${COLOR_META[first.targetColor].name}`, level: 'high' };
  }
  if (stakes.homePointDice.length > 0) {
    return { text: `Home shot: roll ${stakes.homePointDice.join(' or ')} to score a token`, level: 'high' };
  }
  const drought = state.telemetry?.yardDrought?.[state.currentColor] || 0;
  if (stakes.escapeNeeded && drought >= 3) {
    return { text: `Yard wait: ${drought} rolls without a 6`, level: 'high' };
  }
  return { text: '', level: 'normal' };
}

function formatWinnerHeading(state) {
  const winnerColor = state?.rankings?.[0];
  if (!winnerColor || !COLOR_META[winnerColor]) return 'Match complete';
  const winnerName = COLOR_META[winnerColor].name;
  const partnerColor = state.rules?.teamMode ? TEAM_PARTNER[winnerColor] : null;
  if (partnerColor && COLOR_META[partnerColor]) {
    return `${winnerName} & ${COLOR_META[partnerColor].name} win`;
  }
  return `${winnerName} wins`;
}

function renderTurnCard() {
  const color = app.state.currentColor;
  const meta = COLOR_META[color];
  const seat = app.state.seats[color];
  const myTurn = isLocalUsersTurn();
  const isFinished = app.state.phase === 'finished';

  dom.turnPanel.className = `rail-card turn-card turn-card--${color}`;
  dom.turnEmblem.className = `seat-emblem seat-emblem--${color}`;
  dom.turnEmblem.innerHTML = renderShapeSvg(meta.shape);
  dom.turnPlayer.textContent = isFinished
    ? formatWinnerHeading(app.state)
    : seatDisplayName(color);

  if (isFinished) {
    dom.turnMeta.textContent = 'Final board state';
  } else if (seat.type === 'bot') {
    dom.turnMeta.textContent =
      app.state.turnPhase === 'roll'
        ? 'Rolling...'
        : app.state.turnPhase === 'choose_die'
          ? 'Picking a die...'
          : 'Moving...';
  } else if (app.state.turnPhase === 'roll') {
    dom.turnMeta.textContent = myTurn ? 'Your turn to roll' : 'Waiting for roll';
  } else if (app.state.turnPhase === 'choose_die') {
    dom.turnMeta.textContent = myTurn ? 'Focus Roll: pick a die' : 'Choosing a die';
  } else {
    dom.turnMeta.textContent = myTurn ? `Rolled ${app.state.dice}. Choose a token.` : `Rolled ${app.state.dice}. Choosing move.`;
  }

  const stakesInfo = buildStakesText(app.state);
  dom.stakesBanner.hidden = !stakesInfo.text;
  dom.stakesBanner.textContent = stakesInfo.text;
  dom.stakesBanner.className = `stakes-banner${stakesInfo.level !== 'normal' ? ` is-${stakesInfo.level}` : ''}`;

  const isChoosing = app.state.turnPhase === 'choose_die' && app.state.pendingChoice;
  dom.diceZone.hidden = Boolean(isChoosing);
  dom.choiceZone.hidden = !isChoosing;

  if (isChoosing) {
    const pc = app.state.pendingChoice;
    [
      [dom.btnChoice0, dom.choiceFace0, dom.choiceMeta0],
      [dom.btnChoice1, dom.choiceFace1, dom.choiceMeta1],
    ].forEach(([btn, faceEl, metaEl], idx) => {
      const val = pc.dice[idx];
      faceEl.innerHTML = renderDieSvg(val);
      const count = pc.legalCounts?.[idx] ?? 0;
      let tag = count === 0 ? 'No moves' : `${count} legal`;
      if (pc.hasFinish?.[idx]) tag = 'Home!';
      else if (pc.hasCapture?.[idx]) tag = 'Capture!';
      metaEl.textContent = `Use ${val} (${tag})`;
      btn.disabled = !myTurn || app.rollingAnim || board.isAnimating();
    });
  }

  const showCharge = !isFinished && Boolean(app.state.rules.chargeEnabled);
  dom.chargeZone.hidden = !showCharge;
  if (showCharge) {
    const val = app.state.charge?.[color] || 0;
    dom.chargePips.setAttribute('aria-label', `${val} of ${MAX_CHARGE} charge`);
    const pips = [...dom.chargePips.children];
    pips.forEach((pip, idx) => pip.classList.toggle('is-filled', idx < val));
    const canFocus = myTurn && app.state.turnPhase === 'roll' && val >= MAX_CHARGE && !app.rollingAnim && !board.isAnimating();
    dom.btnFocusRoll.hidden = !canFocus;
  }

  dom.btnRoll.className = `roll-btn roll-btn--${color}`;
  dom.dieFace.innerHTML = renderDieSvg(app.rollingAnim ? app.displayDice : (app.state.dice || app.displayDice || 0));

  const canRoll =
    !isFinished && myTurn && app.state.turnPhase === 'roll' && !board.isAnimating() && !app.rollingAnim;
  dom.btnRoll.disabled = !canRoll;

  if (isFinished) {
    dom.rollPrimary.textContent = 'Match Over';
    dom.rollSecondary.textContent = 'Use Play Again or Lobby';
  } else if (app.state.turnPhase === 'move') {
    dom.rollPrimary.textContent = `Rolled ${app.state.dice}`;
    dom.rollSecondary.textContent = myTurn ? 'Select a ringed token on the board' : 'Waiting for move';
  } else if (canRoll) {
    dom.rollPrimary.textContent = 'Roll Die';
    const isTouchOrNarrow =
      Boolean(window.matchMedia?.('(pointer: coarse)')?.matches) ||
      (typeof window.innerWidth === 'number' && window.innerWidth > 0 && window.innerWidth < 640);
    dom.rollSecondary.textContent = app.state.consecutiveSixes > 0
      ? `Streak: ${app.state.consecutiveSixes} six${app.state.consecutiveSixes === 1 ? '' : 'es'}`
      : isTouchOrNarrow
        ? 'Tap to roll'
        : 'Press Space or tap';
  } else {
    dom.rollPrimary.textContent = seat.type === 'bot' ? 'Bot Turn' : 'Waiting';
    dom.rollSecondary.textContent = app.ownerMissing ? 'Host disconnected' : 'Next turn coming up';
  }

  const ev = app.state.lastEvent;
  const evMsg = ev ? ev.message : '';
  dom.turnHint.textContent = evMsg;
  dom.turnHint.className = 'turn-hint';
  if (!evMsg) {
    dom.turnHint.classList.add('is-empty');
  } else {
    if (ev.color && COLORS.includes(ev.color)) {
      dom.turnHint.classList.add(`turn-hint--${ev.color}`);
    }
    if (
      ev.type === 'capture' ||
      ev.type === 'home' ||
      ev.type === 'player_finished' ||
      ev.type === 'match_finished' ||
      ev.type === 'triple_six' ||
      ev.type === 'timeout_skip' ||
      ev.dice === 6
    ) {
      dom.turnHint.classList.add('is-highlight');
    }
  }
  dom.btnUndo.hidden = !(app.mode === 'local' && !isFinished && app.undoStack.length > 0);
  dom.btnUndo.disabled = app.rollingAnim || board.isAnimating();
}

function reclaimSeatFromBot(color, ownerId) {
  if (!isAuthority() || app.state.phase !== 'playing') return;
  const seat = app.state.seats[color];
  if (!seat || seat.type !== 'bot' || seat.replacedOwnerId !== ownerId) return;
  seat.type = 'human';
  seat.ownerId = ownerId;
  seat.replacedOwnerId = null;
  app.consecutiveTimeouts[color] = 0;
  app.state.seq += 1;
  pushLog(`${COLOR_META[color].name} reclaimed their seat.`);
  announce(`${COLOR_META[color].name} reclaimed their seat.`);
  renderAll();
  if (app.state.currentColor === color && !app.rollingAnim && !board.isAnimating()) {
    scheduleAutomation();
  }
  broadcastState();
}

function replaceSeatWithBot(color, { reason = 'offline' } = {}) {
  if (!isAuthority() || app.state.phase !== 'playing') return;
  const seat = app.state.seats[color];
  if (!seat || seat.type !== 'human') return;
  seat.replacedOwnerId = seat.ownerId || null;
  seat.type = 'bot';
  seat.ownerId = null;
  seat.botStyle = seat.botStyle || 'hunter';
  app.consecutiveTimeouts[color] = 0;
  app.state.seq += 1;
  const note = reason === 'AFK'
    ? `${COLOR_META[color].name} timed out twice and switched to a bot.`
    : reason === 'voluntary'
      ? `${COLOR_META[color].name} handed their seat to a bot.`
      : `${COLOR_META[color].name} switched to a bot.`;
  pushLog(note);
  announce(note);
  renderAll();
  if (app.state.currentColor === color && !app.rollingAnim && !board.isAnimating()) {
    scheduleAutomation();
  }
  broadcastState();
}

function renderPlayersList() {
  const active = activeSeatColors(app.state);
  const presentIds = getPresentParticipantIds();
  const existing = new Map();
  for (const li of [...dom.playerList.children]) {
    existing.set(li.dataset.color, li);
  }
  const activeSet = new Set(active);
  for (const [color, li] of existing.entries()) {
    if (!activeSet.has(color)) li.remove();
  }

  active.forEach((color, idx) => {
    const seat = app.state.seats[color];
    const meta = COLOR_META[color];
    const totalTokens = getFormatTokenCount(app.state);
    const homeCount = getFinishedTokenCount(app.state, color);
    const rankIdx = app.state.rankings.indexOf(color);
    const isCurrent = app.state.phase === 'playing' && app.state.currentColor === color;
    const isOffline =
      app.mode === 'f4t' &&
      app.state.phase === 'playing' &&
      seat.type === 'human' &&
      Boolean(seat.ownerId) &&
      seat.ownerId !== app.me.id &&
      !presentIds.has(seat.ownerId);
    const showBotBtn = isOffline && isAuthority() && isBotsEnabled();
    const showHandToBot =
      app.mode === 'f4t' &&
      app.state.phase === 'playing' &&
      !showBotBtn &&
      isBotsEnabled() &&
      seat.type === 'human' &&
      seat.ownerId === app.me.id;
    const canReclaim =
      app.state.phase === 'playing' &&
      seat.type === 'bot' &&
      seat.replacedOwnerId === app.me.id;
    const identityKey = `${seat.type}:${seat.ownerId || ''}:${seat.replacedOwnerId || ''}:${seat.botStyle || ''}:${app.mode}:${app.theme}:${isOffline ? 1 : 0}:${showBotBtn ? 1 : 0}:${showHandToBot ? 1 : 0}:${canReclaim ? 1 : 0}`;

    let li = existing.get(color);
    if (!li || li.dataset.identity !== identityKey) {
      if (li) li.remove();
      li = document.createElement('li');
      li.dataset.color = color;
      li.dataset.identity = identityKey;

      const emblem = document.createElement('span');
      emblem.className = `seat-emblem seat-emblem--${color}`;
      emblem.setAttribute('aria-hidden', 'true');
      emblem.innerHTML = renderShapeSvg(meta.shape);
      li.appendChild(emblem);

      if (seat.type === 'human' && app.mode === 'f4t' && seat.ownerId) {
        const av = document.createElement('span');
        av.className = 'player-avatar-slot';
        av.appendChild(getProfileElement('avatar', seat.ownerId, 'score'));
        li.appendChild(av);
      }

      const body = document.createElement('div');
      body.className = 'player-body';
      const nameRow = document.createElement('div');
      nameRow.className = 'player-name-row';

      if (seat.type === 'human' && app.mode === 'f4t' && seat.ownerId) {
        const nm = document.createElement('span');
        nm.className = 'player-name-slot';
        nm.appendChild(getProfileElement('name', seat.ownerId, 'score'));
        nameRow.appendChild(nm);
      } else {
        const nm = document.createElement('span');
        nm.className = 'player-label';
        nm.textContent = seatDisplayName(color);
        nameRow.appendChild(nm);
      }

      if (isOffline) {
        const offPill = document.createElement('span');
        offPill.className = 'player-offline-pill';
        offPill.textContent = 'Offline';
        nameRow.appendChild(offPill);
      }

      const tag = document.createElement('span');
      tag.className = 'player-role-tag';
      nameRow.appendChild(tag);
      body.appendChild(nameRow);

      const prog = document.createElement('div');
      prog.className = 'player-progress';
      const pips = document.createElement('span');
      pips.className = 'player-pips';
      pips.setAttribute('aria-hidden', 'true');
      const progText = document.createElement('span');
      progText.className = 'player-progress-text';
      prog.appendChild(pips);
      prog.appendChild(progText);
      body.appendChild(prog);

      li.appendChild(body);

      if (showBotBtn) {
        const botBtn = document.createElement('button');
        botBtn.type = 'button';
        botBtn.className = 'seat-action-btn player-replace-btn';
        botBtn.textContent = 'Use Bot';
        botBtn.setAttribute('aria-label', `Replace offline ${meta.name} player with a bot`);
        botBtn.addEventListener('click', () => replaceSeatWithBot(color));
        li.appendChild(botBtn);
      } else if (showHandToBot) {
        const handBtn = document.createElement('button');
        handBtn.type = 'button';
        handBtn.className = 'seat-action-btn player-replace-btn';
        handBtn.textContent = 'To Bot';
        handBtn.setAttribute('aria-label', `Hand ${meta.name} seat over to a bot`);
        handBtn.addEventListener('click', () => {
          if (app.mode === 'f4t' && !isAuthority()) {
            const ownerId = findOwnerId();
            if (ownerId) bridge.sendTcp(ownerId, { type: 'HAND_TO_BOT', color });
          } else {
            replaceSeatWithBot(color, { reason: 'voluntary' });
          }
        });
        li.appendChild(handBtn);
      } else if (canReclaim) {
        const reclaimBtn = document.createElement('button');
        reclaimBtn.type = 'button';
        reclaimBtn.className = 'seat-action-btn player-replace-btn';
        reclaimBtn.textContent = 'Reclaim';
        reclaimBtn.setAttribute('aria-label', `Reclaim ${meta.name} seat from bot`);
        reclaimBtn.addEventListener('click', () => {
          if (app.mode === 'f4t' && !isAuthority()) {
            const ownerId = findOwnerId();
            if (ownerId) bridge.sendTcp(ownerId, { type: 'RECLAIM_SEAT', color });
          } else {
            reclaimSeatFromBot(color, app.me.id);
          }
        });
        li.appendChild(reclaimBtn);
      }
    }

    li.className = `player-item player-item--${color}${isCurrent ? ' is-active' : ''}`;
    const tag = li.querySelector('.player-role-tag');
    if (tag) {
      tag.textContent = isCurrent ? 'Turn' : rankIdx !== -1 ? `#${rankIdx + 1}` : '';
      tag.hidden = tag.textContent === '';
    }
    const prog = li.querySelector?.('.player-progress');
    if (prog) {
      const pipsEl = prog.querySelector?.('.player-pips');
      const progTextEl = prog.querySelector?.('.player-progress-text') || prog;
      if (pipsEl) {
        if (pipsEl.children.length !== totalTokens) {
          pipsEl.innerHTML = '';
          for (let i = 0; i < totalTokens; i += 1) {
            const pip = document.createElement('span');
            pip.className = 'player-pip';
            pipsEl.appendChild(pip);
          }
        }
        [...pipsEl.children].forEach((pip, idxPip) => {
          pip.classList.toggle('is-home', idxPip < homeCount);
        });
      }
      const caps = app.state.capturesCount[color] || 0;
      const isRush = app.state.rules.matchFormat === 'rush';
      const scorePrefix = isRush ? `${app.state.telemetry?.score?.[color] || 0} pts · ` : '';
      const lockSuffix = app.state.rules.captureToHome
        ? ` · ${isHomeUnlocked(app.state, color) ? 'Unlocked' : 'Locked'}`
        : '';
      const chargeTxt = app.state.rules.chargeEnabled ? ` · ${app.state.charge?.[color] || 0}/${MAX_CHARGE}F` : '';
      progTextEl.textContent = `${scorePrefix}${homeCount}/${totalTokens} · ${caps} cap${caps === 1 ? '' : 's'}${chargeTxt}${lockSuffix}`;
    }

    if (dom.playerList.children[idx] !== li) {
      dom.playerList.insertBefore(li, dom.playerList.children[idx] || null);
    }
  });
}

function renderRoomRoster() {
  if (app.mode !== 'f4t') {
    dom.roomRosterPanel.hidden = true;
    return;
  }
  dom.roomRosterPanel.hidden = false;
  if (dom.roomRosterCount) {
    dom.roomRosterCount.textContent = String(app.participants.length);
  }
  dom.roomRosterNote.textContent = `${app.participants.length} participant${app.participants.length === 1 ? '' : 's'} currently have Ludo Game open.`;

  const existing = new Map();
  for (const li of [...dom.roomRosterList.children]) {
    existing.set(li.dataset.pid, li);
  }
  const activeIds = new Set(app.participants.map((p) => p.id));
  for (const [pid, li] of existing.entries()) {
    if (!activeIds.has(pid)) li.remove();
  }

  for (const p of app.participants) {
    const identityKey = `${p.id}:${p.role}:${app.theme}`;
    let li = existing.get(p.id);
    if (!li || li.dataset.identity !== identityKey) {
      if (li) li.remove();
      li = document.createElement('li');
      li.className = 'roster-item';
      li.dataset.pid = p.id;
      li.dataset.identity = identityKey;
      const av = document.createElement('span');
      av.className = 'player-avatar-slot';
      av.appendChild(getProfileElement('avatar', p.id, 'roster'));
      const nm = document.createElement('span');
      nm.className = 'player-name-slot';
      nm.appendChild(getProfileElement('name', p.id, 'roster'));
      const roleTag = document.createElement('span');
      roleTag.className = 'player-role-tag';
      roleTag.textContent = p.role === ROLE.OWNER ? 'Host' : 'Guest';
      li.appendChild(av);
      li.appendChild(nm);
      li.appendChild(roleTag);
      dom.roomRosterList.appendChild(li);
    }
  }
}

function renderMoveLog() {
  dom.moveLog.innerHTML = '';
  if (dom.moveLogCount) {
    dom.moveLogCount.textContent = String(app.moveHistory.length);
  }
  if (app.moveHistory.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No moves yet. Roll the die to begin.';
    dom.moveLog.appendChild(li);
    return;
  }
  for (const entry of app.moveHistory) {
    const li = document.createElement('li');
    li.textContent = entry;
    dom.moveLog.appendChild(li);
  }
}

function renderVictoryDialog() {
  if (
    app.state.phase !== 'finished' ||
    app.lastVictorySeq === app.state.seq ||
    board.isAnimating() ||
    app.displayMode === DISPLAY_MODE.MINIMIZED
  ) {
    return;
  }
  app.lastVictorySeq = app.state.seq;
  recordMatchStats(app.state);

  const isRush = app.state.rules?.matchFormat === 'rush';
  dom.victoryTitle.textContent = formatWinnerHeading(app.state);
  dom.victorySub.textContent = isRush
    ? 'Ranked by Rush score (steps, captures, and home bonuses).'
    : 'All rankings are based on tokens reaching the center triangle.';

  dom.standingsList.innerHTML = '';
  app.state.rankings.forEach((color, idx) => {
    const meta = COLOR_META[color];
    const li = document.createElement('li');
    li.className = `standing-row${idx === 0 ? ' is-winner' : ''}`;

    const rank = document.createElement('span');
    rank.className = 'standing-rank';
    rank.textContent = `#${idx + 1}`;
    const emblem = document.createElement('span');
    emblem.className = `seat-emblem seat-emblem--${color}`;
    emblem.setAttribute('aria-hidden', 'true');
    emblem.innerHTML = renderShapeSvg(meta.shape);
    const name = document.createElement('span');
    name.className = 'standing-name';
    name.textContent = seatDisplayName(color);
    const caps = document.createElement('span');
    caps.className = 'standing-captures';
    const capNum = app.state.capturesCount[color] || 0;
    const scoreVal = app.state.telemetry?.score?.[color] || 0;
    caps.textContent = isRush
      ? `${scoreVal} pts · ${capNum} capture${capNum === 1 ? '' : 's'}`
      : `${capNum} capture${capNum === 1 ? '' : 's'}`;

    li.appendChild(rank);
    li.appendChild(emblem);
    li.appendChild(name);
    li.appendChild(caps);
    dom.standingsList.appendChild(li);
  });

  const awards = computeMatchAwards(app.state);
  if (awards.length > 0) {
    dom.victoryAwards.hidden = false;
    dom.victoryAwards.innerHTML = '<p class="award-heading">Match highlights</p>';
    for (const aw of awards) {
      const row = document.createElement('div');
      row.className = 'award-row';
      const lbl = document.createElement('span');
      lbl.className = 'award-label';
      lbl.textContent = aw.label;
      const det = document.createElement('span');
      det.className = 'award-detail';
      det.textContent = aw.detail;
      row.appendChild(lbl);
      row.appendChild(det);
      dom.victoryAwards.appendChild(row);
    }
  } else {
    dom.victoryAwards.hidden = true;
  }

  const hist = getTotalRollHistogram(app.state);
  const maxHist = Math.max(1, ...hist);
  const diceModeLabel = DICE_MODE_LABELS[app.state.rules.diceMode] || 'Smooth Bag';
  dom.victoryHistogram.hidden = app.state.rollCount === 0;
  if (app.state.rollCount > 0) {
    dom.victoryHistogram.innerHTML = `<p class="hist-heading">Dice fairness (${diceModeLabel})</p>`;
    const grid = document.createElement('div');
    grid.className = 'hist-grid';
    hist.forEach((count, i) => {
      const col = document.createElement('div');
      col.className = 'hist-col';
      const cntEl = document.createElement('span');
      cntEl.className = 'hist-count';
      cntEl.textContent = String(count);
      const bar = document.createElement('div');
      bar.className = 'hist-bar';
      bar.style.height = `${Math.max(8, Math.round((count / maxHist) * 42))}px`;
      const faceEl = document.createElement('span');
      faceEl.className = 'hist-face';
      faceEl.textContent = String(i + 1);
      col.appendChild(cntEl);
      col.appendChild(bar);
      col.appendChild(faceEl);
      grid.appendChild(col);
    });
    dom.victoryHistogram.appendChild(grid);
  }

  dom.victoryStats.textContent = `Total rolls in this match: ${app.state.rollCount}`;
  dom.btnPlayAgain.hidden = !isAuthority();
  dom.btnVictoryLobby.hidden = !isAuthority();
  board.fireVictoryConfetti();
  if (!dom.victoryDialog.open) {
    dom.victoryDialog.showModal();
  }
}

function renderMinimized() {
  const color = app.state.currentColor;
  const meta = COLOR_META[color];
  dom.minEmblem.className = `seat-emblem seat-emblem--${color}`;
  dom.minEmblem.innerHTML = renderShapeSvg(meta.shape);
  dom.minTitle.textContent =
    app.state.phase === 'lobby'
      ? 'Ludo Game (Lobby)'
      : app.state.phase === 'finished'
        ? formatWinnerHeading(app.state)
        : `${seatDisplayName(color)} turn`;
  dom.minSub.textContent = 'Audio muted while minimized';
  dom.minDie.innerHTML = renderDieSvg(app.state.dice || 0);
}

function renderBottomPlayersBar() {
  const bar = dom.bottomPlayersBar;
  if (!bar) return;

  if (app.mode === 'connecting') {
    bar.hidden = true;
    bar.innerHTML = '';
    return;
  }

  const active = activeSeatColors(app.state);
  const colorsToShow = active.length > 0 ? active : COLORS;
  const isPlaying = app.state.phase === 'playing' || app.state.phase === 'finished';
  const totalTokens = getFormatTokenCount(app.state);
  const isRush = app.state.rules?.matchFormat === 'rush';
  const povColor = getPovColor();

  bar.hidden = false;
  const existing = new Map();
  for (const el of [...bar.children]) {
    if (el.dataset?.color) existing.set(el.dataset.color, el);
  }
  const showSet = new Set(colorsToShow);
  for (const [c, el] of existing.entries()) {
    if (!showSet.has(c)) el.remove();
  }

  colorsToShow.forEach((color, idx) => {
    const seat = app.state.seats[color];
    const meta = COLOR_META[color];
    const isMe = app.mode === 'f4t'
      ? seat.type === 'human' && seat.ownerId === app.me.id
      : color === povColor && seat.type === 'human';
    const isCurrent = app.state.phase === 'playing' && app.state.currentColor === color;
    const identityKey = `${seat.type}:${seat.ownerId || ''}:${app.mode}:${app.theme}:${isMe ? 1 : 0}`;

    let pill = existing.get(color);
    if (!pill || pill.dataset.identity !== identityKey) {
      if (pill) pill.remove();
      pill = document.createElement('div');
      pill.dataset.color = color;
      pill.dataset.identity = identityKey;

      const emblem = document.createElement('span');
      emblem.className = `seat-emblem seat-emblem--${color}`;
      emblem.setAttribute('aria-hidden', 'true');
      emblem.innerHTML = renderShapeSvg(meta.shape);
      pill.appendChild(emblem);

      if (seat.type === 'human' && app.mode === 'f4t' && seat.ownerId) {
        const av = document.createElement('span');
        av.className = 'player-avatar-slot bottom-bar-avatar';
        av.appendChild(getProfileElement('avatar', seat.ownerId, 'bar'));
        pill.appendChild(av);

        const nm = document.createElement('span');
        nm.className = 'player-name-slot bottom-bar-name';
        nm.appendChild(getProfileElement('name', seat.ownerId, 'bar'));
        pill.appendChild(nm);
      } else {
        const nm = document.createElement('span');
        nm.className = 'bottom-bar-label';
        nm.textContent = seatDisplayName(color);
        pill.appendChild(nm);
      }

      const metaTag = document.createElement('span');
      metaTag.className = 'bottom-bar-meta';
      pill.appendChild(metaTag);
    }

    pill.className = `bottom-player-pill bottom-player-pill--${color}${isCurrent ? ' is-active' : ''}${isMe ? ' is-me' : ''}`;
    const metaTag = pill.querySelector?.('.bottom-bar-meta');
    if (metaTag) {
      if (isPlaying) {
        const rankIdx = app.state.rankings.indexOf(color);
        if (rankIdx !== -1) {
          metaTag.textContent = `#${rankIdx + 1}`;
        } else if (isRush) {
          metaTag.textContent = `${app.state.telemetry?.score?.[color] || 0}p`;
        } else {
          metaTag.textContent = `${getFinishedTokenCount(app.state, color)}/${totalTokens}`;
        }
        metaTag.hidden = false;
      } else if (isMe) {
        metaTag.textContent = 'You';
        metaTag.hidden = false;
      } else {
        metaTag.textContent = '';
        metaTag.hidden = true;
      }
    }

    if (bar.children[idx] !== pill) {
      bar.insertBefore(pill, bar.children[idx] || null);
    }
  });
}

function renderAll() {
  const isConnecting = app.mode === 'connecting';
  const isLobby = app.state.phase === 'lobby';
  const isActive = app.state.phase === 'playing' || app.state.phase === 'finished';

  if (document.body?.dataset) {
    document.body.dataset.phase = isConnecting ? 'connecting' : app.state.phase;
    document.body.dataset.mode = app.mode;
  }

  const effectiveRot = getEffectiveBoardRotation();
  if (board.getRotation() !== effectiveRot) {
    board.setRotation(effectiveRot);
  }
  app.boardRotation = effectiveRot;

  dom.loadingPanel.hidden = !isConnecting;
  dom.lobbyPanel.hidden = isConnecting || !isLobby;
  dom.turnPanel.hidden = isConnecting || !isActive;
  dom.playersPanel.hidden = isConnecting || !isActive;
  dom.logPanel.hidden = isConnecting || !isActive;
  dom.btnLobby.hidden = isConnecting || !isActive || !isAuthority();
  dom.btnResync.hidden = isConnecting || app.mode !== 'f4t' || isAuthority();

  if (isActive && !isConnecting) {
    const dm = DICE_MODE_LABELS[app.state.rules.diceMode] || 'Smooth Bag';
    const fmt = app.state.rules.matchFormat === 'sprint'
      ? ' · Sprint'
      : app.state.rules.matchFormat === 'open'
        ? ' · Fast Start'
        : app.state.rules.matchFormat === 'rush'
          ? ' · 5m Rush'
          : '';
    const teamTag = app.state.rules.teamMode ? ' · 2v2' : '';
    const killTag = app.state.rules.captureToHome ? ' · Kill-Home' : '';
    dom.matchModeBadge.textContent = `${dm}${fmt}${teamTag}${killTag}`;
    dom.matchModeBadge.classList.toggle('is-director', app.state.rules.diceMode === 'director');
    dom.matchModeBadge.hidden = false;
  } else {
    dom.matchModeBadge.hidden = true;
  }

  if (!isConnecting) {
    if (isLobby) {
      renderLobbyPanel();
      dom.boardCaption.hidden = true;
    } else {
      renderTurnCard();
      renderPlayersList();
      renderMoveLog();
      if (app.state.turnPhase === 'move' && isLocalUsersTurn()) {
        dom.boardCaption.hidden = false;
        dom.boardCaption.textContent = 'Tap a ringed token or press keys 1 to 4 to move.';
      } else {
        dom.boardCaption.hidden = true;
      }
    }
    renderRoomRoster();
  }

  renderBottomPlayersBar();

  const legalMoves =
    app.state.phase === 'playing' && app.state.turnPhase === 'move' && isLocalUsersTurn()
      ? getLegalMoves(app.state, app.state.currentColor, app.state.dice)
      : [];
  const canRollOnBoard =
    app.state.phase === 'playing' &&
    app.state.turnPhase === 'roll' &&
    isLocalUsersTurn() &&
    !board.isAnimating() &&
    !app.rollingAnim;
  board.render(app.state, legalMoves, isLocalUsersTurn(), { canRoll: canRollOnBoard });

  if (app.state.phase !== 'playing' || app.state.rules?.matchFormat !== 'rush') {
    stopRushTimer();
  } else {
    updateRushClockDisplay();
  }

  renderMinimized();
  renderVictoryDialog();
}

/* Event Bindings */
dom.btnRoll.addEventListener('click', handleRollRequest);
dom.btnFocusRoll.addEventListener('click', handleChoiceRollRequest);
dom.btnChoice0.addEventListener('click', () => handleSelectDieRequest(0));
dom.btnChoice1.addEventListener('click', () => handleSelectDieRequest(1));
dom.reactionsRow.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-react]');
  if (!btn) return;
  handleReactionClick(btn.dataset.react);
});

dom.btnSound.addEventListener('click', () => {
  const nextMuted = !sound.isUserMuted();
  sound.setUserMuted(nextMuted);
  writeStorage(STORAGE_MUTED, String(nextMuted));
  updateToolbarButtons();
});

dom.soundVolume.addEventListener('input', () => {
  const pct = Number(dom.soundVolume.value);
  if (!Number.isFinite(pct)) return;
  sound.setVolume(pct / 100);
  writeStorage(STORAGE_VOLUME, String(pct));
  updateToolbarButtons();
});

dom.btnRotate.addEventListener('click', () => {
  app.rotationOffset = (app.rotationOffset + 1) % 4;
  updateToolbarButtons();
  renderAll();
});

dom.btnResync.addEventListener('click', () => {
  if (app.mode !== 'f4t' || isAuthority()) return;
  requestResyncFromOwner({ retry: true });
});

window.addEventListener?.('offline', () => {
  if (app.mode !== 'f4t') return;
  app.browserOffline = true;
  showNotice('Connection lost. Waiting to reconnect...', {
    isError: true,
    dismissible: false,
  });
});

window.addEventListener?.('online', () => {
  if (app.mode !== 'f4t') return;
  app.browserOffline = false;
  if (!app.ownerMissing) {
    showNotice('');
  }
  if (isAuthority()) {
    broadcastState({ forceSync: true });
  } else {
    requestResyncFromOwner({ retry: true });
  }
});

if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || app.mode !== 'f4t') return;
    if (isAuthority()) {
      broadcastState({ forceSync: true });
      if (app.state.phase === 'playing') {
        scheduleAutomation();
      }
    } else if (!app.ownerMissing) {
      requestResyncFromOwner({ retry: true });
    }
  });
}

dom.btnUndo.addEventListener('click', executeUndo);

dom.btnTheme.addEventListener('click', () => {
  applyTheme(app.theme === 'dark' ? 'light' : 'dark');
});

dom.btnRules.addEventListener('click', () => {
  dom.rulesDialog.showModal();
});

dom.btnRulesClose.addEventListener('click', () => {
  dom.rulesDialog.close();
});

dom.btnSettings.addEventListener('click', () => {
  dom.settingsNote.hidden = true;
  dom.settingsNote.textContent = '';
  renderSettingsDialog();
  dom.settingsDialog.showModal();
});

dom.btnSettingsClose.addEventListener('click', () => {
  dom.settingsDialog.close();
});

dom.setTheme.addEventListener('change', () => {
  applyTheme(dom.setTheme.value);
});

dom.setRotation.addEventListener('change', () => {
  const rot = Number(dom.setRotation.value);
  if (!Number.isInteger(rot)) return;
  const base = POV_BASE_ROTATION[getPovColor()] ?? 3;
  app.rotationOffset = (((rot - base) % 4) + 4) % 4;
  updateToolbarButtons();
  renderAll();
});

dom.setMuted.addEventListener('change', () => {
  const nextMuted = dom.setMuted.checked;
  sound.setUserMuted(nextMuted);
  writeStorage(STORAGE_MUTED, String(nextMuted));
  updateToolbarButtons();
});

dom.setVolume.addEventListener('input', () => {
  const pct = Number(dom.setVolume.value);
  if (!Number.isFinite(pct)) return;
  sound.setVolume(pct / 100);
  writeStorage(STORAGE_VOLUME, String(pct));
  updateToolbarButtons();
});

dom.btnResetPrefs.addEventListener('click', () => {
  try {
    window.localStorage.removeItem(STORAGE_RULES);
    window.localStorage.removeItem(STORAGE_STATS);
    window.localStorage.removeItem(STORAGE_ROTATION);
  } catch {
    // Ignore storage restrictions.
  }
  app.stats = { games: 0, wins: 0, captures: 0 };
  app.rotationOffset = 0;
  if (isAuthority() && app.state.phase === 'lobby') {
    app.state.rules = { ...DEFAULT_RULES };
    app.state.tokens = createFreshTokens(app.state.rules.matchFormat);
    app.state.seq += 1;
    broadcastState();
  }
  dom.settingsNote.textContent = 'Saved rules, stats, and rotation reset.';
  dom.settingsNote.hidden = false;
  updateToolbarButtons();
  renderAll();
});

function performReturnToLobby() {
  clearTimers();
  clearHostMatchSnapshot();
  stopRushTimer();
  cancelAnimations();
  if (dom.victoryDialog.open) dom.victoryDialog.close();
  if (dom.confirmLobbyDialog.open) dom.confirmLobbyDialog.close();
  pruneDepartedSeats(app.state);
  for (const color of COLORS) {
    app.state.seats[color].ready = false;
    app.state.seats[color].replacedOwnerId = null;
  }
  app.state = resetToLobby(app.state);
  app.declinedAutoSeatIds.clear();
  if (!isBotsEnabled()) {
    for (const color of COLORS) {
      if (app.state.seats[color].type === 'bot') {
        app.state.seats[color].type = 'empty';
        app.state.seats[color].ownerId = null;
        app.state.seats[color].label = '';
      }
    }
    app.autoDefaultBotColor = null;
  } else if (clearDefaultBotIfMultiPlayer()) {
    app.state.seq += 1;
  }
  app.moveHistory = [];
  app.undoStack = [];
  app.consecutiveTimeouts = {};
  app.displayDice = 0;
  app.lastVictorySeq = -1;
  broadcastState();
  renderAll();
  if (dom.tableRail) dom.tableRail.scrollTo({ top: 0, behavior: 'smooth' });
}

dom.btnLobby.addEventListener('click', () => {
  if (!isAuthority()) return;
  if (app.state.phase === 'playing') {
    dom.confirmLobbyDialog.showModal();
  } else {
    performReturnToLobby();
  }
});

dom.btnConfirmLobbyYes.addEventListener('click', performReturnToLobby);

dom.btnConfirmLobbyNo.addEventListener('click', () => {
  dom.confirmLobbyDialog.close();
});

dom.noticeAction.addEventListener('click', () => {
  if (typeof app.lastNoticeAction === 'function') {
    app.lastNoticeAction();
  }
});

dom.noticeDismiss?.addEventListener('click', () => {
  showNotice('');
});

dom.btnPlayLocalNow?.addEventListener('click', () => {
  if (app.mode !== 'connecting') return;
  bridge.destroy();
  switchToLocalPractice();
  showNotice('');
});

dom.btnSeatRoom?.addEventListener('click', () => {
  seatWaitingParticipants();
});

dom.btnChoosePass?.addEventListener('click', () => {
  if (app.mode !== 'local') return;
  app.botsEnabled = false;
  app.localMatchType = 'pass';
  app.localLobbyStep = 'setup';
  app.state.rules.allowBots = false;
  updateConnectionLabel();
  const count = Math.max(2, Math.min(4, activeSeatColors(app.state).length || 2));
  applyPlayerCountPreset(count);
});

dom.btnChooseBots?.addEventListener('click', () => {
  if (app.mode !== 'local') return;
  app.botsEnabled = true;
  app.localMatchType = 'bots';
  app.localLobbyStep = 'setup';
  app.state.rules.allowBots = true;
  updateConnectionLabel();
  const count = Math.max(2, Math.min(4, activeSeatColors(app.state).length || 2));
  applyPlayerCountPreset(count);
});

dom.btnLobbyBack?.addEventListener('click', () => {
  if (app.mode !== 'local') return;
  app.localLobbyStep = 'mode';
  renderLobbyPanel();
});

dom.btnStart.addEventListener('click', () => {
  if (!isAuthority()) return;
  cancelAnimations();
  app.autoDefaultBotColor = null;
  for (const color of COLORS) {
    app.state.seats[color].ready = false;
    app.state.seats[color].replacedOwnerId = null;
  }

  let active = activeSeatColors(app.state);
  const botsOn = isBotsEnabled();
  if (botsOn && app.state.rules?.teamMode && active.length < 4) {
    for (const color of COLORS) {
      if (app.state.seats[color].type === 'empty') {
        app.state.seats[color].type = 'bot';
        app.state.seats[color].ownerId = null;
      }
    }
    active = activeSeatColors(app.state);
  } else if (botsOn && active.length < 2) {
    if (active.length === 0) {
      app.state.seats.ruby.type = 'human';
      app.state.seats.ruby.ownerId = app.mode === 'f4t' ? app.me.id : 'local-owner';
    }
    const preferredOpposites = ['saffron', 'emerald', 'sapphire', 'ruby'];
    const botColor = preferredOpposites.find((c) => app.state.seats[c].type === 'empty');
    if (botColor) {
      app.state.seats[botColor].type = 'bot';
      app.state.seats[botColor].ownerId = null;
    }
  }

  const started = startGame(app.state);
  if (started.error) {
    showLobbyError(started.error);
    return;
  }
  showLobbyError('');
  app.state = started.state;
  app.moveHistory = [started.state.lastEvent.message];
  app.undoStack = [];
  app.consecutiveTimeouts = {};
  app.displayDice = 0;
  app.lastVictorySeq = -1;
  announce(started.state.lastEvent.message);
  if (app.state.rules?.matchFormat === 'rush') {
    app.rushEndsAt = Date.now() + RUSH_DURATION_SEC * 1000;
    startRushTimer(app.rushEndsAt);
  } else {
    stopRushTimer();
  }
  broadcastState();
  renderAll();
  if (dom.tableRail) dom.tableRail.scrollTo({ top: 0, behavior: 'smooth' });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  scheduleAutomation();
});

dom.optDiceMode.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.diceMode = dom.optDiceMode.value;
  app.state.seq += 1;
  saveRulesToStorage();
  broadcastState();
  renderAll();
});

dom.optCaptureToHome.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.captureToHome = dom.optCaptureToHome.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
});

dom.optTripleSix.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.tripleSixForfeit = dom.optTripleSix.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
});

dom.optAutoMove.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.autoMoveSingle = dom.optAutoMove.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
});

dom.optCaptureBonus.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.captureBonus = dom.optCaptureBonus.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
});

dom.optFinishBonus.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.finishBonus = dom.optFinishBonus.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
});

dom.optTeamMode.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.teamMode = dom.optTeamMode.checked;
  if (app.state.rules.teamMode && activeSeatColors(app.state).length < 4) {
    applyPlayerCountPreset(4);
    saveRulesToStorage();
    return;
  }
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
  renderAll();
});

dom.optFirstWinner.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.firstWinnerEnds = dom.optFirstWinner.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
});

dom.optCharge.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.chargeEnabled = dom.optCharge.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
});

dom.optBlockade.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.blockadeEnabled = dom.optBlockade.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
});

dom.optBounty?.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.bountyEnabled = dom.optBounty.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
  renderAll();
});

dom.optMysteryTiles?.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.mysteryTilesEnabled = dom.optMysteryTiles.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
  renderAll();
});

dom.optGreedPenalty?.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.greedPenaltyEnabled = dom.optGreedPenalty.checked;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
  renderAll();
});

dom.btnPartyMix?.addEventListener('click', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  const currentlyOn =
    app.state.rules.diceMode === 'director' &&
    app.state.rules.bountyEnabled &&
    app.state.rules.mysteryTilesEnabled &&
    app.state.rules.chargeEnabled &&
    app.state.rules.greedPenaltyEnabled;
  if (currentlyOn) {
    app.state.rules.diceMode = 'bag';
    app.state.rules.bountyEnabled = false;
    app.state.rules.mysteryTilesEnabled = false;
    app.state.rules.chargeEnabled = false;
    app.state.rules.greedPenaltyEnabled = false;
  } else {
    app.state.rules.diceMode = 'director';
    app.state.rules.bountyEnabled = true;
    app.state.rules.mysteryTilesEnabled = true;
    app.state.rules.chargeEnabled = true;
    app.state.rules.greedPenaltyEnabled = true;
  }
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
  renderAll();
});

dom.optSeatsLocked.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.seatsLocked = dom.optSeatsLocked.checked;
  app.state.seq += 1;
  broadcastState();
});

dom.optEnableBots?.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  const enabled = Boolean(dom.optEnableBots.checked);
  app.botsEnabled = enabled;
  app.state.rules.allowBots = enabled;
  if (!enabled) {
    app.autoDefaultBotColor = null;
    for (const color of COLORS) {
      if (app.state.seats[color].type === 'bot') {
        app.state.seats[color].type = 'empty';
        app.state.seats[color].ownerId = null;
        app.state.seats[color].label = '';
        app.state.seats[color].ready = false;
        app.state.seats[color].replacedOwnerId = null;
      }
    }
  }
  app.state.seq += 1;
  broadcastState();
  renderAll();
});

dom.optTurnTimer.addEventListener('change', () => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  app.state.rules.turnTimerSec = Number(dom.optTurnTimer.value) || 0;
  app.state.seq += 1;
  saveRulesToStorage();
  updateRulesSummaryPill();
  broadcastState();
});

dom.formatPresetRow?.addEventListener('click', (event) => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  const btn = event.target.closest('button[data-format]');
  if (!btn) return;
  const fmt = btn.dataset.format;
  if (!['classic', 'open', 'sprint', 'rush'].includes(fmt)) return;
  app.state.rules.matchFormat = fmt;
  app.state.tokens = createFreshTokens(fmt);
  app.state.seq += 1;
  saveRulesToStorage();
  broadcastState();
  renderAll();
});

// Preload CC0 audio assets cleanly on first user interaction.
window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
window.addEventListener('keydown', () => sound.unlock(), { once: true });

dom.playerCountRow.addEventListener('click', (event) => {
  if (!isAuthority() || app.state.phase !== 'lobby') return;
  const btn = event.target.closest('button[data-players]');
  if (!btn) return;
  const count = Number(btn.dataset.players);
  if (count === 2 || count === 3 || count === 4) {
    applyPlayerCountPreset(count);
  }
});

dom.localPresets.addEventListener('click', (event) => {
  if (app.state.phase !== 'lobby' || app.mode !== 'local') return;
  const btn = event.target.closest('button[data-local-mode]');
  if (!btn) return;
  const mode = btn.dataset.localMode;
  if (mode !== 'bots' && mode !== 'pass') return;
  app.localMatchType = mode;
  app.botsEnabled = mode === 'bots';
  app.state.rules.allowBots = mode === 'bots';
  const currentCount = Math.max(2, Math.min(4, activeSeatColors(app.state).length || 2));
  applyPlayerCountPreset(currentCount);
});

dom.btnPlayAgain.addEventListener('click', () => {
  if (!isAuthority()) return;
  clearTimers();
  cancelAnimations();
  dom.victoryDialog.close();
  pruneDepartedSeats(app.state);
  for (const color of COLORS) {
    app.state.seats[color].ready = false;
    app.state.seats[color].replacedOwnerId = null;
  }
  const started = startGame(app.state);
  if (started.error) {
    performReturnToLobby();
    return;
  }
  app.state = started.state;
  app.moveHistory = [started.state.lastEvent.message];
  app.undoStack = [];
  app.consecutiveTimeouts = {};
  app.displayDice = 0;
  app.lastVictorySeq = -1;
  if (app.state.rules?.matchFormat === 'rush') {
    app.rushEndsAt = Date.now() + RUSH_DURATION_SEC * 1000;
    startRushTimer(app.rushEndsAt);
  } else {
    stopRushTimer();
  }
  broadcastState();
  renderAll();
  scheduleAutomation();
});

dom.btnVictoryLobby.addEventListener('click', () => {
  if (!isAuthority()) return;
  performReturnToLobby();
});

dom.btnVictoryClose.addEventListener('click', () => {
  dom.victoryDialog.close();
});

// Close dialogs when clicking backdrop
for (const dlg of [dom.rulesDialog, dom.settingsDialog, dom.victoryDialog, dom.confirmLobbyDialog]) {
  dlg.addEventListener('click', (event) => {
    if (event.target === dlg && event.detail !== 0) {
      dlg.close();
    }
  });
}

// Keyboard shortcuts (Space/R to roll, 1-4 to pick legal token)
window.addEventListener('keydown', (event) => {
  if (app.displayMode === DISPLAY_MODE.MINIMIZED) return;
  if (dom.rulesDialog.open || dom.settingsDialog.open || dom.victoryDialog.open || dom.confirmLobbyDialog.open) return;
  const tag = event.target ? event.target.tagName : '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

  if ((event.key === 'r' || event.key === 'R') && app.state.phase === 'playing') {
    if (isLocalUsersTurn() && app.state.turnPhase === 'roll') {
      event.preventDefault();
      handleRollRequest();
    }
  } else if ((event.key === 'f' || event.key === 'F') && app.state.phase === 'playing') {
    if (
      isLocalUsersTurn() &&
      app.state.turnPhase === 'roll' &&
      app.state.rules.chargeEnabled &&
      (app.state.charge?.[app.state.currentColor] || 0) >= MAX_CHARGE
    ) {
      event.preventDefault();
      handleChoiceRollRequest();
    }
  } else if (event.key === ' ' && tag !== 'BUTTON' && app.state.phase === 'playing') {
    if (isLocalUsersTurn() && app.state.turnPhase === 'roll') {
      event.preventDefault();
      handleRollRequest();
    }
  } else if (['1', '2', '3', '4'].includes(event.key) && app.state.phase === 'playing') {
    if (isLocalUsersTurn() && app.state.turnPhase === 'choose_die' && (event.key === '1' || event.key === '2')) {
      event.preventDefault();
      handleSelectDieRequest(Number(event.key) - 1);
    } else if (isLocalUsersTurn() && app.state.turnPhase === 'move') {
      const tokenIdx = Number(event.key) - 1;
      const legal = getLegalMoves(app.state, app.state.currentColor, app.state.dice);
      if (legal.some((m) => m.tokenIndex === tokenIdx)) {
        event.preventDefault();
        handleMoveRequest(tokenIdx);
      }
    }
  }
});

// Initialize preferences and Free4Talk bridge
const savedTheme = readStorage(STORAGE_THEME, 'light');
app.theme = savedTheme === 'dark' ? 'dark' : 'light';
document.documentElement.setAttribute('data-theme', app.theme);
const savedVol = Number(readStorage(STORAGE_VOLUME, '85'));
if (Number.isFinite(savedVol)) {
  sound.setVolume(Math.max(0, Math.min(100, savedVol)) / 100);
}
sound.setUserMuted(readStorage(STORAGE_MUTED, 'false') === 'true');
app.rotationOffset = 0;
const savedStats = readJsonStorage(STORAGE_STATS, null);
if (savedStats && typeof savedStats === 'object') {
  app.stats = {
    games: Number(savedStats.games) || 0,
    wins: Number(savedStats.wins) || 0,
    captures: Number(savedStats.captures) || 0,
  };
}
updateToolbarButtons();
renderAll();
bridge.start();
