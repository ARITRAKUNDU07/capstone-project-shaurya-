"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { registerSchema } from "@/lib/validation/auth";
import { apiRequest, firstErrors } from "@/lib/client/api-client";
import { Field } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function RegisterForm({ next }: { next: string }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const submittingRef = useRef(false);
  const [values, setValues] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
    }
  }, [errors]);

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittingRef.current) return;
    setFormError(null);

    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(firstErrors(z.flattenError(parsed.error).fieldErrors));
      return;
    }
    setErrors({});

    submittingRef.current = true;
    setSubmitting(true);
    const result = await apiRequest<{ user: { name: string } }>("/api/auth/register", { body: values });
    if (result.ok) {
      setDone(true);
      router.replace(next);
      router.refresh();
      return;
    }
    submittingRef.current = false;
    setSubmitting(false);
    setErrors(firstErrors(result.error.fieldErrors));
    // Field-level errors are shown inline; only show the banner for non-field failures.
    setFormError(result.error.fieldErrors ? null : result.error.message);
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-5" aria-label="Create account">
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      {done ? <Alert tone="success">Account created. Redirecting…</Alert> : null}

      <Field label="Full name" name="name" autoComplete="name" value={values.name} onChange={set("name")} error={errors.name} required />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        value={values.email}
        onChange={set("email")}
        error={errors.email}
        required
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        revealable
        hint="At least 8 characters, with a letter and a number."
        value={values.password}
        onChange={set("password")}
        error={errors.password}
        required
      />
      <Field
        label="Confirm password"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        revealable
        value={values.confirmPassword}
        onChange={set("confirmPassword")}
        error={errors.confirmPassword}
        required
      />

      <Button type="submit" size="lg" className="w-full" loading={submitting} loadingText="Creating account…">
        Create account
      </Button>

      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-brand underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
