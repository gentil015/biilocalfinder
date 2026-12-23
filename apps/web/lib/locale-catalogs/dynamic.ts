/**
 * Server-composed sentences (notifications, booking events) cannot be looked
 * up by key. These patterns mirror the Kinyarwanda fallbacks above for the two
 * newer languages; anything unmatched keeps the server's English copy.
 */
export function translateDynamic(locale: 'sw' | 'es', message: string): string | null {
  const unread = message.match(/^Notifications, (\d+) unread$/);
  if (unread) {
    return locale === 'sw'
      ? `Arifa, ${unread[1]} hazijasomwa`
      : `Notificaciones, ${unread[1]} sin leer`;
  }
  const quoteAccepted = message.match(/^Your quote of (.+) was accepted\. A booking has been created — open it to see the agreed details\.$/);
  if (quoteAccepted) {
    return locale === 'sw'
      ? `Ofa yako ya ${quoteAccepted[1]} ilikubaliwa. Uhifadhi umeundwa — ufungue kuona maelezo yaliyokubaliwa.`
      : `Tu cotización de ${quoteAccepted[1]} fue aceptada. Se ha creado una reserva: ábrela para ver los detalles acordados.`;
  }
  const bookingCreated = message.match(/^Your booking with (.+) has been created at the agreed price of (.+)\.$/);
  if (bookingCreated) {
    return locale === 'sw'
      ? `Uhifadhi wako na ${bookingCreated[1]} umeundwa kwa bei iliyokubaliwa ya ${bookingCreated[2]}.`
      : `Tu reserva con ${bookingCreated[1]} se ha creado al precio acordado de ${bookingCreated[2]}.`;
  }
  const providerApproved = message.match(/^(.+) is live\. Finish setting up your services to start receiving requests\.$/);
  if (providerApproved) {
    return locale === 'sw'
      ? `${providerApproved[1]} ameanza kuonekana. Kamilisha kusanidi huduma zako ili uanze kupokea maombi.`
      : `${providerApproved[1]} ya está publicado. Termina de configurar tus servicios para empezar a recibir solicitudes.`;
  }
  const bookingReminderClient = message.match(/^Your (.+) booking with (.+) is coming up on (.+)\.$/);
  if (bookingReminderClient) {
    return locale === 'sw'
      ? `Uhifadhi wako wa ${bookingReminderClient[1]} na ${bookingReminderClient[2]} unakaribia tarehe ${bookingReminderClient[3]}.`
      : `Tu reserva de ${bookingReminderClient[1]} con ${bookingReminderClient[2]} es el ${bookingReminderClient[3]}.`;
  }
  const bookingReminderProvider = message.match(/^You have a (.+) booking scheduled for (.+)\.$/);
  if (bookingReminderProvider) {
    return locale === 'sw'
      ? `Una uhifadhi wa ${bookingReminderProvider[1]} uliopangwa kwa ${bookingReminderProvider[2]}.`
      : `Tienes una reserva de ${bookingReminderProvider[1]} programada para ${bookingReminderProvider[2]}.`;
  }
  const priceProposal = message.match(/^A new price of (.+?)(?:\s+[A-Z]{3})? was proposed$/);
  if (priceProposal) {
    return locale === 'sw'
      ? `Bei mpya ya ${priceProposal[1]} imependekezwa`
      : `Se propuso un nuevo precio de ${priceProposal[1]}`;
  }
  const acceptedPrice = message.match(/^(.+?)(?:\s+[A-Z]{3})? was accepted$/);
  if (acceptedPrice) {
    return locale === 'sw' ? `${acceptedPrice[1]} ilikubaliwa` : `${acceptedPrice[1]} fue aceptado`;
  }
  if (message === 'New message on your dispute') {
    return locale === 'sw' ? 'Ujumbe mpya kwenye tatizo lako' : 'Nuevo mensaje sobre tu disputa';
  }
  return null;
}
