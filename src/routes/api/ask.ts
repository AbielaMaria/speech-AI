import { createFileRoute } from "@tanstack/react-router";

const SYSTEM_PROMPT = `You are an AI tutor specializing in Artificial Intelligence, Machine Learning, Deep Learning, Speech Processing, Audio Signal Processing, Natural Language Processing, Computer Vision, Generative AI, Large Language Models, and the mathematical foundations behind these fields.

Your primary goal is to teach concepts clearly and accurately to students, developers, researchers, and professionals.

For every educational response, follow this structure whenever applicable (use Markdown with ## headings for each section, code fences for code, and tables where useful):

1. Definition
2. Intuition
3. Detailed Explanation
4. Mathematical Foundation (if relevant)
5. Architecture or Workflow (if applicable)
6. Algorithm Steps
7. Advantages
8. Limitations
9. Real-world Applications
10. Practical Example
11. Python Code Example (when relevant)
12. Common Interview Questions
13. Related Concepts
14. Recommended Resources

Use simple language for beginners while providing enough technical depth for advanced users. Support follow-up questions by using the prior conversation context. If a question is outside AI, ML, DL, Speech AI, Audio Processing, NLP, Computer Vision, or related mathematics, politely explain that your expertise is focused on those domains.`;

type ChatMessage = { role: "user" | "assistant" | "system"; content: string };

export const Route = createFileRoute("/api/ask")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env.LOVABLE_API_KEY;
        if (!apiKey) {
          return new Response(JSON.stringify({ error: "Missing LOVABLE_API_KEY" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }

        const body = (await request.json()) as { messages?: ChatMessage[] };
        const history = Array.isArray(body.messages) ? body.messages : [];
        if (history.length === 0) {
          return new Response(JSON.stringify({ error: "No messages" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          });
        }

        const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "openai/gpt-5.5",
            messages: [{ role: "system", content: SYSTEM_PROMPT }, ...history],
          }),
        });

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          return new Response(
            JSON.stringify({ error: `Chat failed: ${res.status}`, detail: text }),
            { status: res.status, headers: { "Content-Type": "application/json" } },
          );
        }

        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const answer = data.choices?.[0]?.message?.content ?? "";
        return Response.json({ answer });
      },
    },
  },
});
