import { AuthLayout } from "@/features/auth";

export default function AuthGroupLayout({ children }: LayoutProps<"/">) {
  return <AuthLayout>{children}</AuthLayout>;
}
