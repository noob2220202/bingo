import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// 숫자 포맷팅 (금액 - 한화)
export function formatMoney(amount: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

// 숫자만 포맷팅
export function formatNumber(num: number): string {
  return new Intl.NumberFormat('ko-KR').format(num);
}

// 시간 포맷팅 (MM:SS)
export function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

// 날짜 포맷팅
export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return '-';
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '-';
  }
}

// 1~40 숫자 배열 생성
export function generateNumbers(start: number, end: number): number[] {
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}

// 배열 셔플 (Fisher-Yates)
export function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 5x5 빙고판 생성 (40개 중 25개 선택)
export function generateBingoCard(): number[][] {
  const numbers = shuffleArray(generateNumbers(1, 40)).slice(0, 25);
  const card: number[][] = [];
  for (let i = 0; i < 5; i++) {
    card.push(numbers.slice(i * 5, (i + 1) * 5));
  }
  return card;
}

// 빙고 줄 체크 (완성된 라인 수 반환)
export function checkBingoLines(card: number[][], markedNumbers: number[]): {
  lines: number;
  completedLines: { type: 'row' | 'col' | 'diag'; index: number; numbers: number[] }[];
} {
  const marked = new Set(markedNumbers);
  const completedLines: { type: 'row' | 'col' | 'diag'; index: number; numbers: number[] }[] = [];

  // 가로 체크 (5줄)
  for (let row = 0; row < 5; row++) {
    if (card[row].every(num => marked.has(num))) {
      completedLines.push({ type: 'row', index: row, numbers: card[row] });
    }
  }

  // 세로 체크 (5줄)
  for (let col = 0; col < 5; col++) {
    const colNumbers = card.map(row => row[col]);
    if (colNumbers.every(num => marked.has(num))) {
      completedLines.push({ type: 'col', index: col, numbers: colNumbers });
    }
  }

  // 대각선 체크 (2줄)
  const diag1 = [card[0][0], card[1][1], card[2][2], card[3][3], card[4][4]];
  const diag2 = [card[0][4], card[1][3], card[2][2], card[3][1], card[4][0]];

  if (diag1.every(num => marked.has(num))) {
    completedLines.push({ type: 'diag', index: 0, numbers: diag1 });
  }
  if (diag2.every(num => marked.has(num))) {
    completedLines.push({ type: 'diag', index: 1, numbers: diag2 });
  }

  return { lines: completedLines.length, completedLines };
}

// 랜덤 ID 생성
export function generateId(prefix: string = ''): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return prefix ? `${prefix}_${timestamp}${random}` : `${timestamp}${random}`;
}

// 해시 생성 (간단한 버전)
export function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

// 딜레이 함수
export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// 방 이름 생성
export function getRoomName(type: string, index: number): string {
  const prefix = type.replace('ROOM_', '$');
  return `${prefix} Room #${index + 1}`;
}

// 상금 계산
export function calculatePrize(totalBet: number, commissionRate: number, winnerCount: number): {
  totalPool: number;
  commission: number;
  prizePool: number;
  prizePerWinner: number;
} {
  const commission = Math.floor(totalBet * commissionRate);
  const prizePool = totalBet - commission;
  const prizePerWinner = winnerCount > 0 ? Math.floor(prizePool / winnerCount) : 0;

  return {
    totalPool: totalBet,
    commission,
    prizePool,
    prizePerWinner,
  };
}

// 페이즈 이름 한글
export function getPhaseName(phase: string): string {
  const names: Record<string, string> = {
    'SHUFFLE': '배팅 시간',
    'DRAW': '추첨 중',
    'AD': '결과 확인',
    'COUNTDOWN': '대기',
  };
  return names[phase] || phase;
}

// 방 타입별 색상
export function getRoomColor(type: string): string {
  const colors: Record<string, string> = {
    'ROOM_10000': 'neon-green',
    'ROOM_20000': 'neon-cyan',
    'ROOM_50000': 'neon-magenta',
    'ROOM_100000': 'neon-gold',
  };
  return colors[type] || 'gray';
}

// 방 타입별 테마 (색상 분기 로직 단일화)
export type RoomThemeKey = 'green' | 'cyan' | 'magenta' | 'gold';
export interface RoomTheme {
  key: RoomThemeKey;
  text: string;
  border: string;
  borderHover: string;
  bg: string;
  hex: string;
}

const ROOM_THEMES: Record<string, RoomTheme> = {
  ROOM_10000: { key: 'green', text: 'text-green-400', border: 'border-green-500/30', borderHover: 'hover:border-green-500/60', bg: 'bg-green-500', hex: '#22c55e' },
  ROOM_20000: { key: 'cyan', text: 'text-cyan-400', border: 'border-cyan-500/30', borderHover: 'hover:border-cyan-500/60', bg: 'bg-cyan-500', hex: '#06b6d4' },
  ROOM_50000: { key: 'magenta', text: 'text-pink-400', border: 'border-pink-500/30', borderHover: 'hover:border-pink-500/60', bg: 'bg-pink-500', hex: '#ec4899' },
  ROOM_100000: { key: 'gold', text: 'text-yellow-400', border: 'border-yellow-500/30', borderHover: 'hover:border-yellow-500/60', bg: 'bg-yellow-500', hex: '#eab308' },
};

export function getRoomTheme(type: string): RoomTheme {
  return ROOM_THEMES[type] || ROOM_THEMES.ROOM_20000;
}

// 거래 타입 한글
export function getTransactionTypeName(type: string): string {
  const names: Record<string, string> = {
    'DEPOSIT': '충전',
    'WITHDRAW': '출금',
    'BET': '배팅',
    'WIN': '당첨',
    'REFUND': '환불',
    'BONUS': '보너스',
  };
  return names[type] || type;
}

// 거래 상태 한글
export function getTransactionStatusName(status: string): string {
  const names: Record<string, string> = {
    'PENDING': '대기중',
    'COMPLETED': '완료',
    'REJECTED': '거절',
    'CANCELLED': '취소',
  };
  return names[status] || status;
}
