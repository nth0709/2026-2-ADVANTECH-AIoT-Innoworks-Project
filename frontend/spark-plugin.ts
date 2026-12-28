import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { winBash } from './prescan-plugin';

/**
 * 주위 인지 화면의 'Spark 프로그램' 켜기·끄기: 이 개발 서버가 ./x spark on|off|status 를 돌린다.
 * 지도 만들기(world.py)와 코너 찾기(corner_service.py)를 우리 Spark 계정에서 함께 켜고 끈다. 개발 서버에서만 있다.
 *   GET  /spark-api/status   누가 무엇을 켜 두었나(10초 동안 같은 답을 쓴다)
 *   POST /spark-api/on | /spark-api/off
 */
export interface SparkStatus {
  /** 이 컴퓨터에서 켤 수 있나(접속 주소가 있나) */
  ready: boolean;
  /** 서비스마다 켠 계정. 비었으면 꺼짐. null이면 모른다(Spark에 닿지 않음) */
  world: string[] | null;
  corner: string[] | null;
  /** 명령이 적은 글 그대로 */
  text: string;
}

/** ./x spark status의 두 줄을 읽는다: "지도 만들기: 꺼짐" · "코너 찾기: kim 1234" */
export function parseStatus(text: string): Pick<SparkStatus, 'world' | 'corner'> {
  const one = (label: string) => {
    const m = text.match(new RegExp(`^${label}: (.*)$`, 'm'));
    if (!m) return null;
    const v = m[1].trim();
    return v === '꺼짐' ? [] : v.split(/\s+/).filter((t) => !/^\d+$/.test(t));
  };
  return { world: one('지도 만들기'), corner: one('코너 찾기') };
}

/** 다른 사이트가 이 주소를 누르지 못하게: 같은 출처에서 온 요청만 켜고 끈다 */
export function sameOrigin(req: Pick<IncomingMessage, 'headers'>): boolean {
  const o = req.headers.origin;
  if (!o) return false;
  try {
    return new URL(o).host === req.headers.host;
  } catch {
    return false;
  }
}

export function sparkPlugin(repoRoot: string): Plugin {
  let cache: { at: number; body: SparkStatus } | null = null;
  let busy = false;
  const ready = () => {
    try {
      const env = readFileSync(join(repoRoot, 'infra', 'machines.env'), 'utf8');
      return /^\s*SPARK_SSH=[^\s#]+/m.test(env) && /^\s*BROKER=[^\s#]+/m.test(env);
    } catch {
      return false;
    }
  };
  const x = (sub: string, ms: number) =>
    new Promise<{ code: number; text: string }>((done) => {
      const p = process.platform === 'win32' ? spawn(winBash() ?? 'bash', ['x', 'spark', sub], { cwd: repoRoot }) : spawn(join(repoRoot, 'x'), ['spark', sub], { cwd: repoRoot });
      let text = '';
      const take = (b: Buffer) => (text = (text + b.toString('utf8')).slice(-4000));
      p.stdout.on('data', take);
      p.stderr.on('data', take);
      const t = setTimeout(() => p.kill(), ms);
      p.on('error', (e) => (clearTimeout(t), done({ code: -1, text: e.message })));
      p.on('close', (code) => (clearTimeout(t), done({ code: code ?? -1, text: text.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('**')).join('\n') })));
    });
  const json = (res: ServerResponse, code: number, body: unknown) => {
    res.statusCode = code;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify(body));
  };
  const status = async (): Promise<SparkStatus> => {
    if (!ready()) return { ready: false, world: null, corner: null, text: '' };
    if (cache && Date.now() - cache.at < 10_000) return cache.body;
    const r = await x('status', 20_000);
    const body = { ready: true, ...parseStatus(r.text), text: r.text };
    cache = { at: Date.now(), body };
    return body;
  };
  return {
    name: 'spark-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/spark-api', (req, res) => {
        const path = (req.url ?? '/').replace(/[?].*$/, '').replace(/\/$/, '');
        if (req.method === 'GET' && path === '/status') return void status().then((b) => json(res, 200, { ...b, busy }));
        if (req.method !== 'POST' || (path !== '/on' && path !== '/off')) return json(res, 404, { error: '모르는 주소' });
        if (!sameOrigin(req)) return json(res, 403, { error: '이 대시보드에서만 누를 수 있다' });
        if (!ready()) return json(res, 412, { error: 'infra/machines.env에 SPARK_SSH와 BROKER가 있어야 한다' });
        if (busy) return json(res, 409, { error: '이미 켜거나 끄는 중이다' });
        busy = true;
        void x(path.slice(1), 120_000).then((r) => {
          busy = false;
          cache = null;
          json(res, r.code === 0 ? 200 : 502, r.code === 0 ? { ok: true, text: r.text } : { error: r.text || `실패(${r.code})` });
        });
      });
    },
  };
}
