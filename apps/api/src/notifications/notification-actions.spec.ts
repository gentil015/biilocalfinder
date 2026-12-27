import { readFileSync } from 'fs';
import { join } from 'path';
import { NotificationType } from '@prisma/client';
import { notificationActions } from './notification-actions';

/** A phone shows no buttons at all for a set that the app did not register. */
it('only asks for button sets that the app knows', () => {
  const app = readFileSync(join(__dirname, '../../../mobile/src/services/notifications/actions.ts'), 'utf8');
  const sets = app.slice(app.indexOf('const SETS'), app.indexOf('];\n\nexport const buttonSets'));
  const known = new Set([...sets.matchAll(/\[('[a-z]+'(?:, '[a-z]+')*)\]/g)].map((match) => match[1].replace(/'/g, '').split(', ').join('_')));
  const ids = { bookingId: 'b', requestId: 'r', providerId: 'p', conversationId: 'c', reviewId: 'v' };
  for (const type of Object.values(NotificationType))
    for (const data of [{}, ids, { ...ids, chatId: 'c' }])
      for (const role of ['CLIENT', 'PROVIDER'] as const) {
        const name = notificationActions(type, data, role, 'en').map((action) => action.id).join('_');
        if (name && !known.has(name)) throw new Error(`The app does not know "${name}" (${type})`);
      }
  expect(known.size).toBeGreaterThan(10);
});
