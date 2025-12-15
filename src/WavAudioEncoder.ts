import type { AudioEncoder } from "./AudioEncoder";

interface WindowWithWebkitAudioContext extends Window {
  webkitAudioContext?: typeof AudioContext;
}

export class WavAudioEncoder implements AudioEncoder {
  async encode(blob: Blob): Promise<Blob> {
    const { blob: encodedBlob } = await this.encodeSlice(blob, 0);
    return encodedBlob;
  }

  async encodeSlice(
    blob: Blob,
    startTime: number
  ): Promise<{ blob: Blob; duration: number }> {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioContextClass =
      window.AudioContext ||
      (window as WindowWithWebkitAudioContext).webkitAudioContext;
    const audioContext = new AudioContextClass();
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    // Resample to 16kHz and downmix to mono using OfflineAudioContext
    const targetSampleRate = 16000;
    const targetChannels = 1;

    const fullDuration = audioBuffer.duration;
    const sliceDuration = Math.max(0, fullDuration - startTime);
    const targetLength = Math.max(
      1,
      Math.ceil(sliceDuration * targetSampleRate)
    );

    const offlineContext = new OfflineAudioContext(
      targetChannels,
      targetLength,
      targetSampleRate
    );

    const source = offlineContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(offlineContext.destination);
    source.start(0, startTime);

    const renderedBuffer = await offlineContext.startRendering();

    const wavBuffer = this.audioBufferToWav(renderedBuffer);
    return {
      blob: new Blob([wavBuffer], { type: "audio/wav" }),
      duration: fullDuration,
    };
  }

  private audioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const format = 1; // PCM
    const bitDepth = 16;

    const result = buffer.getChannelData(0);

    return this.encodeWAV(result, numChannels, sampleRate, format, bitDepth);
  }

  private encodeWAV(
    samples: Float32Array,
    numChannels: number,
    sampleRate: number,
    format: number,
    bitDepth: number
  ) {
    const bytesPerSample = bitDepth / 8;
    const blockAlign = numChannels * bytesPerSample;

    const buffer = new ArrayBuffer(44 + samples.length * bytesPerSample);
    const view = new DataView(buffer);

    /* RIFF identifier */
    this.writeString(view, 0, "RIFF");
    /* RIFF chunk length */
    view.setUint32(4, 36 + samples.length * bytesPerSample, true);
    /* RIFF type */
    this.writeString(view, 8, "WAVE");
    /* format chunk identifier */
    this.writeString(view, 12, "fmt ");
    /* format chunk length */
    view.setUint32(16, 16, true);
    /* sample format (raw) */
    view.setUint16(20, format, true);
    /* channel count */
    view.setUint16(22, numChannels, true);
    /* sample rate */
    view.setUint32(24, sampleRate, true);
    /* byte rate (sample rate * block align) */
    view.setUint32(28, sampleRate * blockAlign, true);
    /* block align (channel count * bytes per sample) */
    view.setUint16(32, blockAlign, true);
    /* bits per sample */
    view.setUint16(34, bitDepth, true);
    /* data chunk identifier */
    this.writeString(view, 36, "data");
    /* data chunk length */
    view.setUint32(40, samples.length * bytesPerSample, true);

    this.floatTo16BitPCM(view, 44, samples);

    return buffer;
  }

  private floatTo16BitPCM(
    output: DataView,
    offset: number,
    input: Float32Array
  ) {
    for (let i = 0; i < input.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, input[i]));
      output.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
  }

  private writeString(view: DataView, offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }
}

