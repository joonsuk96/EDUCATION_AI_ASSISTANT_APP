# 더배움터 — 개인 Android 학원 관리 앱

Expo SDK 58 / React Native / TypeScript / Expo Router 기반 구현입니다. 기존 CALAPP는 수정하지 않았습니다. 학생·교재·진도표·채점·포인트·상품 데이터는 처음에 모두 비어 있습니다.

## 현재 Expo 배포 및 설치용 앱

- Expo 프로젝트: `@samuelahn/academy-mate` (`ad1f1383-2cb8-4dea-af2b-6cf3995094f7`)
- 운영 채점 서버: https://deobaemteo-samuelahn.expo.app
- 상태 확인: https://deobaemteo-samuelahn.expo.app/api/health
- API: `POST /api/grade` (개인 접속 토큰 필요, 1~8장 지원)
- 서버 키와 토큰은 이 프로젝트의 `production` 서버 환경변수에 등록했습니다. APK에는 비밀 값을 넣지 않습니다.
- 서버 주소 입력란은 제거했습니다. 앱 빌드가 `production`의 `EXPO_PUBLIC_API_URL`을 사용합니다.
- APK 빌드 완료: https://expo.dev/artifacts/eas/GP_Y6OnEsfuM8ZEEeGd9JUaBVuJSrV-lIMMN77Gb7cg.apk
- 로컬 APK: 프로젝트 루트 `더배움터-1.0.1.apk`
- 새 설치용 앱은 1.0.1 / Android versionCode 2입니다. `personal` 프로필은 개발 클라이언트가 아닌 설치용 APK입니다.
- 휴대폰에는 새 APK를 설치하고 설정에서 개인 접속 토큰만 최초 한 번 저장합니다.
- 설치용 APK와 배포 서버를 사용하면 PC의 Metro나 `npm run server`는 필요하지 않습니다.
- 예전 개발 앱과 서명이 달라 업데이트 설치가 거절될 수 있습니다. 이 경우 기존 자료를 앱에서 백업한 뒤에만 이전 앱을 삭제하고 새 APK를 설치해 복원하세요.

## 구현한 기능

- 학생 이름·반·학년 등 메모 등록·수정·검색. 포인트 이력과 관계없이 학생 삭제. 확인 후 해당 학생의 교재·진도·채점 사진·포인트·교환 기록을 함께 삭제하며 상품 재고는 유지.
- 학생별 교재명·판본·버전·추가 정보 등록·수정·삭제.
- Unit/Day를 고정하지 않는 최대 5단계 자동 구성. 단계 이름과 개수 지정, 생성 후 불규칙한 하위 항목 추가·이름 변경·위아래 이동·삭제. 개별 편집은 최대 12단계까지 검증.
- 최하위 항목 체크·해제, 완료 날짜 기록. 이름/순서 변경 시 ID와 체크 보존. 하위 항목 추가로 체크 항목이 상위 단계가 되면 기존 완료를 해제하기 전에 확인.
- 같은 교재 구성을 다른 학생에게 체크 없이 복사.
- 단면 촬영 즉시 채점 / 양면·여러 장은 최대 8장을 모아 촬영 완료 후 한 번에 AI 채점 → 점수·오답·판독 불가 한국어 음성. 정답 문구를 음성으로 읽지 않음.
- 영어→한국어, 한국어→영어, 문장 빈칸 지원 프롬프트. 한국어 뜻은 올바른 뜻 하나면 정답. 정답/오답/판독 불가/확인 필요를 구분.
- 이름과 교재명·판본을 등록 목록에 대조. 명확한 이름 한 명만 자동 연결. 동명이인·선택 학생과 인식 이름 충돌은 미연결 보관 후 직접 선택. 판본이 여러 개면 임의 선택하지 않음.
- 사진 전체·날짜·범위·문항별 결과와 재채점 이력 저장. 학생 기록에 18/20 형식의 정답 수/문항 수 표시. 교재 선택 없이 학생에게 저장. 같은 사진 재채점, 새 촬영, 직접 판정 수정, 이전 결과를 최종 결과로 선택.
- 포인트 수동 지급, 시험별 지급, 지급 취소. 같은 시험의 재채점으로 중복 지급 방지.
- 실물 상품 등록·수정·목록 삭제, 재고, 교환 확정 시 포인트와 재고 원자적 차감. 교환 취소 시 각 1회만 복구. 이전 내역 유지.
- 사진을 포함하는 JSON 백업 내보내기·복원. 데이터 읽기 실패 화면에서도 백업 복구 가능. 서버 접속 토큰은 백업에서 제외.

## 폴더

```text
src/app/           Expo Router 화면과 POST /api/grade
src/features/      학생, 교재, 진도, 채점, 보상 UI
src/domain/        순수 모델, 구성·채점 검증, 이름 대조, 포인트 원장
src/data/          SQLite 저장, 사진, 보안 설정, 백업
src/server/        서버 토큰 확인, OpenAI Responses API
src/components/    한국어 공용 UI
tests/             도메인과 서버 테스트 (실제 AI 호출 없음)
```

Android에서는 SQLite의 단일 버전 관리 상태 레코드를 트랜잭션으로 갱신하고 사진은 앱의 문서 폴더에 보관합니다. 쓰기를 큐로 직렬화해 동시에 여러 작업이 발생해도 이전 상태를 덮어쓰지 않습니다. 저장이 실패하면 메모리 상태도 확정하지 않습니다. 첫 개인용 버전이며 다중 사용자 동기화는 없습니다.

웹은 화면 개발 확인용이며 localStorage, 접속 토큰은 sessionStorage를 사용합니다. 실제 사용 대상은 Android입니다.

## 실행

Node.js 22.13 이상과 Android SDK/JDK가 필요합니다. Node 24에서 테스트했습니다.

```powershell
cd C:\Users\user\Desktop\edu_app
npm ci
npm run android
```

Android 개발 앱을 처음 빌드한 후에는 다음 명령으로 개발 서버를 실행합니다.

```powershell
npm start
```

웹 개발 확인:

```powershell
npm run web
```

학생·진도·포인트·상품 관리는 AI 키 없이 동작합니다. 카메라와 Speech/SQLite를 포함하는 네이티브 개발 앱은 별도 빌드가 필요합니다. 생성된 `android/`를 직접 편집하지 마세요. Windows CMake 경로 대응은 config plugin으로 포함했습니다.

## AI 채점 연결

독립 실행 채점 서버를 추가했습니다. [서버 환경변수·실행·배포 안내](server/README.md)를 확인하세요.

1. 서버용 비밀 값은 `server/.env`에 입력합니다. 예시 파일은 `server/.env.example`입니다.
2. `npm run server:token`으로 접속 토큰을 만들고 `OPENAI_API_KEY`와 `API_ACCESS_TOKEN`을 서버에 설정합니다.
3. `npm run server`로 포트 3000의 채점 서버를 실행합니다.
4. 앱 설정에는 개인 접속 토큰만 입력합니다. 서버 주소는 빌드 환경의 `EXPO_PUBLIC_API_URL`로 자동 지정하며 과거 수동 주소는 사용하지 않습니다.
5. 실제 휴대폰용으로 배포할 때는 Docker/Render 설정을 사용해 서버를 HTTPS로 배포하고 앱의 서버 주소를 변경합니다.
6. 앱의 기본 서버 주소는 루트 `.env`의 `EXPO_PUBLIC_API_URL`입니다. 서버 비밀 값에는 `EXPO_PUBLIC_`를 붙이지 않습니다.

기존 Expo API `/api/grade`도 유지합니다. 기존처럼 Metro 내 API를 직접 사용하는 경우에만 루트 `.env`에 서버 비밀 값이 필요합니다. 권장 분리 구성의 `npm run server`는 `server/.env`를 읽습니다.

기본 모델은 `gpt-5-mini`, 서버 환경변수 `OPENAI_MODEL`로 변경 가능합니다. 이미지와 요청은 OpenAI로 전송되며 `store:false`로 요청합니다. 이 설정이 서비스의 모든 보관 정책을 대체하는 것은 아닙니다. 학생 목록 전체는 AI로 보내지 않고, 사진에서 추출한 이름을 기기 안에서 대조합니다.

정답표를 등록하지 않는 채점입니다. 모델이 사진의 문맥과 일반적인 영어 지식을 기준으로 판단하므로 교재 고유의 정답이나 불명확한 문제를 항상 정확하게 채점하지는 못합니다. 결과 확인·판정 수정 기능을 함께 사용하세요. 실제 비용은 입력 사진·문항 수·모델에 따라 달라지며 이번 검증에서 유료 AI 요청은 하지 않았습니다.

음성이 들리지 않으면 앱의 자동 음성 설정, 기기 미디어 볼륨, 한국어 TTS 엔진을 확인하세요. 웹의 자동 음성은 브라우저 정책에 따라 제한될 수 있습니다.

## 개인 APK와 서버 배포

현재는 소스 구현과 Android JS 번들 검증까지 수행했습니다. APK 파일 생성, EAS 프로젝트 생성, 서버 호스팅 배포, 휴대폰 설치는 아직 수행하지 않았습니다.

1. 본인의 Expo 계정에 새 EAS 프로젝트를 연결합니다. CALAPP의 projectId·owner·도메인을 사용하지 않습니다.
2. `server/Dockerfile` 또는 `render.yaml`로 독립 채점 서버를 HTTPS로 호스팅하고 그 서버에 `OPENAI_API_KEY`, `API_ACCESS_TOKEN`, 필요 시 `OPENAI_MODEL`을 설정합니다.
3. APK 빌드 환경에서 `EXPO_PUBLIC_API_URL=https://본인서버주소`를 설정합니다. `app.config.ts`가 Router origin에도 이 주소를 적용합니다. 앱 설정에서도 서버 주소를 변경할 수 있습니다.
4. 아래 명령으로 개인 설치용 APK를 빌드합니다.

```powershell
npx eas-cli@latest build --platform android --profile personal
```

`API_ACCESS_TOKEN`과 `OPENAI_API_KEY`를 `EXPO_PUBLIC_` 변수로 만들지 마세요. 네이티브 APK에는 AI 서버가 포함되지 않습니다. 서버가 따로 실행되어야 채점이 가능합니다. API는 개인 접속 토큰을 요구하므로 토큰을 공유하지 마세요.

## 검증 명령

```powershell
npm run typecheck
npm run lint
npm test
npx expo install --check
npx expo export --platform android --output-dir work/android-export
npx expo export --platform web --output-dir work/web-export
```

자동 테스트는 진도 ID와 체크 보존, 포인트 잔액·중복 지급·재고·취소, 이름/판본 대조, 음성 문구, 잘못된 채점 결과·데이터 거부, 서버 인증 및 모의 AI 응답을 확인합니다. 실제 카메라/TTS/SQLite 네이티브 실행 및 손글씨 인식 정확도를 보장하는 테스트는 아닙니다.

## 실제 기기에서 확인할 항목

- 빈 상태 → 학생 등록 → 3단계 교재 생성 → 체크/해제 → 재실행 후 보존.
- 이름/순서 변경 후 체크 보존, 항목 추가/삭제/재구성 확인.
- 실제 시험지로 촬영·자동 음성·사진 이름 연결. 동명이인과 이름 충돌 시 직접 선택.
- 한국어 뜻 하나 정답, 철자 오답, 빈칸, 알아보기 어려운 손글씨, 사진 잘림.
- 재채점·수동 판정 수정·과거 이력·학생별 날짜 검색.
- 포인트 지급 → 상품 교환 → 부족한 포인트/재고 처리 → 교환 취소.
- 사진 포함 백업 저장 → 복원 → 사진과 포인트 잔액 확인.
- 카메라 권한 거부, 네트워크 끊김, AI 키/토큰 미설정, 음성 엔진 없음, 저장 공간 부족.

## 현재 제한

- 초기 자동 구성은 체크 항목 1,000개, 단계당 1~100개. 개별 편집은 교재당 총 노드 5,000개 제한.
- AI 결과는 한 사진당 200문항 이하, 사진 Base64는 8.5MB 이하. 사진은 긴 변 2,000px로 전처리.
- 백업은 사진 합계 Base64 65MB 미만, 가져오기 파일 최대 75MB. 더 큰 학원 데이터에 맞춘 분할 백업은 후속 확장 사항입니다.
- 포인트 이력이 있는 학생은 거래 기록을 보호하기 위해 영구 삭제를 차단합니다. 상품 삭제는 목록에서 숨기며 과거 교환 기록을 보존합니다.
- 사진은 기본 보관합니다. 보관 기간 자동 삭제·학생/학부모 로그인·클라우드 동기화·외부 쇼핑몰·기프티콘 결제는 이번 범위에 포함하지 않았습니다.

## 참고한 공식 문서

- [Expo SDK 58 SQLite](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/)
- [Expo SDK 58 Camera](https://docs.expo.dev/versions/v58.0.0/sdk/camera/)
- [Expo SDK 58 Speech](https://docs.expo.dev/versions/v58.0.0/sdk/speech/)
- [Expo Router API Routes](https://docs.expo.dev/router/web/api-routes/)
- [OpenAI 이미지 입력](https://developers.openai.com/api/docs/guides/images-vision)
