import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'BII LocalFinder — trusted local service providers worldwide';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px',
          background: '#17181A',
          color: '#FFFFFF',
          fontFamily: 'sans-serif',
          position: 'relative',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, position: 'relative' }}>
          <svg width="56" height="64" viewBox="0 0 28 32">
            <path fill="#F0A81C" fillRule="evenodd" d="M14 0c7.7 0 14 6 14 13.6C28 23.500 14 32 14 32S0 23.500 0 13.600C0 6 6.300 0 14 0Zm0 4.600L4.800 13.800 14 23l9.200-9.200L14 4.600Z" />
            <path fill="#F0A81C" d="m14 9 4.800 4.800L14 18.600l-4.800-4.800L14 9Z" />
          </svg>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: -0.5 }}>BII LocalFinder</span>
            <span style={{ fontSize: 19, color: 'rgba(247,250,248,0.62)' }}>Rwanda&apos;s local services marketplace</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, position: 'relative' }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              fontSize: 78,
              fontWeight: 800,
              lineHeight: 1.03,
              letterSpacing: -2.5,
              maxWidth: 980,
            }}
          >
            <span>Find the right professional.</span>
            <span style={{ color: '#F0A81C' }}>Right around you.</span>
          </div>
          <div style={{ display: 'flex', gap: 14, fontSize: 24, color: 'rgba(247,250,248,0.72)' }}>
            <span>Checked providers</span>
            <span style={{ color: '#F0A81C' }}>·</span>
            <span>Prices in RWF</span>
            <span style={{ color: '#F0A81C' }}>·</span>
            <span>Reviews from real jobs</span>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, color: 'rgba(247,250,248,0.5)', position: 'relative' }}>
          <span>Kigali · Rubavu · Musanze · Huye</span>
          <span>biilocalfinder.com</span>
        </div>
      </div>
    ),
    size,
  );
}
