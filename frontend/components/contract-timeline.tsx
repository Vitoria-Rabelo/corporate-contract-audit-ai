import type { ContractTimeline } from "@/lib/audit-api";
import { formatDate, statusLabels } from "@/lib/audit-api";

const eventLabels: Record<string, string> = {
  ORIGINAL: "Contrato original",
  PRICE_ADJUSTMENT: "Reajuste",
  FINANCIAL_AMENDMENT: "Aditivo financeiro",
  EXTENSION: "Prorrogação",
  SUSPENSION: "Suspensão",
  RESUMPTION: "Retomada",
  EARLY_TERMINATION: "Rescisão",
};

const statusColors: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700",
  SUSPENDED: "bg-amber-50 text-amber-700",
  TERMINATED: "bg-red-50 text-red-700",
  EXPIRED: "bg-zinc-100 text-zinc-600",
  BEFORE_START: "bg-zinc-100 text-zinc-600",
};

export default function ContractTimelineView({
  timeline,
}: {
  timeline: ContractTimeline | null;
}) {
  const snapshot = timeline?.snapshot;

  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm">
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900">
            Timeline contratual
          </h2>

          <p className="mt-1 text-xs text-zinc-500">
            Competência: {formatDate(snapshot?.competenceDate)}
          </p>
        </div>

        {snapshot && (
          <span
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              statusColors[snapshot.status] ?? "bg-zinc-100 text-zinc-600"
            }`}
          >
            {statusLabels[snapshot.status] ?? snapshot.status}
          </span>
        )}
      </div>

      {!timeline ? (
        <p className="text-sm text-zinc-500">
          Não foi possível carregar a timeline contratual.
        </p>
      ) : !timeline.events.length ? (
        <p className="text-sm text-zinc-500">
          Nenhum evento contratual cadastrado.
        </p>
      ) : (
        <ol className="flex overflow-x-auto pb-3 pt-2">
          {timeline.events.map((event) => {
            const selected = event.id === timeline.snapshot.effectiveEventId;

            const applicable = timeline.snapshot.applicableEventIds.includes(
              event.id,
            );

            const future =
              event.effectiveDate.slice(0, 10) >
              timeline.snapshot.competenceDate.slice(0, 10);

            return (
              <li
                key={event.id}
                aria-current={selected ? "step" : undefined}
                className={`relative min-w-[175px] flex-1 border-t-2 pt-6 ${
                  selected
                    ? "border-violet-600"
                    : applicable
                      ? "border-violet-200"
                      : "border-zinc-200"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute -top-[7px] left-0 h-3 w-3 rounded-full ${
                    selected
                      ? "bg-violet-600 ring-4 ring-violet-100"
                      : applicable
                        ? "bg-violet-300"
                        : "bg-zinc-300"
                  }`}
                />

                <div
                  className={`mr-3 min-h-[122px] rounded-xl border p-4 ${
                    selected
                      ? "border-violet-200 bg-violet-50 shadow-sm"
                      : applicable
                        ? "border-zinc-200 bg-white"
                        : "border-zinc-100 bg-zinc-50"
                  }`}
                >
                  <p className="mb-2 text-xs text-zinc-500">
                    {formatDate(event.effectiveDate)}
                  </p>

                  <p className="text-sm font-semibold text-zinc-900">
                    {eventLabels[event.type] ?? event.type}
                  </p>

                  <p
                    className={`mt-3 text-xs ${
                      selected ? "font-medium text-violet-700" : "text-zinc-500"
                    }`}
                  >
                    {selected
                      ? "Último evento aplicável"
                      : applicable
                        ? "Aplicado à competência"
                        : future
                          ? "Evento futuro"
                          : "Não aplicável"}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
