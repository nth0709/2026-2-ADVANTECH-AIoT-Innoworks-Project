import { useEffect, useState } from 'react';

/** 주위 인지 화면 › Spark 프로그램(지도 만들기 · 코너 찾기) 켜기/끄기. 개발 서버가 ./x spark를 돌린다 */
interface St {
  ready: boolean;
  busy: boolean;
  world: string[] | null;
  corner: string[] | null;
}

/** 카드 머리글: 둘러보기를 눌러도 되나 */
export function sparkLine(s: Pick<St, 'ready' | 'world' | 'corner'> | null): { text: string; ok: boolean } {
  if (!s) return { text: '확인하는 중…', ok: false };
  if (!s.ready) return { text: '이 컴퓨터에는 Spark 접속 설정이 없다', ok: false };
  if (!s.world || !s.corner) return { text: 'Spark에 닿지 않는다', ok: false };
  if (s.world.length > 1) return { text: '지도 만들기를 두 계정이 켜 두었다 · 한쪽을 끈다', ok: false };
  // 코너 찾기는 지도를 만드는 계정의 것이 켜져 있어야 한다(다른 계정 것은 그 둘러보기 사진을 못 본다)
  if (s.world.length && !s.corner.includes(s.world[0])) return { text: `꺼짐: 코너 찾기(${s.world[0]})`, ok: false };
  if (s.world.length && s.corner.length) return { text: '둘 다 켜짐', ok: true };
  const off = [!s.world.length && '지도 만들기', !s.corner.length && '코너 찾기'].filter(Boolean).join(' · ');
  return { text: `꺼짐: ${off}`, ok: false };
}

const who = (v: string[] | null) => (v == null ? '모름' : v.length ? `켜짐(${v.join(', ')})` : '꺼짐');

export function SparkCard({ scanning }: { scanning: boolean }) {
  const [st, setSt] = useState<St | null>(null);
  const [doing, setDoing] = useState<'on' | 'off' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    const load = () =>
      fetch('/spark-api/status')
        .then((r) => (r.ok ? (r.json() as Promise<St>) : null))
        .then((s) => live && setSt(s), () => undefined);
    void load();
    const t = setInterval(() => !document.hidden && void load(), 15_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [tick]);
  const go = async (what: 'on' | 'off') => {
    setDoing(what);
    setMsg(null);
    try {
      const r = await fetch(`/spark-api/${what}`, { method: 'POST' });
      const j = (await r.json().catch(() => ({}))) as { error?: string; text?: string };
      setMsg(j.error ?? j.text ?? null);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setDoing(null);
      setTick((n) => n + 1);
    }
  };
  const line = sparkLine(st);
  const lock = doing !== null || !st?.ready || st.busy;
  return (
    <div className="sp-card" data-testid="spark-card">
      <div className="sp-card-head">
        <b>Spark 프로그램</b>
        <span data-ok={line.ok ? '1' : '0'}>{line.text}</span>
      </div>
      <dl className="sp-dl">
        <dt>지도 만들기</dt>
        <dd>{who(st?.world ?? null)}</dd>
        <dt>코너 찾기</dt>
        <dd>{who(st?.corner ?? null)}</dd>
      </dl>
      <div className="sp-spark">
        <button type="button" className="sp-video" disabled={lock || line.ok} onClick={() => void go('on')} data-testid="spark-on">
          {doing === 'on' ? '켜는 중… (1분쯤)' : '켜기'}
        </button>
        <button type="button" className="sp-video" disabled={lock || scanning} onClick={() => void go('off')} data-testid="spark-off">
          {doing === 'off' ? '끄는 중…' : '끄기'}
        </button>
      </div>
      {msg && (
        <p className="sp-note" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}
