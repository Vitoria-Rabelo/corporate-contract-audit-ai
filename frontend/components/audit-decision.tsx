"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  exceptionId: string;
  status: "PENDING" | "CONFIRMED" | "REJECTED";
  canDecide: boolean;
}

const reasons = [
  { value: "FALSE_POSITIVE", label: "Falso positivo" },
  { value: "CONTRACT_EXCEPTION", label: "Exceção contratual" },
  { value: "INCORRECT_SOURCE_DATA", label: "Dados de origem incorretos" },
  { value: "DUPLICATE_ALERT", label: "Alerta duplicado" },
  { value: "OTHER", label: "Outro motivo" },
];

export default function AuditDecision({
  exceptionId,
  status,
  canDecide,
}: Props) {
  const router = useRouter();

  const [mode, setMode] = useState<"CONFIRM" | "REJECT" | null>(null);
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit() {
    if (!mode || loading || !canDecide || status !== "PENDING" || saved) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/audit-exceptions/${exceptionId}/decisions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            decision: mode,
            ...(mode === "REJECT" ? { reason } : {}),
            feedback: feedback.trim() || undefined,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(
          response.status === 409
            ? "Esta exceção já recebeu uma decisão."
            : "Não foi possível registrar a decisão.",
        );
      }

      setSaved(true);
      setMode(null);
      router.refresh();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Erro ao registrar a decisão.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold tracking-tight text-zinc-900">
        Decisão do auditor
      </h2>

      {status !== "PENDING" || saved ? (
        <p className="mt-3 text-sm text-zinc-500">
          {saved
            ? "Decisão registrada com sucesso."
            : status === "CONFIRMED"
              ? "Exceção confirmada."
              : "Exceção rejeitada."}
        </p>
      ) : !canDecide ? (
        <p className="mt-3 text-sm text-zinc-500">
          Seu perfil permite apenas consultar esta exceção.
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={loading}
              aria-pressed={mode === "REJECT"}
              onClick={() => {
                setMode("REJECT");
                setError("");
              }}
              className="rounded-xl border border-red-200 bg-white px-5 py-3 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
            >
              Rejeitar exceção
            </button>

            <button
              type="button"
              disabled={loading}
              aria-pressed={mode === "CONFIRM"}
              onClick={() => {
                setMode("CONFIRM");
                setError("");
              }}
              className="rounded-xl bg-violet-600 px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700 disabled:opacity-50"
            >
              Confirmar exceção
            </button>
          </div>

          {mode && (
            <form
              className="mt-5 space-y-4 border-t border-zinc-200 pt-5"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              {mode === "REJECT" && (
                <div>
                  <label
                    htmlFor="rejection-reason"
                    className="mb-2 block text-sm font-medium"
                  >
                    Motivo da rejeição
                  </label>

                  <select
                    id="rejection-reason"
                    required
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm"
                  >
                    <option value="">Selecione um motivo</option>
                    {reasons.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="decision-feedback"
                  className="mb-2 block text-sm font-medium"
                >
                  Observações
                </label>

                <textarea
                  id="decision-feedback"
                  rows={3}
                  maxLength={2000}
                  required={mode === "REJECT" && reason === "OTHER"}
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm outline-none focus:border-violet-500"
                />
              </div>

              <p className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
                A decisão será registrada permanentemente no histórico.
              </p>

              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setMode(null)}
                  className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm transition hover:bg-zinc-50"
                >
                  Cancelar
                </button>

                <button
                  disabled={loading}
                  className="rounded-xl bg-gradient-to-r from-violet-600 to-violet-700 px-5 py-2.5 text-sm font-medium text-white shadow-sm disabled:opacity-50"
                >
                  {loading ? "Salvando..." : "Registrar decisão"}
                </button>
              </div>
            </form>
          )}

          {error && (
            <p role="alert" className="mt-4 text-sm text-red-700">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
