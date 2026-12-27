import type { LocaleCatalog } from './locale-catalogs/types';

export const LOCALES = [
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    dir: 'ltr',
  },
  {
    code: 'rw',
    nativeName: 'Ikinyarwanda',
    englishName: 'Kinyarwanda',
    dir: 'ltr',
  },
  {
    code: 'fr',
    nativeName: 'Français',
    englishName: 'French',
    dir: 'ltr',
  },
  {
    code: 'sw',
    nativeName: 'Kiswahili',
    englishName: 'Swahili',
    dir: 'ltr',
  },
  {
    code: 'es',
    nativeName: 'Español',
    englishName: 'Spanish',
    dir: 'ltr',
  },
] as const;

export type LocaleCode = (typeof LOCALES)[number]['code'];

export const DEFAULT_LOCALE: LocaleCode = 'en';

export function isLocaleCode(value: unknown): value is LocaleCode {
  return typeof value === 'string' && LOCALES.some((l) => l.code === value);
}

export function resolveLocale(value: unknown): LocaleCode {
  return isLocaleCode(value) ? value : DEFAULT_LOCALE;
}

export function localeMeta(code: string) {
  return LOCALES.find((l) => l.code === code) ?? LOCALES[0];
}

const EN = {
  'common.settings': 'Settings',
  'common.loading': 'Loading…',
  'common.tryAgain': 'Try again',
  'common.saving': 'Saving…',
  'common.save': 'Save',
  'common.saved': 'Saved',
  'common.cancel': 'Cancel',
  'common.required': 'Required',
  'common.optional': 'Optional',
  'provider.quote.addedCount': '{count} of 20 added. Press Enter to add another.',
  'quote.price': 'Price',
  'quote.priceWithCurrency': 'Price ({currency})',
  'workspace.pendingInvitations': 'Pending invitations ({count})',
  'workspace.invitedAs': 'Invited as {role}',
  'booking.history.transition': 'Moved from “{from}” to “{to}”',
  'booking.progress.title': 'Booking progress',
  'booking.progress.description': 'Follow the job from an agreed price through to completion.',
  'booking.progress.cancelNotice': 'This booking was cancelled before it was completed.',
  'booking.progress.current': 'Current',
  'booking.step.current': 'Current step',
  'booking.step.whatNext': 'What happens next:',
  'booking.step.accepted.label': 'Price agreed',
  'booking.step.accepted.summary': 'The price is agreed and the job is ready to confirm.',
  'booking.step.accepted.description':
    'The price is agreed. The job is not scheduled yet. Confirm the booking when you are ready.',
  'booking.step.accepted.next': 'Confirm the booking to move ahead. Either side can still cancel.',
  'booking.step.confirmed.label': 'Booking confirmed',
  'booking.step.confirmed.summary': 'The job is confirmed and waiting to start.',
  'booking.step.confirmed.description':
    'Both sides are committed and the job is on. If a date was set, a reminder is sent before it.',
  'booking.step.confirmed.next':
    'The provider starts the job when the time comes. Either side can still cancel before work begins.',
  'booking.step.inProgress.label': 'Work in progress',
  'booking.step.inProgress.summary': 'The provider is doing the job now.',
  'booking.step.inProgress.description':
    'The provider is doing the job now. The booking can no longer be cancelled.',
  'booking.step.inProgress.next':
    'The provider marks the job completed when it is finished. If something goes wrong, report a problem.',
  'booking.step.completed.label': 'Completed',
  'booking.step.completed.summary': 'Job done — the review window is open.',
  'booking.step.completed.description':
    'The job is finished. Payment is arranged directly between client and provider, never through the platform.',
  'booking.step.completed.next':
    'The client can leave a review for 60 days. If something is wrong, report it on this page.',
  'booking.step.cancelled.label': 'Cancelled',
  'booking.step.cancelled.summary': 'This booking was cancelled before completion.',
  'booking.step.cancelled.description':
    'This booking was cancelled before the work was completed. It stays on record, but no further steps happen on it.',
  'booking.step.cancelled.next': 'If money or conduct is in question, either side can still open a dispute.',
  'booking.step.unknown.label': 'Booking',
  'booking.step.unknown.summary': 'This booking is being worked through.',
  'booking.step.unknown.description':
    'This booking is being worked through. Open it again shortly for the latest status.',
  'booking.history.requested': 'Request sent',
  'booking.history.quoted': 'Price offer sent',
  'booking.history.negotiating': 'Discussing price',
  'booking.history.accepted': 'Price agreed',
  'booking.history.confirmed': 'Booking confirmed',
  'booking.history.inProgress': 'Work in progress',
  'booking.history.completed': 'Completed',
  'booking.history.cancelled': 'Cancelled',
  'booking.history.unknown': 'Updated',
  'booking.action.cancelBooking': 'Cancel booking',
  'booking.action.cancelAcceptedDescription': 'Ends the booking before any work starts. It stays on record.',
  'booking.action.cancelConfirmedDescription': 'Ends the booking before work begins. It stays on record.',
  'booking.action.startJob': 'Start job',
  'booking.action.startDescription': 'Tells the client you have begun the work.',
  'booking.action.markCompleted': 'Mark completed',
  'booking.action.completeDescription':
    'Tells the client the job is done and opens their 60-day window to leave a review.',
  'booking.page.agreedPrice': 'Agreed price',
  'booking.page.agreedDate': 'Agreed date',
  'booking.page.dateNotSet': 'Not set yet — arrange a time with the other side through messages.',

  'requestActions.accept': 'Accept request',
  'requestActions.discuss': 'Discuss with client',
  'requestActions.cantHelp': "Can't help",
  'requestActions.declining': 'Declining…',
  'requestActions.error': "Couldn't mark this as one you can't help. Try again.",

  'Incoming requests': 'Service Requests',
  'Client Requests': 'Service Requests',
  'Service Requests': 'Service Requests',
  'provider.requests.eyebrow': 'Provider',
  'provider.requests.title': 'Service Requests',
  'provider.requests.description': 'The help clients have asked for, from new requests to finished work.',
  'provider.requests.loading': 'Loading requests…',
  'provider.requests.error': 'Could not load your requests',
  'provider.requests.emptyTitle': 'Nothing to handle right now',
  'provider.requests.emptyBody': 'When a client needs a service you offer, it will appear here.',
  'provider.requests.service': 'Service',
  'provider.requests.requirements': 'What they need',
  'provider.requests.date': 'Preferred date',
  'provider.requests.location': 'Where',
  'provider.requests.noDate': 'No date chosen yet',
  'provider.requests.noLocation': 'Location not given',
  'provider.requests.noService': 'Service not named',
  'provider.requests.noDetails': 'No description was added',
  'provider.requests.client': 'From {name}',
  'provider.requests.section.new': 'New requests',
  'provider.requests.section.reviewing': 'Reviewing requests',
  'provider.requests.section.conversations': 'Conversations in progress',
  'provider.requests.section.confirmed': 'Confirmed bookings',
  'provider.requests.section.completed': 'Services completed',
  'provider.requests.section.new.empty': 'No new requests. You’re all caught up.',
  'provider.requests.section.reviewing.empty': 'Nothing waiting for a reply.',
  'provider.requests.section.conversations.empty': 'No discussions in progress.',
  'provider.requests.section.confirmed.empty': 'No confirmed bookings right now.',
  'provider.requests.section.completed.empty': 'No completed services yet.',

  'provider.requestDetail.loading': 'Loading request…',
  'provider.requestDetail.error': 'Could not load this request',
  'provider.requestDetail.notFound': 'Request not found',
  'provider.requestDetail.eyebrow': 'Service request',
  'provider.requestDetail.details': 'What they asked for',
  'provider.requestDetail.notes': 'Anything else',
  'provider.requestDetail.direct': 'Sent directly to you — you and the client can talk about the details here.',
  'provider.requestDetail.open': 'Other providers may also reply to this request.',
  'provider.requestDetail.broadcast': 'Providers who offer this service can reply to this request.',

  'journey.title': 'Your service journey',
  'journey.description': 'Where things stand and what happens next.',
  'journey.viewBooking': 'View booking',
  'journey.youAreHere': 'You are here',
  'journey.step.sent.label': 'Request sent',
  'journey.step.sent.summary': 'Your request is with the provider.',
  'journey.step.sent.summaryOpen': 'Matching providers can see your request.',
  'journey.step.reviewing.label': 'Provider reviewing',
  'journey.step.reviewing.summary': 'The provider is looking over what you asked for.',
  'journey.step.discussing.label': 'Discussing details and price',
  'journey.step.discussing.summary': 'You agree on the details and the price together.',
  'journey.step.confirmed.label': 'Booking confirmed',
  'journey.step.confirmed.summary': 'Your booking and the date are agreed.',
  'journey.step.inProgress.label': 'Service in progress',
  'journey.step.inProgress.summary': 'The work is happening now.',
  'journey.step.completed.label': 'Service completed',
  'journey.step.completed.summary': 'The work is finished.',
  'journey.headline.cancelled': 'This request is closed',
  'journey.next.cancelled': 'No more steps will happen on it. You can start a new request whenever you are ready.',
  'journey.headline.completed': 'Service complete',
  'journey.next.completed': 'The work is finished. You can leave a review within 60 days.',
  'journey.headline.inProgress': 'Service is under way',
  'journey.next.inProgress': 'The provider will mark the work complete when it is finished. Payment is arranged directly with them.',
  'journey.headline.confirmed': 'Booking confirmed',
  'journey.next.confirmed': 'The provider starts on the agreed date. You both get a reminder beforehand.',
  'journey.headline.bookingCreated': 'Agreement reached',
  'journey.next.bookingCreated': 'Open the booking to confirm the details and the date.',
  'journey.headline.negotiating': 'Talking about the details',
  'journey.next.negotiating': 'Reply in the offer thread to keep things moving.',
  'journey.headline.oneQuote': 'One offer is ready',
  'journey.headline.quotesReady': '{count} offers are ready',
  'journey.next.quotesReady': 'Compare the details and the price, then choose the one you want.',
  'journey.headline.noOpenQuotes': 'No open offers right now',
  'journey.next.noOpenQuotes': 'You can open this request to more providers or start a new one.',
  'journey.headline.waiting': 'Waiting for a first reply',
  'journey.next.waitingDirect': '{providerName} will look over your request and reply here.',
  'journey.next.waitingOpen': 'Matching providers can reply. You will hear from us when the first one arrives.',

  'requests.list.eyebrow': 'Workspace',
  'requests.list.title': 'Your requests',
  'requests.list.description': 'The services you asked for and how they are going.',
  'requests.list.new': 'New request',
  'requests.list.loading': 'Loading your requests…',
  'requests.list.error': 'Could not load your requests',
  'requests.list.emptyTitle': 'No service requests yet',
  'requests.list.emptyBody': 'Tell us what you need and nearby providers can reply with a price.',
  'requests.list.emptyAction': 'Post your first request',
  'requests.list.oneQuote': '{count} offer',
  'requests.list.quotes': '{count} offers',

  'languages.eyebrow': 'Settings',
  'languages.title': 'Language',
  'languages.description':
    'Choose the language the app uses for you. Your choice saves to your account and follows you to other devices.',
  'languages.panelTitle': 'App language',
  'languages.panelDescription': 'One language at a time. Changes apply immediately.',
  'languages.current': 'Current',
  'languages.formatsIn': 'Dates and numbers will be formatted for',
  'languages.regionNote':
    'This changes the interface language only. Content providers write — service descriptions, reviews, offers — stays in the language it was written in.',
  'languages.save': 'Save language',
  'languages.saving': 'Saving…',
  'languages.saved': 'Language saved.',
  'languages.error': 'Could not save your language. Try again.',
  'languages.useLanguage': 'Use {name}',
  'languages.selectedLabel': 'Selected language',
  'onboarding.step': 'Step {step} of {total}',

  'notifications.loading': 'Loading your preferences…',
  'notifications.title': 'Notifications',
  'notifications.description':
    'Choose how you want to hear about each kind of update. Every switch saves on its own — there’s no form to submit.',
  'notifications.thisDevice': 'This device',
  'notifications.thisDeviceDescription':
    'Push needs a one-time permission on each browser or phone you sign in on.',
  'notifications.smsUnavailable': 'SMS notifications aren’t available yet.',
  'notifications.deliveryChannels': 'Delivery channels',
  'notifications.deliveryChannelsDescription':
    'Pick a channel per update type. Turning everything off for a category is allowed — nothing is forced on.',
  'notifications.updateType': 'Update type',
  'notifications.error': 'Could not save that change',
  'notifications.quietHours': 'Quiet hours',
  'notifications.quietHoursDescription': 'Delay non-urgent push, email, SMS, and WhatsApp while you are asleep.',
  'notifications.quietStart': 'Quiet hours start',
  'notifications.quietEnd': 'Quiet hours end',
  'notifications.timezone': 'Notification timezone',
  'notifications.center': 'Notification center',

  'personalization.loading': 'Loading your settings…',
  'personalization.loadError':
    'We couldn’t load your settings. Check your connection and try again.',
  'personalization.saveError':
    'That change wasn’t saved. Check your connection and try again.',
  'personalization.retry': 'Try again',
  'personalization.title': 'Personalization',
  'personalization.description':
    'Control how BII LocalFinder tailors your experience. Each switch saves as soon as you flip it.',
  'personalization.recommendations': 'Recommendations',
  'personalization.activeCount': '{on} of {total} active.',
  'personalization.autoSave': 'Changes save automatically',
  'personalization.interests': 'Your interests',
  'personalization.interestsDescription':
    'What we’ve learned from what you’ve been looking at. The more you browse, the sharper this gets.',
  'personalization.recommendationsEnabled': 'Personalized recommendations',
  'personalization.recommendationsEnabledDescription':
    'Use your activity to tailor what you see. Turning this off shows popular, nearby, and highly-rated providers instead.',
  'personalization.locationEnabled': 'Location-based recommendations',
  'personalization.locationEnabledDescription':
    'Factor in your location to show nearby providers first.',
  'personalization.recentlyViewed': 'Recently viewed',
  'personalization.recentlyViewedDescription':
    'Show providers you’ve recently looked at on your homepage.',

  'authGate.body': 'This page shows your own information. Log in to view it.',
  'authGate.browse': 'Browse providers',
  'authGate.signIn': 'Log in',
  'authGate.title': 'Log in to continue',
  'auth.email': 'Email address',
  'auth.emailPlaceholder': 'you@company.com',
  'auth.password': 'Password',
  'auth.passwordPlaceholder': 'Enter your password',
  'auth.forgotPassword': 'Forgot password?',
  'auth.rememberMe': 'Remember me',
  'auth.staySignedIn': 'You stay signed in on this device for 30 days. Log out when using a shared device.',
  'auth.showPassword': 'Show password',
  'auth.hidePassword': 'Hide password',
  'auth.secureSignIn': 'Secure sign-in',
  'auth.secureConnection': 'Secure, encrypted connection',
  'auth.trustedPlatform': 'Trusted local service platform',
  'auth.securityNote': 'Your account is protected with secure authentication. BII LocalFinder never shares your password.',
  'auth.heroDescription':
    'A trusted marketplace connecting people with reliable local service providers — built for confidence, clarity, and real-world work.',
  'auth.trustSecure': 'Secure accounts',
  'auth.trustVerified': 'Verified providers',
  'auth.trustLocal': 'Local & accessible',
  'auth.visualNearby': 'Nearby professionals',
  'auth.visualNearbySub': 'Discover trusted services around you',
  'auth.visualLive': 'Live',
  'auth.visualVerifiedLabel': 'Trust',
  'auth.visualVerifiedValue': 'Verified profiles',
  'auth.visualVerifiedSub': 'Identity checks before you connect',
  'auth.visualConnectLabel': 'Connection',
  'auth.visualConnectValue': 'Direct & simple',
  'auth.visualConnectSub': 'Message, compare, and book with confidence',
  'auth.visualMapCaption': 'Service discovery across your area',
  'auth.visualTrusted': 'Built for trust',
  'auth.pointVerifiedTitle': 'Every provider is identity-checked',
  'auth.pointVerifiedBody':
    'You see the verification state before you ever send a message.',
  'auth.pointCompareTitle': 'Offers you can actually compare',
  'auth.pointCompareBody':
    'Scope, price and terms land in the same structured thread.',
  'auth.pointPayTitle': 'No escrow, no middleman',
  'auth.pointPayBody': 'Pay the provider directly once the work is done.',
  'auth.pointNearbyTitle': 'Get found by people nearby',
  'auth.pointNearbyBody':
    'A verified profile puts you in front of local buyers actively searching.',
  'auth.pointPipelineTitle': 'A pipeline, not a phone book',
  'auth.pointPipelineBody':
    'Requests, offers, messages and bookings all live in one workspace.',
  'auth.pointPriceTitle': 'You set the price',
  'auth.pointPriceBody':
    'Structured offers keep the conversation about scope, not haggling.',

  'login.eyebrow': 'Welcome back',
  'login.heading': 'Work with people you can actually verify.',
  'login.heroTitle': 'Find Trusted Services. Connect with Confidence.',
  'login.heroDescription':
    'BII LocalFinder brings reliable local professionals and the people who need them into one secure, easy-to-use platform.',
  'login.title': 'Welcome back',
  'login.description': 'Log in to continue to your BII LocalFinder account.',
  'login.passwordUpdated': 'Password updated. Log in with your new password.',
  'login.submit': 'Log in',
  'login.submitting': 'Signing in…',
  'login.failed': 'Login failed. Check your details and try again.',
  'login.footer': 'Don’t have an account?',
  'login.footerAction': 'Create one free',
  'login.asideCities': 'Kigali · Rubavu · Musanze · Huye',

  'register.forClients': 'For clients',
  'register.forProviders': 'For providers',
  'register.eyebrow': 'Create account',
  'register.headingClient': 'Hire local talent without the guesswork.',
  'register.headingProvider': 'Turn your trade into a pipeline of local work.',
  'register.heroTitle': 'Your Next Connection Starts Here.',
  'register.heroDescriptionClient':
    'Join BII LocalFinder to discover trusted professionals, compare offers clearly, and get work done with confidence.',
  'register.heroDescriptionProvider':
    'Join BII LocalFinder to showcase your services, reach nearby clients, and grow your work through a trusted platform.',
  'register.title': 'Create your account',
  'register.subtitle': 'Free to join. It only takes a minute.',
  'register.accountType': 'Account type',
  'register.roleQuestion': 'How will you use BII LocalFinder?',
  'register.roleClient': 'I’m hiring',
  'register.roleClientHint': 'I need a service. Find local pros, compare offers and book.',
  'register.roleProvider': 'I’m offering',
  'register.roleProviderHint': 'I provide a service. List your skills and get hired nearby.',
  'register.firstName': 'First name',
  'register.firstNamePlaceholder': 'Jean',
  'register.lastName': 'Last name',
  'register.lastNamePlaceholder': 'Uwase',
  'register.passwordHint': 'At least 8 characters',
  'register.passwordSupport': 'Use at least 8 characters for a strong password.',
  'register.confirmPassword': 'Confirm password',
  'register.confirmPasswordPlaceholder': 'Re-enter your password',
  'register.passwordMismatch': 'The two passwords do not match.',
  'register.acceptTermsError': 'Please accept the Terms and Conditions to continue.',
  'register.contactRequired': 'Enter an email address or phone number.',
  'register.submitClient': 'Create client account',
  'register.submitProvider': 'Create provider account',
  'register.creating': 'Creating account…',
  'register.failed': 'Registration failed. Please check your details and try again.',
  'register.footer': 'Already have an account?',
  'register.footerAction': 'Log in',
  'register.asideFooter': 'Join as a client or a provider in under a minute.',
  'verifyEmail.eyebrow': 'One last step',
  'verifyEmail.heading': 'Verify your email',
  'verifyEmail.subtitle': 'Enter the 6-digit code we sent to your email address.',
  'verifyEmail.title': 'Check your inbox',
  'verifyEmail.codeLabel': 'Verification code',
  'verifyEmail.placeholder': '6-digit code',
  'verifyEmail.send': 'Send code',
  'verifyEmail.resend': 'Resend code',
  'verifyEmail.sending': 'Sending…',
  'verifyEmail.verify': 'Verify email',
  'verifyEmail.verifying': 'Verifying…',
  'verifyEmail.sendFailed': 'We could not send the code. Please try again.',
  'verifyEmail.verifyFailed': 'That code did not work. Check it and try again.',
  'verifyEmail.success': 'Email verified',
  'verifyEmail.skip': 'Continue without verifying',
  'verifyEmail.verifiedAlready': 'Your email is already verified.',
  'verifyEmail.hint': 'The code expires in 10 minutes.',
  'register.termsPrefix': 'I have read and agree to the',
  'register.termsLink': 'Terms and Conditions',
  'footer.terms': 'Terms and Conditions',
  'footer.privacyUnavailable': 'Privacy Policy not yet published',
  'footer.privacy': 'Privacy',
  'footer.payments': 'Payments & refunds',

  'legal.terms.eyebrow': 'Legal',
  'legal.terms.title': 'Terms and Conditions',
  'legal.terms.intro':
    'These Terms explain the rules for using BII LocalFinder to find local services, send requests, compare quotes and arrange work with independent providers.',
  'legal.terms.version': 'Version',
  'legal.terms.effective': 'Effective date',
  'legal.terms.effectiveDate': '8 November 2026',
  'legal.terms.updated': 'Last updated',
  'legal.terms.updatedDate': '8 November 2026',
  'legal.terms.contents': 'On this page',
  'legal.terms.language': 'Read in',
  'legal.terms.legalNoticeTitle': 'Draft for review',
  'legal.terms.legalNotice':
    'This document is a product-specific draft, not legal advice or a statement that the platform complies with every law. The platform owner should approve it and qualified Rwandan counsel should review it before production use. The Kinyarwanda text is a draft translation and needs professional legal validation.',
  'legal.terms.privacyUnavailable':
    'A separate Privacy Policy has not yet been published. These Terms are not a Privacy Policy; the platform owner must publish a reviewed privacy notice before relying on one.',
  'legal.terms.privacyUnavailableTitle': 'Privacy Policy',
  'legal.terms.reportLink': 'Report a problem',
  'legal.terms.backToTop': 'Back to top',
  'legal.terms.section.1': 'Introduction and acceptance',
  'legal.terms.body.1':
    'BII LocalFinder is an online marketplace that helps clients discover local service providers, send service requests, receive and compare quotes, communicate, arrange bookings and review completed work. Providers are independent people or businesses, not BII LocalFinder employees. Public browsing is available, while an account is needed for account-based activities such as requesting a service, quoting, messaging, booking, reviewing or managing a provider profile. By creating an account, you must actively accept the version shown during registration. Your continued use is subject to the applicable version of these Terms. Nothing here creates an employment, agency, partnership or joint-venture relationship between BII LocalFinder and a user.',
  'legal.terms.section.2': 'Definitions',
  'legal.terms.body.2':
    '“BII LocalFinder” means the marketplace service operating under that name; it does not identify a registered legal entity. “Platform” means its website, applications, APIs and related features. “User” means a person using the Platform; a “Client” seeks work and a “Service Provider” offers it. “Account” means a registered user profile and its access credentials. “Service” means work offered by a provider. “Booking Request” means a client’s request for service and quotes; “Booking” means the arrangement created when a client accepts a provider’s quote. “Verification” means the Platform’s recorded review of specified provider information or documents. “Review” means feedback about a completed booking. “Personal Information” means information relating to an identified or identifiable person. “Platform Administrator” means an authorized person administering the Platform.',
  'legal.terms.section.3': 'Account registration and security',
  'legal.terms.body.3':
    'Registration currently asks for your first and last name, email address, password and account role; a phone number is optional at sign-up. You must provide accurate information, keep it current and choose only the client or provider role offered by the form. Do not impersonate another person or create accounts to deceive, evade restrictions or manipulate the Platform. Keep your password and sign-in devices secure; you are responsible for activity through your Account unless applicable law says otherwise. If you believe your Account is compromised, stop using it on shared devices, change your password if you can, and report the issue through an available Platform reporting route. A dedicated account-compromise contact channel has not been configured.',
  'legal.terms.section.4': 'Client responsibilities',
  'legal.terms.body.4':
    'Clients must submit genuine requests with accurate descriptions, location and timing; communicate respectfully; and use messages and booking controls honestly. Do not send fraudulent, abusive, spam or knowingly misleading requests, or repeatedly book and cancel to disrupt providers. Review quotes and any included or excluded work, materials, price and proposed date before accepting. A client and provider must agree any changes directly and treat each other’s property, time and professional work with care. Reviews must reflect your own genuine completed booking and experience.',
  'legal.terms.section.5': 'Service Provider responsibilities',
  'legal.terms.body.5':
    'A direct provider registration creates a provider profile that must complete onboarding before public display; an existing client may apply to upgrade to a provider account, and that application is reviewed by an administrator. Providers must keep profile, service, price, coverage and contact information accurate; list only services they genuinely offer; and describe scope, materials, exclusions, timing and price honestly in quotes. Deliver work as agreed, communicate promptly and respectfully, and honor bookings you confirm or promptly discuss a change with the client. Do not misrepresent a business, qualifications or affiliation. You alone are responsible for holding and maintaining any licences, permits, qualifications, insurance or other authorizations required for your work, and for complying with applicable laws, safety duties, tax obligations and consumer requirements.',
  'legal.terms.section.6': 'Provider verification',
  'legal.terms.body.6':
    'The Platform supports identity, business and service-specific verification submissions. Depending on the type, it may request a national identity card, passport or driving licence; business registration or tax documents; or a professional licence, certificate or other supporting document, together with related details. Documents are submitted for administrator review and are stored privately; only authorized administrators receive short-lived document access links. Uploading a document is not approval. Provider identity verification requires an approved, live identity record; a phone number is an optional profile detail and is not verified. Business verification is a separate status, and service verification relates to an individual offering. Statuses may expire, be rejected or suspended, and may be reviewed again. A badge is a limited check of stated information at a point in time, not a guarantee of a provider’s character, competence, service quality, safety, legality or future conduct. False information or documents may lead to restrictions or termination.',
  'legal.terms.section.7': 'Services and bookings',
  'legal.terms.body.7':
    'Clients can browse provider profiles and services, send a request to one provider or open it to eligible providers, and receive structured quotes and messages. A request by itself is not a confirmed booking. A booking is created when the client accepts a pending quote; it starts in “Accepted” status. Either party may move it to “Confirmed”; the provider may then mark it “In progress” and “Completed”. The available controls permit cancellation before work begins, subject to the current booking status. There is no separate rescheduling workflow: the parties should agree changes in writing through the available conversation and update the arrangement themselves. If work or a booking is not honored, communicate with the other party and use the booking dispute/report process where available. BII LocalFinder does not decide every disagreement.',
  'legal.terms.section.8': 'Payments, fees, subscriptions and refunds',
  'legal.terms.body.8':
    'Clients pay providers directly for the service work; BII LocalFinder does not collect, hold or transfer those service payments and does not take a marketplace commission on them. The parties must agree payment timing, method, any deposit and any service refund directly before work. The Platform separately supports paid provider subscriptions: available plans, prices, billing intervals and entitlements are displayed in the subscription flow, and a configured payment provider processes those subscription charges. Providers can cancel a subscription through the billing feature; the current implementation marks it cancelled immediately and does not delete provider data. A general subscription cancellation and refund policy, including treatment of partial periods, failed charges and chargebacks, has not been published in the codebase; these terms do not invent one. The platform owner must approve and publish that policy. Nothing here limits mandatory rights under applicable law.',
  'legal.terms.section.9': 'Prohibited activities',
  'legal.terms.body.9':
    'You must not create fake accounts or provider profiles; impersonate a person or business; submit fraudulent documents, false listings or misleading advertisements; scam, defraud, harass, threaten or abuse anyone; manipulate, buy or coerce reviews; spam users; misuse or disclose personal information without authority; access another account or Platform data without permission; interfere with the Platform or attempt to exploit its vulnerabilities; or use the Platform for an unlawful purpose. Do not bypass technical safeguards or use automated access that disrupts the service. Report suspected security problems through an available reporting route and do not exploit or disclose them to harm others.',
  'legal.terms.section.10': 'Reviews and ratings',
  'legal.terms.body.10':
    'Only the client on a completed booking may submit a review, and the current system allows one review per booking within its review window. Reviews must describe a genuine experience and must not contain false claims, private information, threats, discrimination, spam or unrelated advertising. Do not pay for, fabricate or manipulate reviews in a way that misrepresents a genuine experience; providers must not threaten or pressure clients for a favorable rating. Reviews may be reported, checked by administrators and hidden or restored under the Platform’s moderation process. Published reviews and ratings are user opinions, not a guarantee or endorsement by BII LocalFinder.',
  'legal.terms.section.11': 'Restrictions, suspension and termination',
  'legal.terms.body.11':
    'Administrators may investigate reports and may restrict booking or provider visibility, suspend verification, temporarily suspend an account or permanently restrict access when there is a reasonable policy, safety, fraud or legal concern. Decisions may consider the seriousness, recurrence, evidence and risk; restrictions are not automatic findings of wrongdoing. Temporary and permanent suspensions can prevent login, while visibility restrictions can remove a provider from public discovery. The account API permits an appeal for an active restriction, but the web interface does not currently provide a dedicated appeal form; the platform owner should provide an accessible route. The Platform may suspend or restrict use where required by law or to protect users and the service. Users may request account deletion in account settings; deletion/anonymization is subject to data needed for open bookings, disputes, security, legal obligations or legitimate records.',
  'legal.terms.section.12': 'Privacy and Personal Information',
  'legal.terms.body.12':
    'The Platform handles information needed to operate accounts and marketplace features. This includes registration and optional contact details; provider profiles, offerings, prices and approximate public service locations; requests, quotes, messages, bookings, reviews, reports and disputes; verification submissions; subscription records; and account preferences and service activity. Information is used to provide these features, communicate with participants, administer verification and safety, prevent misuse, process provider subscriptions and maintain records. Relevant clients and providers see information needed to handle their requests, quotes, bookings and conversations; public provider pages display profile information, the provider’s business contact phone when supplied, services, prices and reviews, with exact street address and full-precision location withheld by the current public-profile response. Passwords and refresh tokens are stored as hashes; private verification documents are available only to authorized administrators through expiring links. When you use an AI search or assistance feature, information needed for that feature may be sent to a configured third-party provider: Anthropic for request assistance, or Groq or Google Gemini for other assistance features; without a provider key, the relevant feature uses a local mock. Depending on the feature, this can include your prompt and recent assistant messages, a request photo, search coordinates, or limited recent account or workspace context such as requests, quotes, bookings, offerings and availability. Some text is passed through pattern-based redaction for common email addresses, phone numbers, URLs and long numbers, but this is not complete anonymization and does not remove information from images. The current web client sets the AI-processing flag automatically and does not ask for a separate affirmative choice for each feature. Do not include sensitive information in AI prompts or images. The owner must confirm provider terms, data locations and retention, and decide on an explicit opt-in and fuller provider notice. Users can update account details, export account data or request deletion through account features. A separate Privacy Policy has not yet been published; the owner must establish and publish reviewed purposes, retention, sharing, security and rights procedures. These Terms are not a substitute for that notice.',
  'legal.terms.section.13': 'Complaints and disputes',
  'legal.terms.body.13':
    'For a service disagreement, first communicate respectfully with the other party and keep relevant quote, message and booking details. A participant in a booking can open a dispute, exchange messages and evidence, and request administrator review; the Platform records an outcome where its process permits. Users can also submit reports about accounts or providers using in-product reporting controls. BII LocalFinder may review reports, take proportionate account or visibility action, and facilitate the available dispute process, but it does not guarantee a resolution, determine every legal claim, or replace a court or regulator. No general support email, telephone number or postal contact is documented in the codebase; the owner must publish a reliable administration/contact route.',
  'legal.terms.section.14': 'Limitation of liability',
  'legal.terms.body.14':
    'BII LocalFinder provides tools to discover providers, exchange requests and quotes, and manage bookings; the provider, not the Platform, is responsible for performing the provider’s professional work, and the client is responsible for deciding whether to engage them. Verification, profile information, ratings and reviews are limited indicators and do not guarantee quality, safety, availability, legality or results. The Platform cannot promise uninterrupted or error-free access and may need to maintain, change or suspend features. To the extent permitted by law, BII LocalFinder is not responsible for a user’s independent acts, omissions or service agreement with another user. This does not exclude or limit liability, consumer rights or remedies that applicable law does not allow to be excluded or limited, nor does it excuse the Platform’s own obligations.',
  'legal.terms.section.15': 'Intellectual property and user content',
  'legal.terms.body.15':
    'BII LocalFinder and its licensors retain rights in the Platform’s name and branding, logos, design, software, source code and Platform-created content, subject to applicable law. You retain rights you hold in content you submit, such as profile details, service descriptions, messages, portfolio materials and reviews. You give BII LocalFinder a non-exclusive, worldwide, royalty-free permission to host, store, reproduce, display and adapt that content only as reasonably needed to operate, secure, promote and improve the Platform and show it to the audiences you select. You confirm that you have the rights and permissions needed to submit it. You must not copy, reverse engineer or commercially exploit Platform materials except as allowed by law or with permission.',
  'legal.terms.section.16': 'Changes to these Terms',
  'legal.terms.body.16':
    'BII LocalFinder may revise these Terms as the service or law changes. Each published version must show a version number and effective date. We will take reasonable steps to notify users of material changes through the Platform or another available channel. A future material change may require renewed affirmative acceptance before affected account services continue; the current registration flow records acceptance for new accounts, and an existing-user reacceptance workflow is not currently implemented. A material update must not be treated as accepted merely because a user did not see a notice.',
  'legal.terms.section.17': 'Governing law and legal review',
  'legal.terms.body.17':
    'Rwandan law is the intended governing law and Rwanda is the intended jurisdiction, subject to review and confirmation by qualified Rwandan legal counsel. Relevant legal review should consider Law No. 058/2021 relating to the protection of personal data and privacy, Rwanda’s rules on electronic transactions, consumer protection and contractual obligations, as well as mandatory rights and dispute procedures. The Platform does not claim that these draft Terms or its current product practices have been certified as compliant. Nothing in this section removes a right to bring a matter before a competent authority or court where the law permits.',

  'forgot.eyebrow': 'Account recovery',
  'forgot.heading': 'Let’s get you back in.',
  'forgot.heroTitle': 'Secure access, back in your hands.',
  'forgot.heroDescription':
    'Recover your account safely with a simple verification step. We’ll help you get back to trusted local services.',
  'forgot.title': 'Forgot your password?',
  'forgot.description':
    'Enter the email you signed up with and we’ll send you a code to reset your password.',
  'forgot.sent':
    'If an account with that email exists, we sent a password reset code. It may take a minute to arrive.',
  'forgot.sentCode':
    'If an account with that email exists, we sent a 6-digit reset code to your email.',
  'forgot.enterCode': 'Enter reset code',
  'forgot.nothing': 'Nothing after a few minutes? Check your spam folder, or',
  'forgot.tryDifferent': 'try a different email',
  'forgot.submit': 'Send reset code',
  'forgot.sending': 'Sending…',
  'forgot.failed': 'Could not send the reset code. Please try again.',
  'forgot.footer': 'Remembered it?',
  'forgot.footerAction': 'Back to log in',

  'reset.eyebrow': 'Account recovery',
  'reset.headingIncomplete': 'Something’s missing.',
  'reset.heading': 'Choose a new password.',
  'reset.heroTitle': 'Set a fresh password with confidence.',
  'reset.heroDescription': 'Create a new password to secure your account and get back to BII LocalFinder safely.',
  'reset.noTokenTitle': 'Reset code missing or invalid',
  'reset.noTokenBody':
    'Enter the 6-digit code from your email to continue. You can request a new one below.',
  'reset.requestNew': 'Request a new reset code',
  'reset.requestNewCode': 'Request a new reset code',
  'reset.title': 'Set a new password',
  'reset.description':
    'You’ll be signed out everywhere and asked to log in again afterwards.',
  'reset.descriptionCode': 'Enter the 6-digit code from your email and choose a new password.',
  'reset.code': 'Reset code',
  'reset.noCode': 'Enter the 6-digit reset code from your email.',
  'reset.done': 'Password updated. Taking you to the login page…',
  'reset.newPassword': 'New password',
  'reset.confirmPassword': 'Confirm new password',
  'reset.minChars': 'At least {min} characters.',
  'reset.submit': 'Update password',
  'reset.updating': 'Updating…',
  'reset.mismatch': 'The two passwords do not match.',
  'reset.failed': 'Could not reset your password. Try requesting a new code.',
  'reset.footer': 'Changed your mind?',
  'reset.footerAction': 'Back to log in',

  'home.eyebrow': 'Welcome back',
  'home.greeting': 'Good to see you, {name}.',
  'home.subtitleClient':
    'Pick up where you left off — post a request, compare offers, or jump back into an open thread.',
  'home.subtitleProvider':
    'Your workspace: keep services current, respond to requests and watch demand.',
  'home.subtitleAdmin':
    'The platform, in one place — moderation queues, users and the pulse of the marketplace.',
  'home.activeRequests': '{count} active requests',
  'home.readyWhenYouAre': 'Ready when you are',
  'home.noFeesEver': 'No fees, ever',
  'home.workspaceSummary': 'Your provider workspace',
  'home.replyFast': 'Reply fast to win jobs',
  'home.adminSummary': 'Everything from one console',
  'home.adminModerate': 'Search, moderate, resolve',
  'home.statSavedProviders': 'Saved providers',
  'home.statSavedProvidersSub': 'When you mention someone you like',
  'home.statSavedSearches': 'Saved searches',
  'home.statSavedSearchesSub': 'Notified when new providers match',
  'home.statQuickAction': 'Quick action',
  'home.statClientCta': 'Draft a request with AI',
  'home.statProviderCta': 'Add a service offering',
  'home.statAdminCta': 'Open the admin console',
  'home.go': 'Go',
  'home.actionPostRequest': 'Post a request',
  'home.actionPostRequestBody': 'Describe the job — the AI assistant can draft it.',
  'home.actionFindProviders': 'Find providers',
  'home.actionFindProvidersBody': 'Search by service, price, rating or area.',
  'home.actionMyBookings': 'My bookings',
  'home.actionMyBookingsBody': 'Confirmed jobs and their status, in one list.',
  'home.actionMessages': 'Messages',
  'home.actionMessagesBody': 'Threads with the providers you hired.',
  'home.actionProviderMessagesBody': 'Threads with clients about offers and jobs.',
  'home.actionDashboard': 'Open your dashboard',
  'home.actionDashboardBody': 'Analytics, actions and demand in one place.',
  'home.actionManageServices': 'Manage your services',
  'home.actionManageServicesBody': 'Keep offers, pricing and availability current.',
  'home.actionAdminConsole': 'Admin console',
  'home.actionAdminConsoleBody': 'Moderation queues, users and platform stats.',
  'home.actionSavedSearches': 'Saved searches',
  'home.actionSavedSearchesBody': 'Searches you follow for new matches.',
  'home.recentRequests': 'Your requests',
  'home.allRequests': 'All requests',
  'home.serviceRequest': 'Service request',
  'home.quotes': '{count} offers',
  'home.upcomingBookings': 'Upcoming bookings',
  'home.allBookings': 'All bookings',
  'home.recForYou': 'Recommended for you',
  'home.recForYouSub': 'Ranked from what you actually do on the platform',
  'home.becauseYouView': 'Because you’re into {category}',
  'home.popularServices': 'Popular services',
  'home.nearbyProviders': 'Nearby providers',
  'home.highlyRated': 'Highly rated providers',
  'home.continueExploring': 'Continue exploring',
  'home.recentlyViewed': 'Recently viewed',
  'home.interestsTitle': 'Things you’re into',
  'home.interestsBody':
    'Tap one to find providers for it. These come from your activity — searches, views and bookings.',
  'home.savedSearchesEmpty':
    'Save a search and we’ll tell you when a new provider matches. Manage them from',
  'home.savedSearchesLink': 'your saved searches',
  'home.manageSavedSearches': 'Manage saved searches',

  'homeSearch.serviceLabel': 'Service you need',
  'homeSearch.servicePlaceholder': 'What needs doing?',
  'homeSearch.locationLabel': 'City or neighborhood',
  'homeSearch.locationPlaceholder': 'Kigali, neighborhood…',
  'homeSearch.submit': 'Search',
  'homeSearch.popular': 'Popular',

  'providerCard.verified': '{count} verified',
  'providerCard.distance': '{distance} km away',
  'providerCard.servesArea': 'Serves your area',
  'providerCard.repliesIn': 'Replies in ~{minutes} min',
  'providerCard.repliesInHours': 'Replies in ~{hours} h',
  'providerCard.yearsExperience': '{count} yrs experience',
  'providerCard.from': 'From',
  'providerCard.contactForPricing': 'Contact for pricing',
  'providerCard.removeFromCompare': 'Remove from comparison',
  'providerCard.addToCompare': 'Add to comparison',
  'providerCard.removeAria': 'Remove {name} from comparison',
  'providerCard.addAria': 'Add {name} to comparison',

  'verification.verifiedProvider': 'Verified provider',
  'verification.adminVerified': 'Admin verified',
  'verification.businessVerified': 'Business verified',
  'verification.suspended': 'Verification suspended',

  'availability.notAvailable': 'Not currently available',
  'availability.today': 'Available today',
  'availability.tomorrow': 'Available tomorrow',
  'availability.next': 'Next available {label}',

  'status.open': 'Open',
  'status.quoted': 'Has offers',
  'status.negotiating': 'Negotiating',
  'status.pending': 'Pending',
  'status.accepted': 'Accepted',
  'status.booked': 'Booked',
  'status.confirmed': 'Confirmed',
  'status.inProgress': 'In progress',
  'status.completed': 'Completed',
  'status.cancelled': 'Cancelled',
  'status.rejected': 'Rejected',
  'status.disputed': 'Disputed',
  'status.expired': 'Expired',
  'status.superseded': 'Superseded',
  'status.draft': 'Draft',
  'status.archived': 'Archived',
  'status.approved': 'Approved',
  'status.flagged': 'Flagged',
  'status.unverified': 'Unverified',
  'status.verified': 'Verified',
  'status.suspended': 'Suspended',
  'status.responded': 'Responded',
  'status.underReview': 'Under review',
  'status.dismissed': 'Dismissed',
  'status.active': 'Active',
  'status.invited': 'Invited',
  'status.removed': 'Removed',
  'status.pastDue': 'Past due',
  'status.trialing': 'Trialing',

  'account.loading': 'Loading your account…',
  'account.signedOut': 'You’re signed out',
  'account.signedOutBody': 'Your session has ended. Log in again to continue.',
  'account.logIn': 'Log in',
  'account.eyebrow': 'My account',
  'account.activeSession': 'Active session',
  'account.goodStanding': 'Good standing',
  'account.signedInOn': 'Signed in on this browser',
  'account.roleClient': 'Client',
  'account.roleProvider': 'Provider',
  'account.roleAdmin': 'Admin',
  'account.activity': 'Activity',
  'account.activityMeta': 'Your work on Bii',
  'account.preferences': 'Preferences & visibility',
  'account.preferencesMeta': 'Manage your app',
  'account.professionalProfile': 'Professional profile',
  'account.professionalProfileMeta': 'Visible to clients',
  'account.editProfile': 'Edit profile',
  'account.linkProviderProfile': 'Profile',
  'account.linkProviderProfileBody': 'Business details, photos and contact info.',
  'account.linkAnalytics': 'Analytics',
  'account.linkAnalyticsBody': 'Views, requests, offers and conversion.',
  'account.linkExperience': 'Experience',
  'account.linkExperienceBody': 'Roles and work history on your profile.',
  'account.linkEducation': 'Education',
  'account.linkEducationBody': 'Schools, training and qualifications.',
  'account.linkVerified': 'Verified',
  'account.linkVerifiedBody': 'Trust badge, documents and verification status.',
  'account.linkProfile': 'My profile',
  'account.linkProfileBody': 'Your name, photo and short bio.',
  'account.linkRequests': 'My requests',
  'account.linkRequestsBody': 'Post work and compare incoming offers.',
  'account.linkBookings': 'Bookings',
  'account.linkBookingsBody': 'Scheduled, active and completed work.',
  'account.linkMessages': 'Messages',
  'account.linkMessagesBody': 'Conversations with providers and clients.',
  'account.linkSaved': 'Saved providers',
  'account.linkSavedBody': 'Providers you have saved for later.',
  'account.linkNotifications': 'Notification settings',
  'account.linkNotificationsBody': 'Email and push preferences.',
  'account.linkPersonalization': 'Personalization',
  'account.linkPersonalizationBody': 'What we recommend, and why.',
  'account.linkLanguage': 'Language',
  'account.linkLanguageBody': 'Display language for the app.',
  'account.linkVerification': 'Email verification',
  'account.linkVerificationBody': 'Verify your email address.',
  'account.linkReports': 'My reports',
  'account.linkReportsBody': 'Reports you have sent to trust and safety.',
  'account.adminConsole': 'Admin console',
  'account.providerWorkspace': 'Provider workspace',
  'account.activeWorkspace': 'Active workspace',
  'account.providerDesc':
    'Your sessions, services, bookings and earnings live in the provider side of Bii.',
  'account.adminDesc':
    'Moderation, not selling — the admin console handles verifications, reports, disputes and categories.',
  'account.clientDesc': 'Only available if you sell services on the platform.',
  'account.openDashboard': 'Open dashboard',
  'account.openAdmin': 'Open admin console',
  'account.becomeProvider': 'Become a provider',
  'account.becomeProviderHint':
    'Keeps your existing login and your request history — you are not creating a new account.',
  'account.session': 'Session',
  'account.sessionDesc': 'Sign out of this browser. Your data stays put.',
  'account.logOut': 'Log out',

  'attribute.required': ' (required)',

  'reqAssist.title': 'AI booking assistant',
  'reqAssist.description':
    'Optional: describe what you need in English, Kinyarwanda, or French. The assistant asks follow-up questions and fills the form below for you to review — or skip it and fill the form yourself.',
  'reqAssist.stillNeeded': 'Still needed:',
  'reqAssist.thinking': 'Thinking…',
  'reqAssist.inputPlaceholder':
    'e.g. My kitchen sink pipe is leaking, I need someone tomorrow morning',
  'reqAssist.sendAria': 'Send to assistant',
  'reqAssist.failedSuffix': 'you can fill in the form manually below.',
  'reqAssist.unavailable':
    'The AI assistant is unavailable right now — you can fill in the form manually below.',
  'reqAssist.filled':
    'Filled in {count} field below — review and edit everything before sending',
  'reqAssist.filledPlural':
    'Filled in {count} fields below — review and edit everything before sending',
  'reqAssist.skipped': ' ({count} suggestion could not be verified and was left out).',
  'reqAssist.skippedPlural': ' ({count} suggestions could not be verified and were left out).',
  'reqAssist.field.service': 'Service',
  'reqAssist.field.title': 'Title',
  'reqAssist.field.description': 'Description',

  'aiAssist.title': 'Pre-fill these details (optional)',
  'aiAssist.description':
    'Describe the job or attach a photo — we’ll suggest answers for the questions below. Review and edit everything before sending.',
  'aiAssist.placeholder':
    'e.g. My kitchen sink pipe is leaking under the cabinet, been dripping for two days',
  'aiAssist.changePhoto': 'Change photo',
  'aiAssist.attachPhoto': 'Attach a photo',
  'aiAssist.photoAlt': 'Attached job photo',
  'aiAssist.thinking': 'Thinking…',
  'aiAssist.suggest': 'Suggest details',
  'aiAssist.failed': 'Could not get suggestions — you can still fill this in yourself',
  'aiAssist.filled': 'Filled in {count} field below — double-check everything before sending',
  'aiAssist.filledPlural': 'Filled in {count} fields below — double-check everything before sending',
  'aiAssist.skipped': ' ({count} field left blank).',
  'aiAssist.skippedPlural': ' ({count} fields left blank).',

  'requestSteps.progress': 'Request progress',
  'requestSteps.step': 'Step {current} of {total}',
  'requestSteps.basics.short': 'Service',
  'requestSteps.basics.title': 'What do you need?',
  'requestSteps.basics.body': 'Choose the service and describe the job.',
  'requestSteps.details.short': 'Details',
  'requestSteps.details.title': 'Job details',
  'requestSteps.details.body': 'Answer the questions for this service so offers are accurate.',
  'requestSteps.schedule.short': 'Schedule',
  'requestSteps.schedule.title': 'When and how much',
  'requestSteps.schedule.body': 'Share a preferred time and budget — both are optional.',
  'requestSteps.review.short': 'Review',
  'requestSteps.review.title': 'Review and send',
  'requestSteps.review.body': 'Check the request, then send it free. Nothing is booked yet.',
  'requestSteps.continue': 'Continue',
  'requestSteps.sendNow': 'Send request now',
  'requestSteps.back': 'Back',
  'requestSteps.edit': 'Edit',
  'requestSteps.assistant': 'Need help writing this?',
  'requestSteps.freeNote':
    'Sending this request is free. You’ll get an offer first — nothing is booked or charged until you accept.',
  'requestSteps.error.service': 'Choose a service to continue.',
  'requestSteps.error.title': 'Add a short title so providers know what the job is.',
  'requestSteps.error.description': 'Add a description so providers can price it accurately.',
  'requestSteps.error.details': 'Add a value for {name} to continue.',

  'bookingPath.eyebrow': 'How booking works',
  'bookingPath.free': 'Free to request',
  'bookingPath.request.title': 'Request a booking',
  'bookingPath.request.body': 'Tell the provider what you need and when.',
  'bookingPath.quote.title': 'Get an offer',
  'bookingPath.quote.body': 'They reply with a price and timing before anything is agreed.',
  'bookingPath.book.title': 'Accept & book',
  'bookingPath.book.body': 'When you accept an offer, it becomes a booking you can track.',
  'bookingPath.pay':
    'No in-app payment for the service. You pay the provider directly after the work is done.',
  'bookingPath.payShort': 'you pay the provider directly after the work',

  'pricing.fixedPrice': 'Fixed price',
  'pricing.startingPrice': 'Starting price',
  'pricing.discuss': "Let's discuss the price",
  'pricing.requestService': 'Request this service',
  'pricing.amount': '{amount} {currency}',
  'pricing.fromAmount': 'From {amount}',
  'pricing.servicePriceOffer': 'Service price offer',
  'pricing.conditions': 'Conditions',
  'pricing.acceptPrice': 'Accept price',
  'pricing.suggestAnotherPrice': 'Suggest another price',
  'pricing.suggestedPrice': 'Suggested price',
  'pricing.yourPrice': 'Your price',
  'pricing.sendSuggestion': 'Send suggestion',
  'pricing.priceAgreed': 'Price agreed!',
  'pricing.finalAmount': 'Final amount',
  'pricing.confirmBooking': 'Confirm booking',
  'pricing.bookingConfirmed': 'Booking confirmed',
  'pricing.noConditions': 'No extra conditions',
  'pricing.priceUnavailable': 'Price not available',
  'pricing.perHour': 'per hour',
  'pricing.perDay': 'per day',
  'pricing.errorOffer': 'Could not update this price offer.',
  'pricing.errorSuggestion': 'Could not send your price.',
  'pricing.errorConfirmation': 'Could not confirm the booking.',

  'provider.offering.pricingTitle': 'How do you price this service?',
  'provider.offering.fixedHint': 'One clear price for the whole job.',
  'provider.offering.startingHint': 'The price starts here and depends on the job.',
  'provider.offering.discussHint': 'No fixed price. Talk it through in chat.',
  'provider.offering.priceLabel': 'Price',
  'provider.offering.priceRequired': 'Enter a price for this option.',

  'requests.simple.stepWhat': 'What',
  'requests.new.serviceFallback': 'Service',
  'requests.simple.stepWhere': 'Where',
  'requests.simple.stepWhen': 'When',
  'requests.simple.stepReview': 'Check',
  'requests.simple.what': 'What do you need?',
  'requests.simple.whatHint': 'Choose the service and describe the job in your own words.',
  'requests.simple.where': 'Where?',
  'requests.simple.wherePlaceholder': 'e.g. Gasabo, Kigali',
  'requests.simple.whereHint': 'A neighbourhood or a clear place is enough.',
  'requests.simple.when': 'When?',
  'requests.simple.details': 'Anything else?',
  'requests.simple.detailsPlaceholder': 'Add anything that will help the provider prepare.',
  'requests.simple.review': 'Check your request',
  'requests.simple.summaryWhere': 'Where',
  'requests.simple.summaryDetails': 'Extra details',
  'requests.simple.errorWhat': 'Tell us what you need.',
  'requests.simple.errorWhere': 'Add the place for the job.',
  'requests.simple.doneWhere': 'Place added',
  'requests.simple.doneWhen': 'Date chosen',
  'requests.simple.service': 'Service',
  'requests.simple.description': 'Describe the job',
  'requests.simple.descriptionPlaceholder': 'e.g. Repair a leaking kitchen pipe',
  'requests.simple.footer':
    'The provider replies with a price offer in chat. You agree on the price before the booking is confirmed.',

  'requests.new.eyebrow': 'New request',
  'requests.new.title': 'Request a booking',
  'requests.new.directed': 'Send this request directly to the provider you were viewing.',
  'requests.new.open':
    'Describe what you need — nearby providers will be able to send you offers.',
  'requests.new.serviceSection': 'What do you need?',
  'requests.new.service': 'Service',
  'requests.new.selectService': 'Select a service…',
  'requests.new.fixedByOffering': 'Fixed by the offering you selected.',
  'requests.new.changeService': 'Change service',
  'requests.new.noServices':
    'This provider has not listed any services yet, so a direct request cannot be sent.',
  'requests.new.onlyServices': 'Showing only the services {name} offers.',
  'requests.new.describeJob': 'Describe the job',
  'requests.new.describeJobHint':
    'The more specific you are, the more accurate your offers will be.',
  'requests.new.titleLabel': 'Title',
  'requests.new.titlePlaceholder': 'e.g. Leaking kitchen pipe',
  'requests.new.descLabel': 'Description',
  'requests.new.descPlaceholder':
    'I need someone to repair a leaking water pipe under the kitchen sink. It has been dripping for two days.',
  'requests.new.moreDetails': 'A few more details',
  'requests.new.moreDetailsHintDirected':
    'Follows the setup {name} published for this service.',
  'requests.new.moreDetailsHintOpen':
    'Questions specific to this service, so providers can price it accurately.',
  'requests.new.includedWithOffering': 'Included with this offering — set by {name}',
  'requests.new.whenAndHowMuch': 'When and how much',
  'requests.new.preferredDate': 'Preferred date',
  'requests.new.preferredTime': 'Preferred time',
  'requests.new.dateHint':
    'Providers use this to check availability. You can agree on a different day in chat.',
  'requests.new.dateRequired': 'Choose the date you need the work done.',
  'requests.new.datePast': 'Choose today or a later date.',
  'requests.new.budget': 'Budget',
  'requests.new.budgetMinAria': 'Minimum budget',
  'requests.new.budgetMaxAria': 'Maximum budget',
  'requests.new.minimum': 'Minimum',
  'requests.new.maximum': 'Maximum',
  'requests.new.budgetInverted': 'The maximum needs to be at least the minimum.',
  'requests.new.budgetHint':
    'Optional, but offers land closer to your intent when you share a range.',
  'requests.new.notes': 'Additional notes',
  'requests.new.optional': '(optional)',
  'requests.new.notesPlaceholder': 'Parking is available on the street. Second floor, no lift.',
  'requests.new.summary': 'Request summary',
  'requests.new.summaryService': 'Service',
  'requests.new.sentTo': 'Sent to',
  'requests.new.selectedProvider': 'the selected provider',
  'requests.new.competition': 'Competition',
  'requests.new.openToOthers': 'Open to other providers',
  'requests.new.private': 'Private',
  'requests.new.when': 'When',
  'requests.new.flexible': 'Flexible',
  'requests.new.budgetLabel': 'Budget',
  'requests.new.beforeYouSend': 'Before you send',
  'requests.new.checkService': 'Service chosen',
  'requests.new.checkTitle': 'Title added',
  'requests.new.checkDesc': 'Description added',
  'requests.new.checkDate': 'Date chosen',
  'requests.new.checkBudget': 'Budget in range',
  'requests.new.sending': 'Sending…',
  'requests.new.send': 'Send booking request',
  'requests.new.privacyNoteStart':
    'If negotiating with {name} gets difficult, other matching providers can also send competitive offers.',
  'requests.new.privacyNoteBold':
    'You still decide who wins, and providers never see each other’s prices.',
  'requests.new.privacyNoteTail': 'Off by default — your request starts private to them.',
  'requests.new.footerDirectedOpen':
    'Sent first to {name} — other matching providers can also reply, but every price stays between you and each provider.',
  'requests.new.footerDirectedPrivate':
    'Only {name} will be notified — your request and offers stay private between the two of you.',
  'requests.new.footerOpen':
    'Providers who match this request will be notified. You are never charged at this step.',
  'requests.new.errorService': 'Please choose a service.',
  'requests.new.errorCreate': 'Could not create request',
  'requests.new.budgetRange': '{min} – {max}',
  'requests.new.budgetUpTo': 'Up to {max}',
  'requests.new.budgetFrom': 'From {min}',
  'requests.new.budgetUnspecified': 'Not specified',
  'requests.new.yes': 'Yes',
  'requests.new.no': 'No',

  'aiSearch.toggle': 'AI search',
  'aiSearch.placeholder':
    'Describe what you need in one sentence — e.g. I need someone to install a CCTV system for my small shop in Kigali.',
  'aiSearch.thinking': 'Reading your request…',
  'aiSearch.failed': 'AI could not read that — showing a plain keyword search instead.',
  'aiSearch.noCriteria': 'No clear criteria were found — showing all providers.',
  'aiSearch.title': 'AI search',
  'aiSearch.clear': 'Clear AI search',
  'aiSearch.chipService': 'Service',
  'aiSearch.chipProvider': 'Provider',
  'aiSearch.chipLocation': 'Location',
  'aiSearch.chipBudget': 'Budget',
  'aiSearch.chipExperience': 'Experience',
  'aiSearch.chipVerified': 'Verified',
  'aiSearch.chipRating': 'Rating',
  'aiSearch.urgencyNormal': 'Standard timing',
  'aiSearch.urgencyUrgent': 'Urgent — available now',
  'aiSearch.skipped': ' ({count} could not be applied and was left out).',
  'aiSearch.skippedPlural': ' ({count} could not be applied and were left out).',
} as const;

export type MessageKey = keyof typeof EN;

const ENGLISH_MESSAGE_KEYS = new Map<string, MessageKey>();
for (const [key, message] of Object.entries(EN) as [MessageKey, string][]) {
  if (!ENGLISH_MESSAGE_KEYS.has(message)) ENGLISH_MESSAGE_KEYS.set(message, key);
}

export function messageKeyForEnglish(message: string): MessageKey | undefined {
  return ENGLISH_MESSAGE_KEYS.get(message);
}

// English ships with the app because it is the server-rendered default and the
// fallback for every key. The other catalogs are large, so each is a separate
// chunk fetched the first time its language is used.
const LOADERS: Record<Exclude<LocaleCode, 'en'>, () => Promise<{ default: LocaleCatalog }>> = {
  rw: () => import('./locale-catalogs/rw'),
  fr: () => import('./locale-catalogs/fr'),
  sw: () => import('./locale-catalogs/sw'),
  es: () => import('./locale-catalogs/es'),
};

const loaded: Partial<Record<LocaleCode, LocaleCatalog & { all: Record<MessageKey, string> }>> = {
  en: { messages: EN, copy: {}, all: EN },
};

/** Fetch a language's catalog. Resolves immediately once it has been loaded. */
export async function loadLocale(code: LocaleCode): Promise<void> {
  if (loaded[code] || code === 'en') return;
  const { default: catalog } = await LOADERS[code]();
  // A key without its own translation can still have its English text translated.
  const byPhrase = Object.fromEntries(
    Object.entries(EN).flatMap(([key, text]) => (Object.hasOwn(catalog.copy, text) ? [[key, catalog.copy[text]]] : [])),
  );
  loaded[code] = { ...catalog, all: { ...EN, ...byPhrase, ...catalog.messages } };
}

export const isLoaded = (code: LocaleCode) => Boolean(loaded[code]);

/** Messages for a language; English until loadLocale(code) has resolved. */
export function messagesFor(code: LocaleCode): Record<MessageKey, string> {
  return loaded[code]?.all ?? EN;
}

export function translateMessage(locale: LocaleCode, message: string): string {
  const key = messageKeyForEnglish(message);
  if (key) return messagesFor(locale)[key];
  const catalog = loaded[locale];
  // Own keys only: the text may be a word like "constructor".
  const copy = catalog && Object.prototype.hasOwnProperty.call(catalog.copy, message) ? catalog.copy[message] : '';
  return copy || catalog?.translateDynamic?.(message) || message;
}

export function interpolate(template: string, values: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

export function createFormatters(code: LocaleCode) {
  return {
    date: (value: Date | string | number, options?: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(code, options ?? { dateStyle: 'medium' }).format(new Date(value)),
    number: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(code, options).format(value),
  };
}