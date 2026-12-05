import { Elysia } from 'elysia';

import { errorResponses } from '#lib/response';

import * as dto from './dto';
import type { VmessService } from './service';

export class VmessRouter {
  constructor(private readonly vmessSvc: VmessService) {}

  public register() {
    return new Elysia({ name: 'vmess-router', prefix: '/api/vmess' }).guard({ response: errorResponses }, (g) =>
      g.post(
        '/create',
        async ({ body }): Promise<dto.CreateResponse> => {
          const data = await this.vmessSvc.create(body);
          return { success: true, code: 'OK', message: 'ok', data };
        },
        {
          body: dto.CreateRequestSchema,
          response: { 200: dto.CreateResponseSchema },
          detail: {
            tags: ['Layanan Vmess'],
            summary: 'Create Akun',
            description: 'Buat akun vmess baru dengan masa aktif fleksibel',
          },
        },
      ),
    );
  }
}
