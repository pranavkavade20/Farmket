import { motion, useReducedMotion } from 'framer-motion';
import { Container, Icon, type IconName } from '@/components/ui';

interface SecurityFeature {
  icon: IconName;
  title: string;
  desc: string;
}

const SECURITY_FEATURES: SecurityFeature[] = [
  {
    icon: 'verified',
    title: 'Verified Farmers Only',
    desc: 'Every farmer undergoes a strict onboarding process including KYC and land verification.',
  },
  {
    icon: 'verified_user',
    title: 'Escrow-based Payments',
    desc: 'Funds are held securely until delivery is confirmed, protecting both parties.',
  },
  {
    icon: 'fingerprint',
    title: 'End-to-End Encryption',
    desc: 'Your personal and financial data is encrypted using industry-standard protocols.',
  },
];

const SECURITY_STANDARDS = ['AES-256', 'PCI-DSS', 'ISO 27001'];

export const TrustSecuritySection = () => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section className="w-full bg-background py-[var(--space-12)] min-[840px]:py-[var(--space-16)] border-b border-outline-variant">
      <Container>
        <div className="grid grid-cols-1 min-[840px]:grid-cols-2 gap-[var(--space-10)] min-[1200px]:gap-[var(--space-16)] items-center">
          {/* Content */}
          <div className="min-w-0">
            <div className="inline-flex items-center gap-[var(--space-2)] px-[var(--space-3)] h-[var(--size-chip-h)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container [font:var(--type-label)] mb-[var(--space-4)]">
              <Icon name="lock" size="sm" />
              <span>Enterprise Security</span>
            </div>

            <h2 className="[font:var(--type-display)] text-on-surface mb-[var(--space-4)] m-0">
              A foundation of trust. <br />
              Secure from soil to sale.
            </h2>
            <p className="[font:var(--type-body-large)] text-on-surface-variant mb-[var(--space-8)] max-w-2xl m-0">
              We employ bank-grade security protocols, robust identity verification, and transparent data practices to ensure every transaction is completely secure.
            </p>

            <div className="space-y-[var(--space-6)]">
              {SECURITY_FEATURES.map((item) => (
                <div key={item.title} className="flex items-start gap-[var(--space-4)]">
                  <div className="w-12 h-12 rounded-[var(--radius-sm)] bg-surface border border-outline-variant flex items-center justify-center shrink-0 text-primary">
                    <Icon name={item.icon} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="[font:var(--type-subtitle)] text-on-surface mb-[var(--space-1)] m-0">
                      {item.title}
                    </h4>
                    <p className="[font:var(--type-body)] text-on-surface-variant m-0">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Visual Element */}
          <div className="flex justify-center min-[840px]:justify-end min-w-0">
            <motion.div
              initial={shouldReduceMotion ? false : { y: 12 }}
              whileInView={{ y: 0 }}
              viewport={{ once: true }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.24, ease: [0.2, 0, 0, 1] }
              }
              className="w-full max-w-md"
            >
              <div className="bg-surface p-[var(--space-8)] rounded-[var(--radius-card)] border border-outline-variant text-center">
                <div className="w-20 h-20 mx-auto rounded-full bg-primary-container text-on-primary-container flex items-center justify-center mb-[var(--space-6)]">
                  <Icon name="verified_user" className="w-10 h-10" />
                </div>
                <h3 className="[font:var(--type-headline)] text-on-surface mb-[var(--space-2)] m-0">
                  100% Secured
                </h3>
                <p className="[font:var(--type-body)] text-on-surface-variant mb-[var(--space-8)] m-0">
                  Protected by industry-leading security standards.
                </p>

                <div className="flex flex-wrap justify-center gap-[var(--space-2)]">
                  {SECURITY_STANDARDS.map((standard) => (
                    <div
                      key={standard}
                      className="h-[var(--size-chip-h)] bg-surface-container border border-outline-variant px-[var(--space-3)] rounded-[var(--radius-chip)] inline-flex items-center justify-center [font:var(--type-caption)] font-medium text-on-surface-variant"
                    >
                      {standard}
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </Container>
    </section>
  );
};
