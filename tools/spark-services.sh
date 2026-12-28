#!/usr/bin/env bash
# 지도 만들기(world.py)와 코너 찾기(corner_service.py)를 한 계정에서 함께 켜고 끈다. Spark에서 돈다: ./x spark on | off | status | logs
# 다른 계정이 지도 만들기를 켜 두었으면 켜지 않는다(지도가 두 번 나와 섞인다). 코너 찾기는 다른 계정 것이 돌아도 된다:
# 그쪽은 우리 둘러보기 폴더를 못 봐 '오류'만 내고, 우리 것이 찾은 결과를 다시 낸다(corner_service.py overwritten)
#   DIR(저장소 폴더, 홈 기준) · ENVP(파이썬·쿠다 PATH) · BROKER(<MIC>:1883) · SITE · CELL · WEIGHTS
set -u
cd "$HOME/${DIR:?}" || exit 2
export PATH="${ENVP:?}:$PATH" PYTHONDONTWRITEBYTECODE=1 HF_HUB_OFFLINE=1
SITE="${SITE:-ship-block}"; CELL="${CELL:-spider-1}"
WEIGHTS="${WEIGHTS:-data/seam-dataset/merged-1213/model/real_seam_unet.pt}"
R=data/reality; mkdir -p $R data/scans data/corner-fits
pat() { [ "$1" = world ] && echo "reality/world.py --broker" || echo "reality/corner_service.py --broker"; }
name() { [ "$1" = world ] && echo "지도 만들기" || echo "코너 찾기"; }
who() { ps -eo user:20=,pid=,args= | grep -F "python" | grep -F "$(pat "$1")" | grep -v grep | awk '{print $1" "$2}'; }  # 누가 켰나
mine() { who "$1" | awk -v u="$USER" '$1==u{print $2}'; }
case "${1:-status}" in
  on)
    : "${BROKER:?}"
    [ -f "$WEIGHTS" ] || { echo "코너 찾기 모델이 없다: $WEIGHTS"; exit 1; }
    for s in world; do
      o="$(who $s | awk -v u="$USER" '$1!=u{print $1}' | sort -u | tr '\n' ' ')"
      [ -z "$o" ] || { echo "$(name $s)를 다른 계정($o)이 이미 켰다: 그쪽을 끈 뒤 다시 한다. 아무것도 켜지 않았다"; exit 1; }
    done
    if [ -z "$(mine world)" ]; then setsid nohup python -u reality/world.py --broker "$BROKER" --depth recon --site "$SITE" --cell "$CELL" --save-dir data/scans --looks photo,splat >>$R/world.log 2>&1 </dev/null & fi
    if [ -z "$(mine corner)" ]; then setsid nohup python -u reality/corner_service.py --broker "$BROKER" --site "$SITE" --cell "$CELL" --scans data/scans --weights "$WEIGHTS" --out-dir data/corner-fits >>$R/corner.log 2>&1 </dev/null & fi
    for n in $(seq 90); do
      sleep 1
      [ -n "$(mine world)" ] && [ -n "$(mine corner)" ] || { [ "$n" -gt 15 ] && break; continue; }
      [ "$(ss -tnpH state established "dport = :${BROKER##*:}" 2>/dev/null | grep -cE "pid=($(mine world)|$(mine corner)),")" -ge 2 ] && { echo "둘 다 켜졌고 MIC에 연결됐다"; exit 0; }
    done
    echo "켜지 못했거나 MIC에 연결되지 않았다: ./x spark logs"; exit 1 ;;
  off) for s in world corner; do p="$(mine $s)"; [ -n "$p" ] && kill $p && echo "$(name $s) 껐다"; done; true ;;
  status) for s in world corner; do w="$(who $s | tr '\n' ' ')"; echo "$(name $s): ${w:-꺼짐}"; done ;;
  logs) for s in world corner; do echo "── $(name $s)"; tail -n "${N:-12}" $R/$s.log 2>/dev/null | cut -c1-220; done ;;
  *) echo "on | off | status | logs"; exit 2 ;;
esac
