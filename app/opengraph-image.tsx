import { ImageResponse } from 'next/og';

export const alt = 'IgniteX IoT Club — School of CSA, REVA University';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          backgroundColor: '#010510',
          backgroundImage:
            'radial-gradient(circle at 85% 20%, rgba(43, 130, 217, 0.24), transparent 45%), radial-gradient(circle at 15% 85%, rgba(217, 114, 36, 0.16), transparent 45%)',
          color: '#eceef2',
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
        }}
      >
        {/* Top Row: Brand Badge */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              fontSize: 34,
              fontWeight: 700,
              letterSpacing: '-0.03em',
            }}
          >
            <span>Ignite</span>
            <span style={{ color: '#D97224' }}>X</span>
            <span style={{ color: '#2B82D9', marginLeft: 10 }}>IoT</span>
            <span style={{ marginLeft: 10, color: '#eceef2' }}>Club</span>
          </div>

          <div
            style={{
              fontSize: 18,
              color: '#9ca3af',
              padding: '8px 18px',
              borderRadius: 999,
              border: '1px solid rgba(43, 130, 217, 0.35)',
              backgroundColor: 'rgba(8, 14, 28, 0.85)',
            }}
          >
            School of CSA &middot; REVA University
          </div>
        </div>

        {/* Center: Main Headline */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              fontSize: 60,
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: '-0.035em',
              maxWidth: 960,
              color: '#ffffff',
            }}
          >
            Where curiosity sparks ideas, and ideas become real solutions.
          </div>
          <div
            style={{
              fontSize: 26,
              color: '#9ca3af',
              lineHeight: 1.45,
              maxWidth: 880,
            }}
          >
            Student-driven technology community exploring Coding, AI, IoT,
            workshops, hackathons, and hands-on projects.
          </div>
        </div>

        {/* Bottom Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 24,
            borderTop: '1px solid rgba(255, 255, 255, 0.12)',
            fontSize: 20,
            color: '#9ca3af',
          }}
        >
          <div style={{ display: 'flex', gap: 24 }}>
            <span style={{ color: '#2B82D9', fontWeight: 600 }}>10+ Events</span>
            <span>&middot;</span>
            <span style={{ color: '#D97224', fontWeight: 600 }}>15 Members</span>
            <span>&middot;</span>
            <span>Workshops &amp; Hackathons</span>
          </div>
          <span style={{ color: '#eceef2', fontWeight: 600 }}>
            ignitex-iot.vercel.app
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
