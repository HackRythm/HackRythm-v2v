export default function VitalWave({ status = "steady" }) {
  // status: "steady" (calm cyan) | "alert" (coral, faster blink)
  const stroke = status === "alert" ? "#FF5D5D" : "#4CE0D2";

  return (
    <svg viewBox="0 0 400 60" className="w-full h-14" preserveAspectRatio="none" aria-hidden="true">
      <line x1="0" y1="30" x2="400" y2="30" stroke="#223047" strokeWidth="1" />
      <path
        d="M0,30 L60,30 L75,8 L90,52 L105,30 L140,30 L155,18 L170,42 L185,30 L400,30"
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1000"
        className="animate-sweep"
        style={{ filter: `drop-shadow(0 0 6px ${stroke}80)` }}
      />
      <circle cx="185" cy="30" r="3.5" fill={stroke} className="animate-blink" />
    </svg>
  );
}
