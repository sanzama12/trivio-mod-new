import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth";

type Props = { searchParams: Promise<{ next?: string }> };

export default async function WelcomeRedirectPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next, "/");
  redirect(next);
}
