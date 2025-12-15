import { useEffect, useRef, useState } from "react";
import {
  type RecordResult,
  type Recorder,
  type RecordingState,
} from "./Recorder";
import { NavigatorRecorderFactory } from "./NavigatorRecorder";
import { WavAudioEncoder } from "./WavAudioEncoder";

type PlaybackItem = {
  id: string;
  url: string;
};

export function App() {
  const [isSupported, setIsSupported] = useState(false);
  const [recorderState, setRecorderState] =
    useState<RecordingState>("inactive");
  const [fullRecording, setFullRecording] = useState<PlaybackItem | null>(null);
  const [checkpoints, setCheckpoints] = useState<PlaybackItem[]>([]);
  const [elapsedTime, setElapsedTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recorderRef = useRef<Recorder | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setIsSupported(
      typeof navigator !== "undefined" &&
      !!navigator.mediaDevices &&
      typeof window !== "undefined" &&
      "MediaRecorder" in window
    );
  }, []);

  useEffect(() => {
    if (recorderState === "recording") {
      timerRef.current = window.setInterval(() => {
        setElapsedTime((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [recorderState]);

  function formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  }

  function createUrlFromResult(result: RecordResult): string {
    return URL.createObjectURL(result.blob);
  }

  async function startRecording() {
    if (!isSupported || recorderState === "recording") {
      return;
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mediaRecorder = new MediaRecorder(stream);
    const audioEncoder = new WavAudioEncoder();
    const factory = new NavigatorRecorderFactory(audioEncoder);
    const recorder = factory.create(mediaRecorder);

    mediaRecorderRef.current = mediaRecorder;
    recorderRef.current = recorder;
    setRecorderState("recording");
    setElapsedTime(0);
    recorder.start();
  }

  async function stopRecording() {
    if (!recorderRef.current) {
      return;
    }

    const result = await recorderRef.current.stop();
    const url = createUrlFromResult(result);
    setFullRecording({ id: String(Date.now()), url });
    setRecorderState("inactive");

    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stream
        .getTracks()
        .forEach((track) => track.stop());
      mediaRecorderRef.current = null;
    }
    recorderRef.current = null;
  }

  async function createCheckpoint() {
    if (!recorderRef.current || recorderState !== "recording") {
      return;
    }

    const result = await recorderRef.current.checkpoint();
    const url = createUrlFromResult(result);
    const id = String(Date.now());
    setCheckpoints((current) => [...current, { id, url }]);
  }

  function togglePauseResume() {
    if (!recorderRef.current) {
      return;
    }

    if (recorderState === "recording") {
      recorderRef.current.pause();
      setRecorderState("paused");
      return;
    }

    if (recorderState === "paused") {
      recorderRef.current.resume();
      setRecorderState("recording");
    }
  }

  if (!isSupported) {
    return (
      <div style={{ padding: 16, fontSize: 16, fontFamily: "system-ui, sans-serif" }}>
        <p>Browser does not support audio recording.</p>
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 16,
        padding: 16,
        fontFamily: "system-ui, sans-serif",
        fontSize: 16,
        maxWidth: 800,
        margin: "0 auto",
      }}
    >
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          onClick={startRecording}
          disabled={recorderState === "recording" || recorderState === "paused"}
          style={{ padding: "8px 16px", fontSize: 14 }}
        >
          Start
        </button>
        <button
          type="button"
          onClick={togglePauseResume}
          disabled={recorderState === "inactive"}
          style={{ padding: "8px 16px", fontSize: 14 }}
        >
          {recorderState === "paused" ? "Resume" : "Pause"}
        </button>
        <button
          type="button"
          onClick={createCheckpoint}
          disabled={recorderState !== "recording"}
          style={{ padding: "8px 16px", fontSize: 14 }}
        >
          Checkpoint
        </button>
        <button
          type="button"
          onClick={stopRecording}
          disabled={recorderState === "inactive"}
          style={{ padding: "8px 16px", fontSize: 14 }}
        >
          Stop
        </button>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 14,
            fontWeight: "bold",
            color: recorderState === "recording" ? "red" : "#333",
            marginLeft: 8,
          }}
        >
          {formatTime(elapsedTime)}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 24,
          alignItems: "flex-start",
        }}
      >
        <div>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
            Full Recording
          </div>
          {fullRecording ? (
            <audio controls src={fullRecording.url} style={{ width: "100%", height: 40 }} />
          ) : (
            <div style={{ fontSize: 14, color: "#666" }}>No recording yet</div>
          )}
        </div>

        <div>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
            Checkpoints
          </div>
          {checkpoints.length === 0 ? (
            <div style={{ fontSize: 14, color: "#666" }}>No checkpoints yet</div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              {checkpoints.map((checkpoint, index) => (
                <div
                  key={checkpoint.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                  }}
                >
                  <div style={{ fontSize: 14, color: "#666" }}>
                    #{index + 1}
                  </div>
                  <audio
                    controls
                    src={checkpoint.url}
                    style={{ width: "100%", height: 40 }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


