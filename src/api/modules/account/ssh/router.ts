import { Elysia } from 'elysia';

import { ErrorSchema, OkNoDataSchema } from '#lib/api-response';

import * as dto from './dto';
import { SshService } from './service';

export class SshRouter {
  constructor(private readonly sshSvc: SshService) {}

  public register() {
    return new Elysia({ name: 'ssh-router', prefix: '/api/ssh' }).guard({ response: ErrorSchema }, (g) =>
      g
        .post(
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
        )
        .post(
          '/trial',
          async ({ body }) => {
            const data = await this.sshSvc.trial(body);
            return { success: true, code: 'OK', message: 'ok', data };
          },
          {
            body: dto.TrialRequestSchema,
            response: { 200: dto.CreateResponseSchema },
            detail: {
              tags: ['Ssh'],
              summary: 'Trial Akun',
              description: 'Buat akun ssh trial dengan masa aktif menitan',
            },
          },
        )
        .post(
          '/renew',
          ({ body }) => {
            const data = this.sshSvc.renew(body);
            return { success: true, code: 'OK', message: 'ok', data };
          },
          {
            body: dto.RenewRequestSchema,
            response: { 200: dto.RenewResponseSchema },
            detail: {
              tags: ['Ssh'],
              summary: 'Renew Akun',
              description: 'Perpanjang akun ssh dengan masa aktif harian',
            },
          },
        )
        .delete(
          '/delete',
          async ({ params }) => {
            await this.sshSvc.delete(params);
            return { success: true, code: 'OK', message: 'ok' };
          },
          {
            params: dto.DeleteParamSchema,
            response: { 200: OkNoDataSchema },
            detail: {
              tags: ['Ssh'],
              summary: 'Delete Akun',
              description: 'Hapus akun ssh yang sudah ada',
            },
          },
        ),
    );
  }
}
