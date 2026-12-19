import { createFileRoute } from "@tanstack/react-router";

import { verifyUser } from "@/lib/account.server";
import { requireOpenAiKey } from "@/lib/ai-gateway.server";

const MAX_BYTES = 12 * 1024 * 1024;

// If one way of asking is refused, the next one is tried.
const ATTEMPTS = [
  { model: "gpt-4o-mini-transcribe", stream: true },
  { model: "gpt-4o-mini-transcribe", stream: false },
  { model: "whisper-1", stream: false },
];

export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          await verifyUser(request.headers.get("authorization")?.replace(/^Bearer\s+/i, ""));
        } catch (error) {
          return new Response(error instanceof Error ? error.message : "Please sign in.", { status: 401 });
        }
        const form = await request.formData().catch(() => null);
        const file = form?.get("file");
        if (!(file instanceof File) || file.size < 1000) {
          return new Response("That recording was empty — please try again.", { status: 400 });
        }
        if (file.size > MAX_BYTES) {
          return new Response("That recording is too long.", { status: 413 });
        }

        const key = requireOpenAiKey();
        let lastStatus = 502;
        let lastDetail = "Couldn't understand that";

        for (const attempt of ATTEMPTS) {
          const upstream = new FormData();
          upstream.append("model", attempt.model);
          upstream.append("file", file, file.name || "recording.webm");
          if (attempt.stream) upstream.append("stream", "true");

          let response: Response;
          try {
            response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
              method: "POST",
              headers: { Authorization: `Bearer ${key}` },
              body: upstream,
              signal: request.signal,
            });
          } catch (error) {
            if (request.signal.aborted) return new Response(null, { status: 499 });
            console.error("Transcription request error:", error);
            lastDetail = "The voice service could not be reached.";
            continue;
          }

          if (response.ok && response.body) {
            if (attempt.stream) {
              return new Response(response.body, { headers: { "Content-Type": "text/event-stream" } });
            }
            const data = (await response.json().catch(() => ({}))) as { text?: string };
            return Response.json({ text: data.text ?? "" });
          }

          lastStatus = response.status;
          lastDetail = (await response.text().catch(() => "")) || lastDetail;
          console.error(`Transcription failed [${response.status}] with ${attempt.model}: ${lastDetail}`);
          // A wrong key or no credit will not be fixed by trying another way.
          if ([401, 403, 429].includes(response.status)) break;
        }

        return new Response(lastDetail, { status: lastStatus });
      },
    },
  },
});
