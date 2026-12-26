import type { Metadata } from 'next';
import './globals.css';
import { TranslationProvider } from './i18n/TranslationProvider';

export const metadata: Metadata = {
  title: 'ChessGame',
  description: 'Play and train at your own pace with ChessGame.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased"><TranslationProvider>{children}</TranslationProvider></body>
    </html>
  );
}
