import { Elysia } from 'elysia';

import { ErrorSchema } from '#lib/api-response';

import * as dto from './dto';
import { SshService } from './service';

export class SshRouter {
  constructor(private readonly sshSvc: SshService) {}

  public register() {
    return new Elysia({ name: 'ssh-router', prefix: '/api/ssh' }).guard({ response: ErrorSchema }, (g) =>
      g.post(
        '/create',
        async ({ body }) => {
          const data = await this.sshSvc.create(body);
          return { success: true, code: 'OK', message: 'ok', data };
        },
        {
          body: dto.CreateRequestSchema,
          response: { 200: dto.CreateResponseSchema },
          detail: {
            tags: ['Ssh'],
            summary: 'Create Akun',
            description: 'Buat akun ssh baru dengan masa aktif fleksibel',
          },
        },
      ),
    );
  }
}
