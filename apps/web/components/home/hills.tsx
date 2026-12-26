/**
 * Morning over the hills of Rwanda, drawn for the landing hero. It fills its
 * box from the top, so on a phone the middle of the picture is what shows.
 */
export function Hills() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 640" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <defs>
        <linearGradient id="hill-1" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#4F9188" /><stop offset="1" stopColor="#2B6E6B" /></linearGradient>
        <linearGradient id="hill-2" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#2F7C70" /><stop offset="1" stopColor="#17564F" /></linearGradient>
        <linearGradient id="hill-3" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#19685A" /><stop offset="1" stopColor="#0D4540" /></linearGradient>
        <linearGradient id="hill-4" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#0F5347" /><stop offset="1" stopColor="#0A3135" /></linearGradient>
        <pattern id="hill-weave" width="48" height="48" patternUnits="userSpaceOnUse">
          <path fillRule="evenodd" d="M24 2 46 24 24 46 2 24zM24 10 38 24 24 38 10 24zM24 17l7 7-7 7-7-7z" fill="#9AD9C8" />
        </pattern>
        <linearGradient id="hill-fade" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" /></linearGradient>
        <mask id="hill-weave-mask"><rect y="400" width="1440" height="240" fill="url(#hill-fade)" /></mask>
      </defs>

      <path d="M0 96C90 40 180 30 280 78s170 60 270 14 200-52 310 0 170 40 270-14 190-46 310 22v540H0z" fill="url(#hill-1)" />

      <path d="M0 190C120 118 240 110 370 172s220 54 350-8 250-40 370 24 220 32 350-46v498H0z" fill="url(#hill-2)" />
      {/* Terraces: the lines farmers cut along the slope. */}
      <g fill="none" stroke="#9AD9C8" strokeOpacity=".2" strokeWidth="2">
        <path d="M0 214C120 142 240 134 370 196s220 54 350-8 250-40 370 24 220 32 350-46" />
        <path d="M0 240C120 170 240 162 370 222s220 52 350-8 250-38 370 24 220 32 350-44" />
        <path d="M0 268C120 200 240 192 370 250s220 50 350-8 250-36 370 24 220 32 350-42" />
      </g>

      <path d="M0 330C140 236 300 232 460 306s260 48 420-14 330-52 560 66v282H0z" fill="url(#hill-3)" />
      <g fill="none" stroke="#9AD9C8" strokeOpacity=".16" strokeWidth="2">
        <path d="M0 358C140 264 300 260 460 334s260 48 420-14 330-52 560 66" />
        <path d="M0 388C140 296 300 292 460 364s260 46 420-14 330-50 560 64" />
      </g>
      <Homes x={14} y={296} />
      <Homes x={1368} y={316} />

      <path d="M0 470C200 398 380 402 600 452s460 44 840-44v232H0z" fill="url(#hill-4)" />
      <path d="M0 470C200 398 380 402 600 452s460 44 840-44v232H0z" fill="url(#hill-weave)" opacity=".16" mask="url(#hill-weave-mask)" />
    </svg>
  );
}

/** Two small houses with the lights still on. */
function Homes({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[[0, 8, 1], [34, 0, 1.2]].map(([dx, dy, scale]) => (
        <g key={dx} transform={`translate(${dx} ${dy}) scale(${scale})`}>
          <path d="M2 10h22v14H2z" fill="#0B3A3A" />
          <path d="M-1 11 13 0l14 11z" fill="#C8693C" />
          <path d="M13 0l14 11H13z" fill="#A9522B" />
          <path d="M6 14h5v5H6zM15 14h5v5h-5z" fill="#F8CB78" />
        </g>
      ))}
    </g>
  );
}
