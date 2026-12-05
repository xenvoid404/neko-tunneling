import { Elysia } from 'elysia';

import { errorResponses } from '#lib/response';

export class AccountRouter {
  public register() {
    return new Elysia({ name: 'account-router', prefix: '/api' }).group('/ssh', { response: errorResponses }, (g) =>
      g
        .post(
          '/trial',
          async ({}) => {
            return { success: true, code: 'OK', message: 'ok' };
          },
          {
            detail: {
              tags: ['Layanan Ssh'],
              summary: 'Trial Akun',
              description: 'Trial akun ssh baru dengan masa aktif menitan',
            },
          },
        )
        .post(
          '/renew',
          async ({}) => {
            return { success: true, code: 'OK', message: 'ok' };
          },
          {
            detail: {
              tags: ['Layanan Ssh'],
              summary: 'Perpanjang Akun',
              description: 'Perpanjang masa aktif akun ssh yang sudah ada',
            },
          },
        )
        .post(
          '/renew',
          async ({}) => {
            return { success: true, code: 'OK', message: 'ok' };
          },
          {
            detail: {
              tags: ['Layanan Ssh'],
              summary: 'Perpanjang Akun',
              description: 'Perpanjang masa aktif akun ssh yang sudah ada',
            },
          },
        )
        .post(
          '/delete',
          async ({}) => {
            return { success: true, code: 'OK', message: 'ok' };
          },
          {
            detail: {
              tags: ['Layanan Ssh'],
              summary: 'Hapus Akun',
              description: 'Hapus akun ssh yang sudah ada',
            },
          },
        ),
    );
  }
}
