/** Reads stories aloud with the phone's own built-in voice (no cost, no internet needed for the voice). */

// Chrome can drop an utterance before it finishes if nothing holds on to it, so keep them here.
const alive = new Set<SpeechSynthesisUtterance>();

function synth(): SpeechSynthesis | null {
  return typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
}

/** Call from a tap handler so the browser allows later automatic speech (needed on iPhone). */
export function unlockAudio() {
  const s = synth();
  if (!s) return;
  try {
    const utterance = new SpeechSynthesisUtterance(" ");
    utterance.volume = 0;
    s.speak(utterance);
  } catch {
    /* not supported */
  }
}

export function pauseAudio() {
  synth()?.pause();
}

export function resumeAudio() {
  synth()?.resume();
}

/** Waits (up to one second) for the phone to list its voices. */
function voicesReady(s: SpeechSynthesis): Promise<void> {
  if (s.getVoices().length > 0) return Promise.resolve();
  return new Promise((resolve) => {
    const finish = () => {
      s.removeEventListener("voiceschanged", finish);
      resolve();
    };
    s.addEventListener("voiceschanged", finish);
    setTimeout(finish, 1000);
  });
}

/** Picks the nicest English voice the phone has. */
function pickVoice(s: SpeechSynthesis): SpeechSynthesisVoice | null {
  const english = s.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith("en"));
  if (english.length === 0) return null;
  const score = (voice: SpeechSynthesisVoice) => {
    const name = voice.name.toLowerCase();
    let points = 0;
    if (/premium|enhanced|natural|neural/.test(name)) points += 4;
    if (/samantha|daniel|karen|moira|serena|google (us|uk) english|aria|jenny|guy/.test(name)) points += 2;
    if (voice.localService) points += 1;
    if (voice.lang === "en-US" || voice.lang === "en-GB") points += 1;
    return points;
  };
  return [...english].sort((a, b) => score(b) - score(a))[0] ?? null;
}

/** Cuts text into short pieces at sentence ends; long utterances can stop early on some phones. */
function pieces(text: string, max = 220): string[] {
  const sentences = text.match(/[^.!?;]+[.!?;]*\s*/g) ?? [text];
  const parts: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (current && current.length + sentence.length > max) {
      parts.push(current.trim());
      current = "";
    }
    current += sentence;
  }
  if (current.trim()) parts.push(current.trim());
  return parts.length > 0 ? parts : [text];
}

export async function speak(text: string, signal?: AbortSignal): Promise<void> {
  const s = synth();
  if (!s) throw new Error("This phone can't read text aloud.");
  await voicesReady(s);
  if (signal?.aborted) return;
  const voice = pickVoice(s);
  const parts = pieces(text);

  await new Promise<void>((resolve, reject) => {
    let index = 0;
    let finished = false;
    const finish = (error?: Error) => {
      if (finished) return;
      finished = true;
      signal?.removeEventListener("abort", onAbort);
      if (error) reject(error);
      else resolve();
    };
    const onAbort = () => {
      s.cancel();
      finish();
    };
    signal?.addEventListener("abort", onAbort);

    const next = () => {
      if (finished) return;
      if (index >= parts.length) return finish();
      const utterance = new SpeechSynthesisUtterance(parts[index++]);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = "en-US";
      }
      alive.add(utterance);
      utterance.onend = () => {
        alive.delete(utterance);
        next();
      };
      utterance.onerror = (event) => {
        alive.delete(utterance);
        if (event.error === "canceled" || event.error === "interrupted") return finish();
        finish(new Error("The phone's voice could not speak this. Check the phone's text-to-speech settings."));
      };
      s.speak(utterance);
    };
    next();
  });
}
