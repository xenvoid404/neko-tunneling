import { Elysia } from 'elysia';

export class UserRouter {
  public register() {
    return new Elysia({ name: 'user-router', prefix: '/api' })
      .post(
        '/ssh/create',
        ({}) => {
          return { success: true };
        },
        {
          detail: {
            tags: ['Create Akun'],
            summary: 'Ssh',
            description: 'Buat akun ssh',
          },
        },
      )
      .post(
        '/vmess/create',
        ({}) => {
          return { success: true };
        },
        {
          detail: {
            tags: ['Create Akun'],
            summary: 'Vmess',
            description: 'Buat akun vmess',
          },
        },
      )
      .post(
        '/vless/create',
        ({}) => {
          return { success: true };
        },
        {
          detail: {
            tags: ['Create Akun'],
            summary: 'Vless',
            description: 'Buat akun vless',
          },
        },
      )
      .post(
        '/trojan/create',
        ({}) => {
          return { success: true };
        },
        {
          detail: {
            tags: ['Create Akun'],
            summary: 'Trojan',
            description: 'Buat akun trojan',
          },
        },
      );
  }
}
