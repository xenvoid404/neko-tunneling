import { Elysia } from 'elysia';

import { errorResponses } from '#lib/response';

import * as dto from './dto';
import type { TrojanService } from './service';

export class TrojanRouter {
  constructor(private readonly trojanSvc: TrojanService) {}

  public register() {
    return new Elysia({ name: 'trojan-router', prefix: '/api/trojan' }).guard({ response: errorResponses }, (g) =>
      g.post(
        '/create',
        async ({ body }): Promise<dto.CreateResponse> => {
          const data = await this.trojanSvc.create(body);
          return { success: true, code: 'OK', message: 'ok', data };
        },
        {
          body: dto.CreateRequestSchema,
          response: { 200: dto.CreateResponseSchema },
          detail: {
            tags: ['Trojan'],
            summary: 'Create Akun',
            description: 'Buat akun trojan baru dengan masa aktif fleksibel',
          },
        },
      ),
    );
  }
}
