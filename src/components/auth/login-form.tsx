"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { loginSchema } from "@/lib/validation/auth";
import { apiRequest, firstErrors } from "@/lib/client/api-client";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function LoginForm({ next, expired }: { next: string; expired: boolean }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const submittingRef = useRef(false);
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  // Move focus to the first invalid field after a failed submit (keyboard / screen reader support).
  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
    }
  }, [errors]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittingRef.current) return; // prevents double submission
    setFormError(null);

    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstErrors(z.flattenError(parsed.error).fieldErrors));
      return;
    }
    setErrors({});

    submittingRef.current = true;
    setSubmitting(true);
    const result = await apiRequest<{ user: { name: string } }>("/api/auth/login", {
      body: { email: values.email, password: values.password },
    });
    if (result.ok) {
      setDone(true);
      router.replace(next);
      router.refresh();
      return; // keep the form locked while navigating
    }
    submittingRef.current = false;
    setSubmitting(false);
    setErrors(firstErrors(result.error.fieldErrors));
    setFormError(result.error.message);
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-5" aria-label="Log in">
      {expired && !formError ? <Alert tone="warning">Your session has expired. Please log in again.</Alert> : null}
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      {done ? <Alert tone="success">Logged in. Redirecting…</Alert> : null}

      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        value={values.email}
        onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
        error={errors.email}
        required
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        revealable
        value={values.password}
        onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
        error={errors.password}
        required
      />

      <Button type="submit" size="lg" className="w-full" loading={submitting} loadingText="Logging in…">
        Log in
      </Button>

      <p className="text-center text-sm text-muted">
        New here?{" "}
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-brand underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
