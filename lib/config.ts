// 게임 설정 상수
export const GAME_CONFIG = {
  // 시간 설정 (밀리초)
  CYCLE_DURATION: 180000,      // 3분 전체 사이클
  SHUFFLE_DURATION: 60000,     // 1분 (공 섞기 + 배팅)
  DRAW_DURATION: 100000,       // 100초 (숫자 추첨)
  AD_DURATION: 15000,          // 15초 (광고)
  COUNTDOWN_DURATION: 5000,    // 5초 (대기)
  
  // 추첨 설정
  DRAW_INTERVAL: 2500,         // 2.5초마다 1개
  TOTAL_NUMBERS: 40,           // 1~40
  BINGO_SIZE: 5,               // 5x5
  CARD_NUMBERS: 25,            // 빙고판 숫자 개수
  LINES_TO_WIN: 3,             // 3줄 빙고 승리
  
  // 수수료
  COMMISSION_RATE: 0.20,       // 20%
  
  // 방 설정
  MIN_PLAYERS: 2,              // 최소 2명
} as const;

// 방 타입별 설정
export const ROOM_TYPES = {
  'ROOM_10': {
    betAmount: 10,
    maxPlayers: 50,
    count: 10,
    color: '#00ff88',
    name: '1만원',
  },
  'ROOM_20': {
    betAmount: 20,
    maxPlayers: 50,
    count: 5,
    color: '#00f5ff',
    name: '2만원',
  },
  'ROOM_50': {
    betAmount: 50,
    maxPlayers: 50,
    count: 5,
    color: '#ff00aa',
    name: '5만원',
  },
  'ROOM_100': {
    betAmount: 100,
    maxPlayers: 50,
    count: 1,
    color: '#ffd700',
    name: '10만원',
  },
} as const;

// 페이즈 정보
export const PHASES = {
  SHUFFLE: {
    name: '배팅 시간',
    nameEn: 'Betting Time',
    description: '빙고판을 선택하고 배팅하세요',
    duration: GAME_CONFIG.SHUFFLE_DURATION,
  },
  DRAW: {
    name: '추첨 중',
    nameEn: 'Drawing',
    description: '숫자가 추첨되고 있습니다',
    duration: GAME_CONFIG.DRAW_DURATION,
  },
  AD: {
    name: '결과 확인',
    nameEn: 'Results',
    description: '게임 결과를 확인하세요',
    duration: GAME_CONFIG.AD_DURATION,
  },
  COUNTDOWN: {
    name: '대기',
    nameEn: 'Waiting',
    description: '다음 라운드 준비 중',
    duration: GAME_CONFIG.COUNTDOWN_DURATION,
  },
} as const;

// 거래 타입
export const TRANSACTION_TYPES = {
  DEPOSIT: { name: '충전', color: 'green' },
  WITHDRAW: { name: '출금', color: 'red' },
  BET: { name: '배팅', color: 'orange' },
  WIN: { name: '당첨', color: 'gold' },
  REFUND: { name: '환불', color: 'blue' },
  BONUS: { name: '보너스', color: 'purple' },
} as const;

// 사용자 역할
export const USER_ROLES = {
  USER: { name: '일반', color: 'gray' },
  VIP: { name: 'VIP', color: 'gold' },
  ADMIN: { name: '관리자', color: 'red' },
} as const;

// 채팅 언어
export const CHAT_LANGUAGES = {
  ko: { name: '한국어', flag: '🇰🇷' },
  en: { name: 'English', flag: '🇺🇸' },
  zh: { name: '中文', flag: '🇨🇳' },
  km: { name: 'ភាសាខ្មែរ', flag: '🇰🇭' },
} as const;

// API 경로
export const API_ROUTES = {
  // 인증
  LOGIN: '/api/auth/login',
  REGISTER: '/api/auth/register',
  LOGOUT: '/api/auth/logout',
  ME: '/api/auth/me',
  
  // 유저
  USER: '/api/user',
  USER_BALANCE: '/api/wallet/balance',
  USER_TRANSACTIONS: '/api/wallet/transactions',
  
  // 충전/출금
  CHARGE_REQUEST: '/api/wallet/charge',
  WITHDRAW_REQUEST: '/api/wallet/withdraw',
  
  // 게임
  ROOMS: '/api/game/rooms',
  ROOM_JOIN: '/api/game/join',
  ROOM_LEAVE: '/api/game/leave',
  CARD_REFRESH: '/api/game/card/refresh',
  CARD_CONFIRM: '/api/game/card/confirm',
  GAME_STATE: '/api/game/state',
  
  // 관리자
  ADMIN_STATS: '/api/admin/stats',
  ADMIN_USERS: '/api/admin/users',
  ADMIN_CHARGES: '/api/admin/charges',
  ADMIN_ROOMS: '/api/admin/rooms',
  ADMIN_ANNOUNCEMENTS: '/api/admin/announcements',
} as const;

// 소켓 이벤트
export const SOCKET_EVENTS = {
  // 연결
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  
  // 게임
  JOIN_MAIN: 'join:main',
  JOIN_ROOM: 'join:room',
  LEAVE_ROOM: 'leave:room',
  GAME_STATE: 'game:state',
  GAME_PHASE: 'game:phase',
  GAME_NUMBER: 'game:number',
  GAME_WINNER: 'game:winner',
  GAME_JACKPOT: 'game:jackpot',
  
  // 방
  ROOM_UPDATE: 'room:update',
  ROOM_PLAYERS: 'room:players',
  
  // 카드
  CARD_ASSIGNED: 'card:assigned',
  CARD_REFRESH: 'card:refresh',
  CARD_CONFIRM: 'card:confirm',
  CARD_MARKED: 'card:marked',
  
  // 채팅
  CHAT_SEND: 'chat:send',
  CHAT_MESSAGE: 'chat:message',
  
  // 유저
  USER_BALANCE: 'user:balance',
  NOTIFICATION: 'notification',
} as const;
