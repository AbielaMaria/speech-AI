import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AI Voice Tutor — Ask ML, DL, NLP & Speech AI questions by voice" },
      {
        name: "description",
        content:
          "Ask any Machine Learning, Deep Learning, NLP, Computer Vision, or Speech AI question by voice or text and get a structured, in-depth explanation from an AI tutor.",
      },
      { property: "og:title", content: "AI Voice Tutor for ML, DL, NLP & Speech AI" },
      {
        property: "og:description",
        content:
          "Voice-first AI tutor for Machine Learning, Deep Learning, NLP, Computer Vision, and Speech AI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

type ChatMessage = { role: "user" | "assistant"; content: string };

function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime =
        MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : MediaRecorder.isTypeSupported("audio/mp4")
            ? "audio/mp4"
            : "";
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        void transcribeAndSend(blob);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);
    } catch (e) {
      setError("Microphone access denied or unavailable.");
      console.error(e);
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    setRecording(false);
  }

  async function transcribeAndSend(blob: Blob) {
    if (blob.size < 1024) {
      setError("Recording was too short. Please try again.");
      return;
    }
    setTranscribing(true);
    setError(null);
    try {
      const form = new FormData();
      const ext = blob.type.includes("mp4") ? "mp4" : "webm";
      form.append("file", new File([blob], `recording.${ext}`, { type: blob.type }));
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok) throw new Error(data.error ?? `Transcription failed (${res.status})`);
      const text = (data.text ?? "").trim();
      if (!text) {
        setError("Could not hear anything. Please try again.");
        return;
      }
      await sendQuestion(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transcription failed.");
    } finally {
      setTranscribing(false);
    }
  }

  async function sendQuestion(question: string) {
    const next: ChatMessage[] = [...messages, { role: "user", content: question }];
    setMessages(next);
    setInput("");
    setThinking(true);
    setError(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = (await res.json()) as { answer?: string; error?: string };
      if (!res.ok) {
        if (res.status === 429) throw new Error("Rate limit reached. Please wait and try again.");
        if (res.status === 402)
          throw new Error("AI credits exhausted. Please add credits in workspace billing.");
        throw new Error(data.error ?? `Request failed (${res.status})`);
      }
      setMessages([...next, { role: "assistant", content: data.answer ?? "" }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setThinking(false);
    }
  }

  function speak(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[#`*_>]/g, ""));
    u.rate = 1.0;
    window.speechSynthesis.speak(u);
  }

  const busy = recording || transcribing || thinking;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted">
      <header className="border-b border-border/60 backdrop-blur-sm sticky top-0 bg-background/70 z-10">
        <div className="mx-auto max-w-4xl px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary text-primary-foreground grid place-items-center font-bold">
              AI
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">Voice AI Tutor</h1>
              <p className="text-xs text-muted-foreground">
                ML · DL · NLP · CV · Speech AI · Math
              </p>
            </div>
          </div>
          {messages.length > 0 && (
            <button
              onClick={() => setMessages([])}
              className="text-xs px-3 py-1.5 rounded-md border border-border hover:bg-accent transition"
            >
              New chat
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pb-40 pt-6">
        {messages.length === 0 && (
          <section className="text-center py-10">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Ask any AI question — with your voice.
            </h2>
            <p className="mt-3 text-muted-foreground max-w-2xl mx-auto">
              A voice-first tutor for Machine Learning, Deep Learning, NLP, Computer Vision, and
              Speech AI. Tap the mic and ask anything from "Explain attention" to "Compare Whisper
              and Wav2Vec2".
            </p>
            <div className="mt-6 grid sm:grid-cols-3 gap-3 max-w-2xl mx-auto">
              {[
                "Explain the transformer architecture",
                "How does gradient descent work?",
                "Compare Whisper and Wav2Vec2",
              ].map((s) => (
                <button
                  key={s}
                  onClick={() => void sendQuestion(s)}
                  disabled={busy}
                  className="text-left text-sm p-3 rounded-lg border border-border hover:bg-accent transition disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </section>
        )}

        <div ref={scrollRef} className="space-y-6">
          {messages.map((m, i) => (
            <div
              key={i}
              className={
                m.role === "user"
                  ? "flex justify-end"
                  : "flex justify-start"
              }
            >
              <div
                className={
                  m.role === "user"
                    ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary text-primary-foreground px-4 py-3 whitespace-pre-wrap"
                    : "max-w-[95%] w-full rounded-2xl rounded-bl-sm bg-card border border-border px-5 py-4"
                }
              >
                {m.role === "assistant" ? (
                  <>
                    <div className="prose prose-sm sm:prose-base dark:prose-invert max-w-none prose-headings:mt-4 prose-headings:mb-2 prose-pre:bg-muted prose-pre:text-foreground prose-code:before:content-none prose-code:after:content-none">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => speak(m.content)}
                        className="text-xs px-2 py-1 rounded border border-border hover:bg-accent"
                      >
                        🔊 Speak
                      </button>
                      <button
                        onClick={() => window.speechSynthesis?.cancel()}
                        className="text-xs px-2 py-1 rounded border border-border hover:bg-accent"
                      >
                        ⏹ Stop
                      </button>
                    </div>
                  </>
                ) : (
                  m.content
                )}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-sm bg-card border border-border px-4 py-3 text-sm text-muted-foreground">
                <span className="inline-flex gap-1">
                  <span className="animate-bounce">·</span>
                  <span className="animate-bounce [animation-delay:150ms]">·</span>
                  <span className="animate-bounce [animation-delay:300ms]">·</span>
                </span>{" "}
                Thinking
              </div>
            </div>
          )}
        </div>
      </main>

      <div className="fixed bottom-0 inset-x-0 border-t border-border/60 bg-background/90 backdrop-blur">
        <div className="mx-auto max-w-4xl px-4 py-4">
          {error && (
            <div className="mb-2 text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-md px-3 py-2">
              {error}
            </div>
          )}
          {(recording || transcribing) && (
            <div className="mb-2 text-xs text-muted-foreground">
              {recording ? "🎙️ Recording… tap the mic to stop." : "Transcribing your audio…"}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = input.trim();
              if (!q || busy) return;
              void sendQuestion(q);
            }}
            className="flex items-end gap-2"
          >
            <button
              type="button"
              onClick={recording ? stopRecording : startRecording}
              disabled={transcribing || thinking}
              className={
                (recording
                  ? "bg-destructive text-destructive-foreground animate-pulse"
                  : "bg-primary text-primary-foreground hover:opacity-90") +
                " h-12 w-12 shrink-0 rounded-full grid place-items-center transition disabled:opacity-50"
              }
              aria-label={recording ? "Stop recording" : "Start recording"}
              title={recording ? "Stop recording" : "Start recording"}
            >
              {recording ? "■" : "🎙"}
            </button>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  const q = input.trim();
                  if (q && !busy) void sendQuestion(q);
                }
              }}
              rows={1}
              placeholder="Ask about ML, DL, NLP, CV, Speech AI… (or press the mic)"
              className="flex-1 resize-none rounded-xl border border-input bg-background px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring min-h-12 max-h-40"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="h-12 px-5 rounded-xl bg-primary text-primary-foreground font-medium hover:opacity-90 disabled:opacity-50 transition"
            >
              Send
            </button>
          </form>
          <p className="mt-2 text-[11px] text-muted-foreground text-center">
            Educational use only. Not medical, legal, or financial advice.
          </p>
        </div>
      </div>
    </div>
  );
}
