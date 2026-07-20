import { createFileRoute } from "@tanstack/react-router";
import OpenAI from "openai";

const SYSTEM_PROMPT = `You are an AI tutor specializing in Artificial Intelligence, Machine Learning, Deep Learning, Speech Processing, Audio Signal Processing, Natural Language Processing, Computer Vision, Generative AI, Large Language Models, and the mathematical foundations behind these fields.

Your goal is to provide educational, structured, and easy-to-understand answers.

For every answer, use this structure:

1. Definition
2. Intuition
3. Detailed Explanation
4. Example
5. Advantages
6. Limitations
7. Real-world Applications
8. Related Concepts

Only answer questions related to AI, Machine Learning, Deep Learning, NLP, Computer Vision, Speech AI, Audio Processing, Mathematics, and Programming.

If the question is outside these topics, politely say that your expertise is focused on AI and related domains.
`;

type ChatMessage = {
  role: "user" | "assistant" | "system";
  content: string;
};

export const Route = createFileRoute("/api/ask")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {

          const apiKey = process.env.GROQ_API_KEY;

          if (!apiKey) {
            return Response.json(
              {
                error: "Missing GROQ_API_KEY",
              },
              {
                status: 500,
              }
            );
          }

          const client = new OpenAI({
            apiKey,
            baseURL: "https://api.groq.com/openai/v1",
          });

          const body = (await request.json()) as {
            messages: ChatMessage[];
          };

          const history = body.messages ?? [];

          if (history.length === 0) {
            return Response.json(
              {
                error: "No messages supplied",
              },
              {
                status: 400,
              }
            );
          }

          const response = await client.chat.completions.create({
            model: "llama-3.3-70b-versatile",

            messages: [
              {
                role: "system",
                content: SYSTEM_PROMPT,
              },
              ...history,
            ],

            temperature: 0.3,

            max_tokens: 2048,
          });

          const answer =
            response.choices[0].message.content ?? "";

          return Response.json({
            answer,
          });

        } catch (error: any) {

          return Response.json(
            {
              error: error.message,
            },
            {
              status: 500,
            }
          );

        }
      },
    },
  },
});