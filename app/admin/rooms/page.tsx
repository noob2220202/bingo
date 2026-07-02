"use client";
import { toast } from "@/store/toastStore";

import { useEffect, useState, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { Lock, Unlock, Users, DollarSign, RefreshCw, Loader2, UserX, Settings, Eye } from "lucide-react";
import { io, Socket } from "socket.io-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatMoney, cn } from "@/lib/utils";

interface Player {
  oduserId: string;
  odusernickname: string;
  hasBet: boolean;
}

interface Room {
  id: string;
  type: string;
  name: string;
  betAmount: number;
  maxPlayers: number;
  currentPlayers: number;
  status: 'OPEN' | 'LOCKED';
  players?: Player[];
}

export default function AdminRoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'ROOM_10000' | 'ROOM_20000' | 'ROOM_50000' | 'ROOM_100000'>('all');
  const [roomCounts, setRoomCounts] = useState<Record<string, number>>({});
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [roomPlayers, setRoomPlayers] = useState<Player[]>([]);
  const [newMaxPlayers, setNewMaxPlayers] = useState('');
  const socketRef = useRef<Socket | null>(null);

  const loadRooms = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/rooms');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setRooms(data.rooms);
        }
      }
    } catch (error) {
      console.error('Failed to load rooms:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRooms();

    // 소켓 연결하여 실시간 인원 받기
    const socket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[Admin Rooms] Socket connected');
      socket.emit('admin:subscribe');
    });

    socket.on('rooms:counts', (counts: Record<string, number>) => {
      setRoomCounts(counts);
    });

    socket.on('admin:roomPlayers', (data: { roomId: string; players: Player[] }) => {
      if (selectedRoom?.id === data.roomId) {
        setRoomPlayers(data.players);
      }
    });

    socket.on('admin:playerKicked', (data: { success: boolean; message: string }) => {
      if (data.success) {
        toast.warning('플레이어를 추방했습니다.');
        if (selectedRoom) {
          socket.emit('admin:getRoomPlayers', { roomId: selectedRoom.id });
        }
      } else {
        toast.error(data.message || '추방에 실패했습니다.');
      }
    });

    // 방 잠금/해제 응답
    socket.on('admin:roomLocked', (data: { success: boolean; roomId?: string; error?: string }) => {
      setUpdating(null);
      if (data.success && data.roomId) {
        setRooms(prev => prev.map(r => 
          r.id === data.roomId ? { ...r, status: 'LOCKED' } : r
        ));
      } else {
        toast.error(data.error || '방 잠금에 실패했습니다.');
      }
    });

    socket.on('admin:roomUnlocked', (data: { success: boolean; roomId?: string; error?: string }) => {
      setUpdating(null);
      if (data.success && data.roomId) {
        setRooms(prev => prev.map(r => 
          r.id === data.roomId ? { ...r, status: 'OPEN' } : r
        ));
      } else {
        toast.error(data.error || '방 잠금 해제에 실패했습니다.');
      }
    });

    // 다른 관리자가 변경했을 때도 반영
    socket.on('room:statusChanged', (data: { roomId: string; status: 'OPEN' | 'LOCKED' }) => {
      setRooms(prev => prev.map(r => 
        r.id === data.roomId ? { ...r, status: data.status } : r
      ));
    });

    return () => {
      socket.disconnect();
    };
  }, [loadRooms, selectedRoom]);

  const toggleStatus = async (roomId: string, currentStatus: string) => {
    if (!socketRef.current) {
      toast.warning('소켓 연결이 필요합니다.');
      return;
    }
    
    setUpdating(roomId);
    
    if (currentStatus === 'OPEN') {
      // 잠금
      socketRef.current.emit('admin:lockRoom', { roomId });
    } else {
      // 잠금 해제
      socketRef.current.emit('admin:unlockRoom', { roomId });
    }
  };

  const openRoomDetail = (room: Room) => {
    setSelectedRoom(room);
    setNewMaxPlayers(room.maxPlayers.toString());
    setRoomPlayers([]);
    setShowDetail(true);
    
    // 방 플레이어 목록 요청
    if (socketRef.current) {
      socketRef.current.emit('admin:getRoomPlayers', { roomId: room.id });
    }
  };

  const kickPlayer = (oduserId: string) => {
    if (!selectedRoom || !socketRef.current) return;
    if (!confirm('이 플레이어를 추방하시겠습니까?')) return;
    
    socketRef.current.emit('admin:kickPlayer', {
      roomId: selectedRoom.id,
      oduserId,
    });
  };

  const updateMaxPlayers = async () => {
    if (!selectedRoom) return;
    const maxP = parseInt(newMaxPlayers);
    if (isNaN(maxP) || maxP < 1 || maxP > 100) {
      toast.warning('최대 인원은 1~100 사이여야 합니다.');
      return;
    }

    setUpdating(selectedRoom.id);
    try {
      const response = await fetch('/api/admin/rooms', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: selectedRoom.id, action: 'maxPlayers', value: maxP }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success('최대 인원이 변경되었습니다.');
        setRooms(rooms.map(r => 
          r.id === selectedRoom.id ? { ...r, maxPlayers: maxP } : r
        ));
        setSelectedRoom({ ...selectedRoom, maxPlayers: maxP });
      } else {
        toast.error(data.error || '변경에 실패했습니다.');
      }
    } catch (error) {
      toast.error('변경에 실패했습니다.');
    } finally {
      setUpdating(null);
    }
  };

  const filtered = filter === 'all' ? rooms : rooms.filter(r => r.type === filter);
  
  const getColor = (type: string) => {
    switch (type) {
      case 'ROOM_10000': return 'green';
      case 'ROOM_20000': return 'cyan';
      case 'ROOM_50000': return 'magenta';
      case 'ROOM_100000': return 'gold';
      default: return 'gray';
    }
  };

  if (loading) {
    return (
      <div className="p-6 lg:p-8 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-neon-cyan" />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white mb-2">방 관리</h1>
          <p className="text-white/60">게임방을 관리합니다.</p>
        </div>
        <Button variant="outline" size="sm" onClick={loadRooms}>
          <RefreshCw className="w-4 h-4 mr-2" />새로고침
        </Button>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {[
          { key: 'all', label: '전체' },
          { key: 'ROOM_10000', label: '1만원' },
          { key: 'ROOM_20000', label: '2만원' },
          { key: 'ROOM_50000', label: '5만원' },
          { key: 'ROOM_100000', label: '10만원' },
        ].map(f => (
          <Button
            key={f.key}
            variant={filter === f.key ? 'neonCyan' : 'outline'}
            size="sm"
            onClick={() => setFilter(f.key as any)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((room, i) => {
          const color = getColor(room.type);
          const currentPlayers = roomCounts[room.id] || 0;
          
          return (
            <motion.div
              key={room.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.02 }}
            >
              <Card className={cn(
                "relative bg-black/40 border-white/10",
                room.status === 'LOCKED' && "opacity-60"
              )}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-4">
                    <h3 className={cn(
                      "text-xl font-display font-bold",
                      color === 'green' && 'text-green-400',
                      color === 'cyan' && 'text-cyan-400',
                      color === 'magenta' && 'text-pink-400',
                      color === 'gold' && 'text-yellow-400'
                    )}>
                      {room.name}
                    </h3>
                    <Badge className={room.status === 'OPEN' ? 'bg-green-500' : 'bg-red-500'}>
                      {room.status === 'OPEN' ? '열림' : '잠금'}
                    </Badge>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-white/60 flex items-center gap-1">
                        <DollarSign className="w-4 h-4" />배팅
                      </span>
                      <span className="text-white">{formatMoney(room.betAmount)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-white/60 flex items-center gap-1">
                        <Users className="w-4 h-4" />인원
                      </span>
                      <span className={cn(
                        "font-bold",
                        currentPlayers > 0 ? 'text-green-400' : 'text-white/40'
                      )}>
                        {currentPlayers}/{room.maxPlayers}명
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => openRoomDetail(room)}
                    >
                      <Eye className="w-4 h-4 mr-1" />상세
                    </Button>
                    <Button
                      variant={room.status === 'OPEN' ? 'destructive' : 'default'}
                      size="sm"
                      className={cn("flex-1", room.status !== 'OPEN' && 'bg-green-600 hover:bg-green-700')}
                      onClick={() => toggleStatus(room.id, room.status)}
                      disabled={updating === room.id}
                    >
                      {updating === room.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : room.status === 'OPEN' ? (
                        <><Lock className="w-4 h-4 mr-1" />잠금</>
                      ) : (
                        <><Unlock className="w-4 h-4 mr-1" />열기</>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* 방 상세 다이얼로그 */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="bg-gray-900 border-white/10 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white">{selectedRoom?.name} 상세 관리</DialogTitle>
          </DialogHeader>
          
          {selectedRoom && (
            <div className="space-y-6">
              {/* 방 정보 */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 rounded-lg bg-white/5">
                  <p className="text-xs text-white/40">배팅금</p>
                  <p className="text-neon-gold font-bold">{formatMoney(selectedRoom.betAmount)}</p>
                </div>
                <div className="p-3 rounded-lg bg-white/5">
                  <p className="text-xs text-white/40">상태</p>
                  <Badge className={selectedRoom.status === 'OPEN' ? 'bg-green-500' : 'bg-red-500'}>
                    {selectedRoom.status === 'OPEN' ? '열림' : '잠금'}
                  </Badge>
                </div>
              </div>

              {/* 최대 인원 설정 */}
              <div className="p-4 rounded-lg bg-white/5">
                <p className="text-sm text-white/60 mb-2 flex items-center gap-1">
                  <Settings className="w-4 h-4" /> 최대 인원 설정
                </p>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={newMaxPlayers}
                    onChange={e => setNewMaxPlayers(e.target.value.replace(/[^0-9]/g, ''))}
                    className="bg-white/5 border-white/10 w-24"
                  />
                  <span className="flex items-center text-white/60">명</span>
                  <Button 
                    size="sm" 
                    onClick={updateMaxPlayers}
                    disabled={updating === selectedRoom.id}
                  >
                    변경
                  </Button>
                </div>
              </div>

              {/* 접속 중인 플레이어 */}
              <div className="p-4 rounded-lg bg-white/5">
                <p className="text-sm text-white/60 mb-3 flex items-center gap-1">
                  <Users className="w-4 h-4" /> 접속 중인 플레이어 ({roomCounts[selectedRoom.id] || 0}명)
                </p>
                
                {roomPlayers.length === 0 ? (
                  <p className="text-white/40 text-center py-4">접속 중인 플레이어가 없습니다.</p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {roomPlayers.map(player => (
                      <div key={player.oduserId} className="flex items-center justify-between p-2 bg-white/5 rounded">
                        <div>
                          <span className="text-white">{player.odusernickname}</span>
                          {player.hasBet && (
                            <Badge className="ml-2 bg-cyan-500/20 text-cyan-400 text-xs">배팅함</Badge>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-400 hover:bg-red-500/20"
                          onClick={() => kickPlayer(player.oduserId)}
                        >
                          <UserX className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 닫기 */}
              <Button variant="outline" className="w-full" onClick={() => setShowDetail(false)}>
                닫기
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
