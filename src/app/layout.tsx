import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';
import { I18nProvider } from '@/components/providers/I18nProvider';
import { MusicReportProvider } from '@/components/providers/MusicReportProvider';
import { YoinThemeProvider } from '@/components/providers/YoinThemeProvider';
import './fonts.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'MusicReport · 余韻听歌报告',
  description:
    '基于 Yoin Material 3 Expressive 设计语言打造的本地隐私听歌数据分析与年度报告生成器，支持 Spotify、Apple Music 与网易云音乐导出数据。',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" data-theme="dark">
      <head>
        {/* Self-hosted Google Sans Flex (see ./fonts.css); no third-party font CDN. */}
        <link
          rel="preload"
          href="/fonts/google-sans-flex/google-sans-flex-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <I18nProvider>
          <YoinThemeProvider>
            <MusicReportProvider>
              <AppShell>{children}</AppShell>
            </MusicReportProvider>
          </YoinThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
