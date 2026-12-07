import {
  LuBookOpen,
  LuCode,
  LuCog,
  LuHeartPulse,
  LuLeaf,
  LuPenTool,
  LuUsers,
  PhChartPolar,
  type PremiumIcon,
} from "@/components/ui/icons";
import type { MajorGroup } from "@/domain/types";
import { cn } from "@/lib/cn";
import type { BadgeTone } from "./badge";
import { IconMedallion, type MedallionTone } from "./icon-medallion";

const ICONS: Record<string, PremiumIcon> = {
  code: LuCode,
  chart: PhChartPolar,
  heart: LuHeartPulse,
  gear: LuCog,
  users: LuUsers,
  pen: LuPenTool,
  book: LuBookOpen,
  leaf: LuLeaf,
};

const TONE_MAP: Record<MajorGroup["tone"], MedallionTone> = {
  primary: "forest",
  accent: "amber",
  success: "emerald",
  danger: "rose",
  pink: "rose",
  teal: "teal",
  violet: "violet",
  slate: "slate",
};

export function groupBadgeTone(tone: MajorGroup["tone"]): BadgeTone {
  return tone;
}

export function GroupGlyph({ group, className }: { group: Pick<MajorGroup, "icon">; className?: string }) {
  const Icon = ICONS[group.icon] ?? LuBookOpen;
  return <Icon className={cn("size-5", className)} aria-hidden />;
}

export function GroupIcon({ group, className }: { group: Pick<MajorGroup, "icon" | "tone">; className?: string }) {
  const Icon = ICONS[group.icon] ?? LuBookOpen;
  return (
    <IconMedallion
      icon={Icon}
      tone={TONE_MAP[group.tone] ?? "forest"}
      size="md"
      className={cn("size-11 rounded-xl", className)}
      iconClassName="size-5"
    />
  );
}
