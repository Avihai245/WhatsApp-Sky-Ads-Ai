import { Suspense } from 'react';
import { EnterCard } from '@/components/auth/enter-card';

// The card reads the query string, which only the browser has here: under
// Suspense the rest of the page is still built ahead of time.
export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <EnterCard mode="signup" />
    </Suspense>
  );
}
