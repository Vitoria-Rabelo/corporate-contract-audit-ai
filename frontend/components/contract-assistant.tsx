"use client";

import { useEffect, useRef, useState } from "react";

interface AssistantResult {
  answer: string;
  notificationDraft: string | null;
  citations: {
    documentId: string;
    quote: string;
  }[];
  insufficientEvidence: boolean;
  provider: "mock" | "vertex";
  requiresHumanReview: boolean;
}

interface Props {
  contractId: string;
  exceptionId?: string;
  competenceDate?: string;
}

export default function ContractAssistant({
  contractId,
  exceptionId,
  competenceDate,
}: Props) {
  const [question, setQuestion] = useState("");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AssistantResult | null>(null);

  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  async function generate(purpose: "QA" | "NOTIFICATION") {
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError("");
    setText("");
    setResult(null);

    try {
      const response = await fetch(`/api/contracts/${contractId}/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          purpose,
          question:
            purpose === "NOTIFICATION"
              ? "Gere uma minuta de notificação para esta exceção."
              : question.trim(),
          exceptionId,
          competenceDate,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(
          response.status === 401
            ? "Sessão expirada. Entre novamente."
            : "Não foi possível iniciar o assistente.",
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let completed = false;

      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            break;
          }

          buffer += decoder.decode(value, { stream: true });

          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const lines = frame.split("\n");
            const event = lines.find((line) => line.startsWith("event: "));
            const data = lines.find((line) => line.startsWith("data: "));

            if (!event || !data) {
              continue;
            }

            const payload = JSON.parse(data.slice(6));

            if (event === "event: chunk") {
              setText((previous) => previous + payload.text);
            }

            if (event === "event: result") {
              setResult(payload);
              setText(
                purpose === "NOTIFICATION"
                  ? (payload.notificationDraft ?? payload.answer)
                  : payload.answer,
              );
              completed = true;
            }

            if (event === "event: error") {
              throw new Error(payload.message);
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      if (!completed) {
        throw new Error("A resposta foi interrompida.");
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(
          failure instanceof Error
            ? failure.message
            : "Falha na geração da resposta.",
        );
      }
    } finally {
      if (controllerRef.current === controller) {
        setLoading(false);
      }
    }
  }

  return (
    <section className="min-w-0 rounded-2xl border border-violet-200 bg-white p-5 shadow-sm">
      <header className="-mx-5 -mt-5 mb-5 rounded-t-2xl bg-gradient-to-br from-violet-700 to-[#32165e] p-5 text-white">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-lg"
          >
            ✦
          </div>

          <div>
            <h2 className="font-semibold text-white">Assistente contratual</h2>

            <p className="mt-1 text-xs text-violet-200">
              Consultas e minutas baseadas em evidências.
            </p>
          </div>
        </div>
      </header>

      {exceptionId && (
        <button
          disabled={loading}
          onClick={() => generate("NOTIFICATION")}
          className="mt-5 w-full rounded-xl bg-gradient-to-r from-violet-600 to-violet-700 px-4 py-3 text-sm font-medium text-white shadow-md shadow-violet-500/20 transition hover:brightness-110 disabled:opacity-50"
        >
          Gerar minuta de notificação
        </button>
      )}

      <form
        className="mt-5 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (question.trim()) {
            generate("QA");
          }
        }}
      >
        <label htmlFor="contract-question" className="text-sm font-medium">
          Pergunte sobre o contrato
        </label>

        <textarea
          id="contract-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={1000}
          rows={3}
          placeholder="Qual preço estava vigente na competência?"
          className="w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-100"
        />

        <button
          disabled={loading || !question.trim()}
          className="w-full rounded-xl border border-violet-200 px-4 py-3 text-sm font-medium text-violet-700 transition hover:bg-violet-50 disabled:opacity-50"
        >
          Enviar pergunta
        </button>
      </form>

      {loading && (
        <div className="mt-5 flex items-center gap-3 rounded-xl bg-violet-50 p-4 text-sm text-violet-700">
          <span className="h-2 w-2 animate-pulse rounded-full bg-violet-600" />
          Gerando resposta...
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
          {text && " A resposta exibida está incompleta."}
        </p>
      )}

      {text && (
        <div
          aria-live="polite"
          className="mt-5 whitespace-pre-wrap break-words rounded-xl border border-violet-100 bg-violet-50/40 p-4 text-sm leading-7 text-zinc-700"
        >
          {text}
        </div>
      )}

      {result && (
        <div className="mt-5 space-y-3">
          <p className="text-xs font-medium text-violet-700">
            {result.provider === "mock" ? "Modo demonstrativo" : "Gemini"}
            {" · "}Revisão humana necessária
          </p>

          {result.insufficientEvidence && (
            <p
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800"
            >
              Evidências insuficientes. A resposta precisa de verificação
              adicional.
            </p>
          )}

          {result.citations.length > 0 && (
            <h3 className="text-xs font-semibold text-zinc-700">
              Fontes documentais
            </h3>
          )}

          {result.citations.map((citation, index) => (
            <blockquote
              key={`${citation.documentId}-${index}`}
              className="rounded-r-lg border-l-2 border-violet-400 bg-zinc-50 p-3 text-xs leading-6 text-zinc-600"
            >
              {citation.quote}

              <footer className="mt-2 break-all text-[10px] text-zinc-500">
                Documento: {citation.documentId}
              </footer>
            </blockquote>
          ))}
        </div>
      )}
    </section>
  );
}
