import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const browserCode = fs.readFileSync(new URL('../public/browser.js', import.meta.url), 'utf8');
const validStates = new Set(['visible', 'blocked', 'absent', 'unknown', 'info']);
const expectedIds = [
  ...Array.from({ length: 21 }, (_, i) => 33 + i),
  ...Array.from({ length: 14 }, (_, i) => 56 + i),
];

function runScan(overrides = {}) {
  const mediaMatches = new Set(overrides.mediaMatches || []);
  const win = {
    innerWidth: 1280,
    innerHeight: 720,
    outerWidth: 1280,
    outerHeight: 790,
    devicePixelRatio: 1.5,
    matchMedia: (q) => ({ matches: mediaMatches.has(q) }),
    ...overrides.window,
  };
  const nav = {
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0',
    platform: 'Linux x86_64',
    vendor: '',
    appVersion: '5.0 (X11)',
    hardwareConcurrency: 8,
    onLine: true,
    language: 'fr-FR',
    languages: ['fr-FR', 'fr', 'en-US'],
    maxTouchPoints: 0,
    pdfViewerEnabled: true,
    plugins: { length: 5 },
    mimeTypes: { length: 2 },
    ...overrides.navigator,
  };
  const scr = {
    width: 1920,
    height: 1080,
    availWidth: 1920,
    availHeight: 1040,
    colorDepth: 24,
    pixelDepth: 24,
    orientation: { type: 'landscape-primary', angle: 0 },
    ...overrides.screen,
  };
  let perfTick = 0;
  const ctx = {
    window: win,
    navigator: nav,
    screen: scr,
    CSS: { supports: (a, b) => a === 'display' && b === 'grid' },
    performance: { now: () => (perfTick += 0.25) },
    Intl,
    Date,
    Math,
    Array,
    Object,
    String,
    Number,
    Promise,
    TypeError,
    setTimeout,
    clearTimeout,
    isFinite,
    Infinity,
  };
  ctx.window.window = ctx.window;
  vm.runInNewContext(browserCode, ctx);

  const results = new Map();
  return ctx.window.scanBrowser((id, value, state) => {
    assert.ok(!results.has(id), `Duplicate ID ${id}`);
    assert.equal(typeof value, 'string', `Non-string value for ${id}`);
    assert.ok(value.trim().length > 0, `Empty value for ${id}`);
    assert.ok(validStates.has(state), `Invalid state ${state} for ${id}`);
    results.set(id, { value, state });
  }).then(() => {
    const gotIds = [...results.keys()].sort((a, b) => a - b);
    assert.deepEqual(gotIds, expectedIds);
    return results;
  });
}

// 1. Profil Firefox typique : ID 52 doit résoudre 12h/24h (jamais unknown), ID 69 absent si non géré.
const r1 = await runScan({
  mediaMatches: [
    '(pointer: fine)',
    '(hover: hover)',
    '(color-gamut: srgb)',
    '(dynamic-range: standard)',
    '(prefers-color-scheme: dark)',
    '(prefers-reduced-motion: no-preference)',
    '(prefers-contrast: no-preference)',
    '(forced-colors: none)',
  ],
});
assert.match(r1.get(33).value, /Firefox\/130\.0/);
assert.equal(r1.get(34).value, 'Linux x86_64');
assert.equal(r1.get(52).state, 'visible');
assert.match(r1.get(52).value, /12 heures|24 heures/);
assert.equal(r1.get(67).state, 'visible');
assert.equal(r1.get(68).state, 'visible');
assert.equal(r1.get(69).state, 'absent');
assert.match(r1.get(69).value, /Non pris en charge/);

// 2. Profil Chromium avec préférences 69 exposées et Client Hints (sans fuite du nom de modèle).
const r2 = await runScan({
  navigator: {
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
    vendor: 'Google Inc.',
    userAgentData: {
      brands: [
        { brand: 'Not/A)Brand', version: '8' },
        { brand: 'Chromium', version: '130' },
      ],
      mobile: false,
      platform: 'Linux',
      getHighEntropyValues: async () => ({
        architecture: 'x86',
        bitness: '64',
        model: 'SECRET-PIXEL-99',
        platformVersion: '6.8.0',
      }),
    },
  },
  mediaMatches: [
    '(prefers-reduced-transparency: reduce)',
    '(prefers-reduced-data: no-preference)',
  ],
});
assert.match(r2.get(36).value, /Chromium 130/);
assert.doesNotMatch(r2.get(37).value, /SECRET-PIXEL-99/);
assert.match(r2.get(37).value, /x86/);
assert.match(r2.get(37).value, /modèle exposé/);
assert.equal(r2.get(69).state, 'visible');
assert.equal(r2.get(69).value, 'Transparence : réduite ; éco. données : standard');

console.log('OK: browser.test.mjs passed (35 IDs, 52/69/ClientHints verified)');
