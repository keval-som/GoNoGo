import type { Metadata } from 'next';
import { APP_NAME } from '@gonogo/shared';
import './globals.css';

export const metadata: Metadata = {
  title: APP_NAME,
  description: 'Keep every real estate deal moving.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
