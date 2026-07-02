// ============================================
// 유저 관련 타입
// ============================================

export interface User {
  id: string;
  password?: string;
  nickname: string;
  email: string;
  phone: string;
  balance: number;
  totalBet: number;
  totalWin: number;
  role: 'USER' | 'VIP' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED' | 'BANNED';
  lastIp: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPublic {
  id: string;
  nickname: string;
  role: string;
  balance: number;
  totalBet?: number;
  totalWin?: number;
  // 계좌 정보
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  // 총판 정보
  isDistributor?: boolean;
  distributorCode?: string;
}

// ============================================
// 게임 관련 타입
// ============================================

export type GamePhase = 'SHUFFLE' | 'DRAW' | 'AD' | 'COUNTDOWN';

export interface GameState {
  round: number;
  phase: GamePhase;
  phaseStartTime: number;
  phaseEndTime: number;
  drawnNumbers: number[];
  currentNumber: number | null;
  bonusTime: number;
}

export interface BingoCard {
  id?: string;
  oduserId?: string;
  numbers: number[][]; // 5x5 grid
  markedNumbers: number[];
  lines: number;
  isConfirmed: boolean;
}

export interface BingoLine {
  type: 'row' | 'col' | 'diag';
  index: number;
  numbers: number[];
}

// ============================================
// 방 관련 타입
// ============================================

export type RoomType = 'ROOM_10000' | 'ROOM_20000' | 'ROOM_50000' | 'ROOM_100000';

export interface Room {
  id: string;
  type: RoomType;
  name: string;
  betAmount: number;
  maxPlayers: number;
  currentPlayers: number;
  status: 'OPEN' | 'PLAYING' | 'LOCKED' | 'CLOSED';
  prizePool: number;
  players: RoomPlayer[];
}

export interface RoomPlayer {
  oduserId: string;
  nickname: string;
  bingoCard: BingoCard | null;
  lines: number;
  isReady: boolean;
  joinedAt: number;
}

export interface RoomConfig {
  type: RoomType;
  betAmount: number;
  maxPlayers: number;
  count: number;
}

export const ROOM_CONFIGS: RoomConfig[] = [
  { type: 'ROOM_10000', betAmount: 10000, maxPlayers: 50, count: 10 },
  { type: 'ROOM_20000', betAmount: 20000, maxPlayers: 50, count: 5 },
  { type: 'ROOM_50000', betAmount: 50000, maxPlayers: 50, count: 5 },
  { type: 'ROOM_100000', betAmount: 100000, maxPlayers: 50, count: 1 },
];

// ============================================
// 거래 관련 타입
// ============================================

export type TransactionType = 'DEPOSIT' | 'WITHDRAW' | 'BET' | 'WIN' | 'REFUND' | 'BONUS';
export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'REJECTED' | 'CANCELLED';

export interface Transaction {
  id: number;
  oduserId: string;
  type: TransactionType;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  status: TransactionStatus;
  description: string;
  roomId?: string;
  roundId?: number;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// 라운드/결과 관련 타입
// ============================================

export interface GameRound {
  id: number;
  roundNumber: number;
  numberSequence: number[];
  startedAt: string;
  endedAt: string | null;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
}

export interface GameResult {
  id: number;
  roundId: number;
  roomId: string;
  winners: Winner[];
  totalPrizePool: number;
  commission: number;
  prizePerWinner: number;
  completedAt: string;
}

export interface Winner {
  oduserId: string;
  nickname: string;
  prize: number;
  lines: number;
  completedAt: number;
  bonusTime: number;
  bingoCard?: number[][];
  completedLines?: BingoLine[];
  isJackpot?: boolean;
}

// ============================================
// 채팅 관련 타입
// ============================================

export type ChatLanguage = 'ko' | 'en' | 'zh' | 'km';

export interface ChatMessage {
  id: string;
  oduserId: string | null;
  nickname: string;
  message: string;
  language: ChatLanguage;
  roomId?: string;
  timestamp: number;
  isSystem: boolean;
}

// ============================================
// 관리자 관련 타입
// ============================================

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  totalRounds: number;
  totalBets: number;
  totalCommission: number;
  todayBets: number;
  todayCommission: number;
  pendingDeposits: number;
  pendingWithdraws: number;
}

export interface ChargeRequest {
  id: number;
  oduserId: string;
  userNickname: string;
  type: 'DEPOSIT' | 'WITHDRAW';
  amount: number;
  status: TransactionStatus;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  createdAt: string;
  processedAt?: string;
  processedBy?: string;
}

// ============================================
// 공지사항 관련 타입
// ============================================

export interface Announcement {
  id: number;
  title: string;
  content: string;
  type: 'NORMAL' | 'IMPORTANT' | 'EMERGENCY';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// 소켓 이벤트 타입
// ============================================

export interface SocketEvents {
  // 클라이언트 → 서버
  'join:main': () => void;
  'join:room': (data: { roomId: string }) => void;
  'leave:room': () => void;
  'chat:send': (data: { message: string; language?: ChatLanguage; roomId?: string }) => void;
  'card:refresh': () => void;
  'card:confirm': () => void;

  // 서버 → 클라이언트
  'game:state': (state: GameState) => void;
  'game:phase': (data: { phase: GamePhase; duration: number; bonusTime?: number }) => void;
  'game:number': (data: { number: number; index: number }) => void;
  'game:winner': (data: { roomId: string; winners: Winner[]; prizePool: number }) => void;
  'game:jackpot': (data: { roomId: string; winner: Winner; prize: number }) => void;
  'room:update': (room: Room) => void;
  'room:players': (players: RoomPlayer[]) => void;
  'card:assigned': (card: BingoCard) => void;
  'card:marked': (data: { numbers: number[]; lines: number }) => void;
  'chat:message': (message: ChatMessage) => void;
  'user:balance': (balance: number) => void;
  'notification': (data: { type: string; message: string }) => void;
}

// ============================================
// API 응답 타입
// ============================================

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ============================================
// 게임 설정 상수
// ============================================

export const GAME_CONFIG = {
  // 시간 설정 (밀리초)
  CYCLE_DURATION: 180000,      // 3분
  SHUFFLE_DURATION: 60000,     // 1분 (공 섞기 + 배팅)
  DRAW_DURATION: 100000,       // 100초 (숫자 추첨)
  AD_DURATION: 15000,          // 15초 (광고)
  COUNTDOWN_DURATION: 5000,    // 5초 (대기)
  
  // 추첨 설정
  DRAW_INTERVAL: 2500,         // 2.5초마다 1개
  TOTAL_NUMBERS: 40,           // 1~40
  BINGO_SIZE: 5,               // 5x5
  CARD_NUMBERS: 25,            // 빙고판 숫자 개수
  LINES_TO_WIN: 3,             // 3줄 빙고
  
  // 수수료
  COMMISSION_RATE: 0.20,       // 20%
  
  // 방 설정
  MIN_PLAYERS: 2,              // 최소 2명
} as const;
