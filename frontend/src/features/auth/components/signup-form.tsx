"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AUTH_LIMITS, ROUTES } from "@/lib/constants";
import { applyServerErrors } from "../auth.form-errors";
import { signupSchema, type SignupFormValues } from "../auth.schema";
import { useSignup } from "../hooks/use-auth-actions";
import { PasswordInput } from "./password-input";

const SIGNUP_FIELDS = ["name", "email", "password"] as const;

export function SignupForm() {
  const signupMutation = useSignup();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SignupFormValues>({ resolver: zodResolver(signupSchema) });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    signupMutation.mutate(values, {
      onError: (error) => setFormError(applyServerErrors(error, setError, SIGNUP_FIELDS)),
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {formError && <Alert>{formError}</Alert>}
      <Input
        label="Full name"
        autoComplete="name"
        placeholder="Jane Doe"
        error={errors.name?.message}
        {...register("name")}
      />
      <Input
        label="Work email"
        type="email"
        autoComplete="email"
        placeholder="you@company.com"
        error={errors.email?.message}
        {...register("email")}
      />
      <PasswordInput
        label="Password"
        autoComplete="new-password"
        hint={`At least ${AUTH_LIMITS.PASSWORD_MIN_LENGTH} characters.`}
        error={errors.password?.message}
        {...register("password")}
      />
      <Button
        type="submit"
        size="lg"
        isLoading={signupMutation.isPending}
        loadingText="Creating your account…"
      >
        Create account
      </Button>
      <p className="text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link href={ROUTES.login} className="font-semibold text-brand-600 hover:text-brand-700">
          Log in
        </Link>
      </p>
    </form>
  );
}
