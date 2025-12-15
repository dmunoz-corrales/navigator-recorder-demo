import type {
  RecordResult,
  Recorder,
  RecorderFactory,
  RecordingState,
} from "./Recorder";
import type { AudioEncoder } from "./AudioEncoder";

export class NavigatorRecorder implements Recorder {
  private chunks: Array<Blob> = [];
  private checkPointChunks: Array<Blob> = [];
  private lastCheckpointTime: number = 0;
  private recorder: MediaRecorder;
  private readonly audioEncoder: AudioEncoder;

  public constructor(recorder: MediaRecorder, audioEncoder: AudioEncoder) {
    this.recorder = recorder;
    this.audioEncoder = audioEncoder;
    this.addNewChunks(recorder);
  }

  public get state(): RecordingState {
    return this.recorder.state as RecordingState;
  }

  public start(): void {
    this.recorder.start();
  }

  public stop(): Promise<RecordResult> {
    const promise = new Promise<RecordResult>((resolve, reject) => {
      this.recorder.onstop = () => {
        this.createAudioURLFromChunks().then(resolve).catch(reject);
      };
      this.recorder.onerror = (event) => {
        const anyEvent = event as unknown as { error?: unknown };
        reject(anyEvent.error || event);
      };
    });
    this.recorder.stop();
    return promise;
  }

  public pause(): void {
    if (this.recorder.state === "recording") {
      this.recorder.pause();
    }
  }

  public resume(): void {
    if (this.recorder.state === "paused") {
      this.recorder.resume();
    }
  }

  public async checkpoint(): Promise<RecordResult> {
    return new Promise<RecordResult>((resolve, reject) => {
      const dataHandler = (event: BlobEvent) => {
        this.recorder.removeEventListener("dataavailable", dataHandler);

        // Ensure the latest chunk is included if it wasn't added by the main listener yet
        if (
          this.checkPointChunks.length === 0 ||
          this.checkPointChunks[this.checkPointChunks.length - 1] !== event.data
        ) {
          this.checkPointChunks.push(event.data);
        }

        this.createAudioSliceFromChunks(this.checkPointChunks)
          .then(resolve)
          .catch(reject);
      };

      this.recorder.addEventListener("dataavailable", dataHandler);
      this.recorder.requestData();
    });
  }

  private addNewChunks(recorder: MediaRecorder) {
    recorder.addEventListener("dataavailable", (event) => {
      this.chunks.push(event.data);
      this.checkPointChunks.push(event.data);
    });
  }

  private async createAudioURLFromChunks(): Promise<RecordResult> {
    const chunks = this.chunks;
    this.chunks = [];
    return this.createAudioFromChunks(chunks);
  }

  private async createAudioSliceFromChunks(
    chunks: Array<Blob>
  ): Promise<RecordResult> {
    const mimeType = this.recorder.mimeType;
    const blob = new Blob(chunks, { type: mimeType });

    const { blob: encodedBlob, duration } = await this.audioEncoder.encodeSlice(
      blob,
      this.lastCheckpointTime
    );
    this.lastCheckpointTime = duration;
    return { blob: encodedBlob, mimeType: encodedBlob.type };
  }

  private async createAudioFromChunks(
    chunks: Array<Blob>
  ): Promise<RecordResult> {
    const mimeType = this.recorder.mimeType;
    const blob = new Blob(chunks, { type: mimeType });
    const encodedBlob = await this.audioEncoder.encode(blob);
    return { blob: encodedBlob, mimeType: encodedBlob.type };
  }
}

export class NavigatorRecorderFactory implements RecorderFactory {
  private readonly audioEncoder: AudioEncoder;

  constructor(audioEncoder: AudioEncoder) {
    this.audioEncoder = audioEncoder;
  }

  public create(recorder: MediaRecorder): Recorder {
    return new NavigatorRecorder(recorder, this.audioEncoder);
  }
}

