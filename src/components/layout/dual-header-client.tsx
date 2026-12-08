"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import { HeaderClient as ClassicHeaderClient } from "@/classic/components/layout/header-client";
import { HeaderClient as CabinHeaderClient } from "./header-client";

type HeaderUser = { name: string; email: string; avatarUrl: string | null; admin: boolean } | null;

export function DualHeaderClient({ user }: { user: HeaderUser }) {
  const { isClassic } = useUiVersion();
  return isClassic ? <ClassicHeaderClient user={user} /> : <CabinHeaderClient user={user} />;
}
