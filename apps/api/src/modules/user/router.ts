import { Elysia } from 'elysia';

import { errorResponses } from '#lib/response';

import * as dto from './dto';
import type { UserService } from './service';

export class UserRouter {
  constructor(private readonly userSvc: UserService) {}

  public register() {
    return new Elysia({ name: 'user-router', prefix: '/api' }).guard({ response: errorResponses }, (app) =>
      app
        .post(
          '/ssh/create',
          async ({ body }) => {
            const res = await this.userSvc.createSsh(body);
            return {
              success: true,
              code: 'OK',
              message: 'ok',
              data: {
                isp: res.isp,
                city: res.city,
                hostname: res.hostname,
                nameserver: res.nameserver,
                pubkey: res.pubkey,
                username: res.username,
                password: res.password,
                expired: res.expired,
                port: {
                  tls: ['443', '444', '8443'],
                  ntls: ['80', '8080'],
                  ovpntcp: ['1194'],
                  ovpnudp: ['25000'],
                  slowdns: ['53', '5300'],
                  udpcustom: ['1-65535'],
                  udpgw: ['7100', '7200', '7300', '7400', '7500', '7600'],
                },
                payload: {
                  cdn: 'GET / HTTP/1.1[crlf]Host: [host_port][crlf]User-Agent: [ua][crlf]Upgrade: websocket[crlf][crlf]',
                  withpath:
                    'GET /worryfree/ssh HTTP/1.1[crlf]Host: BUG[crlf]User-Agent: [ua][crlf]Upgrade: websocket[crlf][crlf]',
                },
              },
            };
          },
          {
            body: dto.CreateRequestSchema,
            response: { 200: dto.SshResponseSchema },
            detail: {
              tags: ['Layanan Ssh'],
              summary: 'Create Akun',
              description: 'Buat akun ssh baru',
            },
          },
        )
        .post(
          '/ssh/trial',
          async ({ body }) => {
            const res = await this.userSvc.trialSsh(body);
            return {
              success: true,
              code: 'OK',
              message: 'ok',
              data: {
                isp: res.isp,
                city: res.city,
                hostname: res.hostname,
                nameserver: res.nameserver,
                pubkey: res.pubkey,
                username: res.username,
                password: res.password,
                expired: res.expired,
                port: {
                  tls: ['443', '444', '8443'],
                  ntls: ['80', '8080'],
                  ovpntcp: ['1194'],
                  ovpnudp: ['25000'],
                  slowdns: ['53', '5300'],
                  udpcustom: ['1-65535'],
                  udpgw: ['7100', '7200', '7300', '7400', '7500', '7600'],
                },
                payload: {
                  cdn: 'GET / HTTP/1.1[crlf]Host: [host_port][crlf]User-Agent: [ua][crlf]Upgrade: websocket[crlf][crlf]',
                  withpath:
                    'GET /worryfree/ssh HTTP/1.1[crlf]Host: BUG[crlf]User-Agent: [ua][crlf]Upgrade: websocket[crlf][crlf]',
                },
              },
            };
          },
          {
            body: dto.TrialRequestSchema,
            response: { 200: dto.SshResponseSchema },
            detail: {
              tags: ['Layanan Ssh'],
              summary: 'Trial Akun',
              description: 'Trial akun ssh dengan masa aktif menitan',
            },
          },
        ),
    );
  }
}
