/* eslint-disable react-refresh/only-export-components -- Shared route factory is consumed by the static prerenderer. */
import { Card, CardGrid, PublicHero, Section } from './PublicDesignSystem';
import type { PublicEntity, PublicPage } from './PublicDesignSystem';
import { socialAccountUrl, socialBrands, socialPlatformLabels, socialProfiles } from './social-profiles';
import type { SocialBrand } from './social-profiles';

/** Plain outbound links: no embedded feeds, platform scripts or tracking pixels. */
export function SocialProfileLinks({ brand, showPending = true }: { brand: SocialBrand; showPending?: boolean }) {
  const profile = socialProfiles[brand];
  const accounts = profile.accounts.map(account => ({ account, href: socialAccountUrl(account) }))
    .filter(({ href }) => showPending || href !== null);
  if (!accounts.length) return null;
  return <ul aria-label={`${profile.name} social profiles`}>
    {accounts.map(({ account, href }) => <li key={account.platform}>
      {href ? <a href={href} rel="external noreferrer" referrerPolicy="no-referrer" data-social-brand={brand} data-social-platform={account.platform}>
        {socialPlatformLabels[account.platform]}<span className="modern-sr-only"> — {profile.name}</span> <span aria-hidden="true">↗</span>
      </a> : <span>{socialPlatformLabels[account.platform]} <span className="modern-small">— account link pending review</span></span>}
    </li>)}
  </ul>;
}

function SocialDirectory({ entity }: { entity: PublicEntity }) {
  const brands = [entity, ...socialBrands.filter(brand => brand !== entity)];
  return <>
    <PublicHero eyebrow="Connect with the Emerson ecosystem" title="Follow the people and the work." description="Find social profiles, professional portfolios and educational updates across five connected brands.">
      <a className="modern-button" href="#social-profiles">Explore the directory</a>
      <a className="modern-button-secondary" href="/newsletter">Request email updates</a>
    </PublicHero>
    <Section id="social-profiles" eyebrow="People and organizations" title="Five voices, a shared purpose." description="Each profile belongs to the person or organization named on its card. Account links still under review are marked below and will be added when confirmed.">
      <CardGrid>{brands.map(brand => {
        const profile = socialProfiles[brand];
        return <Card key={brand} title={profile.name} href={profile.websitePath} label={profile.websiteLabel}>
          <p>{profile.description}</p><SocialProfileLinks brand={brand} />
        </Card>;
      })}</CardGrid>
    </Section>
    <Section tone="mist" eyebrow="Choose how to connect" title="A useful next step, on your terms.">
      <CardGrid>
        <Card title="Discuss professional work" href="/commercial-inquiry?service=general" label="Start a professional inquiry"><p>Share a brief description of a research, operations, training or educational project through the professional inquiry form.</p></Card>
        <Card title="Follow educational updates" href="/newsletter" label="Request email updates"><p>Choose email updates about learning and resources through the newsletter page.</p></Card>
        <Card title="Explore current learning" href="/classes" label="View classes and registration"><p>Find class schedules, registration and fee-waiver information through the existing program pages.</p></Card>
      </CardGrid>
      <div className="modern-prose"><p>Social links take you to external platforms, where that platform’s privacy settings and terms apply. This directory does not load social feeds or platform tracking scripts.</p><p>For project inquiries, use the website’s inquiry form. Please keep student records, internship applications and confidential documents out of public comments and direct messages.</p></div>
    </Section>
  </>;
}

export function createSocialPages(entity: PublicEntity): PublicPage[] {
  return [{
    path: '/connect',
    title: 'Connect with the Emerson Ecosystem',
    description: 'Find social profiles and professional connections for Lyric Helena Emerson, Darin James, The Emerson Empire, The Emerson Agency and Emerson Professional Development Group.',
    content: <SocialDirectory entity={entity} />,
  }];
}
