const json = JSON.stringify({
  v: '2',
  ps: 'testing-remark',
  add: 'api.quipper.com',
  port: '443',
  id: '01a23be3-f049-7303-b393-5fa2be77c41b',
  aid: '0',
  scy: 'auto',
  net: 'ws',
  type: 'none',
  host: 'api.quipper.com.free.kesatu.biz.id',
  path: '/vmess-ws',
  tls: 'tls',
  sni: 'api.quipper.com.free.kesatu.biz.id',
});

const base64 = Buffer.from(json, 'utf-8').toString('base64');
console.log(`vmess://${base64}`);
