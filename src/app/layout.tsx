import { DraftProtection } from '@/components/draft-protection';
import type { Metadata } from 'next';
import './globals.css';
import './responsive.css';
import './planner.css';
export const metadata: Metadata = {
  title: 'CareCircle — A little coordination. A lot of care.',
  description: 'A private, thoughtful space for families to coordinate everyday care.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <DraftProtection>{children}</DraftProtection>
      </body>
    </html>
  );
}
