// The worker owns expensive voice construction. This thread only consumes
// a fixed pool of stereo blocks and smooths controls at the device rate.
class GlorbLive extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.pos = 0;
    this.active = true;
    this.left = this.right = this.fade = 0;
    this.level = this.targetLevel = .65;
    this.alpha = this.targetAlpha = .8;
    this.drive = this.targetDrive = 1;
    this.smooth = 1-Math.exp(-1/(sampleRate*.01));
    this.port.onmessage = ({data}) => {
      if (data.port) return this.attach(data.port);
      if (data === 'stop') {
        this.active = false;
        this.stream?.close();
        return;
      }
      this.targetLevel = .45 + .004*data.energy;
      this.targetAlpha = 1-Math.exp(-2*Math.PI*350*50**(data.brightness/100)/sampleRate);
      this.targetDrive = 1 + .02*data.chaos;
    };
  }

  attach(port) {
    this.stream = port;
    port.onmessage = ({data}) => {
      // Keep playing queued blocks while the worker fills the new pattern.
      // Discarding all three here leaves just one block of headroom.
      const block = data.first || data;
      block.startsPattern = !!data.first;
      this.queue.push(block);
      // Prime before playback so the first worker refill has headroom too.
      if (!this.ready && this.queue.length >= 3) {
        this.ready = true;
        this.port.postMessage('ready');
      }
    };
    for (let i=0; i<4; i++) {
      const block = new Float32Array(4096);
      port.postMessage(block, [block.buffer]);
    }
  }

  recycle() {
    const block = this.queue.shift();
    this.pos = 0;
    this.stream.postMessage(block, [block.buffer]);
  }

  process(inputs, outputs) {
    if (!this.active) return false;
    if (!this.ready) return true;
    const [left,right] = outputs[0];
    for (let i=0; i<left.length; i++) {
      const block = this.queue[0];
      if (block && this.pos === 0 && block.startsPattern) this.fade = 0;
      if (this.queue[1]?.startsPattern && block.length-this.pos < sampleRate*.008) {
        this.fade = Math.min(this.fade, (block.length-this.pos)/(sampleRate*.008));
      }
      this.level += (this.targetLevel-this.level)*this.smooth;
      this.alpha += (this.targetAlpha-this.alpha)*this.smooth;
      this.drive += (this.targetDrive-this.drive)*this.smooth;
      this.fade = block ? Math.min(1,this.fade+1/(sampleRate*.004)) : 0;
      const l = block ? block[this.pos++]*this.fade : 0;
      const r = block ? block[this.pos++]*this.fade : 0;
      this.left += this.alpha*(l-this.left);
      this.right += this.alpha*(r-this.right);
      left[i] = this.level*Math.tanh(this.drive*this.left);
      right[i] = this.level*Math.tanh(this.drive*this.right);
      if (block && this.pos === block.length) this.recycle();
    }
    return true;
  }
}
registerProcessor('glorb-live', GlorbLive);
