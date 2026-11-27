export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#12302a" />
      <path
        d="M5 17c3-4 6-4 9 0s6 4 9 0 3-3 4-2"
        fill="none"
        stroke="#2dd4bf"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M5 23c3-4 6-4 9 0s6 4 9 0"
        fill="none"
        stroke="#5eead4"
        strokeWidth="2"
        strokeLinecap="round"
        opacity=".55"
      />
    </svg>
  )
}
