export type PdfLocale = 'en' | 'fr' | 'rw' | 'sw' | 'es';

const en = {
  offer: 'Price offer', summary: 'Job summary', receipt: 'Receipt', number: 'Number', date: 'Date', from: 'From', client: 'Client', job: 'Job',
  service: 'Service', price: 'Price', agreedPrice: 'Agreed price', duration: 'Estimated duration', plannedDate: 'Planned date', place: 'Place',
  finishedOn: 'Finished on', materials: 'Materials', included: 'Included', excluded: 'Not included', message: 'Message',
  validUntil: 'Valid until', paidOn: 'Payment confirmed by the provider on', notPaid: 'The provider has not confirmed payment here yet.',
  registration: 'Registration number', branch: 'Branch',
  direct: 'The client pays the provider directly. BII LocalFinder does not handle this payment.',
  notTax: 'This is not an RRA (EBM) tax invoice.', madeWith: 'Made with BII LocalFinder',
};
export type PdfLabels = typeof en;

export const PDF_LABELS: Record<PdfLocale, PdfLabels> = {
  en,
  fr: {
    offer: 'Offre de prix', summary: 'Résumé du travail', receipt: 'Reçu', number: 'Numéro', date: 'Date', from: 'De', client: 'Client', job: 'Travail',
    service: 'Service', price: 'Prix', agreedPrice: 'Prix convenu', duration: 'Durée estimée', plannedDate: 'Date prévue', place: 'Lieu',
    finishedOn: 'Terminé le', materials: 'Matériaux', included: 'Inclus', excluded: 'Non inclus', message: 'Message',
    validUntil: "Valable jusqu'au", paidOn: 'Paiement confirmé par le prestataire le', notPaid: "Le prestataire n'a pas encore confirmé le paiement ici.",
    registration: "Numéro d'enregistrement", branch: 'Succursale',
    direct: 'Le client paie directement le prestataire. BII LocalFinder ne gère pas ce paiement.',
    notTax: "Ceci n'est pas une facture fiscale RRA (EBM).", madeWith: 'Fait avec BII LocalFinder',
  },
  rw: {
    offer: 'Igiciro gitanzwe', summary: "Incamake y'akazi", receipt: 'Inyemezabwishyu', number: 'Nimero', date: 'Itariki', from: 'Bivuye kuri', client: 'Umukiriya', job: 'Akazi',
    service: 'Serivisi', price: 'Igiciro', agreedPrice: 'Igiciro cyumvikanyweho', duration: 'Igihe bizamara', plannedDate: 'Itariki iteganyijwe', place: 'Ahantu',
    finishedOn: 'Karangiye ku wa', materials: 'Ibikoresho', included: 'Birimo', excluded: 'Ntibirimo', message: 'Ubutumwa',
    validUntil: 'Gifite agaciro kugeza', paidOn: 'Utanga serivisi yemeje ko yishyuwe ku wa', notPaid: 'Utanga serivisi ntaremeza hano ko yishyuwe.',
    registration: "Nimero y'ubwanditsi", branch: 'Ishami',
    direct: 'Umukiriya yishyura utanga serivisi ubwe. BII LocalFinder ntinyuramo ayo mafaranga.',
    notTax: "Iyi si fagitire y'umusoro ya RRA (EBM).", madeWith: 'Byakozwe na BII LocalFinder',
  },
  sw: {
    offer: 'Ofa ya bei', summary: 'Muhtasari wa kazi', receipt: 'Risiti', number: 'Nambari', date: 'Tarehe', from: 'Kutoka', client: 'Mteja', job: 'Kazi',
    service: 'Huduma', price: 'Bei', agreedPrice: 'Bei iliyokubaliwa', duration: 'Muda unaokadiriwa', plannedDate: 'Tarehe iliyopangwa', place: 'Mahali',
    finishedOn: 'Imekamilika tarehe', materials: 'Vifaa', included: 'Imejumuishwa', excluded: 'Haijajumuishwa', message: 'Ujumbe',
    validUntil: 'Inatumika hadi', paidOn: 'Mtoa huduma amethibitisha malipo tarehe', notPaid: 'Mtoa huduma bado hajathibitisha malipo hapa.',
    registration: 'Nambari ya usajili', branch: 'Tawi',
    direct: 'Mteja humlipa mtoa huduma moja kwa moja. BII LocalFinder haishughulikii malipo haya.',
    notTax: 'Hii si ankara ya kodi ya RRA (EBM).', madeWith: 'Imetengenezwa na BII LocalFinder',
  },
  es: {
    offer: 'Oferta de precio', summary: 'Resumen del trabajo', receipt: 'Recibo', number: 'Número', date: 'Fecha', from: 'De', client: 'Cliente', job: 'Trabajo',
    service: 'Servicio', price: 'Precio', agreedPrice: 'Precio acordado', duration: 'Duración estimada', plannedDate: 'Fecha prevista', place: 'Lugar',
    finishedOn: 'Terminado el', materials: 'Materiales', included: 'Incluido', excluded: 'No incluido', message: 'Mensaje',
    validUntil: 'Válido hasta', paidOn: 'Pago confirmado por el proveedor el', notPaid: 'El proveedor aún no ha confirmado el pago aquí.',
    registration: 'Número de registro', branch: 'Sucursal',
    direct: 'El cliente paga directamente al proveedor. BII LocalFinder no gestiona este pago.',
    notTax: 'Esto no es una factura fiscal de la RRA (EBM).', madeWith: 'Hecho con BII LocalFinder',
  },
};
