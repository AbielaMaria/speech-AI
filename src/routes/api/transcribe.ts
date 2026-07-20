import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/transcribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const inbound = await request.formData();

          const file = inbound.get("file");

          if (!(file instanceof File)) {
            return new Response(
              JSON.stringify({
                error: "Missing audio file",
              }),
              {
                status: 400,
                headers: {
                  "Content-Type": "application/json",
                },
              }
            );
          }

          const formData = new FormData();
          formData.append("file", file);

          const response = await fetch(
            "http://127.0.0.1:8000/transcribe",
            {
              method: "POST",
              body: formData,
            }
          );

          if (!response.ok) {
            const error = await response.text();

            return new Response(
              JSON.stringify({
                error: "Whisper transcription failed",
                detail: error,
              }),
              {
                status: response.status,
                headers: {
                  "Content-Type": "application/json",
                },
              }
            );
          }

          const data = await response.json();

          return Response.json({
            text: data.text,
          });

        } catch (err: any) {

          return new Response(
            JSON.stringify({
              error: err.message,
            }),
            {
              status: 500,
              headers: {
                "Content-Type": "application/json",
              },
            }
          );
        }
      },
    },
  },
});