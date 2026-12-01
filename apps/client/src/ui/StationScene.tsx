import { useId } from 'react';
/** Original vector scene: fictional mail depot viewed through a Station 13 instrument. */
export function StationScene({ variant = 'station' }: { variant?: 'station' | 'field' }) {
  const id = useId().replaceAll(':', '');
  const sky = `${id}-sky`,
    glow = `${id}-glow`,
    water = `${id}-water`;
  return (
    <svg
      className={`station-scene scene-${variant}`}
      viewBox="0 0 800 760"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={sky} x1="400" y1="0" x2="400" y2="700" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0c1b22" />
          <stop offset=".65" stopColor="#244b4b" />
          <stop offset="1" stopColor="#10272b" />
        </linearGradient>
        <radialGradient id={glow}>
          <stop stopColor="#8de4c7" stopOpacity=".3" />
          <stop offset="1" stopColor="#76c9b2" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={water}
          x1="400"
          y1="460"
          x2="400"
          y2="700"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#3a6861" stopOpacity=".5" />
          <stop offset="1" stopColor="#0b151b" />
        </linearGradient>
      </defs>
      <path fill={`url(#${sky})`} d="M0 0h800v760H0z" />
      <ellipse cx="444" cy="310" rx="300" ry="280" fill={`url(#${glow})`} />
      <circle cx="542" cy="157" r="49" stroke="#8eb9ab" strokeOpacity=".3" />
      <circle cx="542" cy="157" r="43" fill="#90b3a2" fillOpacity=".13" />
      <g stroke="#819f91" strokeOpacity=".17">
        <path d="M0 173h800M0 322h800M0 471h800M170 0v760M410 0v760M650 0v760" />
        <circle cx="410" cy="322" r="239" />
        <path d="M400 322h20m-10-10v20" />
      </g>
      <g fill="#162d31">
        <path d="M0 354h80v-50h65v38h45v-78h90v80h40v-30h80v66h60v-50h45v-73h62v90h70v-40h80v68h83v113H0Z" />
      </g>
      <g stroke="#0a1d23" strokeWidth="3">
        <path d="M70 228v293m-10-272h70m-75 12h80M600 230v300m-20-282h65M-20 227Q300 350 670 220M-20 241Q300 360 670 235" />
      </g>
      <path d="m150 370 155-96 228 65 47 115-352 14Z" fill="#12272b" stroke="#496965" />
      <path d="m124 372 180-112 249 71 25 29-272-72-169 100Z" fill="#263f3d" stroke="#6a8b7c" />
      <g stroke="#688578" strokeOpacity=".5">
        <path d="m176 349 133-79m-91 70 116-63m-76 75 101-69m-72 78 98-71m-56 80 83-72m-43 83 71-76m-26 89 54-81m-16 91 41-84" />
      </g>
      <path d="M158 379v150l382-14V359l-233-62Z" fill="#1a3537" stroke="#4c7169" />
      <path d="m158 379 149-82v224l-149 8Z" fill="#1b3032" />
      <path
        d="M339 368h164v36H339Z"
        fill="#8a9a7c"
        fillOpacity=".28"
        stroke="#869a7b"
        strokeOpacity=".4"
      />
      <path
        d="M354 380h22m7 0h35m7 0h21m7 0h32m-120 12h73m11 0h28"
        stroke="#b1ba8e"
        strokeWidth="3"
        strokeOpacity=".55"
      />
      <path d="M339 426h57v94h-57Z" fill="#091a20" stroke="#648e7c" />
      <path d="M343 430h49v88h-49Z" fill="#b6ab74" fillOpacity=".14" />
      <path d="M429 427h73v48h-73Z" fill="#ae975e" fillOpacity=".28" stroke="#748c74" />
      <path d="M465 427v48m-36-24h73" stroke="#183133" strokeWidth="4" />
      <path d="m186 392 90-46v124l-90 24Z" fill="#0d232a" stroke="#43645c" />
      <g stroke="#547268" strokeWidth="2">
        <path d="m189 405 85-41m-85 52 85-39m-85 50 85-36m-85 48 85-34m-85 46 85-31m-85 43 85-26m-85 39 85-25" />
      </g>
      <path d="M0 530 800 494v266H0Z" fill={`url(#${water})`} />
      <path d="m90 550 510-20 200 58-650 49Z" fill="#0a1b22" />
      <path d="m117 554 484-19 136 41-560 38Z" stroke="#52736b" />
      <g stroke="#4e6f65" strokeOpacity=".6">
        <path d="m190 553 52 56m30-60 69 54m13-57 76 50m13-54 82 47m0-51 77 44" />
      </g>
      <path d="M170 524v103m388-118v90" stroke="#14292c" strokeWidth="11" />
      <g stroke="#84bda6" strokeOpacity=".15">
        <path d="m50 640 210-12m-90 38 194-10m169-27 172-12m-338 88 275-16m-145-42 89-8m-182 51 86-4" />
      </g>
      <g fill="#a4e5c6" fillOpacity=".7">
        <circle cx="314" cy="415" r="2" />
        <circle cx="567" cy="372" r="2" />
        <circle cx="474" cy="502" r="1.5" />
        <circle cx="208" cy="305" r="1.5" />
      </g>
      <g stroke="#b3a2d8" strokeOpacity=".6">
        <path d="M575 358q-25 18-4 48t-11 58m17-99q-17 24 1 42t-8 47" />
        <path d="m557 393 32-4m-32 30 32-5" />
      </g>
      {variant === 'station' && (
        <g>
          <path d="M8 12h784v726H8Z" stroke="#0a1318" strokeWidth="24" />
          <path d="M395 0v592M0 590h800" stroke="#0c171b" strokeWidth="17" />
          <path d="M405 0v584M0 600h800" stroke="#3b5350" strokeOpacity=".5" strokeWidth="2" />
          <path d="m423 610 285-16 43 123-329 20Z" fill="#0c181d" stroke="#4b6661" />
          <path d="m445 627 239-12 22 72-263 13Z" fill="#173b38" stroke="#4d8170" />
          <path
            d="m459 666 30-2 7-15 9 32 10-41 13 30 18-3 11-16 11 22 13-7 17 2 14-23 11 29 10-11 17-1 10-12 17 14"
            stroke="#91c6a2"
            strokeWidth="2"
          />
          <path d="m455 711 82-5m24-1 35-2" stroke="#628c76" strokeWidth="4" />
          <circle cx="662" cy="705" r="9" fill="#1c3635" stroke="#91a88d" />
          <circle cx="693" cy="702" r="6" fill="#c19a60" />
          <path d="M35 656h210l28 104H10Z" fill="#18252a" stroke="#435751" />
          <path
            d="m50 672 163 2m-168 10 136 2m-140 11 162 2m-166 11 97 2"
            stroke="#6c7e6e"
            strokeWidth="3"
          />
          <path
            d="M296 677q-26-21-15-40 18-8 32 13l-4 35m-13-9 40-2 15 66-70 7Z"
            fill="#182d30"
            stroke="#5b7b70"
          />
          <path d="m302 687 22-2 6 38-26 2Z" fill="#254d45" />
        </g>
      )}
    </svg>
  );
}
