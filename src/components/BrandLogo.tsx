interface BrandLogoProps {
  className?: string;
}

export default function BrandLogo({ className = "h-9 w-9" }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-label="轻译 Light Translator Logo"
    >
      <defs>
        <linearGradient id="ltLogoBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4338ca" />
          <stop offset="52%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id="ltLogoGlow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ltLogoCard" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e0f2fe" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="512" height="512" rx="116" fill="url(#ltLogoBg)" />
      <rect x="0" y="0" width="512" height="512" rx="116" fill="url(#ltLogoGlow)" />
      <rect
        x="10"
        y="10"
        width="492"
        height="492"
        rx="108"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.18"
        strokeWidth="4"
      />

      {/* 截图取景框四角 */}
      <g
        fill="none"
        stroke="#ffffff"
        strokeWidth="28"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.96"
      >
        <path d="M 88 170 L 88 118 A 30 30 0 0 1 118 88 L 170 88" />
        <path d="M 342 88 L 394 88 A 30 30 0 0 1 424 118 L 424 170" />
        <path d="M 88 342 L 88 394 A 30 30 0 0 0 118 424 L 170 424" />
        <path d="M 342 424 L 394 424 A 30 30 0 0 0 424 394 L 424 342" />
      </g>

      {/* 中文「文」字 */}
      <g
        transform="translate(-8, -8)"
        fill="none"
        stroke="#ffffff"
        strokeWidth="24"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <line x1="205" y1="142" x2="205" y2="162" />
        <line x1="142" y1="184" x2="268" y2="184" />
        <path d="M 244 186 C 232 238, 198 278, 146 300" />
        <path d="M 166 186 C 178 232, 206 266, 248 292" />
      </g>

      {/* 右下翻译卡片「A」 */}
      <rect x="236" y="236" width="156" height="156" rx="40" fill="#1e3a8a" fillOpacity="0.22" />
      <rect x="242" y="242" width="144" height="144" rx="34" fill="url(#ltLogoCard)" />
      <g
        fill="none"
        stroke="#1d4ed8"
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M 284 352 L 314 274 L 344 352" />
        <line x1="295" y1="328" x2="333" y2="328" />
      </g>

      {/* 右上轻灵星芒 */}
      <path
        d="M 348 134 C 350 156 356 162 378 164 C 356 166 350 172 348 194 C 346 172 340 166 318 164 C 340 162 346 156 348 134 Z"
        fill="#fef08a"
      />
    </svg>
  );
}
