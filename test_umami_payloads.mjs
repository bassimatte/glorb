import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

// Exercise the real tracker without loading Umami or sending events.
function tracker(path) {
  const html = readFileSync(new URL(path, import.meta.url), 'utf8');
  const start = html.indexOf('const GLORB_ANALYTICS_HOST');
  const end = html.indexOf('function analyticsPlayback', start);
  assert.ok(start >= 0 && end > start);
  const events = [];
  const window = {};
  let onLoad;
  const script = {dataset: {}, addEventListener(type, fn) { if (type === 'load') onLoad = fn; }};
  const document = {querySelector: () => null, createElement: () => script, head: {appendChild() {}}};
  const track = runInNewContext(html.slice(start, end) + '\ninitAnalytics(); trackUsage;', {
    location: new URL('https://bassimatte.github.io/glorb/'), document, window,
    navigator: {}, errorMonitor: {action() {}},
  });
  function load() {
    window.umami = {track: (name, data) => events.push([name, {...data}])};
    onLoad();
  }
  return {events, track, load};
}

for (const path of ['docs/index.html', 'templates/index.html']) {
  test(path + ' counts the support link once and keeps dismissal actions', () => {
    const {events, track, load} = tracker(path);
    load();
    track('support_link_opened', {source: 'prompt'});
    for (const action of ['opened', 'later', 'closed', 'opted_out']) track('support_action', {action});
    assert.deepEqual(events, [
      ['glorb_support_link_opened', {source: 'prompt'}],
      ...['later', 'closed', 'opted_out'].map(action => ['glorb_support_action', {action}]),
    ]);
  });
  test(path + ' preserves generation context on both attempts and completions', () => {
    const {events, track, load} = tracker(path);
    load();
    for (const playback of ['continuous', 'arp', 'groove']) {
      for (const duration of ['short', 'medium', 'long']) {
        for (const quality of ['standard', 'high', 'studio', 'float']) {
          for (const name of ['generation_started', 'generation_completed']) {
            track(name, {preset: 'glorb', playback, duration, quality, filename: 'private'});
            assert.deepEqual(events.pop(), ['glorb_' + name, {
              preset: 'glorb', settings: [playback, duration, quality].join('/'),
            }]);
          }
        }
      }
    }
    track('generation_started', {playback: 'arp', quality: 'private', duration: 'short'});
    assert.deepEqual(events.pop(), ['glorb_generation_started', {playback: 'arp', duration: 'short'}]);
  });
}
