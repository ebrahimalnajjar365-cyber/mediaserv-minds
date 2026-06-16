"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/client";

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();

  const [email, setEmail] = useState("admin@mediaserv.test");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    setError("");

    try {
      const user = await api<{ role: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      const next = params.get("next");
      router.push(next || (user.role === "ADMIN" ? "/admin" : "/dashboard"));
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen grid place-items-center px-4">
      <div className="card w-full max-w-sm p-7">
        <div className="text-xl font-bold tracking-wide">
          MEDIASERV <span style={{ color: "var(--purp)" }}>MINDS</span>
        </div>

        <p className="text-muted text-xs mt-1 mb-6 font-mono">
          BOOKING PORTAL · SIGN IN
        </p>

        <label className="text-xs text-muted">Email</label>
        <input
          className="fi mt-1 mb-3"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />

        <label className="text-xs text-muted">Password</label>
        <input
          className="fi mt-1 mb-4"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
        />

        {error && (
          <p className="text-xs mb-3" style={{ color: "var(--red)" }}>
            {error}
          </p>
        )}

        <button
          className="btn btn-primary w-full"
          onClick={submit}
          disabled={loading}
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>

        <p className="text-[11px] text-muted mt-5 leading-relaxed">
          Seed logins — admin@mediaserv.test / admin12345 ·
          team@mediaserv.test / team12345
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginContent />
    </Suspense>
  );
}
