"use client";

import { useState, type FormEvent } from "react";
import { api, type ApiUser } from "./api";
import { LogoMark } from "./icons";
import { PrimaryButton } from "./ui";

export function AuthScreen({ onAuthed }: { onAuthed: (u: ApiUser) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("demo@mailbox.test");
  const [password, setPassword] = useState("Demo1234!");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res =
        mode === "login"
          ? await api.login(email.trim(), password)
          : await api.register(name.trim(), email.trim(), password);
      onAuthed(res.data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-lg border border-border-subtle bg-white px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none";

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-app px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-[0_2px_12px_rgba(0,0,0,0.12)]">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <LogoMark size={40} />
          <h1 className="text-2xl font-normal text-text-primary">Mailbox</h1>
          <p className="text-sm text-text-secondary">
            {mode === "login" ? "Sign in to your simulated mailbox" : "Create a simulated mailbox account"}
          </p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          {mode === "register" ? (
            <div>
              <label htmlFor="auth-name" className="mb-1 block text-xs font-medium text-text-secondary">Display name</label>
              <input id="auth-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Rivera" autoComplete="name" required />
            </div>
          ) : null}
          <div>
            <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-text-secondary">Email</label>
            <input id="auth-email" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@mailbox.test" autoComplete="email" required />
          </div>
          <div>
            <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-text-secondary">Password</label>
            <input id="auth-password" type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode === "login" ? "current-password" : "new-password"} required />
          </div>
          {error ? (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>
          ) : null}
          <PrimaryButton type="submit" loading={busy} className="mt-1 w-full py-2.5">
            {mode === "login" ? "Sign in" : "Create account"}
          </PrimaryButton>
        </form>

        <p className="mt-5 text-center text-sm text-text-secondary">
          {mode === "login" ? "New here? " : "Already have an account? "}
          <button
            type="button"
            className="font-medium text-accent hover:underline"
            onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(null); }}
          >
            {mode === "login" ? "Create account" : "Sign in"}
          </button>
        </p>

        <div className="mt-6 rounded-lg bg-bg-hover px-3 py-2.5 text-xs leading-relaxed text-text-secondary">
          <p className="font-medium text-text-primary">Demo account (seeded)</p>
          <p>demo@mailbox.test · Demo1234!</p>
          <p className="mt-1">All mail is simulated locally — no real email is ever sent.</p>
        </div>
      </div>
    </div>
  );
}
