/**
 * AudioWorkletProcessor that records incoming audio and posts Float32 chunks
 * back to the main thread via MessagePort.
 *
 * Notes:
 * - This worklet is served from Next.js `public/` and loaded with:
 *   `audioContext.audioWorklet.addModule('/worklets/pcm-recorder-processor.js')`
 * - We keep output silent (zeros) to avoid feedback when connected to destination.
 */
class PcmRecorderProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [];
  }

  constructor() {
    super();
    this._chunkSize = 4096;
    this._offset = 0;
    this._buffer = new Float32Array(this._chunkSize);
  }

  /**
   * @param {Float32Array[][]} inputs
   * @param {Float32Array[][]} outputs
   */
  process(inputs, outputs) {
    // inputs: [inputIndex][channelIndex] => Float32Array(frames)
    const input = inputs && inputs[0] ? inputs[0] : null;
    const channel0 = input && input[0] ? input[0] : null;

    if (channel0 && channel0.length) {
      let i = 0;
      while (i < channel0.length) {
        const remaining = this._chunkSize - this._offset;
        const toCopy = Math.min(remaining, channel0.length - i);
        this._buffer.set(channel0.subarray(i, i + toCopy), this._offset);
        this._offset += toCopy;
        i += toCopy;

        if (this._offset >= this._chunkSize) {
          const chunk = this._buffer;
          // Transfer the underlying buffer for efficiency.
          this.port.postMessage(chunk, [chunk.buffer]);
          this._buffer = new Float32Array(this._chunkSize);
          this._offset = 0;
        }
      }
    }

    // Keep output silent to prevent feedback.
    const out = outputs && outputs[0] ? outputs[0] : null;
    if (out) {
      for (let ch = 0; ch < out.length; ch++) {
        out[ch].fill(0);
      }
    }

    return true;
  }
}

registerProcessor('pcm-recorder-processor', PcmRecorderProcessor);


