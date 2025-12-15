export type RecordResult = {
  blob: Blob;
  mimeType: string;
};

export type RecordingState = "inactive" | "loading" | "recording" | "paused";

export interface Recorder {
  start(): void;
  stop(): Promise<RecordResult>;
  pause(): void;
  resume(): void;
  checkpoint(): Promise<RecordResult>;
  state: RecordingState;
}

export interface RecorderFactory {
  create(recorder: MediaRecorder): Recorder;
}

