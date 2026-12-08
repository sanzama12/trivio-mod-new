import type { Metadata } from "next";
import { safeNext } from "@/lib/auth";
import { AuthExperience } from "@/classic/components/auth/auth-experience";

export const metadata: Metadata = { title: "Đăng nhập / Đăng ký" };

type Props = { searchParams: Promise<{ next?: string; error?: string; mode?: string; registered?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next, error, mode, registered } = await searchParams;
  return (
    <AuthExperience
      key={mode === "register" ? "register" : "login"}
      next={safeNext(next, "/")}
      error={error}
      initialMode={mode === "register" ? "register" : "login"}
      registered={registered === "1" && mode !== "register"}
    />
  );
}
