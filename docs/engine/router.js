// Classic scripts work from both GitHub Pages subpaths and Flask.
(() => {
  const workerURL = new URL('worker.js', document.currentScript.src);

  function render(settings, signal) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(workerURL);
      const timeout = setTimeout(() => finish(reject, new Error('Render timed out')), 60000);
      function finish(callback, value) {
        clearTimeout(timeout);
        signal?.removeEventListener('abort', cancel);
        worker.terminate();
        callback(value);
      }
      function cancel() {
        finish(reject, new DOMException('Cancelled', 'AbortError'));
      }
      signal?.addEventListener('abort', cancel, {once: true});
      worker.onmessage = ({data}) => finish(resolve, data);
      worker.onerror = event => {
        event.preventDefault();
        finish(reject, event.error || new Error('Browser audio worker failed'));
      };
      worker.onmessageerror = () => finish(reject, new Error('Invalid worker message'));
      worker.postMessage(settings);
    });
  }

  window.glorbEngine = {
    supports(body) {
      return typeof Worker === 'function' &&
        ['glorb','retro','haptic','ui-pack','bell','bass','pinball','modem',
         'scifi','radio','glitch','foley','clockwork','glass','gamelan',
         'creature','cat','birds','insects','electricity','horror',
         'nature','weather','underwater','granular','lofi','cave','synth'].includes(body.preset ?? body.mode) &&
        ['continuous','arp','groove'].includes(body.playback ?? 'continuous');
    },
    // Live export needs only the file. Skip allocating a decoded playback buffer.
    async exportFile(body) {
      const {bytes, archive} = await render(body);
      return archive ? new Blob([archive], {type:'application/zip'})
                     : new Blob([bytes], {type:'audio/wav'});
    },
    async request(body, signal, context, fallback) {
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      if (this.supports(body)) {
        try {
          const {bytes, archive} = await render(body, signal);
          const blob = body.preview ? null : new Blob([bytes], {type: 'audio/wav'});
          const buffer = await context.decodeAudioData(bytes);
          return {buffer, blob, zip: archive && new Blob([archive], {type:'application/zip'})};
        } catch (error) {
          if (signal?.aborted || error.name === 'AbortError') throw error;
          console.warn('Local audio rendering failed.', error);
          try {
            const result = await fallback(body, signal);
            window.glorbMonitor?.report('worker', error);
            return result;
          } catch (fallbackError) {
            // Keep the user-facing fallback error and report the original source once.
            if (fallbackError instanceof Error && !fallbackError.cause) fallbackError.cause = error;
            throw fallbackError;
          }
        }
      }
      return fallback(body, signal);
    },
  };
})();
