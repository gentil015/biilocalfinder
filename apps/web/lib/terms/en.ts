import type { LegalText } from '../legal-text';

// Every line describes what the platform really does. When the meaning changes,
// also raise CURRENT_TERMS_VERSION on the website, in the app and in the API.
const text: LegalText = {
  title: 'Terms and Conditions',
  intro: 'These are the rules for using BII LocalFinder, on the website and in the app. They are written in plain words. Please read them before you make an account.',
  version: 'Version',
  updated: 'Last updated',
  date: '28 December 2026',
  contents: 'On this page',
  language: 'Read in',
  write: 'Write to us',
  sections: [
    { id: 'who', title: 'Who we are', text: 'BII LocalFinder is run by BII Technologies in Kigali, Rwanda. It helps people find someone for a job, ask for prices, book and give a review. You can reach us at {email} or {phone}.' },
    { id: 'agree', title: 'Agreeing to these rules', text: 'Everyone can look around, and can ask us to find someone, without an account. To ask a provider for a price, to book or to offer services, you need an account. You accept these rules when you make it. If you do not agree with them, please do not make an account.' },
    {
      id: 'account',
      title: 'Your account',
      items: [
        'You must be 18 or older.',
        'Give your true name and a phone number or email that is yours. Keep them up to date.',
        'Keep your password and your codes secret. Our team never asks for them.',
        'If someone else used your account, change your password and tell us at {email} or {phone}.',
        'Do not pretend to be another person, and do not make a new account to get around a block.',
        'You are responsible for what is done with your account, unless the law says otherwise.',
      ],
    },
    { id: 'independent', title: 'Providers work for themselves', text: 'Providers are independent people and businesses. They are not our employees, agents or partners. The agreement about a job is between the client and the provider. We are not a side of that agreement.' },
    {
      id: 'clients',
      title: 'If you are a client',
      items: [
        'Ask only for jobs that you really need, and describe the job, the place and the time correctly.',
        'Before you say yes to a price, check what is included, what is not, and the day.',
        'Give the provider safe access to the place, and pay what you agreed.',
        'If you cannot keep the time, tell the provider as early as you can.',
      ],
    },
    {
      id: 'providers',
      title: 'If you are a provider',
      items: [
        'Offer only work that you can really do, with true prices, photos and places.',
        'Say clearly in your price what is included and what costs extra.',
        'Come at the agreed time and do the work well and safely.',
        'You must have the permits, insurance and tax papers that the law asks for your work. For some work, such as electricity, we ask you to send us the permit.',
        'Some provider pages go live only after our team has said yes.',
      ],
    },
    { id: 'checks', title: 'What “Verified” means', text: 'Our team can check documents that a provider sends, such as an ID, a business document or a permit. “Verified” means that we checked such a document on one day. It is not a promise that the work will be good or safe. We can take the mark away, and it can run out. Always use your own judgement, too.' },
    {
      id: 'booking',
      title: 'How a booking works',
      items: [
        'Asking for a price is free, and it is not a booking.',
        'The provider sends a price. When the client accepts it, there is a booking.',
        'Each side can cancel in the app or on the website before the work begins.',
        'If you want to change the day, the work or the price, agree on it in the chat, so that both of you have it in writing.',
      ],
    },
    {
      id: 'money',
      title: 'Money',
      items: [
        'Clients pay providers directly. We do not take, keep or pass on this money, and we take no share of it.',
        'Agree before the work begins: the price, when and how to pay, and what happens to a deposit if someone cancels.',
        'Because this money does not come to us, we cannot pay it back. We can help you talk to each other (see “When something goes wrong”).',
        'Providers can use BII LocalFinder for free, and can choose a paid plan. You see the price and what you get before you choose. If you pay online, a payment company takes the payment.',
        'You can cancel a plan at any time in your plan settings. If you think a payment for a plan is wrong, write to {email} and we check it.',
      ],
    },
    {
      id: 'not-allowed',
      title: 'What is not allowed',
      items: [
        'Cheating, false papers, fake accounts, fake photos of work or fake jobs.',
        'Threats, insults, hate, sexual harassment or violence.',
        'Asking for or offering anything that is against the law.',
        'Buying reviews, writing false ones, or pressing someone for a good one.',
        'Sending adverts to people who did not ask, or using someone’s phone number or address for something else.',
        'Breaking into the platform, disturbing it, or copying its data with robots.',
      ],
    },
    { id: 'reviews', title: 'Reviews', text: 'Only a client with a finished booking can write a review, once for each booking and within 60 days. Write what really happened. Leave out private details and insults. Anyone can report a review. We can hide a review that breaks these rules. Reviews are the opinion of the person who wrote them, not ours.' },
    { id: 'content', title: 'Your photos and words', text: 'What you put here stays yours. You allow us, for free, to store it, show it and change its size or language so that the platform works, and to show public pages and photos of work when we present BII LocalFinder. When you delete something, we stop showing it. Put only photos and texts here that you may use. Our name, logo, design and software belong to us. Please do not copy them.' },
    { id: 'ai', title: 'The AI helper', text: 'The AI helper can make mistakes. Check prices, dates and names before you agree to something. It cannot book for you without your yes. The Privacy Policy says where your words go.' },
    {
      id: 'problems',
      title: 'When something goes wrong',
      items: [
        'First talk to the other person, in the chat if you can.',
        'If that does not help, open a dispute on the booking. Our team reads both sides and looks at the proof. We can suggest an answer and act on accounts, but we are not a court.',
        'You can report a person or a page at any time. If someone is in danger, call the police first.',
        'You can always go to a court or another authority.',
      ],
    },
    { id: 'blocking', title: 'When we limit or close an account', text: 'If someone breaks these rules, cheats or puts people at risk, we can hide a page, stop bookings, or close the account for some time or for good. We look at how serious it is and at the proof. If you think we made a mistake, write to {email} or call {phone}, and a person will look at it again. You can delete your own account at any time in “Privacy and data”.' },
    { id: 'responsibility', title: 'What we are responsible for', text: 'We work to keep the platform running and safe, but we cannot promise that it always works or has no mistakes. We do not do the jobs, so we are not responsible for the work, the acts or the promises of clients and providers, as far as the law allows this. Nothing here takes away rights that the law gives you, or responsibility that the law does not let us refuse.' },
    { id: 'privacy', title: 'Your data', text: 'The Privacy Policy says what we know about you, why, who can see it, and how to delete it.' },
    { id: 'law', title: 'The law', text: 'The law of Rwanda applies to these rules, and the courts of Rwanda decide. If you live in another country, you keep the rights that its law always gives you. If two languages of this page say different things, the English text counts.' },
    { id: 'changes', title: 'Changes', text: 'If we change these rules, we change the version and the date at the top. If the change is important, we tell you in your account before it starts. If you do not agree, you can stop using the platform and delete your account.' },
  ],
};

export default text;
