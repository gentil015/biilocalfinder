import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { bookingAllowsContact } from '../bookings/booking-contact';
import { BookingsService } from '../bookings/bookings.service';
import { QuotesService } from '../quotes/quotes.service';
import { fullName } from './business-tools.service';
import { PDF_LABELS, PdfLabels, PdfLocale } from './pdf-labels';

const INK = rgb(0.063, 0.141, 0.243);
const MUTED = rgb(0.33, 0.4, 0.47);
const LINE = rgb(0.85, 0.88, 0.89);
const GREEN = rgb(0.059, 0.361, 0.302);
const WHITE = rgb(1, 1, 1);
const MARGIN = 50;
const WIDTH = 595.28;
const HEIGHT = 841.89;

/** The built-in PDF fonts cover Latin letters only; anything else (emoji) is dropped rather than failing. */
export function pdfText(value: string): string {
  return value
    .normalize('NFC')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u00A0\u202F\t]/g, ' ')
    .replace(/[^\n\x20-\x7E\u00A1-\u00FF\u0152\u0153\u2013\u2014\u2022\u2026\u20AC]/g, '');
}

class Sheet {
  private page!: PDFPage;
  private y = 0;

  constructor(private doc: PDFDocument, private regular: PDFFont, private bold: PDFFont) {
    this.newPage();
  }

  private newPage() {
    this.page = this.doc.addPage([WIDTH, HEIGHT]);
    this.y = HEIGHT - MARGIN;
  }

  private room(height: number) {
    if (this.y - height < MARGIN + 30) this.newPage();
  }

  gap(size: number) {
    this.y -= size;
  }

  wrap(text: string, font: PDFFont, size: number, width: number): string[] {
    const lines: string[] = [];
    for (const paragraph of pdfText(text).split('\n')) {
      let line = '';
      for (let word of paragraph.split(' ')) {
        // A word longer than the line (a link, a long name) is cut, not run off the page.
        while (font.widthOfTextAtSize(word, size) > width) {
          let end = word.length - 1;
          while (end > 1 && font.widthOfTextAtSize(word.slice(0, end), size) > width) end -= 1;
          if (line) lines.push(line);
          line = '';
          lines.push(word.slice(0, end));
          word = word.slice(end);
        }
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) > width) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    return lines;
  }

  text(value: string, options: { size?: number; bold?: boolean; color?: typeof INK; x?: number; width?: number } = {}) {
    const { size = 10.5, bold = false, color = INK, x = MARGIN, width = WIDTH - 2 * MARGIN } = options;
    const font = bold ? this.bold : this.regular;
    for (const line of this.wrap(value, font, size, width)) {
      this.room(size * 1.45);
      this.y -= size * 1.45;
      this.page.drawText(line, { x, y: this.y, size, font, color });
    }
  }

  row(label: string, value: string, strong = false) {
    const size = strong ? 15 : 10.5;
    const lines = this.wrap(value, strong ? this.bold : this.regular, size, WIDTH - 2 * MARGIN - 160);
    this.room(lines.length * size * 1.45 + 12);
    this.y -= 7;
    lines.forEach((line, index) => {
      this.y -= size * 1.45;
      if (index === 0) this.page.drawText(pdfText(label), { x: MARGIN, y: this.y, size: 10, font: this.regular, color: MUTED });
      this.page.drawText(line, { x: MARGIN + 160, y: this.y, size, font: strong ? this.bold : this.regular, color: INK });
    });
    this.y -= 7;
    this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: WIDTH - MARGIN, y: this.y }, thickness: 0.6, color: LINE });
  }

  list(title: string, items: string[]) {
    if (!items.length) return;
    this.gap(12);
    this.text(title, { bold: true });
    for (const item of items) this.text(`\u2022 ${item}`, { x: MARGIN + 8, width: WIDTH - 2 * MARGIN - 8 });
  }

  letterhead(name: string, details: string[]) {
    const height = 40 + details.length * 13 + 24;
    this.page.drawRectangle({ x: 0, y: HEIGHT - height, width: WIDTH, height, color: GREEN });
    const [title] = this.wrap(name, this.bold, 20, WIDTH - 2 * MARGIN);
    this.page.drawText(title, { x: MARGIN, y: HEIGHT - 42, size: 20, font: this.bold, color: WHITE });
    details.forEach((line, index) => {
      const [first] = this.wrap(line, this.regular, 10, WIDTH - 2 * MARGIN);
      this.page.drawText(first, { x: MARGIN, y: HEIGHT - 60 - index * 13, size: 10, font: this.regular, color: WHITE });
    });
    this.y = HEIGHT - height - 12;
  }

  footer(lines: string[]) {
    for (const page of this.doc.getPages()) {
      lines.forEach((line, index) => {
        page.drawText(pdfText(line), { x: MARGIN, y: 34 - index * 12, size: 8.5, font: this.regular, color: MUTED });
      });
    }
  }
}

@Injectable()
export class DocumentsService {
  constructor(
    private prisma: PrismaService,
    private subscriptions: SubscriptionsService,
    private bookings: BookingsService,
    private quotes: QuotesService,
  ) {}

  async quotePdf(quoteId: string, userId: string) {
    const found = await this.prisma.quote.findUnique({ where: { id: quoteId }, select: { requestId: true, providerId: true } });
    if (!found) throw new NotFoundException('Price offer not found');
    // The same check as reading the offers on screen: client, or the provider who made it.
    const visible = await this.quotes.findForRequest(found.requestId, userId);
    if (!visible.some((quote) => quote.id === quoteId)) throw new NotFoundException('Price offer not found');

    const quote = await this.prisma.quote.findUniqueOrThrow({
      where: { id: quoteId },
      include: {
        booking: { select: { status: true } },
        request: { select: { title: true, service: { select: { name: true } }, client: { select: { user: { select: { firstName: true, lastName: true } } } } } },
      },
    });
    const { sheet, doc, t, day } = await this.start(quote.providerId, userId, 'offer', quoteId, null, bookingAllowsContact(quote.booking?.status));
    sheet.row(t.client, fullName(quote.request.client.user));
    sheet.row(t.job, quote.request.title);
    sheet.row(t.service, quote.request.service.name);
    sheet.row(t.price, money(Number(quote.price), quote.currency), true);
    if (quote.estimatedDuration) sheet.row(t.duration, quote.estimatedDuration);
    if (quote.proposedDate) sheet.row(t.plannedDate, day(quote.proposedDate));
    if (quote.place) sheet.row(t.place, quote.place);
    if (quote.expiresAt) sheet.row(t.validUntil, day(quote.expiresAt));
    if (quote.materials) sheet.row(t.materials, quote.materials);
    sheet.list(t.included, quote.includedItems);
    sheet.list(t.excluded, quote.excludedItems);
    if (quote.description) {
      sheet.gap(12);
      sheet.text(t.message, { bold: true });
      sheet.text(quote.description);
    }
    return this.finish(doc, sheet, t, `offer-${short(quoteId)}.pdf`);
  }

  async bookingPdf(bookingId: string, userId: string) {
    const seen = await this.bookings.findOne(bookingId, userId);
    if (seen.status !== 'COMPLETED') throw new BadRequestException('The document is ready when the job is completed');
    const booking = await this.prisma.booking.findUniqueOrThrow({
      where: { id: bookingId },
      include: {
        branch: { select: { name: true, address: true, phone: true } },
        agreement: { select: { finalPrice: true, currency: true, includedItems: true, excludedItems: true } },
        client: { select: { user: { select: { firstName: true, lastName: true } } } },
        serviceRequest: { select: { title: true, service: { select: { name: true } } } },
      },
    });
    const { sheet, doc, t, day } = await this.start(booking.providerId, userId, booking.clientPaidAt ? 'receipt' : 'summary', bookingId, booking.branch);
    sheet.row(t.client, fullName(booking.client.user));
    sheet.row(t.job, booking.serviceRequest.title);
    sheet.row(t.service, booking.serviceRequest.service.name);
    if (booking.scheduledAt) sheet.row(t.plannedDate, day(booking.scheduledAt));
    if (booking.completedAt) sheet.row(t.finishedOn, day(booking.completedAt));
    sheet.row(t.agreedPrice, money(Number(booking.agreement?.finalPrice ?? booking.agreedPrice), booking.agreement?.currency ?? booking.currency), true);
    sheet.list(t.included, booking.agreement?.includedItems ?? []);
    sheet.list(t.excluded, booking.agreement?.excludedItems ?? []);
    sheet.gap(14);
    sheet.text(booking.clientPaidAt ? `${t.paidOn} ${day(booking.clientPaidAt)}` : t.notPaid, { bold: true });
    return this.finish(doc, sheet, t, `job-${short(bookingId)}.pdf`);
  }

  private async start(
    providerId: string,
    userId: string,
    kind: 'offer' | 'summary' | 'receipt',
    id: string,
    branch: { name: string; address: string | null; phone: string | null } | null,
    showPhone = true,
  ) {
    const [provider, reader, { rules }] = await Promise.all([
      this.prisma.provider.findUniqueOrThrow({
        where: { id: providerId },
        select: { businessName: true, phone: true, registrationNumber: true, location: { select: { city: true, addressLine: true } } },
      }),
      this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { locale: true } }),
      this.subscriptions.rulesFor(providerId),
    ]);
    const locale: PdfLocale = reader.locale && reader.locale in PDF_LABELS ? (reader.locale as PdfLocale) : 'en';
    const t = PDF_LABELS[locale];
    const day = (date: Date) => date.toLocaleDateString(locale === 'rw' ? 'en-GB' : locale === 'en' ? 'en-GB' : locale, { timeZone: 'Africa/Kigali', day: 'numeric', month: locale === 'rw' ? 'numeric' : 'long', year: 'numeric' });
    const doc = await PDFDocument.create();
    const sheet = new Sheet(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold));
    doc.setTitle(`${t[kind]} - ${pdfText(provider.businessName)}`);

    const address = branch?.address ?? provider.location?.addressLine ?? provider.location?.city;
    const details = [
      ...(branch ? [`${t.branch}: ${branch.name}`] : []),
      [address, showPhone ? branch?.phone ?? provider.phone : null].filter(Boolean).join('  |  '),
      ...(provider.registrationNumber ? [`${t.registration}: ${provider.registrationNumber}`] : []),
    ].filter(Boolean);
    const branded = rules.some((rule) => rule.key === 'branded_documents' && rule.allowed);
    if (branded) sheet.letterhead(provider.businessName, details);
    else {
      sheet.text(provider.businessName, { size: 13, bold: true });
      if (details.length) sheet.text(details.join('\n'), { size: 9.5, color: MUTED });
      sheet.gap(10);
    }
    sheet.text(t[kind], { size: 22, bold: true });
    sheet.text(`${t.number} ${short(id)}  |  ${t.date} ${day(new Date())}`, { size: 9.5, color: MUTED });
    sheet.gap(12);
    return { sheet, doc, t, day };
  }

  private async finish(doc: PDFDocument, sheet: Sheet, t: PdfLabels, fileName: string) {
    sheet.footer([`${t.direct} ${t.notTax}`, t.madeWith]);
    return { fileName, content: Buffer.from(await doc.save()) };
  }
}

function short(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

function money(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}
