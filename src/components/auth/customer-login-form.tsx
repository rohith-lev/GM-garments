"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, LockKeyhole, Mail, ShieldCheck, Smartphone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { ApiFailure, ApiSuccess } from "@/lib/utils/api";

type RequestResponse = {
  identifier: string;
  channel: "SMS" | "EMAIL";
  expiresAt: string;
  devCode?: string;
};

export function CustomerLoginForm({ next = "/account" }: { next?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [identifier, setIdentifier] = React.useState("");
  const [code, setCode] = React.useState("");
  const [requested, setRequested] = React.useState<RequestResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function requestCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFieldError(null);

    try {
      const response = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const payload = (await response.json()) as
        | ApiSuccess<RequestResponse>
        | ApiFailure;

      if (!response.ok || !payload.ok) {
        const message = payload.ok ? "Could not send the code." : payload.error.message;
        setError(message);
        setFieldError(payload.ok ? null : payload.error.fields?.identifier?.[0] ?? null);
        return;
      }

      setRequested(payload.data);
      toast({ title: "Verification code sent", variant: "success" });
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFieldError(null);

    try {
      const response = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: requested?.identifier ?? identifier, code }),
      });
      const payload = (await response.json()) as ApiSuccess<unknown> | ApiFailure;

      if (!response.ok || !payload.ok) {
        const message = payload.ok ? "Could not verify the code." : payload.error.message;
        setError(message);
        setFieldError(payload.ok ? null : payload.error.fields?.code?.[0] ?? null);
        return;
      }

      toast({ title: "Signed in", variant: "success" });
      router.push(next.startsWith("/") ? next : "/account");
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (requested) {
    return (
      <form onSubmit={verifyCode} className="space-y-4" noValidate>
        <button
          type="button"
          onClick={() => {
            setRequested(null);
            setCode("");
            setError(null);
          }}
          className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Change {requested.channel === "EMAIL" ? "email" : "phone number"}
        </button>

        <div className="rounded-control border border-line bg-page p-3 text-sm text-ink">
          <p className="font-medium">Enter the 6-digit code</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            {requested.channel === "EMAIL" ? (
              <Mail aria-hidden="true" className="size-3.5" />
            ) : (
              <Smartphone aria-hidden="true" className="size-3.5" />
            )}
            Sent to {requested.identifier}
          </p>
        </div>

        {requested.devCode ? (
          <div className="rounded-control border border-gold/40 bg-primary-soft p-3 text-sm">
            <p className="font-semibold text-ink">Development code</p>
            <p className="mt-0.5 font-mono text-lg tracking-[0.25em] text-ink">{requested.devCode}</p>
            <p className="mt-1 text-xs text-muted">
              Visible only when OTP development mode is enabled.
            </p>
          </div>
        ) : null}

        <Input
          label="Verification code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          error={fieldError ?? undefined}
          required
        />

        {error ? (
          <p className="text-xs font-medium text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="w-full" loading={loading} disabled={code.length !== 6}>
          <ShieldCheck aria-hidden="true" className="size-4" />
          Verify and continue
        </Button>

        <button
          type="button"
          onClick={() => {
            setRequested(null);
            setCode("");
            setError(null);
          }}
          className="min-h-11 w-full text-center text-xs font-semibold text-muted hover:text-ink"
        >
          Resend code
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={requestCode} className="space-y-4" noValidate>
      <Input
        label="Phone number or email"
        type="text"
        autoComplete="tel email"
        placeholder="98765 43210"
        value={identifier}
        onChange={(event) => setIdentifier(event.target.value)}
        error={fieldError ?? undefined}
        hint="We will send a one-time code. No password needed."
        required
      />

      {error ? (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <Button type="submit" className="w-full" loading={loading}>
        <LockKeyhole aria-hidden="true" className="size-4" />
        Send verification code
      </Button>

      <p className="text-center text-xs leading-5 text-muted">
        By continuing, you agree to our{" "}
        <a href="/policies/terms" className="font-medium text-ink underline underline-offset-2">
          Terms
        </a>{" "}
        and{" "}
        <a href="/policies/privacy" className="font-medium text-ink underline underline-offset-2">
          Privacy Policy
        </a>
        .
      </p>
    </form>
  );
}
