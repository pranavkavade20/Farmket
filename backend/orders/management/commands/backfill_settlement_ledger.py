from django.core.management.base import BaseCommand
from services.payout_service import PayoutService


class Command(BaseCommand):
    help = 'Idempotently backfill FarmerSettlementEntry rows for delivered/COD-collected items and processed refunds.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Report candidate records without writing to the database.',
        )

    def handle(self, *args, **options):
        dry_run = bool(options.get('dry_run'))
        result = PayoutService.backfill_historical_ledger(dry_run=dry_run)
        if dry_run:
            self.stdout.write(
                self.style.WARNING(
                    f"[DRY RUN] Candidates — online: {result['online_candidates']}, "
                    f"cod: {result['cod_candidates']}, refunds: {result['refund_candidates']}"
                )
            )
        else:
            self.stdout.write(
                self.style.SUCCESS(
                    f"Backfill complete — online created: {result['online_created']}, "
                    f"cod created: {result['cod_created']}, "
                    f"refund debits created: {result['refund_debits_created']}"
                )
            )
