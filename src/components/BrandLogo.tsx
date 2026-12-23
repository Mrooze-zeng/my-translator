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
        <linearGradient id="ltBgWhite" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#f3f7ff" />
        </linearGradient>
        <linearGradient id="ltBlueBracket" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#0d52e3" />
        </linearGradient>
        <linearGradient id="ltBlueBubble" x1="0" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="48%" stopColor="#1463f3" />
          <stop offset="100%" stopColor="#1749d8" />
        </linearGradient>
        <linearGradient id="ltWhiteCard" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8fbff" />
          <stop offset="100%" stopColor="#e5efff" />
        </linearGradient>
      </defs>

      <rect
        x="12"
        y="12"
        width="488"
        height="488"
        rx="116"
        fill="url(#ltBgWhite)"
        stroke="#dbe4f3"
        strokeWidth="6"
      />

      {/* 截图取景框四角 */}
      <g
        fill="none"
        stroke="url(#ltBlueBracket)"
        strokeWidth="26"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M 78 158 L 78 108 A 30 30 0 0 1 108 78 L 158 78" />
        <path d="M 354 78 L 404 78 A 30 30 0 0 1 434 108 L 434 158" />
        <path d="M 78 354 L 78 404 A 30 30 0 0 0 108 434 L 158 434" />
        <path d="M 354 434 L 404 434 A 30 30 0 0 0 434 404 L 434 354" />
      </g>

      {/* 右后倾斜白卡 A */}
      <g transform="rotate(9 322 282)">
        <rect
          x="234"
          y="204"
          width="176"
          height="176"
          rx="34"
          fill="#1e40af"
          fillOpacity="0.14"
        />
        <rect
          x="234"
          y="196"
          width="176"
          height="176"
          rx="34"
          fill="url(#ltWhiteCard)"
          stroke="#d9e7ff"
          strokeWidth="3"
        />
        <g
          fill="none"
          stroke="#1558ec"
          strokeWidth="22"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 290 330 L 326 238 L 362 330" />
          <line x1="302" y1="304" x2="350" y2="304" />
        </g>
      </g>

      {/* 左前倾斜蓝气泡 文 */}
      <g transform="rotate(-7 202 238)">
        <path
          d="M 142 156 L 262 156 A 34 34 0 0 1 296 190 L 296 296 A 34 34 0 0 1 262 330 L 246 330 L 204 364 L 206 330 L 142 330 A 34 34 0 0 1 108 296 L 108 190 A 34 34 0 0 1 142 156 Z"
          fill="#1d4ed8"
          fillOpacity="0.22"
        />
        <path
          d="M 142 146 L 262 146 A 34 34 0 0 1 296 180 L 296 286 A 34 34 0 0 1 262 320 L 246 320 L 204 356 L 206 320 L 142 320 A 34 34 0 0 1 108 286 L 108 180 A 34 34 0 0 1 142 146 Z"
          fill="url(#ltBlueBubble)"
        />
        <g
          fill="none"
          stroke="#ffffff"
          strokeWidth="21"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="202" y1="176" x2="202" y2="195" />
          <line x1="146" y1="206" x2="258" y2="206" />
          <path d="M 238 208 C 228 248, 198 278, 152 292" />
          <path d="M 166 208 C 176 244, 204 272, 248 290" />
        </g>
      </g>
    </svg>
  );
}
