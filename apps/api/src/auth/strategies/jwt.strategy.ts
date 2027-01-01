import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { activeAccount } from '../active-account';
import { ACCESS_COOKIE, getCookie } from '../session-cookies';
import { PrismaService } from '../../prisma/prisma.service';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: (req: any) =>
        ExtractJwt.fromAuthHeaderAsBearerToken()(req) ?? getCookie(req, ACCESS_COOKIE),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET as string,
      algorithms: ['HS256'],
    });
  }

  async validate(payload: JwtPayload) {
    const user = await activeAccount(this.prisma, payload.sub);
    // Attached to request.user — never includes passwordHash.
    return { id: user.id, email: user.email, role: user.role, firstName: user.firstName };
  }
}
