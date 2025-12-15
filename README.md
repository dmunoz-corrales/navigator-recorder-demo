## Navigator Recorder Demo

A small React + Vite demo that uses the browser `MediaRecorder` API to record microphone audio and encode it as WAV. While recording, you can create **checkpoints** that slice out short audio clips without stopping the main recording, then play back both the full recording and individual checkpoints.

### Functionality

- **Start recording**: Requests microphone access and begins recording audio.
- **Pause / resume**: Temporarily pauses recording and then continues in the same file.
- **Create checkpoints**: While recording, captures the audio from the last checkpoint (or start) into a separate WAV clip.
- **Stop recording**: Finalizes the full recording and releases the microphone.
- **Playback**:
  - Full recording player.
  - List of checkpoint players, each as a separate audio element.

### Getting started

**Prerequisites**

- Node.js 18+ (recommended) and npm.

**Install dependencies**

```bash
cd /home/diego/projects/navigator-recorder-demo
npm install
```

**Run the dev server**

```bash
npm run dev
```

By default Vite serves on `http://localhost:5173` (the terminal output will show the exact URL). Open it in a browser that supports `MediaRecorder` (recent Chrome, Edge, or Firefox) and allow microphone access when prompted.


