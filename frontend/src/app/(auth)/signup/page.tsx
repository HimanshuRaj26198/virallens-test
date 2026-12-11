import type { Metadata } from "next";
import { AuthHeading, SignupForm } from "@/features/auth";

export const metadata: Metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <>
      <AuthHeading
        title="Create your account"
        subtitle="Start getting answers you can check, in under a minute."
      />
      <SignupForm />
    </>
  );
}
