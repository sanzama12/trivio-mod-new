import type { ReactElement } from "react";

const MOTIFS: Record<string, ReactElement> = {
  code: (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <path d="M40 42L22 60L40 78" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M80 42L98 60L80 78" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M68 32L52 88" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="96" cy="24" r="3" fill="currentColor" />
      <circle cx="84" cy="24" r="2" fill="currentColor" opacity="0.55" />
    </svg>
  ),
  chart: (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <rect x="24" y="66" width="14" height="30" rx="4" stroke="currentColor" strokeWidth="2" />
      <rect x="50" y="48" width="14" height="48" rx="4" stroke="currentColor" strokeWidth="2" />
      <rect x="76" y="28" width="14" height="68" rx="4" stroke="currentColor" strokeWidth="2" />
      <path d="M22 44L48 30L68 38L96 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  heart: (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="40" stroke="currentColor" strokeWidth="1.6" strokeDasharray="5 5" />
      <circle cx="60" cy="60" r="26" stroke="currentColor" strokeWidth="1.6" />
      <path d="M24 62H44L52 44L64 78L74 54L80 62H98" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  gear: (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="60" cy="60" r="38" stroke="currentColor" strokeWidth="1.8" strokeDasharray="8 6" />
      <circle cx="60" cy="60" r="22" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="60" cy="60" r="8" stroke="currentColor" strokeWidth="2" />
      <path d="M60 12V24M60 96V108M12 60H24M96 60H108" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  ),
  users: (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <circle cx="48" cy="54" r="24" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="74" cy="54" r="24" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="61" cy="76" r="22" stroke="currentColor" strokeWidth="1.8" strokeDasharray="4 4" />
    </svg>
  ),
  pen: (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <path d="M26 88C46 42 78 96 98 32" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="26" cy="88" r="5" stroke="currentColor" strokeWidth="2" />
      <circle cx="98" cy="32" r="5" stroke="currentColor" strokeWidth="2" />
      <path d="M40 34C62 22 84 36 92 64" stroke="currentColor" strokeWidth="1.6" strokeDasharray="5 5" />
    </svg>
  ),
  book: (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <path d="M22 34C38 28 52 30 60 38V92C52 84 38 82 22 88V34Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M98 34C82 28 68 30 60 38V92C68 84 82 82 98 88V34Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M32 50H48M32 64H48M72 50H88M72 64H88" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  leaf: (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <path d="M92 26C52 26 28 52 28 92C68 92 92 68 92 26Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M28 92C48 72 68 52 92 26" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M48 72H68M60 56H78" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
};

export function MajorGroupMotif({ icon, className }: { icon: string; className?: string }) {
  return <span className={className}>{MOTIFS[icon] ?? MOTIFS.book}</span>;
}
