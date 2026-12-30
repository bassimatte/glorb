// Shared by the Pages and Flask players. Generate remains available even
// when this script or an AudioWorklet module cannot load.
(() => {
  const base = document.currentScript.src;
  const button = document.getElementById('btn-live');
  if (!window.AudioWorkletNode || !window.Worker || !window.glorbEngine) return;
  button.style.display = 'inline-block';
  let module;
  const label = () => isPack() ? 'Export ZIP' : 'Export WAV';

  function stop(message = 'live stopped') {
    if (!live) return;
    const {worker, node, timer} = live;
    live = null;
    clearTimeout(timer);
    worker?.terminate();
    if (node) {
      node.port.postMessage('stop');
      node.disconnect();
      node.port.close();
    }
    analyser?.disconnect();
    if (vizActive) {
      vizActive = false;
      vizOverlay.classList.remove('active');
    }
    stopPlayback();
    button.textContent = '▶ Live';
    button.setAttribute('aria-pressed','false');
    btnGen.textContent = 'Generate';
    btnViz.style.display = 'none';
    if (generated && generated.settings === JSON.stringify(renderSettings())) {
      audioBuffer = generated.buffer;
      drawWaveform(audioBuffer, 1);
      btnPlay.style.display = btnViz.style.display = btnDl.style.display = 'inline-block';
    } else drawIdle();
    setStatus(message);
  }

  async function exportTake() {
    const body = renderSettings();
    btnGen.disabled = true;
    setStatus('rendering a new take…', 'active');
    try {
      const file = await glorbEngine.exportFile(body);
      const extension = file.type === 'application/zip' ? '.zip' : '.wav';
      const name = 'glorb_' + body.preset + '_' + Date.now() + extension;
      triggerDownload(URL.createObjectURL(file), name);
      setStatus(live ? 'live · take exported' : 'take exported');
    } catch (error) {
      window.glorbMonitor?.report('export', error);
      setStatus('export failed · try Generate after stopping Live', 'error');
    } finally {
      btnGen.disabled = false;
    }
  }

  button.addEventListener('click', async () => {
    if (live) return stop();
    if (btnGen.disabled) return;
    stopPlayback();
    audioBuffer = previewKey = null;
    drawIdle();
    btnPlay.style.display = btnViz.style.display = btnDl.style.display = 'none';
    button.textContent = '■ Stop Live';
    button.setAttribute('aria-pressed','true');
    btnGen.textContent = label();
    setStatus('starting live audio…', 'active');
    const session = live = {exportTake, update() {}};
    function fail(error) {
      if (live !== session) return;
      window.glorbMonitor?.report('playback', error?.error || error);
      stop('live audio unavailable · use Generate');
    }
    session.timer = setTimeout(fail, 10000);
    try {
      unlockAudio();
      module ??= audioCtx.audioWorklet.addModule(new URL('live-processor.js', base))
        .catch(error => { module = null; throw error; });
      await module;
      if (live !== session) return;
      const worker = session.worker = new Worker(new URL('live-worker.js',base));
      worker.onerror = fail;
      const {port1,port2} = new MessageChannel();
      const node = session.node = new AudioWorkletNode(audioCtx, 'glorb-live', {
        numberOfInputs:0, numberOfOutputs:1, outputChannelCount:[2],
      });
      node.port.postMessage({port:port1}, [port1]);
      node.onprocessorerror = fail;
      node.port.onmessage = () => {
        if (live !== session) return;
        clearTimeout(session.timer);
        isPlaying = true;
        btnViz.style.display = 'inline-block';
        startBgAnim();
        setStatus('live · export renders a new take', 'active');
      };
      analyser = audioCtx.createAnalyser();
      analyser.connect(audioCtx.destination);
      node.connect(analyser);
      let previous;
      session.update = () => {
        const settings = renderSettings();
        const {energy, brightness, chaos, duration, quality, ...pattern} = settings;
        const key = JSON.stringify(pattern);
        node.port.postMessage({energy, brightness, chaos});
        if (previous === undefined) {
          worker.postMessage({port:port2, rate:audioCtx.sampleRate, settings, reset:true}, [port2]);
        } else worker.postMessage({settings, reset:key !== previous});
        previous = key;
        btnGen.textContent = label();
      };
      session.update();
    } catch (error) { fail(error); }
  });
  window.addEventListener('pagehide', () => stop());
})();
