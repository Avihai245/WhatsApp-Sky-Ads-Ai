'use client';

/** The frame itself failed, so there are no styles or translations here. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="he" dir="rtl">
      <body style={{ fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '20vh 24px' }}>
        <title>Sky CRM</title>
        <h1 style={{ fontSize: 22 }}>משהו השתבש</h1>
        <p lang="en" dir="ltr">Something went wrong</p>
        <button type="button" onClick={retry} style={{ fontSize: 16, padding: '10px 20px' }}>
          לנסות שוב · Try again
        </button>
      </body>
    </html>
  );
}
