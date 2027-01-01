import type { LegalText } from '../legal-text';

// Every line describes what the platform really does. Change the code and this
// text together (see UsersService.erase and data-retention.constants.ts).
const text: LegalText = {
  title: 'Privacy Policy',
  intro: 'This page says what BII LocalFinder knows about you, why, who can see it, and how to delete it. It is for the website and the app.',
  updated: 'Last updated',
  date: '1 January 2027',
  contents: 'On this page',
  language: 'Read in',
  write: 'Write to us',
  sections: [
    { id: 'who', title: 'Who we are', text: 'BII LocalFinder is run by BII Technologies in Kigali, Rwanda. We decide how your data is used. For any question about your data, write to {email} or call {phone}.' },
    {
      id: 'collect',
      title: 'What we collect',
      items: [
        'Your account: name, phone number, email if you give it, photo, language and password. We keep the password only in a scrambled form that nobody can read.',
        'If you sign in with Google: your name, email, photo and Google account number.',
        'If you are a provider: your business name, services, prices, city, working hours, work photos and team. For checks, you may send an ID, a business document or a permit.',
        'Your jobs: requests, places, photos, prices, bookings, messages, reviews, reports and disputes.',
        'If you write about a provider who worked for you before: your name, phone number and words. You do not need an account for this.',
        'If you ask us to find someone: what you need, the place and your phone number. You do not need an account for this.',
        'Your location, only if you allow it or type a place.',
        'What you do here: searches, pages you open, things you save, and which advert or link brought you.',
        'If you turn on alerts: an address for your phone or browser, so that alerts can reach it.',
        'Technical data, such as your internet address and the type of phone or browser. Our hosting company records it to keep the service safe. When a page or the app breaks, we get a short report: what broke, on which page, and the type of phone or browser.',
      ],
    },
    {
      id: 'why',
      title: 'Why we use it',
      items: [
        'To give you the service you asked for: your account, your requests, your bookings and your messages.',
        'To check providers, stop cheating and solve problems. This protects you, other people and us.',
        'To show you better results and to learn which adverts work.',
        'To send you alerts and news. You choose these in your settings.',
        'To follow the law.',
      ],
      after: 'We do not sell your data.',
    },
    {
      id: 'see',
      title: 'Who can see it',
      items: [
        'Everyone, also Google: a provider’s public page, with the name, photos, services, prices, city and reviews. A provider’s work photos can also show on the Ideas page. Reviews show the first name of the client.',
        'Providers: a request you send to them, or a job you post for all providers.',
        'The person you book: your phone number and email, only after you agree on a job.',
        'People who work for us: what they need to check providers, answer you and solve disputes. Only they can open ID documents.',
        'If you ask us to find someone: we can give your need, place and phone number to a person who can do the job.',
        'The police, a court or another authority, only when the law says we must.',
      ],
    },
    {
      id: 'companies',
      title: 'Companies that help us',
      text: 'These companies work for us and get only what they need for their part:',
      items: [
        'Vercel runs the website and counts visits. Other companies keep our database and files, send our emails and tell us about faults.',
        'Google is used for sign-in and for alerts on Android. Expo sends the app alerts. Your browser’s company sends the browser alerts.',
        'If we send you an SMS or a WhatsApp message, Twilio or Meta (WhatsApp) sends it. They get your phone number and the message. A message about a new job never has the name or number of the client.',
        'Mapbox finds places. Map pictures come from OpenStreetMap or your phone’s map. Exchange rates come from a rates service. These companies can see your internet address.',
        'When we have few providers for a search, we ask Google Maps for more businesses. Google gets the kind of service and the area, never your words, name or number. Google’s terms (google.com/terms) and privacy policy (policies.google.com/privacy) are for what it shows. If you open Google Maps, you are on Google and its policy applies.',
        'If you pay for a plan online, a payment company takes the payment. We do not see or keep your card number.',
      ],
    },
    {
      id: 'ai',
      title: 'The AI helper',
      text: 'When you use the AI helper or an AI search, your words, and a photo if you add one, go to an AI company: Google, Anthropic or Groq. Voyage AI helps us match searches with provider pages. We take out phone numbers, emails and links that we recognise, but not names, and not what is in a photo. If you use “Speak Kinyarwanda”, our own speech computer turns your recording into text. We do not keep the recording. Do not write secrets there. AI can make mistakes. If you do not want this, use the normal search and the normal request form. If you connect your own assistant, such as Claude, to your account, it can read your bookings and the contact details of a provider you booked. If you allow it, it can also ask a provider for a price or cancel for you. It can never accept a price. What it reads goes to the company behind the assistant, under its own rules. We note when it reads something. You can end it in Account, then “Connected AI assistants”.',
    },
    { id: 'abroad', title: 'Data outside Rwanda', text: 'Many of these companies keep data on computers outside Rwanda, for example in Europe or the United States. We send them only what they need for the work above.' },
    {
      id: 'time',
      title: 'How long we keep it',
      items: [
        'Your account and your pages: until you delete them.',
        'ID documents and permits: up to 6 months after the check.',
        'Proof sent in a dispute: up to 12 months, and until the dispute is closed.',
        'Words of past clients: until you or the provider ask us to delete them. If we do not show them, we delete the phone number at once and the rest within 3 months.',
        'Reports of faults, without your name: up to 3 months after the last time.',
        'A request to find someone: up to 12 months.',
        'Visits, searches and AI chats: up to 12 months.',
        'Alerts you have read: up to 6 months.',
        'Job, price and payment records: as long as we need them for the other person, for accounts and for the law.',
      ],
    },
    {
      id: 'rights',
      title: 'Your rights',
      text: 'You can:',
      items: [
        'see your data and download a copy (Account, then “Privacy and data”);',
        'correct it in your account;',
        'delete it (see the next part);',
        'ask us to stop or limit a use, or say no to news;',
        'take back a permission, such as location or alerts, in your phone or browser.',
      ],
      after: 'You can also write to {email}. We answer within 30 days, and it is free. If you are not happy with our answer, you can complain to the Data Protection and Privacy Office of Rwanda (dpo.gov.rw).',
    },
    {
      id: 'delete-account',
      title: 'Delete your account',
      items: [
        'On the website or in the app: open Account, then “Privacy and data”, then “Delete account”. If you have no password, make one first with “Forgot password”.',
        'Or write to {email} from the email of your account, or call {phone}. We first check that it is you.',
        'If you have no account but asked us to find someone, write or call too, and we delete your number.',
      ],
      after: 'We then delete your name, phone, email, photo, provider page, work photos, messages, AI chats, saved things and alerts. The other person keeps the record of a job you did together, without your name: the service, the request text, its photos, the price and the dates. You cannot undo this. Safety copies can stay a little longer.',
    },
    { id: 'browser', title: 'What we keep in your browser', text: 'We use cookies only to keep you logged in and safe. Your browser also remembers your language, your colours, unfinished forms and a random number for your visit. The number lasts 30 days and shows us which advert brought you. It does not contain your name, but if you make an account we can connect the visit to it. If your browser sends the “Global Privacy Control” signal, we do not make this number. We do not use advert cookies from other companies. While you are logged in, it also keeps your next agreed jobs, with the other person’s name, place and number, so you can read them without internet. We remove them when you log out.' },
    { id: 'safety', title: 'How we protect it', text: 'Data travels over a closed (encrypted) connection. ID documents are kept in a private place. No system is perfectly safe. If your data is lost or stolen, we tell the authority as the law says, and we tell you if it can harm you.' },
    { id: 'children', title: 'Children', text: 'BII LocalFinder is for people aged 18 or older. If you think a child has made an account, write to us and we delete it.' },
    { id: 'changes', title: 'Changes', text: 'If we change this page, we change the date at the top. If the change is important, we also tell you in your account.' },
  ],
};

export default text;
