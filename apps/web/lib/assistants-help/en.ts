import type { LegalText } from '../legal-text';

// How a customer uses us from an AI assistant. Change it together with docs/ai/MCP.md.
const text: LegalText = {
  title: 'Use BII LocalFinder in Claude',
  intro: 'Ask Claude to find a plumber, compare prices or check your booking. It uses the real providers and prices of BII LocalFinder.',
  updated: 'Last updated',
  date: '1 January 2027',
  contents: 'On this page',
  language: 'Read in',
  write: 'Write to us',
  sections: [
    {
      id: 'can',
      title: 'What you can do',
      items: [
        'Find and compare providers in Rwanda by service, place, price, rating and working days. You do not need an account.',
        'With your BII account: see your bookings, ask a provider for a price, see the answers, and cancel.',
        'Get the phone number of a provider while you have an open job with them.',
      ],
      after: 'You write to Claude in your own words. Claude does the searching.',
    },
    {
      id: 'connect',
      title: 'Connect Claude',
      items: [
        'Open Claude on a computer or at claude.ai.',
        'Go to Settings, then Connectors, then Add custom connector.',
        'Write BII LocalFinder as the name and this address: {address}',
        'In a chat, press +, then Connectors, and switch on BII LocalFinder.',
        'When you ask about your bookings, Claude shows a button to sign in. Log in to BII LocalFinder and press Connect.',
      ],
      after: 'Claude can change its menus. If yours looks different, look for “Connectors” in the settings. In a company account, the owner of the account may have to add it first.',
    },
    {
      id: 'ask',
      title: 'Things to ask',
      items: [
        '“Find me a plumber in Kigali. My kitchen pipe is leaking.”',
        '“Compare the first two photographers for a wedding.”',
        '“Ask this cleaner for a price for Saturday at 9. I live in Remera.”',
        '“Did they answer with a price?”',
        '“Cancel my painting job. We moved house.”',
      ],
    },
    {
      id: 'book',
      title: 'How booking works',
      items: [
        'Claude shows you the provider, service, day and place. Nothing is sent before you say yes.',
        'The provider gets your request and answers with a price.',
        'Claude shows the price and a link. You accept it on our website. Only then is it a booking.',
        'You pay the provider directly. Claude cannot accept a price or pay.',
      ],
      after: 'We send you the usual messages too, so you always know what was sent in your name.',
    },
    {
      id: 'data',
      title: 'Your data',
      items: [
        'Claude never gets your password. It gets a key that only opens these things.',
        'What Claude reads in your account goes to Anthropic, the company that makes Claude, and its own privacy rules count there.',
        'You can end the connection in Account, then Connected AI assistants. It stops at once.',
        'A new password also ends every connection.',
      ],
      after: 'Read more in our Privacy Policy, under “The AI helper”.',
    },
    {
      id: 'problems',
      title: 'When it does not work',
      items: [
        'Claude finds nobody: try a bigger town nearby or another word for the job. In some places nobody has joined yet.',
        'Claude asks you to sign in again: that is normal after a long time, after a new password, or when it needs to do more than before.',
        '“This assistant is not known”: remove the connector in Claude and add it again.',
        '“Too many calls”: wait an hour, or use the website.',
      ],
      after: 'AI can make mistakes. Check the details before you say yes.',
    },
    {
      id: 'others',
      title: 'Other AI assistants',
      text: 'The same address works with the open standard MCP. We have built it with Claude in mind. Other assistants may search with it, but we do not promise that signing in works there.',
    },
    {
      id: 'help',
      title: 'Help',
      text: 'Write to {email} or call {phone}. Tell us what you asked and what you saw. Never send your password.',
    },
  ],
};

export default text;
