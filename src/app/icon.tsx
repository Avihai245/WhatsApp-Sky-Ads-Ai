import { ImageResponse } from 'next/og';

export const size = { width: 64, height: 64 };
export const contentType = 'image/png';

/** The brand mark (components/brand.tsx) on white, for the browser tab. */
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#ffffff',
          borderRadius: 14,
        }}
      >
        <svg width="54" height="42" viewBox="0 0 64 49">
          <path
            d="M17 41A12 12 0 0 1 16.13 17.03A15 15 0 0 1 45.48 15.09A13 13 0 1 1 47 41Z"
            fill="#ffffff"
            stroke="#0A0F1C"
            strokeWidth="5.5"
            strokeLinejoin="round"
          />
          <circle cx="21" cy="28" r="3.7" fill="#0F6FD6" />
          <circle cx="32" cy="28" r="3.7" fill="#0F6FD6" />
          <circle cx="43" cy="28" r="3.7" fill="#0F6FD6" />
        </svg>
      </div>
    ),
    size,
  );
}
