import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CsrfGuard } from '../../auth/guards/csrf.guard';

@Injectable()
export class HttpOnlyGuards implements CanActivate {
  constructor(
    private readonly throttler: ThrottlerGuard,
    private readonly csrf: CsrfGuard,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    await this.throttler.canActivate(context);
    return this.csrf.canActivate(context);
  }
}
