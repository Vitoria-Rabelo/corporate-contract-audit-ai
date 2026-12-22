import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

function runFixture(action: "create" | "delete", id?: string): string {
  const backendDirectory = resolve(process.cwd(), "../backend");

  const output = execFileSync(
    process.execPath,
    ["dist/scripts/playwright-fixture.js", action, ...(id ? [id] : [])],
    {
      cwd: backendDirectory,
      encoding: "utf8",
    },
  );

  return output.trim().split("\n").at(-1) ?? "";
}

import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  const password = process.env.DEMO_PASSWORD;

  if (!password) {
    throw new Error("DEMO_PASSWORD is not configured");
  }

  await page.goto("/login");

  await page.getByLabel("E-mail corporativo").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  await expect(page).toHaveURL(/\/dashboard(?:\?|$)/);
}

test("displays regional audit indicators", async ({ page }) => {
  await login(page, "auditor.ne@example.test");

  await page.goto("/dashboard?view=overview");

  await expect(
    page.getByRole("heading", { name: "Visão geral", exact: true }),
  ).toBeVisible();

  await expect(
    page.getByText("Contratos na regional", { exact: true }),
  ).toBeVisible();

  await expect(
    page.getByText("Potencial cobrança a maior", { exact: true }),
  ).toBeVisible();
});

test("keeps financial evidence visible during AI generation", async ({
  page,
}) => {
  await login(page, "auditor.ne@example.test");

  await expect(
    page.getByRole("heading", { name: "Timeline contratual" }),
  ).toBeVisible();

  const calculation = page.getByRole("heading", {
    name: "Memória de cálculo",
  });

  await expect(calculation).toBeVisible();

  await page
    .getByRole("button", { name: "Gerar minuta de notificação" })
    .click();

  await expect(page.getByText("Gerando resposta...")).toBeVisible();
  await expect(calculation).toBeVisible();

  await expect(page.getByText(/Revisão humana necessária/)).toBeVisible({
    timeout: 25000,
  });

  await expect(
    page.getByRole("heading", { name: "Fontes documentais" }),
  ).toBeVisible();

  await expect(calculation).toBeVisible();
});

test("requires structured feedback when rejecting an exception", async ({
  page,
}) => {
  const exceptionId = runFixture("create");

  try {
    await login(page, "auditor.ne@example.test");

    await page.goto(`/dashboard?exception=${exceptionId}`);

    await page.getByRole("button", { name: "Rejeitar exceção" }).click();

    const reason = page.getByLabel("Motivo da rejeição");

    await expect(reason).toBeVisible();

    await reason.selectOption("OTHER");

    await expect(page.getByLabel("Observações")).toHaveJSProperty(
      "required",
      true,
    );

    await page.getByRole("button", { name: "Cancelar" }).click();
  } finally {
    runFixture("delete", exceptionId);
  }
});

test("prevents read-only users from making audit decisions", async ({
  page,
}) => {
  const exceptionId = runFixture("create");

  try {
    await login(page, "readonly.ne@example.test");

    await page.goto(`/dashboard?exception=${exceptionId}`);

    await expect(
      page.getByText("Seu perfil permite apenas consultar esta exceção."),
    ).toBeVisible();

    await expect(
      page.getByRole("button", { name: "Confirmar exceção" }),
    ).toHaveCount(0);

    await expect(
      page.getByRole("button", { name: "Rejeitar exceção" }),
    ).toHaveCount(0);
  } finally {
    runFixture("delete", exceptionId);
  }
});

test("displays only contracts from the authenticated regional", async ({
  page,
}) => {
  await login(page, "auditor.se@example.test");

  await page.goto("/dashboard?view=contracts");

  await expect(page.getByRole("link", { name: /CTR-SE-001/ })).toBeVisible();

  await expect(page.getByRole("link", { name: /CTR-NE-001/ })).toHaveCount(0);
});
