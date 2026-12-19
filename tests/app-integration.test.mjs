import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { createFree4TalkBridge, ROLE, DISPLAY_MODE } from '../js/free4talk.js';
import { createSoundEngine } from '../js/sound.js';
import { createBoardRenderer } from '../js/ui-board.js';
import { createLobbyState, startGame } from '../js/ludo-engine.js';

function createMockNode(tag, ns = null) {
  const attrs = new Map();
  const children = [];
  const listeners = new Map();
  const classes = new Set();
  const node = {
    tagName: tag.toUpperCase(),
    namespaceURI: ns,
    style: {
      setProperty(k, v) { this[k] = v; },
    },
    dataset: {},
    children,
    parentElement: null,
    textContent: '',
    innerHTML: '',
    className: '',
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (c, f) => (f === undefined ? (classes.has(c) ? classes.delete(c) : classes.add(c)) : (f ? classes.add(c) : classes.delete(c))),
      contains: (c) => classes.has(c),
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === 'class') {
        classes.clear();
        String(v).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
      }
    },
    getAttribute(k) { return attrs.get(k) ?? null; },
    removeAttribute(k) { attrs.delete(k); },
    appendChild(child) {
      if (child.parentElement) {
        const idx = child.parentElement.children.indexOf(child);
        if (idx !== -1) child.parentElement.children.splice(idx, 1);
      }
      child.parentElement = node;
      children.push(child);
      return child;
    },
    remove() {
      if (node.parentElement) {
        const idx = node.parentElement.children.indexOf(node);
        if (idx !== -1) node.parentElement.children.splice(idx, 1);
        node.parentElement = null;
      }
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent(type, ev = {}) {
      for (const fn of listeners.get(type) || []) fn(ev);
    },
    closest() { return null; },
  };
  Object.defineProperty(node, 'innerHTML', {
    get() { return ''; },
    set(val) {
      if (val === '') children.length = 0;
    },
  });
  return node;
}

function installDomGlobals({ hostname = 'localhost', origin = 'http://localhost:8080', search = '?f4t-dev=1', embedded = true } = {}) {
  const winListeners = new Map();
  const posted = [];
  const parentWin = {
    postMessage(payload, targetOrigin) {
      posted.push({ payload, targetOrigin });
    },
  };
  const win = {
    location: { hostname, origin, search },
    matchMedia: () => ({ matches: false }),
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    requestAnimationFrame: (cb) => globalThis.setTimeout(() => cb(Date.now()), 0),
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    },
    emitMessage(event) {
      for (const fn of [...(winListeners.get('message') || [])]) fn(event);
    },
  };
  win.parent = embedded ? parentWin : win;

  globalThis.window = win;
  globalThis.document = {
    createElement: (tag) => createMockNode(tag),
    createElementNS: (ns, tag) => createMockNode(tag, ns),
  };

  return { win, parentWin, posted, winListeners };
}

test('HTML IDs match all app.js getElementById references', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const appSrc = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const ids = [...appSrc.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
  assert.ok(ids.length >= 80);
  for (const id of ids) {
    assert.ok(html.includes(`id="${id}"`), `Missing id="${id}" in index.html`);
  }
});

test('Free4Talk bridge handshake, message routing, and local aliases', () => {
  const { win, parentWin, posted } = installDomGlobals({ hostname: '[::1]', origin: 'http://[::1]:8080', search: '?f4t-dev=1' });
  const events = [];
  const bridge = createFree4TalkBridge({
    onMe: (m) => events.push(['me', m]),
    onParticipantList: (l) => events.push(['list', l]),
    onDisplayMode: (d) => events.push(['mode', d]),
    onReady: () => events.push(['ready']),
    onMessage: (f, d) => events.push(['msg', f, d]),
    onStandalone: (r) => events.push(['standalone', r]),
  });

  assert.equal(bridge.getParentOrigin(), 'http://[::1]:8080');
  assert.equal(bridge.isLocalHarness, true);

  bridge.start();
  assert.equal(posted.length, 1);
  assert.deepEqual(posted[0].payload, { cmd: 'READY' });

  win.emitMessage({ source: parentWin, origin: 'http://[::1]:8080', data: { cmd: 'ME', data: { id: 'u1', role: ROLE.OWNER } } });
  win.emitMessage({ source: parentWin, origin: 'http://[::1]:8080', data: { cmd: 'DISPLAY_MODE', data: DISPLAY_MODE.MINIMIZED } });
  win.emitMessage({ source: parentWin, origin: 'http://[::1]:8080', data: { cmd: 'PARTICIPANT_LIST', data: [{ id: 'u1', role: ROLE.OWNER }, { id: 'u2', role: ROLE.GUEST }] } });
  win.emitMessage({ source: parentWin, origin: 'http://[::1]:8080', data: { cmd: 'READY' } });
  win.emitMessage({ source: parentWin, origin: 'http://[::1]:8080', data: { cmd: 'MESSAGE', from: 'u2', data: { ok: 1 } } });

  assert.equal(bridge.isConnected(), true);
  assert.equal(events.length, 5);

  // Filters self ID and deduplicates recipients.
  bridge.sendTcp(['u1', 'u2', 'u2', ''], { hello: true });
  assert.deepEqual(posted[1].payload, { cmd: 'MESSAGE', protocol: 'TCP', to: 'u2', data: { hello: true } });

  // Sanitizes color in local harness srcdoc.
  const iframe = bridge.createClientIframe('name', 'guest-1', { color: '#FFFFFF"><script>' });
  assert.ok(!iframe.srcdoc.includes('<script>'));

  bridge.destroy();

  // Supports apex https://free4talk.com parent origin via referrer when hosted on GitHub Pages.
  installDomGlobals({ hostname: 'rahulnehra452.github.io', origin: 'https://rahulnehra452.github.io', search: '' });
  globalThis.document.referrer = 'https://free4talk.com/room/akaee';
  const apexBridge = createFree4TalkBridge({});
  assert.equal(apexBridge.getParentOrigin(), 'https://free4talk.com');
  apexBridge.destroy();
});

test('Sound engine master volume, mute suspension, and fetch retry', async () => {
  installDomGlobals();
  let suspendCount = 0;
  let resumeCount = 0;
  const masterGain = { gain: { value: 1 }, connect() {} };
  globalThis.window.AudioContext = class {
    constructor() {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = {};
    }
    createGain() { return masterGain; }
    suspend() { suspendCount += 1; this.state = 'suspended'; return Promise.resolve(); }
    resume() { resumeCount += 1; this.state = 'running'; return Promise.resolve(); }
    decodeAudioData() { return Promise.resolve({}); }
  };

  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls += 1;
    if (fetchCalls <= 11) return { ok: false };
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  };

  const sound = createSoundEngine();
  sound.setVolume(0.4);
  assert.equal(sound.getVolume(), 0.4);

  sound.unlock();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(fetchCalls, 11);

  sound.setUserMuted(true);
  assert.equal(suspendCount, 1);
  assert.equal(masterGain.gain.value, 0);

  sound.setUserMuted(false);
  assert.equal(resumeCount, 1);
  assert.equal(masterGain.gain.value, 0.4);
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(fetchCalls > 11, 'preloadAll should retry uncached clips after transient fetch failure');
});

test('Board renderer rotation, hover preview, and animation cancellation', () => {
  installDomGlobals();
  const container = createMockNode('div');
  const selected = [];
  const board = createBoardRenderer(container, (idx) => selected.push(idx));

  let state = createLobbyState('p1');
  state = startGame(state).state;
  state.tokens.ruby = [0, -1, -1, -1];
  state.dice = 3;
  state.turnPhase = 'move';

  board.setRotation(1);
  assert.equal(board.getRotation(), 1);
  board.render(state, [{ tokenIndex: 0, fromPos: 0, toPos: 3, entersPlay: false, finishes: false, captures: [] }], true);

  const stage = container.children[0];
  const svg = stage.children[0];
  const overlay = stage.children[1];
  const staticRot = svg.children[1].children[0];
  assert.equal(staticRot.getAttribute('transform'), 'rotate(90, 7.5, 7.5)');
  assert.equal(overlay.children.length, 1);

  const hitBtn = overlay.children[0];
  const previewLayer = svg.children[5];
  assert.equal(previewLayer.getAttribute('id'), 'board-preview');
  hitBtn.dispatchEvent('mouseenter');
  assert.equal(previewLayer.children.length, 2, 'Hovering legal token renders path and destination ring');
  hitBtn.dispatchEvent('mouseleave');
  assert.equal(previewLayer.children.length, 0, 'Leaving legal token clears preview');

  board.cancelAnimation();
  assert.equal(board.isAnimating(), false);
});
