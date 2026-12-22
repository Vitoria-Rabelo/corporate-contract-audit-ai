"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "../../components/brand-logo";

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message ?? "Falha na autenticação.");
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Não foi possível conectar ao servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      className="relative isolate flex min-h-screen items-center justify-center overflow-hidden px-6 py-12"
      style={{
        background:
          "radial-gradient(ellipse at 15% 15%, #8b5cf6 0%, transparent 45%), radial-gradient(ellipse at 85% 85%, #6d28d9 0%, transparent 45%), linear-gradient(135deg, #312e81, #190d38 65%, #4c1d95)",
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-48 h-[550px] w-[550px] rounded-full border border-white/20 bg-white/5 shadow-2xl"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -right-32 h-[600px] w-[600px] rounded-full border border-violet-300/20 bg-violet-400/10 shadow-2xl"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[10%] top-[12%] h-44 w-44 rotate-12 rounded-[40px] border border-white/15 bg-white/5 shadow-2xl backdrop-blur-sm"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[15%] left-[12%] h-32 w-32 -rotate-12 rounded-[32px] border border-white/15 bg-white/5 shadow-2xl backdrop-blur-sm"
      />

      <section className="relative z-10 w-full max-w-md rounded-3xl border border-white/50 bg-white p-8 shadow-[0_32px_100px_-20px_rgba(16,5,45,0.65)] sm:p-10">
        <BrandLogo />

        <div className="my-8 h-px bg-zinc-200" />

        <div className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Acesse sua conta
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-zinc-500">
            Plataforma de auditoria contratual corporativa.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-zinc-700"
            >
              E-mail corporativo
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              placeholder="usuario@empresa.com"
              required
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-100"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-zinc-700"
            >
              Senha
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Digite sua senha"
              required
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-900 outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-100"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-violet-700 px-4 py-3 font-medium text-white shadow-lg shadow-violet-500/25 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 active:scale-[0.98] disabled:opacity-60"
          >
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </section>
    </main>
  );
}
