import {
  type AuditException,
  exceptionLabels,
  formatMoney,
  formatDate,
  statusLabels,
} from "@/lib/audit-api";

function readDecimal(details: unknown, key: string): string | null {
  if (!details || typeof details !== "object") {
    return null;
  }

  const value = (details as Record<string, unknown>)[key];

  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value)) {
    return value;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return null;
}

export default function AuditEvidence({
  exception,
}: {
  exception: AuditException;
}) {
  const details =
    "calculationDetails" in exception ? exception.calculationDetails : null;

  const quantity = readDecimal(details, "quantity");
  const expectedUnitPrice = readDecimal(details, "expectedUnitPrice");
  const chargedUnitPrice = readDecimal(details, "chargedUnitPrice");

  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900">
            {exceptionLabels[exception.type] ?? exception.title}
          </h2>

          <p className="mt-1 text-xs text-zinc-500">
            Competência: {formatDate(exception.competenceDate)}
          </p>
        </div>

        <span
          className={`rounded-full px-3 py-1.5 text-xs font-medium ${
            exception.status === "CONFIRMED"
              ? "bg-emerald-50 text-emerald-700"
              : exception.status === "REJECTED"
                ? "bg-zinc-100 text-zinc-600"
                : "bg-amber-50 text-amber-700"
          }`}
        >
          {statusLabels[exception.status] ?? exception.status}
        </span>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
          <h3 className="mb-5 text-sm font-semibold text-zinc-900">
            Memória de cálculo
          </h3>

          <div className="space-y-5">
            <div>
              <p className="text-xs text-zinc-500">Valor esperado</p>

              <p className="mt-1 text-xl font-semibold tracking-tight text-zinc-900 tabular-nums">
                {formatMoney(exception.expectedAmount)}
              </p>

              {quantity && expectedUnitPrice && (
                <p className="mt-2 text-xs text-zinc-500">
                  {quantity.replace(".", ",")} × R${" "}
                  {expectedUnitPrice.replace(".", ",")}
                </p>
              )}
            </div>

            <div className="border-t border-zinc-200 pt-4">
              <p className="text-xs text-zinc-500">Valor faturado</p>

              <p className="mt-1 text-xl font-semibold tracking-tight text-zinc-900 tabular-nums">
                {formatMoney(exception.chargedAmount)}
              </p>

              {quantity && chargedUnitPrice && (
                <p className="mt-2 text-xs text-zinc-500">
                  {quantity.replace(".", ",")} × R${" "}
                  {chargedUnitPrice.replace(".", ",")}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-red-100 bg-red-50 p-4">
              <p className="text-xs font-medium text-red-600">
                Divergência identificada
              </p>

              <p className="mt-2 text-2xl font-semibold tracking-tight text-red-700 tabular-nums">
                {formatMoney(exception.differenceAmount)}
              </p>
            </div>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-zinc-200 p-4">
          <h3 className="mb-5 text-sm font-semibold text-zinc-900">
            Evidência jurídica
          </h3>

          {exception.clauseReference && (
            <span className="mb-4 inline-flex rounded-lg bg-violet-50 px-3 py-2 text-xs font-medium text-violet-700">
              {exception.clauseReference}
            </span>
          )}

          {exception.clauseText ? (
            <blockquote className="whitespace-pre-wrap wrap-break-word rounded-r-xl border-l-4 border-violet-400 bg-violet-50/60 p-4 text-sm leading-relaxed text-zinc-700">
              {exception.clauseText}
            </blockquote>
          ) : (
            <p className="rounded-xl bg-zinc-50 p-4 text-sm text-zinc-500">
              Não há evidência jurídica vinculada a esta exceção.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
