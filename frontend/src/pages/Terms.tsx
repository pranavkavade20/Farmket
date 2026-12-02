import { useSEO } from '@/hooks';
import { LegalDocumentPage, type LegalDocumentSection } from '@/components/legal/LegalDocumentPage';

const TERMS_SECTIONS: LegalDocumentSection[] = [
  {
    id: 'overview',
    number: '01',
    title: 'Scope & Draft Status',
    summary: 'Structured outline governing use of Farmket websites, accounts, and commerce workflows.',
    paragraphs: [
      'Farmket provides a web application interface where agricultural producers ("farmers") can publish crop and produce listings, track harvest timelines, and communicate with buyers, and where registered buyers can browse listings, manage orders, request harvest pre-bookings, and message sellers.',
      'This document is a temporary application route placeholder created so public and registration links resolve cleanly while formal terms of service are drafted and approved.',
    ],
    reviewPlaceholder:
      'Insert full operating company legal name, registered office details, effective date, and formal acceptance terms verified by legal counsel.',
  },
  {
    id: 'accounts-and-roles',
    number: '02',
    title: 'Accounts & Role Permissions',
    summary: 'Access rules for public visitors, registered buyers, registered farmers, and administrators.',
    paragraphs: [
      'Visitors can browse public pages including the home page, marketplace catalog, public farmer storefronts, and community feed without signing in.',
      'Creating an account enables authenticated workspace features corresponding to your selected account type:',
    ],
    bulletPoints: [
      'Buyer accounts support cart management, order tracking, crop pre-bookings, direct messages, and profile settings.',
      'Farmer accounts support product listing management, harvest lifecycle tracking, pre-booking approvals, received order fulfillment, sales analytics, and community posts.',
      'Account credentials, active sessions, and role boundaries are enforced by the application authentication service.',
    ],
    reviewPlaceholder:
      'Specify minimum age requirements, KYC or producer verification criteria, account suspension grounds, and account closure procedures.',
  },
  {
    id: 'marketplace-and-prebookings',
    number: '03',
    title: 'Listings, Orders & Pre-Bookings',
    summary: 'Responsibilities and workflow boundaries for produce listings and forward harvest reservations.',
    paragraphs: [
      'Farmers set unit prices, available quantities, produce descriptions, and harvest estimates within their producer workspace. Buyers submit orders from their shopping cart and can request crop pre-booking allocations linked to active crop cycles.',
      'Direct order placement, cancellation actions, and fulfillment status transitions reflect application state persisted by the Farmket backend.',
    ],
    reviewPlaceholder:
      'Define seller accuracy warranties, cancellation cutoff windows, payment processing and settlement terms, delivery risk transfer, and refund or dispute policies.',
  },
  {
    id: 'community-and-messaging',
    number: '04',
    title: 'Community Feed & Direct Messages',
    summary: 'Conduct expectations across farmer stories, comments, and real-time user chat.',
    paragraphs: [
      'Authenticated users can exchange direct text and media messages with other marketplace participants, and engage on farmer community posts.',
    ],
    reviewPlaceholder:
      'Insert acceptable-use restrictions, prohibited content standards, intellectual property license terms for uploaded media, and content moderation workflows.',
  },
  {
    id: 'liability-and-governing-law',
    number: '05',
    title: 'Warranties, Liability & Governing Law',
    summary: 'Legal disclaimers, jurisdiction, and contact details pending counsel review.',
    paragraphs: [
      'No specific statutory warranties, service-level guarantees, or jurisdictional arbitration clauses are claimed until formal legal copy is approved and published here.',
    ],
    reviewPlaceholder:
      'Insert finalized warranty disclaimers, limitations of liability, indemnities, governing law jurisdiction, and official legal correspondence contact details.',
  },
];

const Terms = () => {
  useSEO({
    title: 'Terms of Service (Draft) | Farmket',
    description:
      'Draft Terms of Service structure for Farmket awaiting formal legal review and final publication.',
  });

  return (
    <LegalDocumentPage
      documentTitle="Terms of Service"
      documentDescription="Structured draft outline for Farmket platform usage, role accounts, marketplace orders, and messaging."
      companionLink={{ to: '/privacy', label: 'Read Privacy Policy' }}
      noticeTitle="Draft Template — Legal Review Required"
      noticeBody="This page provides a clearly labeled placeholder structure so registration and public navigation work without dead links. Statements below reflect observed application capabilities and do not constitute finalized legal terms or contractual guarantees."
      metadata={{
        status: 'Draft Template (Unfinalized)',
        lastUpdated: 'Pending legal sign-off',
        entityReference: 'Pending formal entity details',
      }}
      sections={TERMS_SECTIONS}
      icon="balance"
    />
  );
};

export default Terms;
