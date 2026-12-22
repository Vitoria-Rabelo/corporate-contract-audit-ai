import Link from "next/link";
import { getAuditJson, formatMoney, exceptionLabels } from "@/lib/audit-api";

interface Summary {
  contractCount: number;
  total: number;
  pendingCount: number;
  reviewRate: number;
  pendingOvercharge: string;
  pendingUndercharge: string;
  byStatus: {
    status: string;
    count: number;
  }[];
  bySeverity: {
    severity: string;
    count: number;
  }[];
  priorities: {
    id: string;
    title: string;
    type: string;
    severity: string;
    differenceAmount: string;
    contract: {
      code: string;
    };
  }[];
}

const statusConfig = [
  {
    key: "PENDING",
    label: "Pendentes",
    color: "bg-amber-400",
  },
  {
    key: "CONFIRMED",
    label: "Confirmadas",
    color: "bg-emerald-500",
  },
  {
    key: "REJECTED",
    label: "Rejeitadas",
    color: "bg-zinc-400",
  },
];

const severityConfig = [
  {
    key: "CRITICAL",
    label: "Crítica",
    color: "bg-red-600",
  },
  {
    key: "HIGH",
    label: "Alta",
    color: "bg-orange-500",
  },
  {
    key: "MEDIUM",
    label: "Média",
    color: "bg-amber-400",
  },
  {
    key: "LOW",
    label: "Baixa",
    color: "bg-emerald-500",
  },
];

function Distribution({
  title,
  items,
  total,
}: {
  title: string;
  items: {
    label: string;
    count: number;
    color: string;
  }[];
  total: number;
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-6">
      <h2 className="mb-6 font-semibold">{title}</h2>

      <div className="space-y-5">
        {items.map((item) => (
          <div key={item.label}>
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-zinc-600">{item.label}</span>
              <span className="font-medium">{item.count}</span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
              <div
                className={`h-full rounded-full ${item.color}`}
                style={{
                  width: `${total ? (item.count / total) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function AuditOverview() {
  const summary = await getAuditJson<Summary>("/audit-exceptions/summary");

  if (!summary) {
    return (
      <main className="flex-1 p-8">
        <h1 className="text-2xl font-semibold">Visão geral</h1>
        <p role="alert" className="mt-4 text-sm text-red-700">
          Não foi possível carregar os indicadores.
        </p>
      </main>
    );
  }

  const metrics = [
    {
      title: "Contratos na regional",
      value: String(summary.contractCount),
    },
    {
      title: "Exceções pendentes",
      value: String(summary.pendingCount),
    },
    {
      title: "Potencial cobrança a maior",
      value: formatMoney(summary.pendingOvercharge),
    },
    {
      title: "Taxa de revisão",
      value: `${summary.reviewRate}%`,
    },
  ];

  return (
    <main className="min-w-0 flex-1 p-5 lg:p-8">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Visão geral</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Indicadores de auditoria da sua regional.
        </p>
      </header>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <div
            key={metric.title}
            className="rounded-xl border border-zinc-200 bg-white p-5"
          >
            <p className="text-xs font-medium text-zinc-500">{metric.title}</p>

            <p className="mt-3 text-2xl font-semibold tracking-tight">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Distribution
          title="Situação das exceções"
          total={summary.total}
          items={statusConfig.map((item) => ({
            ...item,
            count:
              summary.byStatus.find((status) => status.status === item.key)
                ?.count ?? 0,
          }))}
        />

        <Distribution
          title="Pendências por severidade"
          total={summary.pendingCount}
          items={severityConfig.map((item) => ({
            ...item,
            count:
              summary.bySeverity.find(
                (severity) => severity.severity === item.key,
              )?.count ?? 0,
          }))}
        />
      </div>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="font-semibold">Prioridades de auditoria</h2>

        <p className="mt-1 text-xs text-zinc-500">
          Maiores divergências pendentes de cobrança a maior.
        </p>

        {!summary.priorities.length ? (
          <p className="mt-6 text-sm text-zinc-500">
            Nenhuma pendência prioritária encontrada.
          </p>
        ) : (
          <div className="mt-5 divide-y divide-zinc-100">
            {summary.priorities.map((item) => (
              <Link
                key={item.id}
                href={`/dashboard?exception=${item.id}`}
                className="flex items-center justify-between gap-4 py-4 hover:text-violet-700"
              >
                <div>
                  <p className="text-sm font-medium">{item.contract.code}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {exceptionLabels[item.type] ?? item.title}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-semibold">
                    {formatMoney(item.differenceAmount)}
                  </p>
                  <p className="mt-1 text-xs text-violet-600">Analisar</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
