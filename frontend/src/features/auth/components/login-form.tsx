"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/lib/constants";
import { getSafeRedirectPath } from "@/utils/safe-redirect";
import { applyServerErrors } from "../auth.form-errors";
import { loginSchema, type LoginFormValues } from "../auth.schema";
import { useLogin } from "../hooks/use-auth-actions";
import { PasswordInput } from "./password-input";

const LOGIN_FIELDS = ["email", "password"] as const;

export function LoginForm() {
  const redirectTo = getSafeRedirectPath(useSearchParams().get("next"));
  const loginMutation = useLogin(redirectTo);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    loginMutation.mutate(values, {
      onError: (error) => setFormError(applyServerErrors(error, setError, LOGIN_FIELDS)),
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {formError && <Alert>{formError}</Alert>}
      <Input
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@company.com"
        error={errors.email?.message}
        {...register("email")}
      />
      <PasswordInput
        label="Password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <Button type="submit" size="lg" isLoading={loginMutation.isPending} loadingText="Logging in…">
        Log in
      </Button>
      <p className="text-center text-sm text-slate-600">
        New here?{" "}
        <Link href={ROUTES.signup} className="font-semibold text-brand-600 hover:text-brand-700">
          Create an account
        </Link>
      </p>
    </form>
  );
}
