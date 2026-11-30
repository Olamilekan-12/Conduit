import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

/* Custom icon set. Shared grammar: 20px grid, 1.6 stroke, square-ish joins,
   and one "signal" detail (the filled dot) in the icons that represent live things. */
export type IconProps = SVGProps<SVGSVGElement>;

function Base({ className, children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-[18px] shrink-0", className)}
      {...props}
    >
      {children}
    </svg>
  );
}

export const KeyIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="6.5" cy="13.5" r="3" />
    <path d="M8.7 11.3 16 4M13.5 6.5l2 2M11.5 8.5l1.5 1.5" />
  </Base>
);

export const PulseIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M2 10h3.5l2-5 3.5 10 2-5H18" />
  </Base>
);

export const LogsIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 5h2M7.5 5H17M3 10h2M7.5 10H14M3 15h2M7.5 15H15.5" />
  </Base>
);

export const WebhookIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="5" cy="14.5" r="2" />
    <circle cx="15" cy="14.5" r="2" />
    <circle cx="10" cy="4.5" r="2" />
    <path d="M9 6.3 5.8 12.6M11 6.3l3.2 6.3M7 14.5h6" />
  </Base>
);

export const TerminalIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="2.5" y="3.5" width="15" height="13" rx="3" />
    <path d="m6 8 2.5 2L6 12M10.5 12.5H14" />
  </Base>
);

export const BookIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 3.5h9a2 2 0 0 1 2 2v11H6a2 2 0 0 1-2-2v-11Z" />
    <path d="M4 14.5a2 2 0 0 1 2-2h9M8 7h4" />
  </Base>
);

export const GaugeIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 14a7 7 0 1 1 14 0" />
    <path d="m10 14 3-4.5" />
    <circle cx="10" cy="14" r="1" fill="currentColor" />
  </Base>
);

export const SearchIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="9" cy="9" r="5.5" />
    <path d="m13.2 13.2 3.8 3.8" />
  </Base>
);

export const PlusIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 4v12M4 10h12" />
  </Base>
);

export const CopyIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="7" y="7" width="9.5" height="9.5" rx="2.5" />
    <path d="M13 7V5.5A2 2 0 0 0 11 3.5H5.5a2 2 0 0 0-2 2V11a2 2 0 0 0 2 2H7" />
  </Base>
);

export const CheckIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m4.5 10.5 3.5 3.5 7.5-8" />
  </Base>
);

export const ChevronIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />
  </Base>
);

export const MenuIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 6h14M3 10h9M3 14h14" />
  </Base>
);

export const CloseIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m5 5 10 10M15 5 5 15" />
  </Base>
);

export const SunIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="3.2" />
    <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
  </Base>
);

export const MoonIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M16.5 11.5A6.5 6.5 0 0 1 8.5 3.5a6.5 6.5 0 1 0 8 8Z" />
  </Base>
);

export const UnfoldIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m6.5 8 3.5-3.5L13.5 8M6.5 12l3.5 3.5 3.5-3.5" />
  </Base>
);

export const ArrowRightIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 10h12M11 5.5l4.5 4.5-4.5 4.5" />
  </Base>
);

export const EyeIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10Z" />
    <circle cx="10" cy="10" r="2.25" />
  </Base>
);

export const EyeOffIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M7.2 5.2A8 8 0 0 1 10 4.5c5 0 8 5.5 8 5.5a14 14 0 0 1-2.2 2.9M12.2 15a8 8 0 0 1-2.2.5C5 15.5 2 10 2 10a14 14 0 0 1 3.3-3.9M8.4 8.4a2.25 2.25 0 0 0 3.2 3.2M3 3l14 14" />
  </Base>
);

export const SpinnerIcon = ({ className, ...p }: IconProps) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={cn("size-4 animate-spin", className)} {...p}>
    <circle cx="10" cy="10" r="7" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
    <path d="M17 10a7 7 0 0 0-7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const AlertIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 3.5 17.5 16h-15L10 3.5Z" />
    <path d="M10 8.5v3.5M10 14.2v.1" />
  </Base>
);

export const RotateIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M16 10a6 6 0 1 1-1.8-4.3M16 3.5v3h-3" />
  </Base>
);

export const BanIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="10" cy="10" r="6.5" />
    <path d="m5.4 14.6 9.2-9.2" />
  </Base>
);
