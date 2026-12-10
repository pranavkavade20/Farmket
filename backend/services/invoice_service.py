from decimal import Decimal
from io import BytesIO
from xml.sax.saxutils import escape as xml_escape

from django.db import transaction
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


FARMKET_GREEN = colors.HexColor('#16C85A')
DARK_INK = colors.HexColor('#111827')
MUTED_INK = colors.HexColor('#6B7280')
SOFT_SURFACE = colors.HexColor('#F3FAF5')
BORDER_GRAY = colors.HexColor('#D1D5DB')


def _format_inr(amount: Decimal | str | int) -> str:
    val = Decimal(str(amount)).quantize(Decimal('0.01'))
    return f'INR {val:,.2f}'


class InvoiceService:
    """Issues canonical Invoice metadata rows and generates Farmket A4 PDFs in memory."""

    ELIGIBLE_PAYMENT_STATUSES = ('paid', 'partially_refunded', 'refunded')

    @staticmethod
    @transaction.atomic
    def ensure_invoice_for_order(order):
        from orders.models import Invoice

        if order.payment_status not in InvoiceService.ELIGIBLE_PAYMENT_STATUSES:
            return None

        existing = Invoice.objects.select_for_update().filter(order=order).first()
        if existing:
            if existing.payment_status_snapshot != order.payment_status:
                existing.payment_status_snapshot = order.payment_status
                existing.save(update_fields=['payment_status_snapshot'])
            return existing

        year = (order.paid_at or timezone.now()).year
        invoice_number = f'INV-{year}-{order.id:06d}'

        if order.payment_method == 'cod':
            delivered_items = list(order.items.filter(status='delivered'))
            settled_total = (
                sum((Decimal(str(i.subtotal)) for i in delivered_items), Decimal('0.00'))
                if delivered_items
                else order.total_amount
            )
        else:
            settled_total = order.total_amount

        invoice = Invoice.objects.create(
            order=order,
            invoice_number=invoice_number,
            buyer=order.buyer,
            subtotal=settled_total,
            tax_amount=Decimal('0.00'),
            total_amount=settled_total,
            payment_method_snapshot=order.payment_method,
            payment_status_snapshot=order.payment_status,
        )
        return invoice

    @staticmethod
    def sync_invoice_snapshot(order):
        from orders.models import Invoice

        invoice = Invoice.objects.filter(order=order).first()
        if invoice and invoice.payment_status_snapshot != order.payment_status:
            invoice.payment_status_snapshot = order.payment_status
            invoice.save(update_fields=['payment_status_snapshot'])
        return invoice

    @staticmethod
    def render_pdf_bytes(invoice) -> bytes:
        order = invoice.order
        buyer = invoice.buyer
        items = list(order.items.select_related('product', 'farmer').order_by('id'))
        paid_tx = order.transactions.filter(status='paid').order_by('-created_at').first()

        buf = BytesIO()
        doc = SimpleDocTemplate(
            buf,
            pagesize=A4,
            leftMargin=16 * mm,
            rightMargin=16 * mm,
            topMargin=16 * mm,
            bottomMargin=16 * mm,
            title=f'Farmket Invoice {invoice.invoice_number}',
        )

        styles = getSampleStyleSheet()
        brand_style = ParagraphStyle(
            'FarmketBrand',
            parent=styles['Heading1'],
            fontName='Helvetica-Bold',
            fontSize=20,
            textColor=colors.white,
            spaceAfter=2,
        )
        sub_white = ParagraphStyle(
            'FarmketSubWhite',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=9,
            textColor=colors.white,
        )
        section_heading = ParagraphStyle(
            'SectionHeading',
            parent=styles['Heading3'],
            fontName='Helvetica-Bold',
            fontSize=10.5,
            textColor=DARK_INK,
            spaceBefore=6,
            spaceAfter=4,
        )
        normal = ParagraphStyle(
            'BodyTextClean',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=9.5,
            leading=13,
            textColor=DARK_INK,
        )
        muted = ParagraphStyle(
            'MutedTextClean',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8.5,
            leading=12,
            textColor=MUTED_INK,
        )

        elements = []

        # Branded header banner
        header_table = Table(
            [[
                [
                    Paragraph('FARMKET', brand_style),
                    Paragraph('Farm-to-Market Direct Marketplace', sub_white),
                ],
                [
                    Paragraph('<b>INVOICE</b>', ParagraphStyle(
                        'InvTitle',
                        parent=styles['Heading2'],
                        fontName='Helvetica-Bold',
                        fontSize=14,
                        alignment=2,
                        textColor=colors.white,
                    )),
                    Paragraph(invoice.invoice_number, ParagraphStyle(
                        'InvNo',
                        parent=styles['Normal'],
                        fontName='Helvetica-Bold',
                        fontSize=9.5,
                        alignment=2,
                        textColor=colors.white,
                    )),
                ],
            ]],
            colWidths=[105 * mm, 73 * mm],
        )
        header_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), FARMKET_GREEN),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
            ('LEFTPADDING', (0, 0), (-1, -1), 12),
            ('RIGHTPADDING', (0, 0), (-1, -1), 12),
        ]))
        elements.append(header_table)
        elements.append(Spacer(1, 10))

        # Buyer and order details grid
        buyer_name = f'{buyer.first_name} {buyer.last_name}'.strip() or buyer.username
        issued_str = timezone.localtime(invoice.issued_at).strftime('%d %b %Y, %I:%M %p')
        order_date_str = timezone.localtime(order.created_at).strftime('%d %b %Y')
        paid_str = (
            timezone.localtime(order.paid_at).strftime('%d %b %Y, %I:%M %p')
            if order.paid_at
            else issued_str
        )

        meta_table = Table(
            [[
                [
                    Paragraph('BILLED TO', section_heading),
                    Paragraph(f'<b>{xml_escape(buyer_name)}</b> (@{xml_escape(buyer.username)})', normal),
                    Paragraph(f'Email: {xml_escape(buyer.email or "N/A")}', normal),
                    Paragraph(f'Phone: {xml_escape(buyer.phone_number or "N/A")}', normal),
                    Paragraph(f'Delivery Address: {xml_escape(order.delivery_address or "")}', normal),
                ],
                [
                    Paragraph('ORDER &amp; PAYMENT INFO', section_heading),
                    Paragraph(f'Order Number: <b>{xml_escape(order.order_number)}</b>', normal),
                    Paragraph(f'Order Date: {order_date_str}', normal),
                    Paragraph(f'Invoice Issued: {issued_str}', normal),
                    Paragraph(f'Payment Confirmed: {paid_str}', normal),
                ],
            ]],
            colWidths=[92 * mm, 86 * mm],
        )
        meta_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), SOFT_SURFACE),
            ('BOX', (0, 0), (-1, -1), 0.5, BORDER_GRAY),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('LEFTPADDING', (0, 0), (-1, -1), 10),
            ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ]))
        elements.append(meta_table)
        elements.append(Spacer(1, 12))

        # Line items table
        rows = [['#', 'Product', 'Farmer', 'Order Type', 'Qty', 'Unit Price', 'Subtotal']]
        for idx, item in enumerate(items, start=1):
            farmer_name = f'{item.farmer.first_name} {item.farmer.last_name}'.strip() or item.farmer.username
            item_type = 'Pre-Book' if item.is_prebooking else 'Standard'
            status_suffix = ' (Cancelled)' if item.status == 'cancelled' else ''
            rows.append([
                str(idx),
                Paragraph(f'{xml_escape(item.product.name)}{status_suffix}', normal),
                Paragraph(xml_escape(farmer_name), normal),
                item_type,
                str(item.quantity),
                _format_inr(item.price),
                _format_inr(item.subtotal),
            ])

        items_table = Table(
            rows,
            colWidths=[10 * mm, 52 * mm, 34 * mm, 22 * mm, 14 * mm, 23 * mm, 23 * mm],
            repeatRows=1,
        )
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), DARK_INK),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 8.5),
            ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 1), (-1, -1), 8.5),
            ('ALIGN', (0, 0), (0, -1), 'CENTER'),
            ('ALIGN', (4, 0), (-1, -1), 'RIGHT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('GRID', (0, 0), (-1, -1), 0.4, BORDER_GRAY),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F9FAFB')]),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ]))
        elements.append(items_table)
        elements.append(Spacer(1, 12))

        # Payment & totals summary
        tx_ref = (
            paid_tx.provider_payment_id or paid_tx.provider_order_id
            if paid_tx
            else 'Cash on Delivery (Collected)'
        )
        summary_rows = [
            ['Payment Method', order.get_payment_method_display()],
            ['Payment Status', order.get_payment_status_display()],
            ['Transaction Reference', tx_ref],
            ['Subtotal', _format_inr(invoice.subtotal)],
            ['Taxes / Platform Fees', _format_inr(invoice.tax_amount)],
            ['Total Paid / Order Total', _format_inr(invoice.total_amount)],
        ]
        if order.refunded_amount and order.refunded_amount > Decimal('0.00'):
            summary_rows.append(['Total Refunded', f'- {_format_inr(order.refunded_amount)}'])
            net_paid = max(Decimal('0.00'), invoice.total_amount - order.refunded_amount)
            summary_rows.append(['Net Settled Amount', _format_inr(net_paid)])

        summary_table = Table(summary_rows, colWidths=[118 * mm, 60 * mm])
        summary_table.setStyle(TableStyle([
            ('FONTNAME', (0, 0), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 0), (-1, -1), 9),
            ('FONTNAME', (0, 5), (-1, 5), 'Helvetica-Bold'),
            ('BACKGROUND', (0, 5), (-1, 5), SOFT_SURFACE),
            ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
            ('BOX', (0, 0), (-1, -1), 0.5, BORDER_GRAY),
            ('INNERGRID', (0, 0), (-1, -1), 0.3, BORDER_GRAY),
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ]))
        elements.append(summary_table)
        elements.append(Spacer(1, 14))

        elements.append(Paragraph(
            'This is a computer-generated invoice issued by Farmket. '
            'For support or refund inquiries, please reference your Order Number and Invoice Number.',
            muted,
        ))

        doc.build(elements)
        pdf_bytes = buf.getvalue()
        buf.close()
        return pdf_bytes
