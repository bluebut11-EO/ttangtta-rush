/* Ttangtta Rush (땅따 러시) — 규칙과 밸런스 수치 (한곳에 모아 둠)
 * 로블록스 멀티플레이 버전으로 옮길 때 이 파일의 숫자만 그대로 가져가면 같은 손맛이 납니다.
 * 단위: 칸(cell), 초(second). 땅 비율은 0~1.
 */
(function(){
'use strict';
const TT = window.TT = window.TT || {};

TT.RULES = {
  /* 보드와 판 */
  GRID_W: 64, GRID_H: 64,      // 지도 크기 (칸)
  ROUND_SEC: 150,               // 한 판 2분 30초
  COUNTDOWN_SEC: 2.6,           // 시작 전 3-2-1
  CONQUER_RATIO: 0.60,          // 지도 60%를 차지하면 즉시 완전 정복 승리
  PLAYERS: 6,                   // 나 + 봇 5 (스테이지마다 바뀔 수 있음)
  HURRY_SEC: 30,                // 남은 시간 30초부터 긴장 (음악 템포↑, 타이머 강조)
  FINAL_SEC: 10,                // 마지막 10초 째깍 소리

  /* 이동 */
  PLAYER_SPEED: 7,              // 초당 칸
  BOT_SPEED: 6, BOT_SPEED_JITTER: 0.7,
  INPUT_QUEUE: 2,               // 미리 넣어 둘 수 있는 방향 입력 수
  SWIPE_PX: 16,                 // 화면 밀기 인식 거리 (CSS px)

  /* 시작 땅과 부활 */
  SPAWN_RADIUS: 2,              // 5x5 (모서리 제외) 시작 땅
  SPAWN_CLEAR: 3,               // 시작 위치 주변 비어 있어야 하는 반경
  SPAWN_MIN_DIST: 9,            // 다른 참가자와의 최소 거리
  BOT_RESPAWN: 2.5, BOT_RESPAWN_JITTER: 2,
  PLAYER_DEATH_DELAY: 1.3,      // 탈락 후 결과 화면까지

  /* 콤보와 큰 땅 연출 */
  COMBO_WINDOW: 3.5,            // 이 시간 안에 다시 땅을 먹으면 연속
  COMBO_MIN_CELLS: 4,           // 연속으로 치는 최소 칸 수
  BIG_CAPTURE_PCT: 3,           // 이 이상이면 "큰 땅" (카메라 흔들림, 음악 강조)
  HUGE_CAPTURE_PCT: 7,          // 이 이상이면 "엄청난 땅"
  TILE_RISE_SEC: 0.38,          // 땅이 솟아오르는 시간
  TILE_WAVE_SEC: 0.014,         // 한 칸 멀어질 때마다 늦게 솟는 시간 (물결)

  /* 별 조각 (줍는 아이템) */
  GEM_COUNT_FREE: 4,            // 자유 대전에 동시에 있는 별 조각
  GEM_COUNT_STAGE: 5,           // 별 조각 스테이지
  GEM_RESPAWN_SEC: 5,

  /* 봇 기본 성격 (자유 대전, 스테이지 페르소나가 덮어씀) */
  BOT: {
    AGGR_MIN: 0.15, AGGR_VAR: 0.5,          // 상대 선을 노리는 확률
    GREED_MIN: 0.8, GREED_VAR: 0.8,         // 밖으로 얼마나 멀리 나가는지
    GREED_PER_LEVEL: 0.04, GREED_LEVEL_CAP: 0.6,
    TRAIL_MIN: 14, TRAIL_VAR: 14,           // 이 길이를 넘으면 집으로
    HUNT_RANGE: 10,                         // 상대 선을 찾는 거리
    DANGER_DIST: 4,                         // 이 거리 안에 상대가 있으면 집으로
    WANDER: 0.18                            // 내 땅 안에서 방향을 바꾸는 확률
  },

  /* 보상 (코인) */
  REWARD: {
    PER_PCT: 1.5, PER_KILL: 5, RANK: [25, 12, 6, 0, 0, 0],
    SURVIVE: 10, CONQUER: 100, STREAK_STEP: 20, STREAK_MAX: 100,
    PER_GEM: 3, NEW_STAR: 15
  },
  /* 경험치 */
  XP: {
    PER_PCT: 4, PER_KILL: 15, RANK: [40, 25, 12, 5, 0, 0], SURVIVE: 15, BASE: 10,
    NEED_BASE: 100, NEED_STEP: 50          // 레벨 n에 필요한 XP = 100 + 50*(n-1)
  }
};

/* 상대 성격. speed는 초당 칸, aggr 0~1, greed 0.5~2, maxTrail 칸 */
TT.PERSONAS = {
  calm:   { label:{ko:'신중파',en:'Careful'}, aggr:0.03, greed:0.6, maxTrail:10, speed:5.6, wander:0.12, hunt:6 },
  normal: { label:{ko:'보통',en:'Steady'}, aggr:0.35, greed:1.0, maxTrail:18, speed:6.2, wander:0.18, hunt:10 },
  hunter: { label:{ko:'사냥꾼',en:'Hunter'}, aggr:0.95, greed:0.8, maxTrail:12, speed:6.4, wander:0.15, hunt:15 },
  greedy: { label:{ko:'욕심쟁이',en:'Greedy'}, aggr:0.12, greed:1.9, maxTrail:34, speed:6.0, wander:0.10, hunt:8 },
  trick:  { label:{ko:'장난꾸러기',en:'Trickster'}, aggr:0.45, greed:1.1, maxTrail:18, speed:6.9, wander:0.40, hunt:10 },
  boss:   { label:{ko:'지우개 기사',en:'Eraser Knight'}, aggr:0.65, greed:1.4, maxTrail:22, speed:6.8, wander:0.15, hunt:14 }
};
/* 스테이지별 난이도 (원정). n=목표 수치, star3=세 번째 별의 땅 %, speed=상대 속도 배율, aggr=상대 공격성 배율
 * 목표: 1지역은 확실히 깨고, 그 뒤로는 "아깝게 실패 → 다시 하면 깸" 곡선 */
TT.STAGE_BALANCE = {
  '1-1': { n:8,  star3:12, speed:0.80, aggr:0.3 },
  '1-2': { n:2,  star3:12, speed:0.78, aggr:0.2 },
  '1-3': {       star3:15, speed:0.86, aggr:0.4 },
  '2-1': { n:9,  star3:16, speed:0.95, aggr:0.5 },
  '2-2': { n:1,  star3:14, speed:0.95, aggr:0.6 },
  '2-3': {       star3:16, speed:0.97, aggr:1 },
  '3-1': { n:3,  star3:14, speed:0.95, aggr:0.5 },
  '3-2': { n:10, star3:18, speed:0.96, aggr:0.45 },
  '3-3': {       star3:20, speed:1.05, aggr:1.2 },
  '4-1': { n:50, star3:15, speed:0.98, aggr:0.4 },
  '4-2': { n:1,  star3:15, speed:1.02, aggr:0.7 },
  '4-3': {       star3:18, speed:1.03, aggr:1 },
  '5-1': { n:11, star3:20, speed:1.00, aggr:0.45 },
  '5-2': { n:2,  star3:22, speed:1.04, aggr:1 },
  '5-3': {       star3:25, speed:1.05, aggr:1 },
};
})();
