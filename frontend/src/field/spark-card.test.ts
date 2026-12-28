import { describe, expect, it } from 'vitest';
import { parseStatus, sameOrigin } from '../../spark-plugin';
import { sparkLine } from './SparkCard';

describe('Spark 프로그램 켜기·끄기', () => {
  it('./x spark status 두 줄에서 켠 계정을 읽는다', () => {
    expect(parseStatus('지도 만들기: 꺼짐\n코너 찾기: kim 614884 ')).toEqual({ world: [], corner: ['kim'] });
    expect(parseStatus('Connection timed out')).toEqual({ world: null, corner: null });
  });
  it('둘 다 한 계정에서 켜졌을 때만 준비됐다고 적는다', () => {
    const l = (world: string[] | null, corner: string[] | null) => sparkLine({ ready: true, world, corner });
    expect(l(['no'], ['no']).ok).toBe(true);
    expect(l([], ['kim'])).toEqual({ text: '꺼짐: 지도 만들기', ok: false });
    expect(l(['no'], ['kim', 'no']).ok).toBe(true);
    expect(l(['no'], ['kim']).ok).toBe(false);
    expect(l(['no', 'hobong'], ['no']).ok).toBe(false);
    expect(l(null, null).ok).toBe(false);
  });
  it('다른 사이트에서 온 누르기는 받지 않는다', () => {
    const r = (origin?: string) => sameOrigin({ headers: { host: 'localhost:5174', origin } });
    expect(r('http://localhost:5174')).toBe(true);
    expect(r('https://evil.example')).toBe(false);
    expect(r()).toBe(false);
  });
});
