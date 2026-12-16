import { ImageResponse } from 'next/og';

// ViewingDesk logo mark (same as Nav/Dashboard inline SVG):
// navy rounded square, white V, gold dot.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#0f1b2d"/><path d="M9 11.5 16 21l7-9.5" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="21" r="2.4" fill="#f2b233"/></svg>`;
export const logoDataUri = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

export function logoIconResponse(size: number) {
  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoDataUri} width={size} height={size} alt="" />
      </div>
    ),
    { width: size, height: size },
  );
}

export function ogImageResponse() {
  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: '100%',
          background: '#0f1b2d',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoDataUri} width={220} height={220} alt="" />
        <div style={{ display: 'flex', fontSize: 76, fontWeight: 800, marginTop: 36, letterSpacing: -2 }}>
          ViewingDesk
        </div>
        <div style={{ display: 'flex', fontSize: 32, color: '#f2b233', marginTop: 12 }}>
          by NorthStay Studio
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: '#c7d3e4', marginTop: 28 }}>
          Every property enquiry deserves a response
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
