import { emailWebBaseUrl } from '../../common/utils/email-web-url';
import { isLive } from '../../common/utils/is-live';

/** What a customer can allow. Each one needs a line on the consent page of the website. */
export const SCOPES = ['bookings:read', 'bookings:write'] as const;
export type AssistantScope = (typeof SCOPES)[number];

/** Nobody can usefully change bookings without seeing them, so writing includes reading. */
export const withReading = (scopes: readonly string[]): AssistantScope[] =>
  SCOPES.filter((scope) => scopes.includes(scope) || (scope === 'bookings:read' && scopes.includes('bookings:write')));

/** Root addresses, outside the `api` prefix. */
export const WELL_KNOWN = [
  '.well-known/oauth-protected-resource',
  '.well-known/oauth-protected-resource/api/mcp',
  '.well-known/oauth-authorization-server',
];

/** Written down, not read from the request: a key is only good for this address. */
export function apiBaseUrl() {
  if (isLive()) return 'https://api.biilocalfinder.com';
  return (process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT ?? process.env.API_PORT ?? 4000}`).replace(/\/$/, '');
}

export const mcpAddress = () => `${apiBaseUrl()}/api/mcp`;

export const resourceMetadataUrl = () => `${apiBaseUrl()}/${WELL_KNOWN[1]}`;

/** RFC 9728: where to sign in for the MCP address. */
export const protectedResource = () => ({
  resource: mcpAddress(),
  resource_name: 'BII LocalFinder',
  authorization_servers: [apiBaseUrl()],
  scopes_supported: SCOPES,
  bearer_methods_supported: ['header'],
  resource_documentation: `${emailWebBaseUrl()}/ai-assistants`,
  resource_policy_uri: `${emailWebBaseUrl()}/privacy#ai`,
  resource_tos_uri: `${emailWebBaseUrl()}/terms`,
});

/** RFC 8414: how to sign in. */
export const authorizationServer = () => {
  const base = `${apiBaseUrl()}/api/oauth`;
  return {
    issuer: apiBaseUrl(),
    authorization_endpoint: `${base}/authorize`,
    token_endpoint: `${base}/token`,
    registration_endpoint: `${base}/register`,
    revocation_endpoint: `${base}/revoke`,
    scopes_supported: SCOPES,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    revocation_endpoint_auth_methods_supported: ['none'],
    authorization_response_iss_parameter_supported: true,
  };
};
