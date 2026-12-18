import { createFileRoute } from "@tanstack/react-router";

// The AI voice is switched off: the app now reads stories with the phone's own voice.
export const Route = createFileRoute("/api/speech")({
  server: {
    handlers: {
      POST: async () => new Response("Narration now uses the phone's own voice.", { status: 410 }),
    },
  },
});
