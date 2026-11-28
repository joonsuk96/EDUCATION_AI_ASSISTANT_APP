# 더배움터 채점 서버

Expo 개발 서버와 별도로 실행하는 Node.js 24 서버입니다. 앱의 `POST /api/grade` 형식을 그대로 사용하므로 휴대폰 앱의 채점 서버 주소만 바꾸면 됩니다. 앱의 학생 목록·진도·포인트는 서버에 저장하지 않습니다. 사진은 메모리에서 처리하고 OpenAI에 전달하며 파일·사진·접속 토큰을 로그에 남기지 않습니다.

## 1. 환경변수 입력

프로젝트 루트에서 `server/.env.example`을 `server/.env`로 복사하세요. 기존 파일이 있으면 덮어쓰지 말고 편집하세요.

```dotenv
OPENAI_API_KEY=본인의_실제_OpenAI_API_키
API_ACCESS_TOKEN=직접_생성한_64자리_랜덤_문자열
OPENAI_MODEL=gpt-5-mini
HOST=0.0.0.0
PORT=3000
RATE_LIMIT_MAX=20
RATE_LIMIT_WINDOW_SECONDS=600
DAILY_REQUEST_LIMIT=200
MAX_CONCURRENT_GRADES=2
```

위의 한글 값 두 개는 설명용입니다. 그대로 넣지 마세요. OpenAI 키는 본인의 실제 키를 사용합니다. 접속 토큰은 프로젝트 루트 터미널에서 아래 명령으로 생성한 값을 사용하세요.

```powershell
npm run server:token
```

출력된 문자열을 `API_ACCESS_TOKEN`에 붙여 넣고, 휴대폰 앱 **설정 → 개인 접속 토큰**에도 같은 문자열을 입력하세요. OpenAI 키는 앱에 입력하지 않습니다.

실제 `.env` 파일은 수정하거나 자동 생성하지 않았습니다. 기존 루트 `.env`의 서버용 변수가 있다면 필요한 값을 본인이 `server/.env`로 옮기세요. `npm run server`는 서버용 `server/.env`를 읽으며 루트 `.env`는 읽지 않습니다. 호스팅에서는 파일 대신 서비스의 Environment에 같은 이름으로 설정할 수 있습니다.

| 변수                        | 값과 의미                                                  |
| --------------------------- | ---------------------------------------------------------- |
| `OPENAI_API_KEY`            | 본인의 실제 OpenAI API 키, 필수                            |
| `API_ACCESS_TOKEN`          | 토큰 생성 명령의 결과, 최소 32자, 필수                     |
| `OPENAI_MODEL`              | 기본값 `gpt-5-mini`                                        |
| `HOST`                      | `0.0.0.0`: 기기/호스팅에서 접속 가능한 인터페이스에 바인딩 |
| `PORT`                      | PC에서는 `3000`, 호스팅에서는 플랫폼이 제공하는 값 사용    |
| `RATE_LIMIT_MAX`            | 시간 구간 내 최대 요청 수, 기본 `20`                       |
| `RATE_LIMIT_WINDOW_SECONDS` | 구간 길이(초), 기본 `600`                                  |
| `DAILY_REQUEST_LIMIT`       | UTC 날짜 기준 요청 수, 기본 `200`                          |
| `MAX_CONCURRENT_GRADES`     | 동시에 처리할 요청 수, 기본 `2`                            |

## 2. PC에서 실행

프로젝트 루트에서:

```powershell
cd "C:\Users\user\Desktop\edu_app"
npm run server
```

브라우저에서 `http://127.0.0.1:3000/healthz`를 열면 `{"status":"ok","service":"deobaemteo-grading"}`가 표시됩니다. 이 검사는 HTTP 서버 상태만 확인하며 OpenAI 키의 유효성이나 잔액까지 검사하지 않습니다.

앱 설정에는 접속 토큰만 저장합니다. 가상폰 개발용 빌드의 `EXPO_PUBLIC_API_URL`은 `http://10.0.2.2:3000`으로 설정할 수 있고, 실제 설치용 APK에는 배포된 HTTPS 주소를 넣습니다. 개발 앱을 사용할 때 Expo Metro도 별도 터미널에서 켜 둡니다. 실제 휴대폰을 Wi-Fi로 테스트할 때는 휴대폰이 접근 가능한 PC의 사설 IP와 포트를 사용합니다. 이 방식은 PC를 켜 둬야 합니다.

## 3. 실제 휴대폰에서 PC 없이 사용: 서버 배포

`server/Dockerfile`, 루트 `.dockerignore`, `render.yaml`을 준비했습니다. 아직 호스팅 계정에 배포하거나 실제 서버 URL을 발급한 상태는 아닙니다.

Render에서 배포하는 한 가지 방법:

1. 이 프로젝트 소스를 본인 GitHub 저장소에 올립니다. `.env`, 키·토큰, 실제 학생 데이터는 올리지 않습니다.
2. Render에서 **New → Web Service**로 저장소를 연결하고 Runtime/Language를 **Docker**, Dockerfile Path를 **`server/Dockerfile`**, Context를 프로젝트 루트로 지정합니다. 또는 루트 `render.yaml`을 Blueprint로 사용합니다.
3. 서비스 Environment에 **`OPENAI_API_KEY`**, **`API_ACCESS_TOKEN`**을 입력하고, 모델 등은 위 표처럼 설정합니다. `HOST=0.0.0.0`을 유지하고 `PORT`는 호스팅 플랫폼이 제공하도록 둡니다.
4. Health Check Path는 **`/healthz`**입니다. 서비스 요금제는 본인의 운영 조건에 맞게 선택합니다.
5. 배포 완료 후 실제 발급된 HTTPS 주소의 `/healthz`를 확인합니다.

공식 안내: [Render Docker 배포](https://render.com/docs/docker), [Blueprint 설정](https://render.com/docs/blueprint-spec).

HTTPS는 호스팅의 프록시가 담당하고 컨테이너 내부 Node 서버는 HTTP로 동작합니다. 직접 VPS에 올리는 경우에는 별도 HTTPS 프록시를 구성해야 합니다.

## 4. 앱 연결

프로젝트 루트 `.env`에는 **앱에 공개되어도 되는 서버 주소만** 설정합니다.

```dotenv
EXPO_PUBLIC_API_URL=https://실제_배포된_서버주소
```

끝에 `/api/grade`를 붙이지 않습니다. 앱이 이 경로를 자동으로 추가합니다. 기본 주소를 APK에 반영하려면 이 값을 빌드 환경에도 설정하고 APK를 다시 빌드해야 합니다. 설정 화면의 주소 입력은 제거했습니다. 앱은 빌드에 지정된 주소를 사용하고 이전에 저장한 수동 주소는 무시합니다. 주소를 변경할 때는 새 주소가 포함된 APK를 빌드합니다.

EAS 원격 빌드는 루트 `.env` 파일이 `.easignore`에서 제외되므로, EAS 빌드 환경의 `EXPO_PUBLIC_API_URL`에도 주소를 설정해야 기본 주소가 포함됩니다. 서버용 키와 토큰을 `EXPO_PUBLIC_` 이름으로 만들지 않습니다.

이후 배포한 채점 서버가 동작하는 동안 PC가 꺼져 있어도 **설치용 APK**에서 채점할 수 있습니다. **개발용 앱**은 여전히 JS 코드를 제공하는 Metro가 필요하므로, 서버 배포만으로 개발용 앱이 독립 APK로 바뀌지는 않습니다.

## 동작과 제한

- `GET /healthz`: 서버 상태 확인. 키나 설정값을 노출하지 않습니다.
- `POST /api/grade`: `Authorization: Bearer <접속 토큰>`, `Content-Type: application/json`, JSON 본문 `{"imagesBase64":["앞면 JPEG base64","뒷면 JPEG base64"]}`. 1~8장과 전체 base64 23,000,000자까지 지원하며 기존 `imageBase64` 한 장 요청도 호환됩니다.
- 결과는 기존 앱과 동일한 `{ "grade": ... }`입니다. 음성 출력과 결과 저장은 앱이 처리합니다.
- 토큰 인증 후 사진을 수신합니다. 업로드 JSON은 최대 24,000,000바이트, 업로드는 15초, AI 채점은 기존 API의 180초 제한을 사용합니다. 초과 요청에 413/429/503 등 명확한 오류를 반환합니다.
- 호출 제한은 **인증된 요청 시도 수** 기준이며, 잘못된 사진·실패한 요청도 포함됩니다. 토큰을 쓰는 모든 기기의 요청을 합산합니다.
- 제한 카운터는 단일 프로세스의 메모리에 있고 재시작 시 초기화됩니다. 여러 인스턴스를 띄우면 한도가 인스턴스마다 적용됩니다. 개인용 단일 인스턴스를 기준으로 구현했으며, 영구 누적 한도나 금액 기준 과금 차단 기능은 아닙니다.
- 서버는 사진을 디스크에 저장하지 않습니다. OpenAI의 데이터 처리 정책은 별도로 적용됩니다. 학원에서 학생 시험지 전송을 허용하는 범위에서 사용하세요.
- 컨테이너 빌드와 실제 유료 AI 채점, 외부 호스팅 배포는 이번 로컬 테스트에 포함되지 않습니다.

Node.js의 TypeScript 실행 및 env-file 기능을 사용합니다: [공식 TypeScript 지원](https://nodejs.org/api/typescript.html), [CLI 환경변수 파일](https://nodejs.org/api/cli.html#--env-file-if-existsfile).
