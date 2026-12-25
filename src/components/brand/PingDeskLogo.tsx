import { useId } from "react";

interface PingDeskLogoProps {
  readonly size?: number;
  readonly showWordmark?: boolean;
  readonly className?: string;
}

export function PingDeskLogo({
  size = 34,
  showWordmark = false,
  className = "",
}: PingDeskLogoProps) {
  const uid = useId().replace(/:/g, "");
  const radius = Math.max(11, Math.round(size * 0.31));

  const icon = (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ inlineSize: `${size}px`, blockSize: `${size}px` }}
      aria-hidden="true"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient
            id={`pdBg_${uid}`}
            x1="4"
            y1="4"
            x2="44"
            y2="44"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#818CF8" />
            <stop offset="48%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#3730A3" />
          </linearGradient>
          <linearGradient
            id={`pdRim_${uid}`}
            x1="24"
            y1="2"
            x2="24"
            y2="46"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="rgba(255,255,255,0.45)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.04)" />
          </linearGradient>
          <linearGradient
            id={`pdPing_${uid}`}
            x1="31"
            y1="9"
            x2="40"
            y2="18"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="100%" stopColor="#34D399" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="44" height="44" rx={radius} fill={`url(#pdBg_${uid})`} />
        <rect
          x="2.75"
          y="2.75"
          width="42.5"
          height="42.5"
          rx={radius - 1}
          stroke={`url(#pdRim_${uid})`}
          strokeWidth="1.5"
        />
        <path
          d="M15 35.5V16.5C15 14.567 16.567 13 18.5 13H26.2C30.7 13 34 16.05 34 20.4C34 24.75 30.7 27.8 26.2 27.8H21.2L16.3 35.9C15.9 36.5 15 36.2 15 35.5Z"
          fill="#FFFFFF"
        />
        <rect x="20.2" y="17.8" width="5.8" height="5.2" rx="2.6" fill="#4338CA" />
        <path
          d="M34.5 11.2C36.8 11.9 38.4 13.7 39 16"
          stroke="#67E8F9"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.85"
        />
        <circle
          cx="34.2"
          cy="14.5"
          r="3.4"
          fill={`url(#pdPing_${uid})`}
          stroke="#312E81"
          strokeWidth="1.4"
        />
      </svg>
    </span>
  );

  if (!showWordmark) return icon;

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {icon}
      <span className="font-sans text-base font-extrabold tracking-tight text-[var(--text-primary)]">
        Ping<span className="text-[#818CF8]">Desk</span>
      </span>
    </span>
  );
}
