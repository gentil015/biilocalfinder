import { All, Controller, Logger, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { isAllowedOrigin } from '../common/utils/cors';
import { McpActionsService } from './mcp-actions.service';
import { McpCustomerService } from './mcp-customer.service';
import { McpMarketplaceService } from './mcp-marketplace.service';
import { scopesNeeded } from './mcp-scopes';
import { McpUsageService } from './mcp-usage.service';
import { resourceMetadataUrl, SCOPES, withReading } from './oauth/oauth-metadata';
import { OAuthService } from './oauth/oauth.service';

/** Claude reaches us for all its users from a few addresses, so one address is many people. */
const PER_ADDRESS = { default: { limit: 600, ttl: 60_000 } };

const refuse = (res: Response, status: number, message: string) =>
  res.status(status).json({ jsonrpc: '2.0', error: { code: -32000, message }, id: null });

/** The header tells an assistant where the customer can sign in. Claude then shows its own button. */
const askToSignIn = (res: Response, status: number, error: string, why: string, needed: readonly string[]) => {
  const scope = (needed.length ? withReading(needed) : SCOPES).join(' ');
  res.setHeader(
    'WWW-Authenticate',
    `Bearer error="${error}", error_description="${why}", resource_metadata="${resourceMetadataUrl()}", scope="${scope}"`,
  );
  return refuse(res, status, why);
};

/**
 * The MCP address: https://api.biilocalfinder.com/api/mcp (Streamable HTTP).
 * Each request stands alone, without a session, because the API may answer two
 * requests of one chat on two machines.
 */
@ApiExcludeController()
@Controller('mcp')
export class McpController {
  private readonly logger = new Logger(McpController.name);

  constructor(
    private marketplace: McpMarketplaceService,
    private customer: McpCustomerService,
    private actions: McpActionsService,
    private oauth: OAuthService,
    private usage: McpUsageService,
  ) {}

  @Throttle(PER_ADDRESS)
  @Post()
  async handle(@Req() req: Request, @Res() res: Response) {
    if (process.env.MCP_ENABLED === 'false') return refuse(res, 503, 'The connection for AI assistants is switched off.');
    // Assistants send no Origin. A browser does, and a strange website must not use a visitor's browser to get here.
    if (!isAllowedOrigin(req.headers.origin)) return refuse(res, 403, 'This website may not connect.');

    const key = /^Bearer (.+)$/i.exec(req.headers.authorization ?? '')?.[1].trim();
    const access = key ? await this.oauth.access(key) : null;
    if (access?.limited) {
      res.setHeader('Retry-After', '900');
      return refuse(res, 429, 'Too many calls in one hour. Try again later, or use the website.');
    }
    const needed = scopesNeeded(req.body);
    // Searching is open to all. A key that stopped working is always reported, so the assistant gets a new one.
    if (!access && (key || needed.length)) return askToSignIn(res, 401, 'invalid_token', key ? 'The sign-in ended.' : 'Sign in to BII LocalFinder first.', needed);
    if (access && needed.some((scope) => !access.scopes.includes(scope))) {
      return askToSignIn(res, 403, 'insufficient_scope', 'The customer did not allow this.', needed);
    }

    // Loaded on first use, so the rest of the API does not start slower.
    const [{ buildMcpServer }, { StreamableHTTPServerTransport }] = await Promise.all([
      import('./mcp-server'),
      import('@modelcontextprotocol/sdk/server/streamableHttp.js'),
    ]);
    const server = buildMcpServer(this.marketplace, this.customer, this.actions, access, this.usage, this.logger);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }

  /** No session to listen to or to end. */
  @Throttle(PER_ADDRESS)
  @All()
  notSupported(@Res() res: Response) {
    res.setHeader('Allow', 'POST');
    return refuse(res, 405, 'Use POST.');
  }
}
