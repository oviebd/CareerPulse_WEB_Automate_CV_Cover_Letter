import { MarketingSiteHeader } from '@/components/marketing/MarketingSiteHeader';
import { LandingHashScroll } from '@/components/marketing/LandingHashScroll';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import '@/components/app/app.css';
import '@/components/marketing/site.css';

export const revalidate = 3600;

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="cp-app site">
      <MarketingSiteHeader />
      <LandingHashScroll />
      {children}
      <SiteFooter />
    </div>
  );
}
