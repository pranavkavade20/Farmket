import React from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  AppIcon,
  Container,
  PageHeader,
  Section,
  type AppIconName,
} from '@/components/ui';
import { useAuth } from '@/features/auth';
import { useI18n } from '@/i18n/I18nContext';

export interface LegalDocumentSection {
  id: string;
  number: string;
  title: string;
  summary: string;
  paragraphs: string[];
  bulletPoints?: string[];
  reviewPlaceholder: string;
}

export interface LegalDocumentPageProps {
  documentTitle: string;
  documentDescription: string;
  companionLink: {
    to: string;
    label: string;
  };
  badgeLabel?: string;
  noticeTitle: string;
  noticeBody: string;
  metadata: {
    status: string;
    lastUpdated: string;
    entityReference: string;
  };
  sections: LegalDocumentSection[];
  icon: AppIconName;
}

export const LegalDocumentPage: React.FC<LegalDocumentPageProps> = ({
  documentTitle,
  documentDescription,
  companionLink,
  badgeLabel,
  noticeTitle,
  noticeBody,
  metadata,
  sections,
  icon,
}) => {
  const { user } = useAuth();
  const { t } = useI18n();
  const resolvedBadgeLabel = badgeLabel ?? t('legal.draftBadge');

  return (
    <Section spacing="md" className="w-full">
      <Container>
        <div className="space-y-[var(--space-6)] min-w-0">
          <PageHeader
            bordered
            breadcrumbs={
              <ol className="flex flex-wrap items-center gap-[var(--space-1)] type-caption text-on-surface-variant list-none p-0 m-0">
                <li>
                  <Link
                    to="/"
                    className="hover:text-on-surface transition-standard rounded-[var(--radius-xs)] focus-ring"
                  >
                    {t('nav.home')}
                  </Link>
                </li>
                <li aria-hidden="true">
                  <AppIcon name="chevron-right" size="xs" />
                </li>
                <li aria-current="page" className="text-on-surface font-medium">
                  {documentTitle}
                </li>
              </ol>
            }
            backLink={{ to: '/', label: t('legal.backToHome') }}
            title={documentTitle}
            description={documentDescription}
            badge={
              <Badge variant="warning" size="sm">
                {resolvedBadgeLabel}
              </Badge>
            }
            actions={
              <Link
                to={companionLink.to}
                className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-surface-container border border-outline-variant type-label text-on-surface hover:border-outline transition-standard whitespace-nowrap"
              >
                <AppIcon name="clipboard" size="sm" className="text-primary" />
                <span>{companionLink.label}</span>
              </Link>
            }
          />

          <Alert variant="warning" title={noticeTitle}>
            {noticeBody}
          </Alert>

          <div className="grid grid-cols-1 min-[840px]:grid-cols-12 gap-[var(--space-6)] items-start min-w-0">
            {/* Sidebar Table of Contents & Status */}
            <aside
              aria-label={t('legal.docNavAria')}
              className="min-[840px]:col-span-4 min-[1200px]:col-span-3 min-[840px]:sticky min-[840px]:top-[calc(var(--size-topbar-h)+var(--space-6))] space-y-[var(--space-4)] min-w-0"
            >
              <Card variant="subtle">
                <CardHeader className="pb-[var(--space-2)]">
                  <div className="flex items-center gap-[var(--space-2)]">
                    <div className="h-8 w-8 rounded-[var(--radius-sm)] bg-primary-container text-on-primary-container inline-flex items-center justify-center shrink-0">
                      <AppIcon name={icon} size="sm" />
                    </div>
                    <CardTitle className="type-label text-on-surface">
                      {t('legal.onThisPage')}
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <nav aria-label={t('legal.docSectionsAria', { title: documentTitle })}>
                    <ol className="space-y-[var(--space-1)] list-none p-0 m-0">
                      {sections.map((section) => (
                        <li key={section.id}>
                          <a
                            href={`#${section.id}`}
                            className="state focus-ring flex items-baseline gap-[var(--space-2)] px-[var(--space-2)] py-[var(--space-2)] rounded-[var(--radius-sm)] type-body-small text-on-surface-variant hover:text-on-surface transition-standard"
                          >
                            <span className="type-caption font-medium text-primary tabular-nums shrink-0">
                              {section.number}.
                            </span>
                            <span className="min-w-0 truncate">{section.title}</span>
                          </a>
                        </li>
                      ))}
                    </ol>
                  </nav>
                </CardContent>
              </Card>

              <Card variant="outline">
                <CardHeader className="pb-[var(--space-2)]">
                  <CardTitle className="type-label text-on-surface">
                    {t('legal.documentStatus')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-[var(--space-3)]">
                  <dl className="space-y-[var(--space-2)] m-0">
                    <div>
                      <dt className="type-caption text-on-surface-variant">{t('legal.approvalStage')}</dt>
                      <dd className="type-label-medium text-on-surface m-0 mt-0.5">
                        {metadata.status}
                      </dd>
                    </div>
                    <div>
                      <dt className="type-caption text-on-surface-variant">{t('legal.effectiveDate')}</dt>
                      <dd className="type-label-medium text-on-surface m-0 mt-0.5">
                        {metadata.lastUpdated}
                      </dd>
                    </div>
                    <div>
                      <dt className="type-caption text-on-surface-variant">{t('legal.operatorReference')}</dt>
                      <dd className="type-label-medium text-on-surface m-0 mt-0.5">
                        {metadata.entityReference}
                      </dd>
                    </div>
                  </dl>
                </CardContent>
              </Card>
            </aside>

            {/* Main Structured Legal Sections */}
            <div className="min-[840px]:col-span-8 min-[1200px]:col-span-9 space-y-[var(--space-5)] min-w-0">
              {sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  aria-labelledby={`${section.id}-heading`}
                  className="scroll-mt-[calc(var(--size-topbar-h)+var(--space-6))]"
                >
                  <Card className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)]">
                    <div className="space-y-[var(--space-4)] max-w-[75ch] min-w-0">
                      <div className="space-y-[var(--space-1)]">
                        <span className="type-overline text-primary block">
                          {t('legal.sectionLabel', { number: section.number })}
                        </span>
                        <h2
                          id={`${section.id}-heading`}
                          className="type-title text-on-surface m-0"
                        >
                          {section.title}
                        </h2>
                        <p className="type-body text-on-surface-variant m-0">
                          {section.summary}
                        </p>
                      </div>

                      <div className="space-y-[var(--space-3)]">
                        {section.paragraphs.map((paragraph, index) => (
                          <p key={index} className="type-body text-on-surface m-0">
                            {paragraph}
                          </p>
                        ))}
                      </div>

                      {section.bulletPoints && section.bulletPoints.length > 0 && (
                        <ul className="space-y-[var(--space-2)] pl-[var(--space-5)] list-disc text-on-surface m-0">
                          {section.bulletPoints.map((point, index) => (
                            <li key={index} className="type-body text-on-surface">
                              {point}
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="rounded-[var(--radius-md)] bg-surface-container border border-dashed border-outline p-[var(--space-3)] flex items-start gap-[var(--space-2)]">
                        <AppIcon
                          name="info"
                          size="sm"
                          className="text-on-surface-variant shrink-0 mt-0.5"
                        />
                        <p className="type-caption text-on-surface-variant m-0">
                          <strong className="font-medium text-on-surface">
                            {t('legal.reviewPlaceholderPrefix')}
                          </strong>
                          {section.reviewPlaceholder}
                        </p>
                      </div>
                    </div>
                  </Card>
                </section>
              ))}

              {/* Related Navigation Footer */}
              <Card variant="subtle" className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)]">
                <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-center justify-between gap-[var(--space-4)]">
                  <div className="space-y-0.5 min-w-0">
                    <h2 className="type-subtitle text-on-surface m-0">
                      {t('legal.relatedTitle')}
                    </h2>
                    <p className="type-body text-on-surface-variant m-0">
                      {t('legal.relatedDesc')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-[var(--space-2)] shrink-0">
                    <Link
                      to={companionLink.to}
                      className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-surface border border-outline-variant type-label text-on-surface hover:border-outline transition-standard whitespace-nowrap"
                    >
                      <span>{companionLink.label}</span>
                    </Link>
                    <Link
                      to={user ? '/dashboard' : '/register'}
                      className="state touch-target focus-ring inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-5)] rounded-[var(--radius-button)] bg-primary text-on-primary type-label transition-standard whitespace-nowrap"
                    >
                      <span>{user ? t('common.openDashboard') : t('legal.returnToRegistration')}</span>
                      <AppIcon name="arrow-right" size="sm" />
                    </Link>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
};

export default LegalDocumentPage;
