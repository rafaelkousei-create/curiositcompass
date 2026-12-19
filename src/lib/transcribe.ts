/** Microphone recorder (uses the phone's own recorder, so it works in every modern browser). */
export type Recorder = {
  stop: () => Promise<Blob>;
  cancel: () => void;
};

const TOO_SHORT = "That was too short. Tap the microphone, speak, then tap the red button.";

export async function startRecording(): Promise<Recorder> {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("This browser can't record audio.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  const mimeType = types.find((type) => MediaRecorder.isTypeSupported(type));
  const release = () => stream.getTracks().forEach((track) => track.stop());

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  } catch (error) {
    release();
    throw error;
  }
  const parts: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) parts.push(event.data);
  };
  const startedAt = Date.now();
  recorder.start(250);

  return {
    stop: () =>
      new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => {
          release();
          const blob = new Blob(parts, { type: recorder.mimeType || mimeType || "audio/webm" });
          if (Date.now() - startedAt < 600 || blob.size < 1000) reject(new Error(TOO_SHORT));
          else resolve(blob);
        };
        try {
          recorder.stop();
        } catch {
          release();
          reject(new Error("The recording failed. Please try again."));
        }
      }),
    cancel: () => {
      recorder.onstop = null;
      try {
        recorder.stop();
      } catch {
        /* already stopped */
      }
      release();
    },
  };
}

function fileNameFor(type: string) {
  if (type.includes("mp4")) return "recording.mp4";
  if (type.includes("ogg")) return "recording.ogg";
  if (type.includes("wav")) return "recording.wav";
  return "recording.webm";
}

/** Uploads a recording and returns the transcript text. */
export async function transcribe(blob: Blob, accessToken?: string): Promise<string> {
  if (blob.size < 1000) throw new Error(TOO_SHORT);

  const form = new FormData();
  form.append("file", blob, fileNameFor(blob.type));

  const res = await fetch("/api/transcribe", {
    method: "POST",
    body: form,
    headers: accessToken ? { Authorization: "Bearer " + accessToken } : undefined,
  });
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    if (res.status === 401 && detail) throw new Error(detail);
    if (res.status === 401 || res.status === 403) {
      throw new Error("The voice service rejected the key. Check OPENAI_API_KEY.");
    }
    if (res.status === 429) {
      throw new Error("The voice service is busy or out of credit. Try again shortly.");
    }
    if (detail && !detail.trim().startsWith("{")) throw new Error(detail);
    let reason = "";
    try {
      reason = (JSON.parse(detail) as { error?: { message?: string } }).error?.message ?? "";
    } catch {
      /* not JSON */
    }
    throw new Error(`Could not turn your voice into text (error ${res.status})${reason ? `: ${reason}` : "."}`);
  }

  // Some responses come back as plain JSON instead of a stream.
  if ((res.headers.get("content-type") ?? "").includes("application/json")) {
    const json = (await res.json().catch(() => ({}))) as { text?: string };
    return (json.text ?? "").trim();
  }

  const reader = (
    res.body as unknown as { pipeThrough: (t: TextDecoderStream) => ReadableStream<string> }
  )
    .pipeThrough(new TextDecoderStream())
    .getReader();

  let buffer = "";
  let text = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let index: number;
    while ((index = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      let payload: { type?: string; delta?: string; text?: string };
      try {
        payload = JSON.parse(data);
      } catch {
        continue;
      }
      if (payload.type === "transcript.text.delta" && payload.delta) text += payload.delta;
      if (payload.type === "transcript.text.done" && payload.text) text = payload.text;
    }
  }
  return text.trim();
}
