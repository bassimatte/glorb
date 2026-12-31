// Only the canonical player can use the public GLORB browser key.
(() => {
  const {branch, sha, dsn: devDsn} = document.currentScript.dataset;
  const production = location.origin === 'https://bassimatte.github.io' &&
    ['/glorb/', '/glorb/index.html'].includes(location.pathname);
  const dev = location.hostname !== 'bassimatte.github.io' && branch === 'dev' &&
    /^[a-f0-9]{7,40}$/.test(sha || '') &&
    /^https:\/\/[a-f0-9]{32}@o\d+\.ingest(?:\.[a-z0-9-]+)?\.sentry\.io\/\d+$/.test(devDsn || '');
  if ((!production && !dev) || navigator.doNotTrack === '1' ||
      window.doNotTrack === '1' || navigator.globalPrivacyControl) return;

  const environment = production ? 'production' : 'dev';
  const dsn = production
    ? 'https://1d9a6f395e92dec079051a0ca297979e@o4512627276316672.ingest.de.sentry.io/4512633157517392'
    : devDsn;

  const pending = [], actions = [];
  let send, count = 0;
  const workflows = ['uncaught','rejection','generate','preview','playback','export','download','worker'];
  function report(kind, error) {
    try {
      if (!workflows.includes(kind) || error?.name === 'AbortError' || count >= 12) return;
      if (error?.cause instanceof Error) error = error.cause;
      count++;
      const tags = {workflow:kind, recent:actions.join(',')};
      try {
        if (['continuous','arp','groove'].includes(selectedPlayback)) tags.playback = selectedPlayback;
        tags.live = live ? 'on' : 'off';
        if (['standard','high','studio','float'].includes(selectedQ)) tags.quality = selectedQ;
      } catch {} // Startup may precede player initialization.
      const event = [error instanceof Error ? error : new Error(kind), tags];
      if (send) send(...event);
      else pending.push(event);
    } catch {} // Reporting must not interrupt playback.
  }

  window.glorbMonitor = {report, action(name) {
    if (typeof name === 'string' && Object.hasOwn(GLORB_ANALYTICS_SCHEMA, name)) {
      actions.push(name);
      if (actions.length > 4) actions.shift();
    }
  }};
  window.addEventListener('error', e => report('uncaught', e.error));
  window.addEventListener('unhandledrejection', e => report('rejection', e.reason));

  function enableProblemReports(sdk) {
    const drawer = document.getElementById('float-drawer');
    const gear = document.getElementById('float-gear');
    const button = document.createElement('button');
    button.id = 'btn-problem';
    button.className = 'pill';
    button.textContent = 'Report a problem';
    const dialog = document.createElement('dialog');
    if (!dialog.showModal) return;
    dialog.id = 'problem-dialog';
    dialog.setAttribute('aria-labelledby','problem-title');
    dialog.innerHTML = `
      <form style="display:grid;gap:14px">
        <h2 id="problem-title">Report a problem</h2>
        <label>What went wrong? What did you expect?
          <textarea required maxlength="2000" rows="5" autofocus></textarea>
        </label>
        <p>Send your description and app version to Sentry. Leave out personal details. No audio or screenshots are attached.</p>
        <p role="status"></p>
        <div><button class="pill" type="button">Close</button>
        <button class="pill active" type="submit">Send report</button></div>
      </form>`;
    drawer.appendChild(button);
    document.body.appendChild(dialog);
    const form = dialog.querySelector('form');
    const input = form.querySelector('textarea');
    const status = form.querySelector('[role=status]');
    const submit = form.querySelector('[type=submit]');
    let pendingId, timer;
    function finish(ok) {
      clearTimeout(timer);
      pendingId = null;
      input.readOnly = submit.disabled = false;
      if (ok) form.reset();
      status.textContent = ok ? 'Report sent. Thank you!' : 'Delivery unconfirmed. Please try again.';
    }
    sdk.getClient().on('afterSendEvent', (event, response) => {
      if (pendingId && event.event_id === pendingId)
        finish(response?.statusCode >= 200 && response.statusCode < 300);
    });
    button.onclick = () => {
      drawer.classList.remove('open');
      gear.classList.remove('open');
      if (!input.value) status.textContent = '';
      dialog.showModal();
    };
    form.querySelector('[type=button]').onclick = () => dialog.close();
    dialog.onclose = () => gear.focus();
    form.onsubmit = event => {
      event.preventDefault();
      const message = input.value.trim();
      if (submit.disabled) return;
      if (!message) {
        status.textContent = 'Please describe the problem.';
        return;
      }
      input.readOnly = submit.disabled = true;
      status.textContent = 'Sending…';
      timer = setTimeout(() => finish(false), 12000);
      try { pendingId = sdk.captureFeedback({message, source:'custom'}); }
      catch { finish(false); }
    };
  }
  const script = document.createElement('script');
  script.src = 'https://browser.sentry-cdn.com/9.47.0/bundle.min.js';
  script.integrity = 'sha384-0wH56fOWHBximqW80LEwo5bN/pA5ORjtmBBi3BvuMBWD5i/yjlZw1jG7F7xf7DWh';
  script.crossOrigin = 'anonymous';
  script.referrerPolicy = 'no-referrer';
  script.onload = () => {
    try {
      const sdk = window.Sentry;
      sdk.init({
        dsn, environment, release:production ? 'glorb@pages' : 'glorb@' + sha,
        defaultIntegrations:false, sendDefaultPii:false, sendClientReports:false,
        transportOptions:{fetchOptions:{referrerPolicy:'no-referrer', credentials:'omit'}},
        beforeSend(event) {
          const exception = event.exception?.values?.[0];
          if (!exception) return null;
          // Rebuild frames to exclude query strings, local files and function arguments.
          let release = event.release;
          if (production) {
            const version = document.getElementById('app-version-link')?.dataset.sha;
            if (/^[a-f0-9]{7,40}$/.test(version)) release = 'glorb@' + version;
          }
          const frames = [];
          for (const f of exception.stacktrace?.frames || []) {
            if (!f.filename) continue;
            let url;
            try { url = new URL(f.filename, location.origin); } catch { continue; }
            if (url.origin !== location.origin) continue;
            const path = production ? url.pathname.replace(/^\/glorb\//, '/') : url.pathname;
            if ((production && !url.pathname.startsWith('/glorb/')) ||
                !/^\/(?:index\.html|engine\/(?:advanced|environment|live|live-processor|live-worker|monitor|organic|presets|router|sequencer|worker|zip)\.js)?$/.test(path)) continue;
            frames.push({filename:url.pathname, lineno:f.lineno, colno:f.colno, in_app:true});
          }
          const type = /^(Type|Range|Syntax|Reference|URI|Eval)?Error$/.test(exception.type)
            ? exception.type : 'Error';
          return {event_id:event.event_id, timestamp:event.timestamp, platform:'javascript',
            release, environment, tags:event.tags,
            exception:{values:[{type, value:event.tags.workflow, ...(frames.length ? {stacktrace:{frames}} : {})}]}};
        },
      });
      send = (error, tags) => sdk.captureException(error, {tags});
      for (const event of pending.splice(0)) send(...event);
      enableProblemReports(sdk);
    } catch { pending.length = 0; }
  };
  script.onerror = () => { pending.length = 0; count = 12; };
  document.head.appendChild(script);
})();
