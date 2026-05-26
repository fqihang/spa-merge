import type { PetPersona } from "../../../shared/pet";

type PetIconProps = {
  persona: PetPersona;
  size?: number;
};

export function PetIcon({ persona, size = 72 }: PetIconProps) {
  const isGirl = persona === "assistant_girl";

  return (
    <svg width={size} height={size} viewBox="0 0 72 72" role="img" aria-label={isGirl ? "Assistant Girl" : "Assistant Boy"}>
      <rect x="12" y="10" width="48" height="48" rx={isGirl ? "15" : "12"} fill={isGirl ? "#ef7aa6" : "#5a86e8"} />
      <rect x="12" y="10" width="48" height="48" rx={isGirl ? "15" : "12"} fill="none" stroke={isGirl ? "#51283b" : "#23365f"} strokeWidth="3" />
      <rect x="21" y="58" width="10" height="7" rx="2" fill={isGirl ? "#9c4167" : "#2d4c99"} />
      <rect x="41" y="58" width="10" height="7" rx="2" fill={isGirl ? "#9c4167" : "#2d4c99"} />
      <rect x="25" y="30" width="6" height="10" rx="2" fill="#121820" />
      <rect x="41" y="30" width="6" height="10" rx="2" fill="#121820" />
      <rect x="31" y="45" width="10" height="4" rx="2" fill="#fff7f0" />
      {isGirl ? <path d="M17 18 L11 25 L17 26" fill="#ffd2df" stroke="#51283b" strokeWidth="2" /> : null}
      {!isGirl ? <path d="M56 16 L63 23 L56 24" fill="#b8d8ff" stroke="#23365f" strokeWidth="2" /> : null}
    </svg>
  );
}
