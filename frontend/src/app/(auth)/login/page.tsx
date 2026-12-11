import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthHeading, LoginForm } from "@/features/auth";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <>
      <AuthHeading title="Welcome back" subtitle="Log in to ask questions about your documents." />
      {/* LoginForm reads the ?next= search param, which is only known at request time. */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
