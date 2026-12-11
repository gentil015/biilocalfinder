import { PrismaClient } from '@prisma/client';

const E164 = /^\+[1-9]\d{7,14}$/;

async function main() {
  const prisma = new PrismaClient();
  const users = await prisma.user.findMany({ select: { id: true, phone: true, countryCode: true } });
  let total = 0, missing = 0, e164 = 0, rwNational = 0, other = 0, invalid = 0;
  const samples: any[] = [];
  for (const u of users) {
    total++;
    const p = (u.phone || '').trim();
    if (!p) { missing++; continue; }
    if (E164.test(p)) { e164++; continue; }
    const digits = p.replace(/[\s().-]/g, '');
    if ((u.countryCode === 'RW' || !u.countryCode) && /^0\d{8,9}$/.test(digits)) { rwNational++; samples.push({ id: u.id, from: p, to: '+250' + digits.replace(/^0+/, '') }); continue; }
    if (/^\d+$/.test(digits)) { other++; continue; }
    invalid++; samples.push({ id: u.id, value: p, issue: 'ambiguous' });
  }
  console.log(JSON.stringify({ total, missing, e164, rwNationalNormalizable: rwNational, otherNumeric: other, invalidOrAmbiguous: invalid, samples: samples.slice(0, 20) }, null, 2));
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
