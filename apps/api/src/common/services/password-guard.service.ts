import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { createHmac } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

const MINUTE = 60_000;
/** Wrong passwords for one account from one internet address. */
const PER_PLACE = { most: 5, within: 15 * MINUTE };
/**
 * For one account from everywhere together, for guesses spread over many
 * addresses. It is higher, because it also stops the owner: a low number would
 * let anyone lock somebody out by typing nonsense.
 */
const PER_ACCOUNT = { most: 30, within: 60 * MINUTE };
const KEEP = 24 * 60 * MINUTE;

const secretHash = (value: string) =>
  createHmac('sha256', process.env.JWT_SECRET ?? 'dev-secret').update(value).digest('hex');

/** Compares a password, with a limit on wrong ones. Use it in place of bcrypt.compare. */
@Injectable()
export class PasswordGuardService {
  constructor(private prisma: PrismaService) {}

  /**
   * `account` is the user id, or what was typed when no account has it: both
   * must stop in the same way, or the limit tells who has an account here.
   * `limitReached` runs one time, on the wrong password that uses up the limit.
   */
  async matches(
    { account, place, password, hash }: { account: string; place: string; password: string; hash: string },
    limitReached?: () => Promise<unknown>,
  ): Promise<boolean> {
    const key = { account: secretHash(account), place: secretHash(place) };
    // Written before the check. Counting after it would let many guesses that
    // arrive together all see the same free place.
    const { id } = await this.prisma.passwordFailure.create({ data: key, select: { id: true } });
    const since = (ms: number) => ({ gte: new Date(Date.now() - ms) });
    const [here, everywhere] = await Promise.all([
      this.prisma.passwordFailure.count({ where: { ...key, createdAt: since(PER_PLACE.within) } }),
      this.prisma.passwordFailure.count({ where: { account: key.account, createdAt: since(PER_ACCOUNT.within) } }),
    ]);
    if (here > PER_PLACE.most || everywhere > PER_ACCOUNT.most) {
      // Not counted, so the wait ends even for someone who keeps trying.
      await this.prisma.passwordFailure.deleteMany({ where: { id } });
      throw new HttpException(
        { message: 'Too many wrong passwords. Wait 15 minutes, or use “Forgot password”.', code: 'TOO_MANY_PASSWORDS' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (await bcrypt.compare(password, hash)) {
      await this.prisma.passwordFailure.deleteMany({ where: key });
      return true;
    }
    await this.prisma.passwordFailure.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP) } } });
    if (here === PER_PLACE.most || everywhere === PER_ACCOUNT.most) await limitReached?.();
    return false;
  }

  /** After a new password was made with a code: the owner is back. */
  async forget(account: string): Promise<void> {
    await this.prisma.passwordFailure.deleteMany({ where: { account: secretHash(account) } });
  }
}
