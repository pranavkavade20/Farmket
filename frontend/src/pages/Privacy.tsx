import { useSEO } from '@/hooks';
import { useI18n } from '@/i18n/I18nContext';
import { LegalDocumentPage, type LegalDocumentSection } from '@/components/legal/LegalDocumentPage';

const Privacy = () => {
  const { t } = useI18n();

  useSEO({
    title: t('legal.privacySeoTitle'),
    description: t('legal.privacySeoDesc'),
  });

  const sections: LegalDocumentSection[] = [
    {
      id: 'overview',
      number: '01',
      title: t('legal.privacy.s1Title'),
      summary: t('legal.privacy.s1Summary'),
      paragraphs: [t('legal.privacy.s1P1'), t('legal.privacy.s1P2')],
      reviewPlaceholder: t('legal.privacy.s1Review'),
    },
    {
      id: 'information-collected',
      number: '02',
      title: t('legal.privacy.s2Title'),
      summary: t('legal.privacy.s2Summary'),
      paragraphs: [t('legal.privacy.s2P1')],
      bulletPoints: [
        t('legal.privacy.s2B1'),
        t('legal.privacy.s2B2'),
        t('legal.privacy.s2B3'),
        t('legal.privacy.s2B4'),
      ],
      reviewPlaceholder: t('legal.privacy.s2Review'),
    },
    {
      id: 'sharing-and-storage',
      number: '03',
      title: t('legal.privacy.s3Title'),
      summary: t('legal.privacy.s3Summary'),
      paragraphs: [t('legal.privacy.s3P1')],
      reviewPlaceholder: t('legal.privacy.s3Review'),
    },
    {
      id: 'security-and-rights',
      number: '04',
      title: t('legal.privacy.s4Title'),
      summary: t('legal.privacy.s4Summary'),
      paragraphs: [t('legal.privacy.s4P1')],
      reviewPlaceholder: t('legal.privacy.s4Review'),
    },
  ];

  return (
    <LegalDocumentPage
      documentTitle={t('legal.privacyTitle')}
      documentDescription={t('legal.privacyDesc')}
      companionLink={{ to: '/terms', label: t('legal.readTerms') }}
      noticeTitle={t('legal.noticeTitle')}
      noticeBody={t('legal.privacyNoticeBody')}
      metadata={{
        status: t('legal.draftStatusValue'),
        lastUpdated: t('legal.pendingSignOff'),
        entityReference: t('legal.pendingController'),
      }}
      sections={sections}
      icon="shield-check"
    />
  );
};

export default Privacy;
