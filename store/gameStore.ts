import { create } from 'zustand';
import type { GameState, GamePhase, BingoCard, Room, RoomPlayer, ChatMessage, Winner } from '@/types/types';
import { GAME_CONFIG } from '@/lib/config';
import { generateBingoCard, checkBingoLines } from '@/lib/utils';
import { useUserStore } from './userStore';

interface GameStore {
  // 게임 상태
  gameState: GameState | null;
  currentPhase: GamePhase;
  phaseEndTime: number;
  drawnNumbers: number[];
  currentNumber: number | null;
  round: number;
  bonusTime: number;
  
  // 방 상태
  rooms: Room[];
  currentRoom: Room | null;
  players: RoomPlayer[];
  
  // 빙고카드
  bingoCard: BingoCard | null;
  markedNumbers: number[];
  lines: number;
  isCardConfirmed: boolean;
  
  // 채팅
  chatMessages: ChatMessage[];
  
  // 결과
  winners: Winner[] | null;
  isWinner: boolean;
  prize: number;
  
  // Actions
  setGameState: (state: GameState) => void;
  setPhase: (phase: GamePhase, endTime: number, bonusTime?: number) => void;
  addDrawnNumber: (number: number) => void;
  setRooms: (rooms: Room[]) => void;
  setCurrentRoom: (room: Room | null) => void;
  setPlayers: (players: RoomPlayer[]) => void;
  setBingoCard: (card: BingoCard | null) => void;
  refreshBingoCard: () => void;
  confirmBingoCard: () => void;
  markNumber: (number: number) => void;
  addChatMessage: (message: ChatMessage) => void;
  setWinners: (winners: Winner[] | null) => void;
  resetGame: () => void;
  resetRound: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  // 초기 상태
  gameState: null,
  currentPhase: 'COUNTDOWN',
  phaseEndTime: 0,
  drawnNumbers: [],
  currentNumber: null,
  round: 0,
  bonusTime: 0,
  
  rooms: [],
  currentRoom: null,
  players: [],
  
  bingoCard: null,
  markedNumbers: [],
  lines: 0,
  isCardConfirmed: false,
  
  chatMessages: [],
  
  winners: null,
  isWinner: false,
  prize: 0,

  // 게임 상태 설정
  setGameState: (state) => set({
    gameState: state,
    currentPhase: state.phase,
    phaseEndTime: state.phaseEndTime,
    drawnNumbers: state.drawnNumbers,
    currentNumber: state.currentNumber,
    round: state.round,
    bonusTime: state.bonusTime,
  }),

  // 페이즈 변경
  setPhase: (phase, endTime, bonusTime = 0) => {
    set({
      currentPhase: phase,
      phaseEndTime: endTime,
      bonusTime,
    });

    // SHUFFLE 시작 시 라운드 리셋
    if (phase === 'SHUFFLE') {
      get().resetRound();
    }
  },

  // 숫자 추첨
  addDrawnNumber: (number) => {
    const state = get();
    const newDrawnNumbers = [...state.drawnNumbers, number];
    const newMarkedNumbers = state.bingoCard 
      ? newDrawnNumbers.filter(n => state.bingoCard!.numbers.flat().includes(n))
      : [];
    
    // 빙고 라인 체크
    const { lines } = state.bingoCard 
      ? checkBingoLines(state.bingoCard.numbers, newMarkedNumbers)
      : { lines: 0 };

    set({
      drawnNumbers: newDrawnNumbers,
      currentNumber: number,
      markedNumbers: newMarkedNumbers,
      lines,
    });
  },

  // 방 목록 설정
  setRooms: (rooms) => set({ rooms }),

  // 현재 방 설정
  setCurrentRoom: (room) => set({ currentRoom: room }),

  // 플레이어 목록 설정
  setPlayers: (players) => set({ players }),

  // 빙고카드 설정
  setBingoCard: (card) => set({ 
    bingoCard: card,
    markedNumbers: [],
    lines: 0,
    isCardConfirmed: false,
  }),

  // 빙고카드 새로고침
  refreshBingoCard: () => {
    if (get().isCardConfirmed) return;
    
    const numbers = generateBingoCard();
    const card: BingoCard = {
      id: `card_${Date.now()}`,
      numbers,
      markedNumbers: [],
      lines: 0,
      isConfirmed: false,
    };
    set({ 
      bingoCard: card,
      markedNumbers: [],
      lines: 0,
    });
  },

  // 빙고카드 확정
  confirmBingoCard: () => {
    const state = get();
    if (!state.bingoCard || state.isCardConfirmed) return;
    
    set({
      isCardConfirmed: true,
      bingoCard: {
        ...state.bingoCard,
        isConfirmed: true,
      }
    });
  },

  // 숫자 마킹
  markNumber: (number) => {
    const state = get();
    if (!state.bingoCard) return;
    
    const newMarkedNumbers = [...state.markedNumbers, number];
    const { lines } = checkBingoLines(state.bingoCard.numbers, newMarkedNumbers);
    
    set({
      markedNumbers: newMarkedNumbers,
      lines,
    });
  },

  // 채팅 메시지 추가
  addChatMessage: (message) => set((state) => ({
    chatMessages: [...state.chatMessages.slice(-99), message]
  })),

  // 승자 설정
  setWinners: (winners) => set({
    winners,
    isWinner: winners?.some(w => w.oduserId === useUserStore.getState().user?.id) || false,
    prize: winners?.find(w => w.oduserId === useUserStore.getState().user?.id)?.prize || 0,
  }),

  // 전체 리셋
  resetGame: () => set({
    currentRoom: null,
    players: [],
    bingoCard: null,
    markedNumbers: [],
    lines: 0,
    isCardConfirmed: false,
    chatMessages: [],
    winners: null,
    isWinner: false,
    prize: 0,
  }),

  // 라운드 리셋 (새 라운드 시작)
  resetRound: () => set({
    drawnNumbers: [],
    currentNumber: null,
    markedNumbers: [],
    lines: 0,
    isCardConfirmed: false,
    winners: null,
    isWinner: false,
    prize: 0,
  }),
}));
