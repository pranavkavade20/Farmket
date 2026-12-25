from django.core.management.base import BaseCommand
from services.delivery_slot_service import DeliverySlotService


class Command(BaseCommand):
    help = 'Idempotently generate default IST delivery slots (Morning/Afternoon/Evening) for upcoming days.'

    def add_arguments(self, parser):
        parser.add_argument('--days', type=int, default=7, help='Number of upcoming days (1-30).')
        parser.add_argument('--capacity', type=int, default=20, help='Max order reservations per slot.')
        parser.add_argument('--cutoff-hours', type=int, default=2, help='Hours before slot start when booking closes.')

    def handle(self, *args, **options):
        result = DeliverySlotService.generate_default_slots(
            days=options['days'],
            capacity=options['capacity'],
            cutoff_hours=options['cutoff_hours'],
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"Delivery slots ensured — created: {result['created']}, skipped: {result['skipped']} ({result['days']} day(s))."
            )
        )
