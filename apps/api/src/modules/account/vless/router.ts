import { Elysia } from 'elysia';

import { errorResponses } from '#lib/response';

import * as dto from './dto';
import type { VlessService } from './service';

export class VlessRouter {
  constructor(private readonly vlessSvc: VlessService) {}

  public register() {
    return new Elysia({ name: 'vless-router', prefix: '/api/vless' }).guard({ response: errorResponses }, (g) =>
      g
        .post(
          '/create',
          async ({ body }): Promise<dto.CreateResponse> => {
            const data = await this.vlessSvc.create(body);
            return { success: true, code: 'OK', message: 'ok', data };
          },
          {
            body: dto.CreateRequestSchema,
            response: { 200: dto.CreateResponseSchema },
            detail: {
              tags: ['Vless'],
              summary: 'Create Akun',
              description: 'Buat akun vless baru dengan masa aktif fleksibel',
            },
          },
        )
        .post(
          '/trial',
          async ({ body }): Promise<dto.CreateResponse> => {
            const data = await this.vlessSvc.trial(body);
            return { success: true, code: 'OK', message: 'ok', data };
          },
          {
            body: dto.TrialRequestSchema,
            response: { 200: dto.CreateResponseSchema },
            detail: {
              tags: ['Vless'],
              summary: 'Trial Akun',
              description: 'Buat akun vless trial dengan masa aktif menitan',
            },
          },
        ),
    );
  }
}
