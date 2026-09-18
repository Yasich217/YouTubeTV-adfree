'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

process.env.VOT_AUDIO_PLATFORM = 'desktop';

const {
  AudioService,
  createPinnedLookup,
  DesktopForegroundAppGuard,
  DesktopMixer,
  DesktopScreensaverActivityLease,
  Mpg123Remote
} = require('../vot-service/vot-audio.cjs');

test('pinned DNS lookup supports modern Node all-address requests', () => {
  const lookup = createPinnedLookup({ address: '203.0.113.7', family: 4 });

  lookup('audio.example', { all: true }, (error, addresses) => {
    assert.equal(error, null);
    assert.deepEqual(addresses, [{ address: '203.0.113.7', family: 4 }]);
  });
  lookup('audio.example', {}, (error, address, family) => {
    assert.equal(error, null);
    assert.equal(address, '203.0.113.7');
    assert.equal(family, 4);
  });
});

test('desktop audio defaults to the PulseAudio default sink', () => {
  const player = new Mpg123Remote({ binary: '/usr/bin/mpg123' });
  assert.equal(player.output, 'pulse');
  assert.equal(player.device, null);
  assert.equal(player.spawnArguments().includes('-a'), false);
});

test('desktop platform adapters do not call webOS Luna services', async () => {
  const mixer = new DesktopMixer();
  await mixer.set(true);
  assert.equal(mixer.enabled, true);
  await mixer.disableSafely();
  assert.equal(mixer.enabled, false);

  const foreground = new DesktopForegroundAppGuard();
  foreground.start();
  assert.doesNotThrow(() => foreground.assertAllowed());
  assert.equal(foreground.known, true);
  assert.equal(foreground.allowed, true);

  const screensaver = new DesktopScreensaverActivityLease();
  assert.equal(screensaver.tryRefresh(), false);
});

test('AudioService selects desktop adapters in desktop mode', () => {
  const service = new AudioService();
  assert.ok(service.mixer instanceof DesktopMixer);
  assert.ok(service.foreground instanceof DesktopForegroundAppGuard);
  assert.ok(service.screensaver instanceof DesktopScreensaverActivityLease);
  clearInterval(service.watchdog);
});
