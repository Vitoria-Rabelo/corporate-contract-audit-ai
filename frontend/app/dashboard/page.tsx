import { BrandLogo } from "@/components/brand-logo";
import AuditOverview from "@/components/audit-overview";
import ContractAssistant from "@/components/contract-assistant";
import AuditDecision from "@/components/audit-decision";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import {
  getAuditJson,
  formatMoney,
  formatDate,
  statusLabels,
  roleLabels,
  exceptionLabels,
  type Paginated,
  type Contract,
  type AuditException,
  type ContractTimeline,
  type FinancialSnapshot,
} from "@/lib/audit-api";
import ContractTimelineView from "@/components/contract-timeline";
import AuditEvidence from "@/components/audit-evidence";

type DashboardProps = {
  searchParams: Promise<{
    view?: string;
    exception?: string;
    contract?: string;
  }>;
};

async function DashboardContent({ searchParams }: DashboardProps) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;
  const contractView = params.view === "contracts";
  const overviewView = params.view === "overview";

  const [contracts, exceptions] = overviewView
    ? ([null, null] as const)
    : await Promise.all([
        getAuditJson<Paginated<Contract>>("/contracts?limit=100"),
        getAuditJson<Paginated<AuditException>>("/audit-exceptions?limit=100"),
      ]);

  const selectedException = contractView
    ? null
    : (exceptions?.data.find((item) => item.id === params.exception) ??
      exceptions?.data[0] ??
      null);

  const selectedContract =
    contracts?.data.find(
      (item) => item.id === (selectedException?.contractId ?? params.contract),
    ) ??
    contracts?.data[0] ??
    null;

  const contractId = selectedException?.contractId ?? selectedContract?.id;

  const today = new Date().toISOString().slice(0, 10);

  const competenceDate =
    selectedException?.competenceDate?.slice(0, 10) ?? today;

  const [timeline, financial] = contractId
    ? await Promise.all([
        getAuditJson<ContractTimeline>(
          `/contracts/${contractId}/timeline?competenceDate=${competenceDate}`,
        ),
        getAuditJson<FinancialSnapshot>(
          `/contracts/${contractId}/financial?asOfDate=${today}`,
        ),
      ])
    : [null, null];

  const metrics = [
    {
      label: "Teto vigente",
      value: formatMoney(financial?.effectiveCeiling),
    },
    {
      label: "Faturamento líquido",
      value: formatMoney(financial?.netInvoiced),
    },
    {
      label: "Saldo disponível",
      value: formatMoney(financial?.remainingBalance),
    },
    {
      label: "Divergência",
      value: formatMoney(selectedException?.differenceAmount),
    },
  ];

  return (
    <div className="min-h-screen bg-[#f5f4f8] text-zinc-900 lg:flex lg:items-start">
      <aside className="flex flex-col gap-8 bg-gradient-to-b from-[#291a46] to-[#180f2c] p-5 text-white lg:sticky lg:top-0 lg:h-screen lg:w-[248px] lg:shrink-0 lg:overflow-y-auto">
        <BrandLogo dark />

        <nav className="flex flex-wrap gap-2 lg:flex-col">
          <Link
            href="/dashboard?view=overview"
            aria-current={overviewView ? "page" : undefined}
            className={`rounded-xl px-4 py-3 text-sm font-medium transition ${
              overviewView
                ? "bg-violet-600 text-white shadow-lg shadow-violet-900/30"
                : "text-violet-200 hover:bg-white/10 hover:text-white"
            }`}
          >
            Visão geral
          </Link>

          <Link
            href="/dashboard"
            aria-current={!overviewView && !contractView ? "page" : undefined}
            className={`rounded-xl px-4 py-3 text-sm font-medium transition ${
              !overviewView && !contractView
                ? "bg-violet-600 text-white shadow-lg shadow-violet-900/30"
                : "text-violet-200 hover:bg-white/10 hover:text-white"
            }`}
          >
            Cockpit de auditoria
          </Link>

          <Link
            href="/dashboard?view=contracts"
            aria-current={contractView ? "page" : undefined}
            className={`rounded-xl px-4 py-3 text-sm font-medium transition ${
              contractView
                ? "bg-violet-600 text-white shadow-lg shadow-violet-900/30"
                : "text-violet-200 hover:bg-white/10 hover:text-white"
            }`}
          >
            Contratos
          </Link>
        </nav>

        <div className="border-t border-white/10 pt-5 lg:mt-auto">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-500/20 text-sm font-semibold text-violet-200">
              {user.name.slice(0, 1).toUpperCase()}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">
                {user.name}
              </p>
              <p className="mt-1 text-xs text-violet-300">
                {roleLabels[user.role] ?? user.role}
              </p>
            </div>
          </div>

          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              className="mt-5 w-full rounded-xl border border-white/10 px-3 py-2.5 text-sm text-violet-200 transition hover:bg-white/10"
            >
              Sair
            </button>
          </form>
        </div>
      </aside>

      {overviewView ? (
        <AuditOverview />
      ) : (
        <main className="min-w-0 flex-1 p-5 lg:p-8">
          <header className="mb-7">
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">
              {contractView ? "Contratos" : "Auditoria contratual"}
            </h1>

            <p className="mt-2 text-sm text-zinc-500">
              {selectedException?.contract.code ??
                selectedContract?.code ??
                "Nenhum contrato selecionado"}
              {timeline && (
                <>
                  {" · "}
                  {statusLabels[timeline.snapshot.status] ??
                    timeline.snapshot.status}
                </>
              )}
            </p>
          </header>

          {(!contracts || !exceptions) && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              Não foi possível carregar todos os dados da auditoria.
            </div>
          )}

          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => (
              <div
                key={metric.label}
                className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm p-5"
              >
                <p className="text-xs font-medium text-zinc-500">
                  {metric.label}
                </p>

                <p className="mt-3 text-lg font-semibold tracking-tight">
                  {metric.value}
                </p>
              </div>
            ))}
          </div>

          {financial && (
            <p className="mb-4 text-xs text-zinc-500">
              Posição financeira em {formatDate(financial.asOfDate)}
            </p>
          )}

          <div className="grid items-start gap-5 xl:grid-cols-[260px_minmax(0,1fr)]">
            <section className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm p-4">
              <h2 className="mb-4 text-sm font-semibold">
                {contractView ? "Contratos" : "Exceções"}
              </h2>

              {contractView ? (
                <div className="space-y-2">
                  {contracts?.data.map((contract) => (
                    <Link
                      key={contract.id}
                      href={`/dashboard?view=contracts&contract=${contract.id}`}
                      className={`block rounded-lg border p-3 ${
                        contract.id === contractId
                          ? "border-violet-300 bg-violet-50 ring-1 ring-violet-100"
                          : "border-zinc-200 transition hover:border-violet-300 hover:bg-violet-50/50"
                      }`}
                    >
                      <p className="text-sm font-medium">{contract.code}</p>
                      <p className="mt-1 text-xs text-zinc-500">
                        {contract.categoryCode}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {!exceptions?.data.length && (
                    <p className="text-sm text-zinc-500">
                      Nenhuma exceção encontrada.
                    </p>
                  )}

                  {exceptions?.data.map((exception) => (
                    <Link
                      key={exception.id}
                      href={`/dashboard?exception=${exception.id}`}
                      className={`block rounded-lg border p-3 ${
                        exception.id === selectedException?.id
                          ? "border-violet-300 bg-violet-50 ring-1 ring-violet-100"
                          : "border-zinc-200 transition hover:border-violet-300 hover:bg-violet-50/50"
                      }`}
                    >
                      <p className="text-xs text-zinc-500">
                        {exception.contract.code}
                      </p>

                      <p className="mt-1 text-sm font-medium">
                        {exceptionLabels[exception.type] ?? exception.title}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-zinc-500">
                          {statusLabels[exception.status]}
                        </span>

                        <span className="text-xs font-semibold">
                          {formatMoney(exception.differenceAmount)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <div className="min-w-0 space-y-5">
              {contractId && <ContractTimelineView timeline={timeline} />}

              <div
                className={`grid items-start gap-5 ${
                  selectedException
                    ? "2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
                    : ""
                }`}
              >
                {selectedException && (
                  <AuditEvidence exception={selectedException} />
                )}

                {contractId && (
                  <ContractAssistant
                    key={`${contractId}-${selectedException?.id ?? ""}`}
                    contractId={contractId}
                    exceptionId={selectedException?.id}
                    competenceDate={competenceDate}
                  />
                )}
              </div>

              {selectedException && (
                <AuditDecision
                  key={selectedException.id}
                  exceptionId={selectedException.id}
                  status={selectedException.status}
                  canDecide={user.role === "AUDITOR"}
                />
              )}
            </div>
          </div>
        </main>
      )}
    </div>
  );
}

export default function DashboardPage(props: DashboardProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-zinc-50">
          <p className="text-sm text-zinc-500">Carregando auditoria...</p>
        </main>
      }
    >
      <DashboardContent {...props} />
    </Suspense>
  );
}
