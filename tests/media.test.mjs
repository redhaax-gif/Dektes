import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../public/media.js', import.meta.url), 'utf8');

function runScan(overrides = {}) {
  const results = new Map();
  const calls = [];
  const validStates = new Set(['visible', 'blocked', 'absent', 'unknown', 'info']);

  const defaultDoc = {
    body: { appendChild() {} },
    createElement(tag) {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          addEventListener() {},
          getContext(type) {
            if (overrides.getContext) return overrides.getContext(type);
            if (type === '2d') {
              return {
                fillStyle: '',
                font: '',
                fillRect() {},
                getImageData(x, y, w, h) {
                  const arr = new Uint8ClampedArray(w * h * 4);
                  for (let i = 0; i < arr.length; i += 4) {
                    arr[i] = 42; arr[i + 1] = 130; arr[i + 2] = 210; arr[i + 3] = 255;
                  }
                  return { data: arr };
                },
                measureText(s) {
                  return { width: s.length * 7.25 + (this.font.includes('mono') ? 3 : 0), actualBoundingBoxAscent: 11 };
                },
              };
            }
            return null;
          },
          toDataURL() { return 'data:image/png;base64,' + 'A'.repeat(60); },
        };
      }
      if (tag === 'audio' || tag === 'video') return { canPlayType() { return 'probably'; } };
      return { textContent: '', style: {}, getBoundingClientRect() { return { width: 95.5, height: 18 }; }, remove() {} };
    },
  };

  const sandbox = {
    setTimeout,
    clearTimeout,
    Promise,
    Set,
    Array,
    Math,
    Number,
    String,
    Boolean,
    Error,
    document: overrides.document || defaultDoc,
    navigator: overrides.navigator || {
      permissions: { async query({ name }) { return { state: name === 'geolocation' ? 'denied' : 'prompt' }; } },
      mediaDevices: {
        async enumerateDevices() { return [{ kind: 'audioinput', label: 'SECRET_MIC_MODEL' }]; },
        getUserMedia() { calls.push('getUserMedia'); throw new Error('must not call'); },
        getDisplayMedia() { calls.push('getDisplayMedia'); throw new Error('must not call'); },
      },
      geolocation: { getCurrentPosition() { calls.push('getCurrentPosition'); throw new Error('must not call'); } },
      getBattery() { calls.push('getBattery'); throw new Error('must not call'); },
    },
    speechSynthesis: {
      getVoices() { return [{ name: 'SECRET_VOICE_FR' }]; },
      speak() { calls.push('speak'); throw new Error('must not call'); },
    },
    ...(overrides.windowExtras || {}),
  };
  sandbox.window = sandbox;

  vm.runInNewContext(code, sandbox);
  assert.equal(typeof sandbox.scanMedia, 'function');

  return sandbox.scanMedia((id, val, state) => {
    assert.ok(!results.has(id), `duplicate id ${id}`);
    assert.ok(validStates.has(state), `invalid state ${state} for id ${id}`);
    assert.equal(typeof val, 'string');
    assert.ok(val.length > 0);
    assert.ok(!val.includes('SECRET_'), `sensitive leak in id ${id}: ${val}`);
    results.set(id, { val, state });
  }).then(() => ({ results, calls }));
}

test('emits all 33 IDs 71..103 once, zero capture, zero sensitive names', async () => {
  const { results, calls } = await runScan();
  assert.equal(results.size, 33);
  for (let id = 71; id <= 103; id += 1) {
    assert.ok(results.has(id), `missing id ${id}`);
  }
  assert.deepEqual(calls, []);
  assert.equal(results.get(75).state, 'absent');
  assert.equal(results.get(95).state, 'blocked');
});

test('WebGL 75 reports unknown (not fabricated blocked) when API exists but context is null', async () => {
  const { results } = await runScan({
    windowExtras: { WebGLRenderingContext: function () {} },
    getContext(type) { return type === '2d' ? undefined : null; },
  });
  assert.equal(results.get(75).state, 'unknown');
  assert.equal(results.get(76).state, 'unknown');
  assert.equal(results.get(77).state, 'unknown');
  assert.equal(results.get(78).state, 'unknown');
});

test('hanging async APIs (WebGPU, permissions, enumerateDevices, OfflineAudio) time out cleanly as unknown', async () => {
  const never = () => new Promise(() => {});
  class HangingOfflineAudio {
    constructor() { this.sampleRate = 44100; this.destination = { maxChannelCount: 2 }; }
    createOscillator() { return { type: '', frequency: { value: 0 }, connect() {}, start() {} }; }
    startRendering() { return never(); }
  }
  const t0 = Date.now();
  const { results } = await runScan({
    windowExtras: { OfflineAudioContext: HangingOfflineAudio },
    navigator: {
      gpu: { requestAdapter: never },
      permissions: { query: never },
      mediaDevices: { enumerateDevices: never, getUserMedia() {} },
      geolocation: {},
      clipboard: {},
    },
  });
  const elapsed = Date.now() - t0;
  assert.equal(results.size, 33);
  assert.ok(elapsed < 9000, `scan took too long: ${elapsed}ms`);
  assert.equal(results.get(79).state, 'unknown');
  assert.equal(results.get(86).state, 'unknown');
  assert.equal(results.get(88).state, 'unknown');
  assert.equal(results.get(92).state, 'unknown');
  assert.equal(results.get(93).state, 'unknown');
  assert.equal(results.get(95).state, 'unknown');
  assert.equal(results.get(100).state, 'unknown');
});
test('permission de presse-papiers non prise en charge ou en échec, aucune lecture',async()=>{
  for(const [err,expected] of [[TypeError,'absent'],[Error,'unknown']]){
    let accessed=false
    const {results}=await runScan({navigator:{
      clipboard:{read(){accessed=true},readText(){accessed=true}},
      permissions:{async query(){throw new err('unsupported')}}
    }})
    assert.equal(results.get(100).state,expected)
    assert.equal(accessed,false)
  }
})
