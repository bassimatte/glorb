// Run from the repository root with node --test .github/monitoring.test.mjs.
// Exercise the shipped code with fake script loaders. No network or credentials.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createContext, runInContext } from "node:vm";

const project = "glorb";
const sha = "abcd1234".repeat(5);
const origin = "https://bassimatte.github.io";
const monitor = "https://bassimat-monitor.bassi-matteo.workers.dev";
const read = (file) => readFileSync(file, "utf8");
const html = read("docs/index.html");

function section(text, from, until) {
  const start = text.indexOf(from);
  const end = text.indexOf(until, start);
  assert.ok(
    start >= 0 && end > start,
    "Missing code between " + from + " and " + until,
  );
  return text.slice(start, end);
}
assert.ok(html.includes("trackUsage('audio_started'"));
assert.match(html, /initAnalytics\(\)(?:;|\))/);
assert.ok(html.includes('src="./engine/monitor.js?'));
assert.ok(
  read("docs/version.json").includes("{{ site.github.build_revision }}"),
);

async function simulate(location, navigator = {}) {
  const scripts = [],
    actions = [],
    usage = [],
    initialized = [],
    errors = [];
  const handlers = {};
  const sandbox = {
    URL,
    location,
    navigator,
    addEventListener(name, fn) {
      handlers[name] = fn;
    },
    setTimeout() {},
    clearTimeout() {},
    document: {
      currentScript: { dataset: {} },
      querySelector: () => null,
      getElementById: () => null,
      createElement: () => ({
        dataset: {},
        addEventListener(k, fn) {
          this["on" + k] = fn;
        },
      }),
      head: {
        appendChild(script) {
          scripts.push(script);
        },
      },
    },
    Sentry: {
      init: (options) => initialized.push(options),
      captureException: (_, options) => errors.push(options.tags.workflow),
    },
    async fetch(path) {
      return { json: async () => (path === "./version.json" ? { sha } : {}) };
    },
  };
  sandbox.window = sandbox;
  const context = createContext(sandbox);
  const run = (text) => runInContext(text, context, { timeout: 1000 });
  const pos = html.indexOf("const project = 'glorb'");
  assert.ok(pos > 0);
  run(
    html.slice(
      html.lastIndexOf("<script>", pos) + 8,
      html.indexOf("</script>", pos),
    ),
  );
  run(read("docs/engine/monitor.js"));
  const version = html.indexOf("const REPO = 'bassimatte/glorb'");
  run(
    html.slice(
      html.lastIndexOf("(async () =>", version),
      html.indexOf("</script>", version),
    ),
  );
  run(
    section(html, "const GLORB_ANALYTICS_HOST", "function analyticsPlayback") +
      "\ninitAnalytics();",
  );
  // An action before either script loads must be delivered once to each.
  run("trackUsage('audio_started', {file:'private.wav'})");
  await new Promise((resolve) => setImmediate(resolve));
  for (const script of scripts) {
    if (script.src === monitor + "/tracker.js")
      sandbox.Bassimat = { track: (name, data) => actions.push([name, data]) };
    if (script.src === "https://cloud.umami.is/script.js")
      sandbox.umami = { track: (name, data) => usage.push([name, data]) };
    script.onload?.();
  }
  await new Promise((resolve) => setImmediate(resolve));
  run("trackUsage('audio_started', {file:'private.wav'})");
  handlers.unhandledrejection?.({ reason: new TypeError("synthetic") });
  return { scripts, usage, actions, initialized, errors };
}

const url = new URL("/glorb/", origin);
test("production loads each tracker once and routes actions and exceptions", async () => {
  const { scripts, usage, actions, initialized, errors } = await simulate(url);
  const one = (src) => {
    const matches = scripts.filter((s) => s.src === src);
    assert.equal(matches.length, 1, src);
    return matches[0];
  };
  const tracker = one(monitor + "/tracker.js");
  assert.equal(tracker.dataset.project, project);
  assert.equal(tracker.dataset.endpoint, monitor + "/collect");
  assert.equal(tracker.dataset.version, sha.slice(0, 7));
  assert.equal(
    tracker.integrity,
    "sha384-wntOrWe2iuwUf20iaCpeFA+UxLAX0MIG2mF+g7c+M9gA5Fnd0wY63SzEzBjQebaY",
  );
  assert.equal(tracker.crossOrigin, "anonymous");
  const umami = one("https://cloud.umami.is/script.js");
  assert.equal(umami.dataset.websiteId, "b2300e0b-bc69-49d7-ad05-06f980b5ed38");
  assert.equal(umami.dataset.domains, url.hostname);
  assert.equal(umami.dataset.tag, project);
  assert.deepEqual(
    actions.map((e) => e[0]),
    Array(2).fill("audio_started"),
  );
  assert.deepEqual(
    usage.map((e) => e[0]),
    Array(2).fill(project + "_audio_started"),
  );
  assert.ok(!JSON.stringify([actions, usage]).includes("private.wav"));
  const sdk = one("https://browser.sentry-cdn.com/9.47.0/bundle.min.js");
  assert.equal(
    sdk.integrity,
    "sha384-0wH56fOWHBximqW80LEwo5bN/pA5ORjtmBBi3BvuMBWD5i/yjlZw1jG7F7xf7DWh",
  );
  assert.equal(initialized.length, 1);
  const options = initialized[0];
  assert.equal(new URL(options.dsn).pathname, "/4512633157517392");
  assert.equal(
    new URL(options.dsn).hostname,
    "o4512627276316672.ingest.de.sentry.io",
  );
  assert.equal(options.environment, "production");
  assert.equal(options.sendDefaultPii, false);
  assert.equal(typeof options.beforeSend, "function");
  assert.deepEqual(errors, ["rejection"]);
});

test("no trackers on forks or with privacy signals", async () => {
  for (const result of [
    await simulate(new URL(url.pathname, "https://example.org")),
    await simulate(url, { doNotTrack: "1" }),
    await simulate(url, { globalPrivacyControl: true }),
  ]) {
    assert.equal(result.scripts.length, 0);
    assert.equal(result.initialized.length, 0);
  }
});
