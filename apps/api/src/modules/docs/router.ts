import { openapi } from '@elysia/openapi';
import { Elysia } from 'elysia';
import { z } from 'zod';

import type { Config } from '#config';

export class DocsRouter {
  constructor(private readonly cfg: Config) {}

  public register() {
    return new Elysia({ name: 'docs-router' }).use(
      openapi({
        mapJsonSchema: {
          zod: z.toJSONSchema,
        },
        documentation: {
          info: {
            title: 'Neko Tunneling API Documentation',
            summary: 'REST API internal untuk mengelola VPS Neko Tunneling.',
            description: 'REST API internal untuk mengelola VPS Neko Tunneling.',
            version: '1.0.0',
          },
          servers: [{ url: `http://${this.cfg.APP_DOMAIN}`, description: 'Production' }],
          components: {
            securitySchemes: {
              bearerAuth: {
                type: 'http',
                scheme: 'bearer',
              },
            },
          },
          security: [{ bearerAuth: [] }],
        },
        path: '/docs',
        scalar: {
          darkMode: true,
          defaultRequestBodyView: 'form',
          documentDownloadType: 'json',
          hideTestRequestButton: false,
          hiddenClients: true,
          showDeveloperTools: 'never',
          theme: 'purple',
          authentication: {
            preferredSecurityScheme: 'bearerAuth',
          },
        },
      }),
    );
  }
}
