import type { Metadata } from 'next';
import { LandingPage } from '@/components/landing/LandingPage';

export const metadata: Metadata = {
  title: 'MusicReport · 把多年的听歌记录，变成一份只属于你的报告',
  description:
    '导入 Spotify、Apple Music、YouTube Music 的官方导出文件，在浏览器本地生成你的听歌报告：累计时长、年度艺人、听歌人格与分享海报。无需注册，数据不上传。',
};

export default function Home() {
  return <LandingPage />;
}
