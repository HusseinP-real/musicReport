import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';
import { I18nProvider } from '@/components/providers/I18nProvider';
import { MusicReportProvider } from '@/components/providers/MusicReportProvider';
import { YoinThemeProvider } from '@/components/providers/YoinThemeProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'MusicReport · 余韻听歌报告',
  description:
    '基于 Yoin Material 3 Expressive 设计语言打造的本地隐私听歌数据分析与年度报告生成器，支持 Spotify、Apple Music 与网易云音乐导出数据。',
};

const GOOGLE_SANS_FLEX_URL =
  'https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wdth,wght,ROND@6..144,25..151,100..1000,0..100&display=swap';

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" data-theme="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={GOOGLE_SANS_FLEX_URL} />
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
