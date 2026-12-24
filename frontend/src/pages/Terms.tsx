import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import { LegalDocumentPage, type LegalDocumentSection } from '@/components/legal/LegalDocumentPage';

const Terms = () => {
  const { t } = useI18n();

  useSEO({
    title: t('legal.termsSeoTitle'),
    description: t('legal.termsSeoDesc'),
  });

  const sections: LegalDocumentSection[] = [
    {
      id: 'overview',
      number: '01',
      title: t('legal.terms.s1Title'),
      summary: t('legal.terms.s1Summary'),
      paragraphs: [t('legal.terms.s1P1'), t('legal.terms.s1P2')],
      reviewPlaceholder: t('legal.terms.s1Review'),
    },
    {
      id: 'accounts-and-roles',
      number: '02',
      title: t('legal.terms.s2Title'),
      summary: t('legal.terms.s2Summary'),
      paragraphs: [t('legal.terms.s2P1'), t('legal.terms.s2P2')],
      bulletPoints: [
        t('legal.terms.s2B1'),
        t('legal.terms.s2B2'),
        t('legal.terms.s2B3'),
      ],
      reviewPlaceholder: t('legal.terms.s2Review'),
    },
    {
      id: 'marketplace-and-prebookings',
      number: '03',
      title: t('legal.terms.s3Title'),
      summary: t('legal.terms.s3Summary'),
      paragraphs: [t('legal.terms.s3P1'), t('legal.terms.s3P2')],
      reviewPlaceholder: t('legal.terms.s3Review'),
    },
    {
      id: 'community-and-messaging',
      number: '04',
      title: t('legal.terms.s4Title'),
      summary: t('legal.terms.s4Summary'),
      paragraphs: [t('legal.terms.s4P1')],
      reviewPlaceholder: t('legal.terms.s4Review'),
    },
    {
      id: 'liability-and-governing-law',
      number: '05',
      title: t('legal.terms.s5Title'),
      summary: t('legal.terms.s5Summary'),
      paragraphs: [t('legal.terms.s5P1')],
      reviewPlaceholder: t('legal.terms.s5Review'),
    },
  ];

  return (
    <LegalDocumentPage
      documentTitle={t('legal.termsTitle')}
      documentDescription={t('legal.termsDesc')}
      companionLink={{ to: '/privacy', label: t('legal.readPrivacy') }}
      noticeTitle={t('legal.noticeTitle')}
      noticeBody={t('legal.termsNoticeBody')}
      metadata={{
        status: t('legal.draftStatusValue'),
        lastUpdated: t('legal.pendingSignOff'),
        entityReference: t('legal.pendingEntity'),
      }}
      sections={sections}
      icon="scale"
    />
  );
};

export default Terms;
