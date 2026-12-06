# Ttangtta Rush (땅따 러시)

선을 긋고 돌아오면, 감싼 곳이 전부 내 땅! 2분 30초 땅따먹기 게임.

## 바로 해 보기

- **파일로 열기:** `www/index.html` 을 브라우저로 엽니다.
- **Linux Mint에 설치:** 이 폴더에서 아래를 실행하면 메뉴 > 게임에 아이콘이 생깁니다.

  ```bash
  sudo apt install chromium   # 주소창 없는 앱 창으로 열기 위해 (선택)
  bash install-linux.sh       # 지울 때: bash uninstall-linux.sh
  ```

- **휴대폰에서 같은 와이파이로 테스트:**

  ```bash
  python3 -m http.server 8000 -d www
  # 휴대폰 브라우저에서 http://<이 PC의 IP>:8000
  ```

## GitHub에 올리면

`main` 브랜치에 push 하면 두 가지가 자동으로 실행됩니다.

| 작업 | 파일 | 결과 |
| --- | --- | --- |
| 게임 공개 | `.github/workflows/pages.yml` | `https://<아이디>.github.io/ttangtta-rush` 에서 플레이 (Settings > Pages > Source: GitHub Actions) |
| 안드로이드 테스트 앱 | `.github/workflows/android-apk.yml` | Actions 실행 기록의 Artifacts 에서 APK 다운로드 |

## 앱으로 만들기 (Capacitor 8)

필요: Node.js 22 이상, Android Studio(안드로이드), Mac + Xcode 26 이상(iOS)

```bash
npm install
npm run android:add    # android 폴더 생성
npm run sync           # www 의 게임 파일을 앱으로 복사 (게임을 고칠 때마다)
npm run android:open   # Android Studio 에서 열어 실행/서명/출시 파일(AAB) 만들기
npm run ios:add && npm run ios:open   # Mac 에서만
```


## 이번에 바뀐 점 (claude/polish-immersion)

- **언어:** 기본 영어(앱 이름 "Ttangtta Rush"), 설정(시작 화면 톱니바퀴 / 일시정지 > Settings)에서 한국어로 바꿀 수 있어요. 선택은 기기에 저장됩니다.
- **원정 모드:** 5개 지역(들판·사막·얼음 호수·불꽃 섬·구름 성) × 3스테이지 = 15판. 판마다 목표(땅 %, 별 조각, 라이벌 이기기, 선 끊기, 생존, 순위)와 별 3개, 지역마다 라이벌과 짧은 이야기(지워진 큰 지도를 다시 그리는 원정).
- **새 규칙 요소:** 바위·얼음 구멍·용암·구름 틈 장애물, 줍는 별 조각, 성격이 다른 상대(신중파/사냥꾼/욕심쟁이/장난꾸러기/지우개 기사).
- **해금:** 원정 별로 열리는 선 꾸미기 6종, 새 스킨 2종(별 30개, 원정 완료).
- **연출(2.5D):** 땅이 물결처럼 솟아오르는 타일, 그림자, 지역별 시차 배경, 큰 땅 먹을 때 카메라 흔들림·줌·고리 효과, 남은 30초 붉은 테두리, 화면 밖 라이벌·별 조각 방향 화살표.
- **음악:** 파일 없이 코드(Web Audio)로 연주. 지역마다 조성·템포·악기가 다르고, 남은 30초부터 템포와 하이햇·아르페지오가 올라가며, 큰 땅을 먹으면 박자에 맞춰 심벌과 화음이 터집니다. 음악/효과음 볼륨, 소리 끄기, 진동 설정 저장.
- **처음 1분:** 첫 판(1-1)은 순한 상대와 단계별 안내(방향 바꾸기 → 나가기 → 돌아오기 화살표).
- **안드로이드:** 뒤로가기 = 일시정지/이전 화면, 노치(safe-area) 대응, 앱이 뒤로 가면 자동 일시정지와 소리 정지.
- **오프라인:** 구글 글꼴 CDN을 없애고 게임에 쓰는 글자만 담은 글꼴(fonts/, SIL OFL)을 넣었어요.
- **로블록스 이식용:** 규칙·밸런스 숫자는 `www/js/rules.js` 한 파일에 모았습니다.
- **2차:** 처음 실행 때 게임 소개(헌정 한 줄 + 지워진 지도 이야기 + 하는 법, 약 30초, 건너뛰기 / 시작 화면 '게임 소개'로 다시 보기), 스테이지 난이도를 `rules.js`의 `STAGE_BALANCE` 표로 조정(1지역은 쉽게, 이후는 아슬아슬하게), 실패 화면에 "목표 92% 달성! 땅 2%만 더!" 표시.
- 기존 저장 데이터(코인, 레벨, 스킨 등)는 그대로 이어집니다.
- **그림(SpriteCook):** 이야기·출발 화면·지도 카드의 등장인물 7명(먹선 할머니, 보리, 탱자, 솜이, 깨비, 지우, 나)을 게임 캐릭터와 같은 네모 말랑이 모양의 그림으로, 지역 아이콘을 지역별 섬 그림 5개로 바꿨어요(`www/art/`, 원본은 `art-src/spritecook/`). '나'는 기본 민트 스킨일 때만 그림이 나오고, 다른 스킨은 색이 맞도록 예전 코드 그림을 씁니다. 판 위의 캐릭터와 스킨 색은 그대로예요.

## 폴더 구성

```
www/                    게임 (index.html + js/ 스크립트 + fonts/ 글꼴 + art/ 그림 + 아이콘, 오프라인 설치 설정)
art-src/spritecook/     SpriteCook 원본 그림판
install-linux.sh        Linux Mint 설치
uninstall-linux.sh      제거
capacitor.config.json   앱 이름, 앱 ID
package.json            앱 포장 도구 목록과 명령
.github/workflows/      GitHub 자동 배포, APK 자동 생성
```

게임 파일을 고친 뒤에는 `www/sw.js` 의 `VERSION` 숫자를 올려야 이미 설치한 사람에게도 새 버전이 전달됩니다.

## Play 스토어 출시용 빌드 (AAB)

앱 ID: `com.bluebut11.ttangttarush` (한 번 출시하면 바꿀 수 없습니다)

1. **서명 키 만들기 (PC에서 한 번만):**

   ```bash
   sudo apt install default-jdk gh && gh auth login
   bash setup-release-key.sh
   ```

   키는 `~/android-keys` 에 저장되고 GitHub Secrets 에 자동 등록됩니다. 이 폴더는 꼭 따로 백업하세요.
2. **AAB 만들기:** GitHub > Actions > **Play 스토어 출시용 AAB 만들기** > Run workflow
3. **올리기:** 실행 기록 > Artifacts 에서 `.aab` 를 내려받아 Play Console > 내부 테스트에 업로드
   (Play App Signing 사용 권장, 버전 코드는 실행 번호로 자동 증가)

새 버전을 낼 때는 `package.json` 의 `version` 을 올리고 2번부터 반복합니다.
