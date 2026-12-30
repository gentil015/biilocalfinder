# New jobs on the provider's phone

A new request goes to the provider's WhatsApp with **Accept** and **Decline**. After Accept
they type a price, and the client gets it as a normal price offer. If WhatsApp is not set up,
or cannot deliver, an SMS goes out with a private link (`/j/…`) where they do the same
without logging in.

- SMS replies are not possible in Rwanda: Twilio lists two-way SMS as not supported there.
- Nothing is sent from 21:00 to 06:30; it waits for the morning.
- The message has the service, the area and the day. Never the client's name, number or street number.
- A link or button works for 7 days, for one job, one time.
- A provider can turn it off: in the alert settings, on the page of the link, or with STOP on WhatsApp.
- Costs are limited with `JOB_SMS_PER_REQUEST` and `JOB_SMS_PER_DAY`. The provider the client
  chose is not counted in the first one.

## WhatsApp

1. Make a Meta Business account and verify the company. Create an app of type Business and add WhatsApp.
2. Add a phone number that is not used in a WhatsApp app now.
3. Create a **permanent** access token (a system user with `whatsapp_business_messaging`).
4. In WhatsApp Manager, create the message template below and wait for approval.
5. Set these on the API project, then deploy again:

| Name | Value |
|---|---|
| `WHATSAPP_ACCESS_TOKEN` | the permanent token |
| `WHATSAPP_PHONE_NUMBER_ID` | the id of the number, not the number |
| `WHATSAPP_APP_SECRET` | App settings, Basic, App secret |
| `WHATSAPP_VERIFY_TOKEN` | a long random word that you make up |
| `WHATSAPP_JOB_TEMPLATE` | `new_job` |
| `WHATSAPP_JOB_LANGUAGES` | the approved languages, the main one first, for example `en,rw,fr` |

6. In the app, WhatsApp, Configuration: callback address `https://api.biilocalfinder.com/api/webhooks/whatsapp`,
   the same verify token, and subscribe to **messages**.

### Template `new_job`

Category **Utility**. Two buttons of type **Quick reply**, in this order. Variables: service, area, day.

| Language | Text | Buttons |
|---|---|---|
| English (`en`) | New job for you on BII LocalFinder: {{1}} in {{2}}, {{3}}. Do you want it? | Accept / Decline |
| Kinyarwanda (`rw_RW`) | Hari akazi gashya kawe kuri BII LocalFinder: {{1}}, {{2}}, {{3}}. Uragashaka? | Emera / Anga |
| French (`fr`) | Nouveau travail pour vous sur BII LocalFinder : {{1}} à {{2}}, {{3}}. Le voulez-vous ? | Accepter / Refuser |
| Swahili (`sw`) | Kazi mpya kwako kwenye BII LocalFinder: {{1}}, {{2}}, {{3}}. Unaitaka? | Kubali / Kataa |
| Spanish (`es`) | Nuevo trabajo para ti en BII LocalFinder: {{1}} en {{2}}, {{3}}. ¿Lo quieres? | Aceptar / Rechazar |

## SMS

1. In Twilio, register the sender name for Rwanda (MTN needs it before the first message).
2. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM_NUMBER` (the sender name) on the API project.

This also turns on password codes by SMS.
