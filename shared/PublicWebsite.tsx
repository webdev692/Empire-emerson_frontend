import { useEffect } from 'react';
import type { PublicEntity, PublicPage } from './PublicDesignSystem';
import { PublicShell, NotFound } from './PublicDesignSystem';
import { PreviewBoundary } from './InternSiteIntegration';
import { CommercialPrivacyControls } from './CommercialIntake';
import { captureCampaign, trackCommercial } from './commercial-attribution';

export default function PublicWebsite({ entity, pages, pathname }: { entity: PublicEntity; pages: PublicPage[]; pathname: string }) {
  const page = pages.find(item => item.path === pathname.replace(/\/$/, '') || (item.path === '/' && pathname === '/'));
  useEffect(() => {
    if (window.location.hash && !pathname.startsWith('/newsletter-')) {
      try { document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView(); } catch { /* Invalid anchors do not interrupt page rendering. */ }
    }
    captureCampaign();
    const landingServices: Record<string, string> = {
      '/professional-services': 'general', '/professionals/helena-emerson': 'research-communication',
      '/professionals/darin-james': 'operations-sports', '/research-communication': 'research-communication',
      '/operations-sports': 'operations-sports', '/institutional-training': 'institutional-training',
      '/professional-training': 'institutional-training',
      '/educational-resources': 'educational-resources', '/partnership-inquiry': 'partnership',
      '/sponsorship-inquiry': 'sponsorship', '/resource-marketplace': 'digital-resources',
    };
    if (landingServices[pathname]) trackCommercial('service_view', landingServices[pathname]);
  }, [pathname]);
  return <PreviewBoundary entity={entity}><PublicShell entity={entity} pathname={page?.path || pathname} title={page?.title || 'Page not found'} description={page?.description || 'This page is unavailable. Return to the company home or explore the resource library.'} hasMain={page?.hasMain}>{page?.content || <NotFound />}</PublicShell><div className={`modern-site commercial-privacy-surface modern-${entity.toLowerCase()}`}><CommercialPrivacyControls /></div></PreviewBoundary>;
}
