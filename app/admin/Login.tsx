"use client";

import * as React from "react";

export function Login({ ready }: { ready: boolean }) {
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState(ready ? "" : "ADMIN_PASSWORD is not set in Vercel.");
  const [busy, setBusy] = React.useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) return window.location.reload();
      setError((await res.json().catch(() => ({}))).error ?? "Couldn't sign in.");
    } catch {
      setError("No connection.");
    }
    setBusy(false);
  }

  return (
    <main className="ad-login">
      <form onSubmit={submit}>
        <h1 className="display">Shop sign in</h1>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={busy || !password}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
