import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { CsrfGuard } from './csrf.guard';

function contextFor(originalUrl: string, cookie: string): ExecutionContext {
  const request = {
    method: 'POST',
    originalUrl,
    headers: { cookie },
  };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('CsrfGuard', () => {
  const guard = new CsrfGuard();

  it('allows the public Find for Me search without a CSRF token', () => {
    expect(guard.canActivate(contextFor('/api/find-for-me/search', 'bii_access=session'))).toBe(true);
  });

  it('continues requiring CSRF tokens for other cookie-authenticated writes', () => {
    expect(() => guard.canActivate(contextFor('/api/bookings', 'bii_access=session'))).toThrow(
      ForbiddenException,
    );
  });
});
