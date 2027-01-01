import { All, Controller, Logger, Post, Req, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { isAllowedOrigin } from '../common/utils/cors';
import { McpMarketplaceService } from './mcp-marketplace.service';

/** Claude reaches us for all its users from a few addresses, so one address is many people. */
const PER_ADDRESS = { default: { limit: 600, ttl: 60_000 } };

const refuse = (res: Response, status: number, message: string) =>
  res.status(status).json({ jsonrpc: '2.0', error: { code: -32000, message }, id: null });

/**
 * The MCP address: https://api.biilocalfinder.com/api/mcp (Streamable HTTP).
 * Each request stands alone, without a session, because the API may answer two
 * requests of one chat on two machines.
 */
@ApiExcludeController()
@Controller('mcp')
export class McpController {
  private readonly logger = new Logger(McpController.name);

  constructor(private marketplace: McpMarketplaceService) {}

  @Throttle(PER_ADDRESS)
  @Post()
  async handle(@Req() req: Request, @Res() res: Response) {
    if (process.env.MCP_ENABLED === 'false') return refuse(res, 503, 'The connection for AI assistants is switched off.');
    // Assistants send no Origin. A browser does, and a strange website must not use a visitor's browser to get here.
    if (!isAllowedOrigin(req.headers.origin)) return refuse(res, 403, 'This website may not connect.');

    // Loaded on first use, so the rest of the API does not start slower.
    const [{ buildMcpServer }, { StreamableHTTPServerTransport }] = await Promise.all([
      import('./mcp-server'),
      import('@modelcontextprotocol/sdk/server/streamableHttp.js'),
    ]);
    const server = buildMcpServer(this.marketplace, this.logger);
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
