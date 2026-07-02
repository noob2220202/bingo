"use client";

import { useEffect, useRef, useCallback, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useUserStore } from '@/store/userStore';
import { useGameStore } from '@/store/gameStore';
import type { GamePhase, ChatMessage, RoomPlayer, BingoCard, Winner } from '@/types/types';

let socketInstance: Socket | null = null;

export function useSocket() {
  const { user } = useUserStore();
  const { 
    setPhase, 
    addDrawnNumber, 
    setPlayers, 
    setBingoCard, 
    addChatMessage, 
    setWinners,
    setGameState,
  } = useGameStore();
  
  const [isConnected, setIsConnected] = useState(false);
  const [currentRoom, setCurrentRoom] = useState<string | null>(null);

  // 소켓 연결
  useEffect(() => {
    if (!socketInstance) {
      const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || '';
      
      socketInstance = io(socketUrl, {
        transports: ['websocket', 'polling'],
        autoConnect: true,
      });

      socketInstance.on('connect', () => {
        console.log('[Socket] Connected');
        setIsConnected(true);
      });

      socketInstance.on('disconnect', () => {
        console.log('[Socket] Disconnected');
        setIsConnected(false);
      });

      socketInstance.on('connect_error', (error) => {
        console.error('[Socket] Connection error:', error);
      });

      // 게임 상태
      socketInstance.on('game:state', (state) => {
        setGameState(state);
      });

      // 숫자 추첨
      socketInstance.on('game:number', (data: any) => {
        const num = typeof data === 'number' ? data : data.number;
        addDrawnNumber(num);
      });

      // 페이즈 변경
      socketInstance.on('game:phase', (phase: GamePhase) => {
        setPhase(phase, Date.now());
      });

      // 승자 발표
      socketInstance.on('game:winners', ({ roomId, winners }) => {
        setWinners(winners);
      });

      // 잭팟 알림
      socketInstance.on('game:jackpot', (data) => {
        console.log('[Socket] Jackpot!', data);
      });

      // 방 입장 결과
      socketInstance.on('room:joined', (data) => {
        if (data.error) {
          alert(data.error);
        } else {
          setCurrentRoom(data.roomId);
        }
      });

      // 방 정보
      socketInstance.on('room:info', (data) => {
        setPlayers(data.players);
      });

      // 플레이어 입장
      socketInstance.on('room:playerJoined', (player: RoomPlayer) => {
        console.log('[Socket] Player joined:', player.nickname);
      });

      // 플레이어 퇴장
      socketInstance.on('room:playerLeft', (data) => {
        console.log('[Socket] Player left:', data.nickname);
      });

      // 플레이어 준비
      socketInstance.on('room:playerReady', (data) => {
        console.log('[Socket] Player ready:', data.nickname);
      });

      // 카드 갱신 결과
      socketInstance.on('card:refreshed', (card: BingoCard) => {
        setBingoCard(card);
      });

      // 카드 확정 결과
      socketInstance.on('card:confirmed', (card: BingoCard) => {
        setBingoCard(card);
      });

      // 채팅 메시지
      socketInstance.on('chat:message', (message: ChatMessage) => {
        addChatMessage(message);
      });
    }

    // 인증
    if (user && socketInstance) {
      socketInstance.emit('auth', {
        oduserId: user.id,
        nickname: user.nickname,
      });
    }

    return () => {
      // 컴포넌트 언마운트 시 연결 유지 (싱글톤)
    };
  }, [user, setGameState, addDrawnNumber, setPhase, setWinners, setPlayers, setBingoCard, addChatMessage]);

  // 방 입장
  const joinRoom = useCallback((roomId: string) => {
    if (socketInstance && user) {
      socketInstance.emit('room:join', {
        roomId,
        oduserId: user.id,
        nickname: user.nickname,
      });
    }
  }, [user]);

  // 방 나가기
  const leaveRoom = useCallback(() => {
    if (socketInstance) {
      socketInstance.emit('room:leave');
      setCurrentRoom(null);
    }
  }, []);

  // 카드 갱신
  const refreshCard = useCallback(() => {
    if (socketInstance) {
      socketInstance.emit('card:refresh');
    }
  }, []);

  // 카드 확정
  const confirmCard = useCallback((card: BingoCard) => {
    if (socketInstance) {
      socketInstance.emit('card:confirm', card);
    }
  }, []);

  // 채팅 전송
  const sendChat = useCallback((message: string, language: string = 'ko') => {
    if (socketInstance) {
      socketInstance.emit('chat:send', { message, language });
    }
  }, []);

  return {
    isConnected,
    currentRoom,
    joinRoom,
    leaveRoom,
    refreshCard,
    confirmCard,
    sendChat,
  };
}

export function getSocket(): Socket | null {
  return socketInstance;
}
