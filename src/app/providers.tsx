"use client";

import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui/toast";
import { LoginGateProvider } from "@/components/auth/login-gate";
import type { UiVersion } from "@/lib/ui-version";
import { UiVersionProvider } from "@/lib/ui-version-context";
import { TrovioStoreProvider, type SessionUser } from "@/stores/trovio-store";

export function Providers({
  children,
  user,
  initialUiVersion = "cabin",
}: {
  children: ReactNode;
  user: SessionUser | null;
  initialUiVersion?: UiVersion;
}) {
  return (
    <UiVersionProvider initialVersion={initialUiVersion}>
      <ToastProvider>
        <TrovioStoreProvider user={user}>
          <LoginGateProvider>{children}</LoginGateProvider>
        </TrovioStoreProvider>
      </ToastProvider>
    </UiVersionProvider>
  );
}
