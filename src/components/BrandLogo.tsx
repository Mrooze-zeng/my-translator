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
        <linearGradient id="ltBlueBubble" x1="0" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="48%" stopColor="#1463f3" />
          <stop offset="100%" stopColor="#1749d8" />
        </linearGradient>
      </defs>

      {/* 外框：浅色纯白 / 深色深海蓝灰，带细腻描边 */}
      <rect
        x="12"
        y="12"
        width="488"
        height="488"
        rx="116"
        className="fill-[#f8fbff] stroke-[#dbe4f3] transition-colors duration-200 dark:fill-[#141926] dark:stroke-[#2c3b5e]"
        strokeWidth="6"
      />

      {/* 截图取景框四角 */}
      <g
        fill="none"
        className="stroke-[#1558ec] transition-colors duration-200 dark:stroke-[#3b82f6]"
        strokeWidth="26"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M 78 158 L 78 108 A 30 30 0 0 1 108 78 L 158 78" />
        <path d="M 354 78 L 404 78 A 30 30 0 0 1 434 108 L 434 158" />
        <path d="M 78 354 L 78 404 A 30 30 0 0 0 108 434 L 158 434" />
        <path d="M 354 434 L 404 434 A 30 30 0 0 0 434 404 L 434 354" />
      </g>

      {/* 右后倾斜卡片 A */}
      <g transform="rotate(9 322 282)">
        <rect
          x="234"
          y="204"
          width="176"
          height="176"
          rx="34"
          className="fill-[#1e40af]/15 dark:fill-black/40"
        />
        <rect
          x="234"
          y="196"
          width="176"
          height="176"
          rx="34"
          className="fill-[#edf4ff] stroke-[#d9e7ff] transition-colors duration-200 dark:fill-[#1e2a45] dark:stroke-[#3b5280]"
          strokeWidth="3"
        />
        <g
          fill="none"
          className="stroke-[#1558ec] transition-colors duration-200 dark:stroke-[#60a5fa]"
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
          className="fill-[#1d4ed8]/25 dark:fill-black/45"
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
