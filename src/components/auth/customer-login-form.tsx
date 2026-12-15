"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, LockKeyhole, Mail, ShieldCheck, Smartphone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { sanitizeRelativeRedirect } from "@/lib/security/redirect";
import type { ApiFailure, ApiSuccess } from "@/lib/utils/api";

type RequestResponse = {
  identifier: string;
  channel: "SMS" | "EMAIL";
  expiresAt: string;
  devCode?: string;
  deliveryWarning?: string;
};

export function CustomerLoginForm({ next = "/account" }: { next?: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [identifier, setIdentifier] = React.useState("");
  const [secondaryEmail, setSecondaryEmail] = React.useState("");
  const [code, setCode] = React.useState("");
  const [requested, setRequested] = React.useState<RequestResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [phoneError, setPhoneError] = React.useState<string | null>(null);
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [resendCooldown, setResendCooldown] = React.useState(0);

  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  function validateInputs(): boolean {
    let valid = true;
    setPhoneError(null);
    setEmailError(null);
    setError(null);

    const rawPhone = identifier.trim();
    if (/[a-zA-Z@]/.test(rawPhone)) {
      setPhoneError("Enter a valid 10-digit Indian mobile number (not an email).");
      valid = false;
    } else {
      const digits = rawPhone.replace(/[^\d]/g, "");
      const tenDigit =
        digits.length === 12 && digits.startsWith("91")
          ? digits.slice(2)
          : digits.length === 11 && digits.startsWith("0")
            ? digits.slice(1)
            : digits;
      if (!/^[6-9]\d{9}$/.test(tenDigit)) {
        setPhoneError("Enter a valid 10-digit Indian mobile number.");
        valid = false;
      }
    }

    const rawEmail = secondaryEmail.trim();
    if (rawEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        setEmailError("Enter a valid email address (not a mobile number).");
        valid = false;
      }
    }

    return valid;
  }

  async function requestCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateInputs()) return;

    setLoading(true);
    setError(null);
    setFieldError(null);

    try {
      const response = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          ...(secondaryEmail.trim() ? { email: secondaryEmail.trim() } : {}),
        }),
      });
      const payload = (await response.json()) as
        | ApiSuccess<RequestResponse>
        | ApiFailure;

      if (!response.ok || !payload.ok) {
        const message = payload.ok ? "Could not send the code." : payload.error.message;
        setError(message);
        if (!payload.ok) {
          setPhoneError(payload.error.fields?.identifier?.[0] ?? null);
          setEmailError(payload.error.fields?.email?.[0] ?? null);
        }
        return;
      }

      setRequested(payload.data);
      setResendCooldown(30);
      if (payload.data.devCode) {
        setCode(payload.data.devCode);
      }
      toast({ title: "Verification code ready", variant: "success" });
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
        body: JSON.stringify({
          identifier: requested?.identifier ?? identifier,
          code,
          ...(secondaryEmail.trim() ? { email: secondaryEmail.trim() } : {}),
        }),
      });
      const payload = (await response.json()) as ApiSuccess<unknown> | ApiFailure;

      if (!response.ok || !payload.ok) {
        const message = payload.ok ? "Could not verify the code." : payload.error.message;
        setError(message);
        setFieldError(payload.ok ? null : payload.error.fields?.code?.[0] ?? null);
        return;
      }

      toast({ title: "Signed in", variant: "success" });
      const safeNext = sanitizeRelativeRedirect(next, "/account");
      router.push(safeNext);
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

        {requested.deliveryWarning ? (
          <div className="rounded-control border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
            <p className="font-bold flex items-center gap-1.5 text-amber-800">
              <AlertTriangle className="size-4 shrink-0 text-amber-600" />
              SMS Gateway Notice (Fast2SMS)
            </p>
            <p className="leading-relaxed">{requested.deliveryWarning}</p>
            {requested.devCode && (
              <p className="mt-1 font-semibold text-amber-900">
                You can use the login code below to test and sign in immediately!
              </p>
            )}
          </div>
        ) : null}

        {requested.devCode ? (
          <div className="rounded-control border border-gold/60 bg-amber-50/70 p-3.5 text-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-charcoal">Login Code</p>
              <button
                type="button"
                onClick={() => setCode(requested.devCode || "")}
                className="text-[11px] font-bold text-gold-dark hover:underline cursor-pointer"
              >
                Auto-fill
              </button>
            </div>
            <p className="mt-1 font-mono text-2xl font-black tracking-[0.25em] text-ink">{requested.devCode}</p>
            <p className="mt-1 text-xs text-muted">
              Enter this 6-digit code below to sign in.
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
          disabled={loading || resendCooldown > 0}
          onClick={async () => {
            setError(null);
            setLoading(true);
            try {
              const response = await fetch("/api/auth/otp/request", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  identifier: identifier.trim(),
                  ...(secondaryEmail.trim() ? { email: secondaryEmail.trim() } : {}),
                }),
              });
              const payload = (await response.json()) as ApiSuccess<RequestResponse> | ApiFailure;
              if (!response.ok || !payload.ok) {
                setError(payload.ok ? "Could not resend code." : payload.error.message);
                return;
              }
              setRequested(payload.data);
              setResendCooldown(30);
              if (payload.data.devCode) setCode(payload.data.devCode);
              toast({ title: "New verification code sent", variant: "success" });
            } catch {
              setError("Could not reach the server. Please try again.");
            } finally {
              setLoading(false);
            }
          }}
          className="min-h-11 w-full text-center text-xs font-semibold text-muted hover:text-ink disabled:opacity-50"
        >
          {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : "Resend code"}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={requestCode} className="space-y-4" noValidate>
      <Input
        label="Mobile number"
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        placeholder="98765 43210"
        value={identifier}
        onChange={(event) => {
          setIdentifier(event.target.value);
          if (phoneError) setPhoneError(null);
        }}
        error={phoneError ?? undefined}
        hint="We will send a 6-digit SMS OTP to this mobile number."
        required
      />

      <Input
        label="Email address (optional — for invoices & admin records)"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={secondaryEmail}
        onChange={(event) => {
          setSecondaryEmail(event.target.value);
          if (emailError) setEmailError(null);
        }}
        error={emailError ?? undefined}
        hint="Optional secondary email for order invoices and updates."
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
