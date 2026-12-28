# 2026-2 ADVANTECH AIoT Innoworks Project

**조선소 현장 용접 로봇 종합 관제 솔루션** · 팀 불량없조

AI가 제안한 용접 경로를 사람이 3D 디지털 트윈 웹앱에서 확인·수정·승인하고, 로봇이 실행한 뒤 사람이 결과를 확인하는 용접 현장용 관제 소프트웨어다. 인하대학교 2026년 2학기 ADVANTECH AIoT Innoworks 프로젝트의 결과 코드다.

[![최종 포스터](docs/poster/final-poster.jpg)](docs/poster/final-poster.pdf)

포스터 원본: [PDF](docs/poster/final-poster.pdf)

## 무엇을 만들었나

| 구성 | 내용 | 코드 |
| --- | --- | --- |
| 주변·월드 인지 | 로봇 팔이 주변을 둘러보며 찍은 영상으로 3D 지도를 만든다 | `reality/` |
| 용접선 검출 | 영상과 지도에서 이음선을 찾아 경로를 제안한다 | `reality/`, `sim/` |
| 작업자 대시보드 | 제안 경로를 3D 화면에서 승인·수정·거부하고 결과를 합격·불합격으로 남긴다 | `frontend/`, `server/` |
| 연구자 대시보드 | 쌓인 작업 기록과 실패 원인을 분석한다 | `frontend/`, `lab/` |
| 디지털 트윈 | 현장 3D 모델과 로봇 모델 | `digital-twin/` |
| 장비 연결 | 엣지 PC에서 로봇 팔·카메라를 MQTT로 잇는다 | `tools/arm-bridge/`, `contracts/` |

사용 장비: Advantech MIC-711D(엣지 PC), SO-101 기반 로봇 팔, 손목 카메라와 레이저, NVIDIA DGX Spark(지도·인식 계산).

사용 기술: React · three.js(R3F) · MQTT · Python FastAPI · USD · MuJoCo.

## 빠른 시작

실제 장비 없이 가짜(Mock) 장비로 화면 흐름을 돌려 볼 수 있다. 실행 스크립트는 macOS 기준이며 Node 20 이상과 [uv](https://docs.astral.sh/uv/)가 필요하다.

```bash
./init.sh
```

브라우저로 **http://localhost:5173/** 를 연다. 끝낼 때는 Ctrl+C.

| 명령 | 내용 |
| --- | --- |
| `./init.sh sim` | 가상 팔로 둘러보기부터 레이저 추종까지 시연 |
| `./init.sh mock` | 파이썬 없이 화면만 실행 |
| `./init.sh --check` | 필요한 도구 점검 |

실물 장비 주소는 저장소에 넣지 않았다. `infra/machines.env.example`을 참고해 채우고, `tools/scan-upper-view/`와 `reality/`에 있는 `MIC_ADDRESS`·`SPARK_ADDRESS`는 자기 장비 주소로 바꾼다.

## 문서

| 문서 | 내용 |
| --- | --- |
| [개요](docs/overview.md) | 무엇을 왜 만드나, 작업 흐름, 실제와 Mock의 구분, 용어 |
| [사용법](docs/usage.md) | 설치·실행, 화면 조작, 검사, 문제 해결 |
| [아키텍처](docs/architecture.md) | 구성도, 상태 머신, 메시지 흐름 |
| [전체 문서 지도](docs/INDEX.md) | 구획별 문서와 설계 결정(ADR) |

문서의 상태 설명은 각 문서에 적힌 날짜 기준이다.

## 만든 사람

팀 불량없조: 김현서, 노태훈, 박승재, 최호범

개발은 [tnlkop0411-max/AIOT_BUL](https://github.com/tnlkop0411-max/AIOT_BUL)과 [HoBooom/Work_Site_Control_SW](https://github.com/HoBooom/Work_Site_Control_SW)에서 함께 했고, 팀원별 커밋 기록은 그 저장소에 있다. 이 저장소는 2026-12-16 코드를 제출용으로 정리한 것이다.
