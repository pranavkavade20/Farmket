import { useSEO } from '@/hooks';
import { LegalDocumentPage, type LegalDocumentSection } from '@/components/legal/LegalDocumentPage';

const PRIVACY_SECTIONS: LegalDocumentSection[] = [
  {
    id: 'overview',
    number: '01',
    title: 'Scope & Draft Status',
    summary: 'Overview of how this placeholder privacy notice maps to actual application data handling.',
    paragraphs: [
      'This page establishes the `/privacy` route as part of Farmket public navigation and account onboarding so users can inspect how frontend workflows interact with account and marketplace data.',
      'All policy specifics, retention periods, and regional compliance notices remain subject to review and formal approval before production release.',
    ],
    reviewPlaceholder:
      'Insert the legal data controller name, registered address, privacy officer contact channel, and effective date once approved by legal counsel.',
  },
  {
    id: 'information-collected',
    number: '02',
    title: 'Information Handled by the Application',
    summary: 'Categories of user, commerce, and communication data processed during normal platform use.',
    paragraphs: [
      'Based on the features implemented in the Farmket frontend, the platform processes information you submit through account, marketplace, crop, social, and messaging forms:',
    ],
    bulletPoints: [
      'Account & Profile Details: first name, last name, email address, generated username, account role (buyer or farmer), optional phone number, address details, profile picture, and farm details for farmers.',
      'Commerce & Agricultural Records: produce listings, category metadata, cart items, order totals and delivery notes, reviews, crop growth tracking milestones, and pre-booking reservation requests.',
      'Messages & Community Activity: direct messages, shared media files, community story posts, comments, likes, and saved bookmarks.',
      'Browser Storage Preferences: authentication tokens (`access_token`, `refresh_token`) and theme preference (`theme`) in local storage, plus non-sensitive signup draft fields temporarily cached in `sessionStorage` to prevent form loss during onboarding.',
    ],
    reviewPlaceholder:
      'Review each data category against applicable privacy statutes, add server-side logging/telemetry disclosures if enabled in production, and specify lawful processing bases.',
  },
  {
    id: 'sharing-and-storage',
    number: '03',
    title: 'Data Sharing, Storage & Retention',
    summary: 'How information moves between marketplace participants and infrastructure services.',
    paragraphs: [
      'Public farmer storefront details, published produce listings, and community feed posts are visible to marketplace visitors. Order delivery details and pre-booking contact names are shared between the buyer and farmer involved in that transaction.',
    ],
    reviewPlaceholder:
      'Specify exact cloud hosting locations, third-party service providers or sub-processors, backup/deletion retention schedules, and cross-border transfer safeguards.',
  },
  {
    id: 'security-and-rights',
    number: '04',
    title: 'Security Practices & User Rights',
    summary: 'Account controls currently supported in the UI alongside formal rights procedures to be finalized.',
    paragraphs: [
      'Signed-in users can inspect and update profile fields, update passwords, initiate email changes, and trigger global session sign-out from their Account Profile page.',
    ],
    reviewPlaceholder:
      'Document verifiable security controls approved by engineering, plus formal instructions and timelines for data access, correction, portability, and erasure requests.',
  },
];

const Privacy = () => {
  useSEO({
    title: 'Privacy Policy (Draft) | Farmket',
    description:
      'Draft Privacy Policy outline describing Farmket frontend data flows awaiting formal legal review.',
  });

  return (
    <LegalDocumentPage
      documentTitle="Privacy Policy"
      documentDescription="Draft outline describing how Farmket handles account, marketplace, messaging, and browser session data."
      companionLink={{ to: '/terms', label: 'Read Terms of Service' }}
      noticeTitle="Draft Template — Legal Review Required"
      noticeBody="This document is a structured placeholder pending formal legal and privacy counsel review. Data categories below match observed frontend code, while retention schedules, sub-processors, and contact procedures await legal finalization."
      metadata={{
        status: 'Draft Template (Unfinalized)',
        lastUpdated: 'Pending legal sign-off',
        entityReference: 'Pending data controller details',
      }}
      sections={PRIVACY_SECTIONS}
      icon="verified_user"
    />
  );
};

export default Privacy;
