/* Ttangtta Rush / 땅따 러시 — 꾸미기, 미션, 원정(지역·스테이지·이야기) 데이터
 * 글자는 모두 { en, ko } 로 적고 TT.L() 로 꺼내 씁니다. 이야기 한 줄은 [말하는 사람, 한국어, English].
 */
(function(){
'use strict';
const TT = window.TT = window.TT || {};

TT.PALETTE = [
  { c:'#19B394', l:'#8EE3CF', d:'#0E7A64' }, // 0 mint
  { c:'#FF8A1F', l:'#FFC890', d:'#C25E05' }, // 1 orange
  { c:'#4C5FE8', l:'#A9B3F7', d:'#2B3AB0' }, // 2 blueberry
  { c:'#E8405A', l:'#F6A2AF', d:'#A8213A' }, // 3 cherry
  { c:'#7CC234', l:'#C5E8A0', d:'#4F8A15' }, // 4 lime
  { c:'#9B4DDB', l:'#D4AEF2', d:'#6B26A6' }, // 5 grape
  { c:'#1A9FD9', l:'#99D6F2', d:'#0F6E99' }, // 6 sea
  { c:'#E3A90B', l:'#F7DC8A', d:'#9E7406' }, // 7 gold
  { c:'#F06BA8', l:'#F9B9D6', d:'#B33A73' }, // 8 peach
  { c:'#6C7A89', l:'#BAC3CC', d:'#46525E' }, // 9 stone
  { c:'#6C63FF', l:'#C9C5FF', d:'#3F37C9' }, // 10 rainbow (Everyone's Map)
];

/* 스킨: 순서(번호)가 저장 데이터에 쓰이므로 새 스킨은 항상 끝에 추가 */
TT.SKINS = [
  { name:{ ko:'민트 콩',    en:'Mint Bean' },     col:0, pat:'none',   lv:1,  price:0 },
  { name:{ ko:'귤 상자',    en:'Tangerine Box' }, col:1, pat:'none',   lv:2,  price:120 },
  { name:{ ko:'블루베리',   en:'Blueberry' },     col:2, pat:'dot',    lv:3,  price:180 },
  { name:{ ko:'체리 줄무늬', en:'Cherry Stripe' }, col:3, pat:'stripe', lv:4,  price:240 },
  { name:{ ko:'라임 체크',  en:'Lime Check' },    col:4, pat:'check',  lv:6,  price:320 },
  { name:{ ko:'포도 방울',  en:'Grape Drops' },   col:5, pat:'dot',    lv:8,  price:400 },
  { name:{ ko:'파도',       en:'Wave' },          col:6, pat:'stripe', lv:10, price:480 },
  { name:{ ko:'황금 타일',  en:'Gold Tile' },     col:7, pat:'check',  lv:12, price:600 },
  { name:{ ko:'복숭아',     en:'Peach' },         col:8, pat:'dot',    lv:15, price:700 },
  { name:{ ko:'회색 망토',  en:'Grey Cloak' },    col:9, pat:'check',  stars:30 },
  { name:{ ko:'모두의 지도', en:"Everyone's Map" }, col:10, pat:'rainbow', ending:true },
];

/* 트레일(선 꾸미기): 원정에서 모은 별로 열림 */
TT.TRAILS = [
  { id:'basic',   name:{ ko:'기본 선',   en:'Classic' },  stars:0 },
  { id:'dash',    name:{ ko:'점선',      en:'Dashes' },   stars:3 },
  { id:'glow',    name:{ ko:'빛나는 선', en:'Glow' },     stars:8 },
  { id:'sparkle', name:{ ko:'반짝이',    en:'Sparkle' },  stars:14 },
  { id:'rainbow', name:{ ko:'무지개',    en:'Rainbow' },  stars:22 },
  { id:'comet',   name:{ ko:'혜성 꼬리', en:'Comet' },    stars:34 },
];

TT.BOT_NAMES = [
  { ko:'콩이', en:'Kongi' }, { ko:'보리', en:'Bori' }, { ko:'모찌', en:'Mochi' }, { ko:'달래', en:'Dallae' },
  { ko:'탱자', en:'Tangja' }, { ko:'호두', en:'Hodu' }, { ko:'깨비', en:'Kkaebi' }, { ko:'두부', en:'Dubu' },
  { ko:'솜이', en:'Somi' }, { ko:'감자', en:'Gamja' }, { ko:'율무', en:'Yulmu' }, { ko:'찹쌀', en:'Chapssal' },
];
TT.PATS = ['none','dot','stripe','check'];

TT.MISSIONS = {
  area:    { targets:[10,15,20], rw:40, txt:{ ko:x=>`한 판에 땅 ${x}% 차지하기`, en:x=>`Claim ${x}% in one round` } },
  kills:   { targets:[1,2,3],    rw:40, txt:{ ko:x=>`상대 선 ${x}번 끊기`,       en:x=>`Cut ${x} rival line${x>1?'s':''}` } },
  games:   { targets:[3,5],      rw:30, txt:{ ko:x=>`${x}판 플레이하기`,          en:x=>`Play ${x} rounds` } },
  combo:   { targets:[2,3],      rw:35, txt:{ ko:x=>`연속 점령 x${x} 달성하기`,   en:x=>`Reach a x${x} combo` } },
  survive: { targets:[1,2],      rw:50, txt:{ ko:x=>`끝까지 살아남기 ${x}번`,     en:x=>`Survive to the end ${x} time${x>1?'s':''}` } },
  top:     { targets:[1],        rw:60, txt:{ ko:()=>`1위 하기`,                  en:()=>`Finish 1st` } },
  gems:    { targets:[3,5,8],    rw:35, txt:{ ko:x=>`별 조각 ${x}개 줍기`,        en:x=>`Collect ${x} star shards` } },
};

/* ---------- 원정: 지역 ---------- */
TT.REGIONS = [
  { id:'field',   icon:'🌾', music:'field',
    name:{ ko:'풀잎 들판', en:'Grassy Fields' },
    blurb:{ ko:'바람 부는 넓은 들판. 처음 선을 긋기 좋은 곳.', en:'Wide, breezy fields. A good place for your first lines.' },
    sky:['#CDEFB5','#93D27A'], floor:'#F7FBEF', grid:'#E3EDD3', grid2:'#C7DCAE', edge:'#3E5A2B', block:null },
  { id:'desert',  icon:'🏜️', music:'desert',
    name:{ ko:'모래 언덕', en:'Sand Dunes' },
    blurb:{ ko:'바위가 길을 막는 사막. 바위를 돌아서 가요.', en:'Rocks block the way. Go around them.' },
    sky:['#FBE3B0','#EDB66C'], floor:'#FFF8EB', grid:'#F2E4C8', grid2:'#E2C99C', edge:'#6B4A1F', block:'rock' },
  { id:'ice',     icon:'❄️', music:'ice', speedMul:1.12,
    name:{ ko:'얼음 호수', en:'Ice Lake' },
    blurb:{ ko:'미끄러워서 모두 빨라져요. 얼음 구멍은 못 지나가요.', en:"It's slippery, so everyone moves faster. You can't cross the ice holes." },
    sky:['#D8F3FF','#93D3F2'], floor:'#F7FCFF', grid:'#DDEFF8', grid2:'#BEDDEE', edge:'#28536B', block:'hole' },
  { id:'volcano', icon:'🌋', music:'volcano',
    name:{ ko:'불꽃 섬', en:'Ember Isle' },
    blurb:{ ko:'용암 웅덩이가 끓는 섬. 피해서 다녀요.', en:'Lava pools bubble here. Steer around them.' },
    sky:['#5C4A63','#2E2538'], floor:'#FCF4EF', grid:'#F0DED4', grid2:'#DEC1B1', edge:'#2A1E28', block:'lava' },
  { id:'sky',     icon:'☁️', music:'sky',
    name:{ ko:'구름 성', en:'Cloud Castle' },
    blurb:{ ko:'구름 사이가 뚫린 하늘 위 성. 마지막 원정지.', en:'A castle in the sky, full of gaps between clouds. The final stop.' },
    sky:['#A9C2FF','#D6C6FF'], floor:'#FBFAFF', grid:'#E7E5F8', grid2:'#D0CCEF', edge:'#2E2A63', block:'cloud' },
];

/* ---------- 원정: 등장인물 ---------- */
TT.CAST = {
  '먹선': { name:{ ko:'먹선 할머니', en:'Granny Ink' }, col:'#4A5168', light:'#8E96AE', dark:'#2C3143', acc:'glasses' },
  '나':   { name:{ ko:'나', en:'You' }, acc:'beret' },
  '보리': { name:{ ko:'보리', en:'Bori' },   pal:7, acc:'straw',   persona:'calm',   home:{ ko:'들판 마을 양치기', en:'shepherd of the field village' } },
  '탱자': { name:{ ko:'탱자', en:'Tangja' }, pal:1, acc:'goggles', persona:'hunter', home:{ ko:'사막 마을 길잡이', en:'desert village guide' } },
  '솜이': { name:{ ko:'솜이', en:'Somi' },   pal:6, acc:'earmuff', persona:'greedy', home:{ ko:'호수 마을 수집가', en:'lake village collector' } },
  '깨비': { name:{ ko:'깨비', en:'Kkaebi' }, pal:3, acc:'horn',    persona:'trick',  home:{ ko:'불꽃 섬 장난꾸러기', en:'Ember Isle prankster' } },
  '지우': { name:{ ko:'지우', en:'Jiu' },    pal:9, acc:'hood',    persona:'boss',   home:{ ko:'회색 망토의 지우개 기사', en:'the eraser knight in a grey cloak' } },
};

/* ---------- 원정: 스테이지 ----------
 * goal.t: area(한 번이라도 땅 n%) | gems(별 조각 n개) | beat(끝났을 때 라이벌보다 넓게)
 *         kills(상대 선 n번 끊기) | survive(끝까지 살아남기) | rank(n위 안에 들기)
 * 별 3개: ★ 목표 달성, ★ 끝까지 살아남기(또는 완전 정복), ★ 땅 star3% 이상
 */
const S = (id, region, ko, en, o) => Object.assign({ id, region, name:{ ko, en } }, o);
TT.STAGES = [
  S('1-1', 0, '첫 선 긋기', 'First Lines',        { goal:{t:'area', n:8},  star3:12, bots:['calm','calm','calm'], speedMul:0.85, tutorial:true }),
  S('1-2', 0, '별 조각 줍기', 'Star Shards',       { goal:{t:'gems', n:3},  star3:12, bots:['calm','calm','normal'], rival:'보리', speedMul:0.9, gems:true }),
  S('1-3', 0, '보리와 한판', 'Face-off: Bori',     { goal:{t:'beat'},       star3:15, bots:['calm','normal','normal'], rival:'보리', speedMul:0.92 }),

  S('2-1', 1, '바위 사이로', 'Between the Rocks',  { goal:{t:'area', n:12}, star3:16, bots:['normal','calm','normal','calm'], speedMul:0.95 }),
  S('2-2', 1, '선 끊기 연습', 'Line-Cut Practice', { goal:{t:'kills', n:1}, star3:14, bots:['greedy','greedy','calm','normal'], rival:'탱자', speedMul:0.95 }),
  S('2-3', 1, '탱자와 한판', 'Face-off: Tangja',   { goal:{t:'beat'},       star3:16, bots:['normal','normal','calm','hunter'], rival:'탱자', speedMul:0.97 }),

  S('3-1', 2, '미끄러운 얼음', 'Slippery Ice',     { goal:{t:'gems', n:5},  star3:14, bots:['normal','calm','normal','greedy'], speedMul:0.97, gems:true }),
  S('3-2', 2, '크게 그리기', 'Think Big',          { goal:{t:'area', n:15}, star3:20, bots:['normal','normal','hunter','calm'], rival:'솜이', speedMul:1 }),
  S('3-3', 2, '솜이와 한판', 'Face-off: Somi',     { goal:{t:'beat'},       star3:20, bots:['normal','hunter','normal','greedy'], rival:'솜이', speedMul:1 }),

  S('4-1', 3, '끝까지 버티기', 'Hold On',          { goal:{t:'survive'},    star3:15, bots:['hunter','normal','trick','normal','normal'], speedMul:1 }),
  S('4-2', 3, '장난꾸러기 잡기', 'Catch the Prankster', { goal:{t:'kills', n:2}, star3:15, bots:['trick','normal','hunter','greedy'], rival:'깨비', speedMul:1.02 }),
  S('4-3', 3, '깨비와 한판', 'Face-off: Kkaebi',   { goal:{t:'beat'},       star3:18, bots:['trick','hunter','normal','normal'], rival:'깨비', speedMul:1.03 }),

  S('5-1', 4, '구름 위 지도', 'Map Above the Clouds', { goal:{t:'area', n:18}, star3:24, bots:['normal','hunter','greedy','trick'], rival:'지우', speedMul:1.03, gems:true }),
  S('5-2', 4, '둘 중 하나', 'Top Two',             { goal:{t:'rank', n:2},  star3:22, bots:['hunter','normal','trick','greedy'], rival:'지우', speedMul:1.04 }),
  S('5-3', 4, '지우와 마지막 한판', 'Final Face-off: Jiu', { goal:{t:'beat'}, star3:25, bots:[], cast:['보리','탱자','솜이','깨비'], rival:'지우', speedMul:1.05 }),
];

/* ---------- 원정: 이야기 ----------
 * [말하는 사람, 한국어, English]. 말하는 사람 '' 는 해설.
 * 줄거리: 모눈 왕국의 큰 지도가 하룻밤에 지워졌다. 견습 지도 그리미인 '나'는 먹선 할머니와
 * 땅을 다시 그리며 지역마다 라이벌을 만난다. 라이벌들은 모두 "옛 지도에 우리 마을이 없었다"고 말하고,
 * 지도를 지운 회색 망토 '지우'는 할머니의 첫 제자였다. 마지막에 모두의 마을이 들어간 새 지도를 함께 그린다.
 */
TT.STORY = {
  '1-1': [
    ['', '모눈 왕국. 이곳에선 지도에 그은 선이 곧 땅의 경계예요.', 'The Kingdom of Gridland, where every line drawn on the map is a real border.'],
    ['먹선', '큰일이다! 밤사이 왕궁의 큰 지도가 하얗게 지워졌어.', 'Oh no! Overnight, the Great Map in the palace was wiped blank.'],
    ['먹선', '선이 없으니 땅 주인도 없지. 다들 제 땅부터 그리겠다고 뛰쳐나갔단다.', 'No lines means no borders. Everyone has rushed out to draw their own land first.'],
    ['나', '할머니, 저도 그릴래요! 견습생이어도 할 수 있어요.', "Granny, let me draw too! I'm only an apprentice, but I can do it."],
    ['먹선', '좋아. 네 땅 밖으로 나가 선을 긋고, 다시 네 땅으로 돌아오렴. 감싼 곳이 전부 네 땅이 돼.', 'All right. Step out of your land to draw a line, then come back. Everything you wrap becomes yours.'],
    ['먹선', '단, 선을 긋는 동안 누가 그 선을 밟으면 끝이야. 처음엔 짧게, 짧게!', "But if anyone touches your line while you're drawing it, you're out. Keep it short at first!"],
  ],
  '1-2': [
    ['먹선', '들판에 반짝이는 게 보이니? 지워진 큰 지도에서 떨어져 나온 별 조각이야.', 'See that sparkle in the grass? A star shard that fell off the erased Great Map.'],
    ['먹선', '그 위를 지나가거나 땅으로 감싸면 주울 수 있어.', 'Run over it or wrap it inside your land to pick it up.'],
    ['보리', '어, 어… 그거 내가 먼저 봤는데…!', 'Uh, um... I saw that one first...!'],
  ],
  '1-3': [
    ['보리', '난 보리야. 들판에서 양을 쳐. 지도가 지워져서 양들이 갈 곳을 잃었어.', "I'm Bori. I herd sheep in these fields. With the map gone, my sheep have nowhere to go."],
    ['보리', '사실… 옛 지도엔 우리 마을이 아예 없었어. 이번엔 내가 꼭 그려 넣을 거야!', "Actually... our village was never on the old map. This time I'm drawing it in!"],
    ['먹선', '…없었다고?', '...It was never on it?'],
    ['', '할머니는 잠깐 말이 없었어요.', 'Granny went quiet for a moment.'],
    ['먹선', '…보리보다 땅을 넓게 그리면 들판 길이 열린단다. 가 보자.', '...Draw more land than Bori and the field road will open. Off you go.'],
  ],
  '1-end': [
    ['보리', '졌다… 그래도 네 선은 반듯하더라. 양들도 좋아할 거야.', 'I lost... but your lines are neat. My sheep will like them.'],
    ['보리', '참, 들판 끝에서 회색 선을 봤어. 그 선이 지나간 곳은 전부 하얗게 지워졌지.', 'Oh, I saw a grey line at the edge of the field. Everything it passed turned blank.'],
    ['먹선', '회색 선이라… 사막 쪽으로 이어졌구나. 따라가 보자.', 'A grey line... it heads toward the desert. Let us follow it.'],
  ],
  '2-1': [
    ['먹선', '모래 언덕엔 바위가 많아. 바위는 지나갈 수 없으니 돌아서 가렴.', "The dunes are full of rocks. You can't pass through them, so go around."],
    ['먹선', '벽이나 바위에 부딪치면 옆으로 미끄러지니 너무 겁먹지 말고.', "If you bump a wall or a rock, you'll slide along it. Don't panic."],
  ],
  '2-2': [
    ['탱자', '하! 견습생이 내 사막에 왔다고? 선 끊기라면 내가 최고야.', "Ha! An apprentice in MY desert? Nobody cuts lines better than me."],
    ['탱자', '선을 길게 늘어뜨린 녀석을 노려. 그 선을 밟으면 그 녀석은 탈락이지!', "Go after anyone dragging a long line. Step on it and they're out!"],
    ['먹선', '말은 거칠어도 맞는 말이야. 욕심쟁이들의 긴 선을 한 번 끊어 보렴.', 'Rude, but right. Try cutting one of those greedy long lines.'],
  ],
  '2-3': [
    ['탱자', '우리 사막 마을은 옛 지도에 "빈 땅"이라고 적혀 있었어. 사람이 사는데도!', 'On the old map, our desert village was marked "empty land". People live there!'],
    ['탱자', '이번엔 내가 그려서, 아무도 빈 땅이라고 못 하게 할 거야.', "This time I'll draw it myself, so nobody can call it empty again."],
    ['먹선', '(작게) 빈 땅… 그때 우리가 그렇게 적었지…', '(quietly) Empty land... that is what we wrote back then...'],
  ],
  '2-end': [
    ['탱자', '칫, 인정! 너 꽤 빠르다.', "Tch. Fine, you're fast."],
    ['탱자', '회색 망토를 쓴 애가 얼음 호수 쪽으로 가는 걸 봤어. 걔가 지나간 자리엔 선이 하나도 안 남더라.', 'I saw a kid in a grey cloak heading for Ice Lake. Not a single line was left behind them.'],
  ],
  '3-1': [
    ['먹선', '얼음 위에선 모두 빨라져. 방향을 조금 일찍 바꾸렴!', 'Everyone moves faster on ice. Turn a little early!'],
    ['먹선', '얼음 구멍은 못 지나가. 별 조각을 다섯 개 모아 보자.', "You can't cross the ice holes. Let's gather five star shards."],
  ],
  '3-2': [
    ['솜이', '안녕! 난 솜이. 예쁜 건 다 모으는 게 취미야.', "Hi! I'm Somi. I collect every pretty thing I find."],
    ['솜이', '제일 넓은 땅도 내가 가질래. 크게, 아주 크게 돌면 되잖아?', "I'll take the biggest land too. Just loop big, really big, right?"],
    ['먹선', '솜이는 크게 돌지. 그만큼 선이 길어서 위험하단다. 기억해 둬.', 'Somi loops wide, so her line gets long and risky. Remember that.'],
  ],
  '3-3': [
    ['솜이', '옛 지도에선 우리 호수 마을 이름이 너무 작아서 아무도 못 읽었대.', 'On the old map, our lake village name was so tiny nobody could read it.'],
    ['솜이', '그래서 이번엔 크게 그리고 싶었어. 아무도 그냥 지나치지 못하게.', "So this time I wanted to draw it BIG. So no one could miss it."],
    ['나', '(다들 왜 옛 지도 이야기를 할까…?)', '(Why does everyone keep talking about the old map...?)'],
  ],
  '3-end': [
    ['솜이', '네가 이겼어. 크기만 크다고 좋은 지도는 아니구나.', "You win. I guess a map isn't good just because it's big."],
    ['솜이', '회색 망토 아이가 그러더라. "지워야 다시 그릴 수 있어."', 'The grey-cloak kid told me: "You have to erase before you can redraw."'],
    ['먹선', '…그건 내가 오래전에 제자에게 해 준 말이란다.', '...I said those very words to a student, long ago.'],
  ],
  '4-1': [
    ['먹선', '불꽃 섬이다. 용암 웅덩이는 꼭 피해서 가렴.', 'Ember Isle. Keep well away from the lava pools.'],
    ['먹선', '여기선 끝까지 살아남는 게 먼저야. 서두르지 말자.', "Here, staying in until the end comes first. Don't rush."],
  ],
  '4-2': [
    ['깨비', '히히, 잡아 봐라! 난 이 섬에서 제일 빠른 깨비야.', "Hee hee, catch me if you can! I'm Kkaebi, fastest on the island."],
    ['깨비', '빙글빙글 돌다 보면 네 선이 어디 있는지 헷갈릴걸?', "Spin around enough and you'll forget where your own line is!"],
    ['먹선', '깨비는 방향을 자주 바꿔. 선이 길어지는 순간을 노려.', 'Kkaebi zigzags a lot. Strike when that line gets long.'],
  ],
  '4-3': [
    ['깨비', '사실… 우리 섬은 옛 지도 귀퉁이가 찢어지면서 사라졌어.', 'Truth is... our island vanished when a corner of the old map got torn off.'],
    ['깨비', '아무도 다시 그려 주지 않았지. 장난이라도 쳐야 우릴 봐 줬어.', 'Nobody ever drew it back. Pranks were the only way to get noticed.'],
    ['먹선', '견습생. 이번 판이 끝나면 너에게 해 줄 이야기가 있다.', 'Apprentice. After this round, there is something I must tell you.'],
  ],
  '4-end': [
    ['먹선', '회색 망토의 주인은 지우. 내 첫 제자였단다.', 'The grey cloak belongs to Jiu. My very first student.'],
    ['먹선', '옛 큰 지도는 내 스승님과 내가 그렸지. 작은 마을들은… 바쁘다는 핑계로 빼 버렸어.', 'My teacher and I drew the old Great Map. We left the small villages out... we said we were too busy.'],
    ['먹선', '지우는 그게 틀렸다고 했어. 나는 듣지 않았고. 그래서 지우가 지도를 지운 거야.', "Jiu said it was wrong. I didn't listen. So Jiu erased the map."],
    ['나', '그럼 이제 어떻게 해요?', 'So what do we do now?'],
    ['먹선', '구름 성으로 가자. 이번엔 제대로 그려야지.', 'We go to Cloud Castle. This time, we draw it right.'],
  ],
  '5-1': [
    ['먹선', '구름 성은 구름 사이가 뚫려 있어. 발밑을 잘 보렴.', 'Cloud Castle has gaps between the clouds. Watch your step.'],
    ['지우', '왔구나, 견습생. 스승님의 지도는 틀렸어. 다시 그려 봤자 똑같을 거야.', "So you came, apprentice. Teacher's map was wrong. Redraw it and it'll be the same."],
  ],
  '5-2': [
    ['지우', '모두 자기 땅만 그리면, 또 누군가는 지도에서 빠지게 돼.', 'If everyone only draws their own land, someone gets left off again.'],
    ['지우', '그래서 다 지웠어. 선이 하나도 없으면 아무도 빠지지 않으니까.', "So I erased it all. With no lines at all, nobody gets left out."],
    ['나', '하지만 선이 없으면 다들 길을 잃잖아!', 'But without lines, everyone gets lost!'],
  ],
  '5-3': [
    ['먹선', '지우야, 내가 틀렸었다. 미안하구나.', 'Jiu, I was wrong. I am sorry.'],
    ['지우', '…말로는 몰라요. 저 아이가 저보다 넓게 그린다면, 그때 들을게요.', "...Words aren't enough. If that kid draws more than me, then I'll listen."],
    ['보리', '우리도 같이 갈게! 이번엔 다 같이 그리는 거야.', "We're coming too! This time we all draw together."],
    ['먹선', '견습생, 마지막 판이다. 가자!', "Apprentice, this is the final round. Let's go!"],
  ],
  '5-end': [
    ['지우', '…네가 그린 땅 옆에, 다른 애들 땅도 그대로 남아 있네.', "...Next to your land, everyone else's land is still there."],
    ['나', '보리네 들판, 탱자네 사막, 솜이네 호수, 깨비네 섬. 전부 새 지도에 넣자.', "Bori's fields, Tangja's desert, Somi's lake, Kkaebi's island. Let's put them all on the new map."],
    ['먹선', '새 큰 지도엔 모든 마을 이름을 똑같은 크기로 적자꾸나.', 'On the new Great Map, every village name will be written the same size.'],
    ['지우', '그럼… 저도 다시 펜을 잡아도 될까요, 스승님?', 'Then... may I pick up the pen again, Teacher?'],
    ['먹선', '물론이지. 이번엔 셋이서 그리자.', 'Of course. This time, the three of us draw it together.'],
    ['', '그렇게 모눈 왕국에 "모두의 지도"가 걸렸어요. 원정 완료!', 'And so "Everyone\'s Map" was hung in Gridland. Expedition complete!'],
  ],
};
})();
