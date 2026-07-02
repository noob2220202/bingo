"use client";

import { useEffect, useState } from "react";
import { 
  Search, RefreshCw, Calendar, User, DollarSign, 
  Trophy, Grid3X3, ChevronLeft, ChevronRight, Eye, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatMoney } from "@/lib/utils";

interface BetRecord {
  id: number;
  roundNumber: number;
  roomId: string;
  userId: string;
  nickname: string;
  phone: string;
  betAmount: number;
  bingoCard: number[][];
  isWinner: boolean;
  prizeAmount: number;
  linesCompleted: number;
  completedAtNumber: number;
  currentBalance: number;
  createdAt: string;
}

interface Stats {
  totalBets: number;
  totalBetAmount: number;
  totalWinners: number;
  totalPrizeAmount: number;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function AdminBetsPage() {
  const [bets, setBets] = useState<BetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats>({ totalBets: 0, totalBetAmount: 0, totalWinners: 0, totalPrizeAmount: 0 });
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 50, total: 0, totalPages: 0 });
  
  // 필터
  const [roundFilter, setRoundFilter] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  
  // 상세 보기
  const [selectedBet, setSelectedBet] = useState<BetRecord | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  useEffect(() => {
    loadBets();
  }, [pagination.page]);

  const loadBets = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', pagination.page.toString());
      params.set('limit', pagination.limit.toString());
      
      if (roundFilter) params.set('round', roundFilter);
      if (roomFilter) params.set('roomId', roomFilter);
      if (userFilter) params.set('userId', userFilter);
      if (dateFilter) params.set('date', dateFilter);

      const response = await fetch(`/api/admin/bets?${params}`);
      const data = await response.json();
      
      if (data.success) {
        setBets(data.bets);
        setStats(data.stats);
        setPagination(data.pagination);
      }
    } catch (error) {
      console.error('Failed to load bets:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    setPagination(prev => ({ ...prev, page: 1 }));
    loadBets();
  };

  const handleReset = () => {
    setRoundFilter('');
    setRoomFilter('');
    setUserFilter('');
    setDateFilter('');
    setPagination(prev => ({ ...prev, page: 1 }));
    setTimeout(loadBets, 0);
  };

  const openDetail = (bet: BetRecord) => {
    setSelectedBet(bet);
    setShowDetailModal(true);
  };

  const getRoomName = (roomId: string) => {
    if (roomId.includes('10000')) return '1만원 방';
    if (roomId.includes('20000')) return '2만원 방';
    if (roomId.includes('50000')) return '5만원 방';
    if (roomId.includes('100000')) return '10만원 방';
    return roomId;
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">배팅 내역</h1>
          <p className="text-white/60">게임별 배팅 및 승패 내역을 조회합니다.</p>
        </div>
        <Button onClick={loadBets} variant="outline" className="border-white/20 text-white">
          <RefreshCw className="w-4 h-4 mr-2" />
          새로고침
        </Button>
      </div>

      {/* 통계 카드 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <Grid3X3 className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">총 배팅 수</p>
              <p className="text-2xl font-bold text-white">{stats.totalBets.toLocaleString()}건</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-green-500/20 flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">총 배팅금</p>
              <p className="text-2xl font-bold text-green-400">{formatMoney(stats.totalBetAmount)}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-amber-500/20 flex items-center justify-center">
              <Trophy className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">당첨자 수</p>
              <p className="text-2xl font-bold text-amber-400">{stats.totalWinners.toLocaleString()}명</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-purple-500/20 flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">총 당첨금</p>
              <p className="text-2xl font-bold text-purple-400">{formatMoney(stats.totalPrizeAmount)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 검색 필터 */}
      <Card className="bg-black/40 border-white/10">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="block text-sm text-white/60 mb-1">라운드 번호</label>
              <Input
                value={roundFilter}
                onChange={(e) => setRoundFilter(e.target.value)}
                placeholder="예: 123"
                className="bg-white/5 border-white/10"
              />
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-1">방 ID</label>
              <select
                value={roomFilter}
                onChange={(e) => setRoomFilter(e.target.value)}
                className="w-full h-10 px-3 bg-white/5 border border-white/10 rounded-md text-white"
              >
                <option value="">전체</option>
                <option value="room_10000_1">1만원 방 #1</option>
                <option value="room_10000_2">1만원 방 #2</option>
                <option value="room_10000_3">1만원 방 #3</option>
                <option value="room_20000_1">2만원 방 #1</option>
                <option value="room_20000_2">2만원 방 #2</option>
                <option value="room_50000_1">5만원 방 #1</option>
                <option value="room_100000_1">10만원 방 #1</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-1">유저 ID</label>
              <Input
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                placeholder="유저 아이디"
                className="bg-white/5 border-white/10"
              />
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-1">날짜</label>
              <Input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="bg-white/5 border-white/10"
              />
            </div>
            <div className="flex items-end gap-2">
              <Button onClick={handleSearch} className="bg-blue-600 hover:bg-blue-700 flex-1">
                <Search className="w-4 h-4 mr-2" />
                검색
              </Button>
              <Button onClick={handleReset} variant="outline" className="border-white/20 text-white">
                초기화
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 배팅 목록 */}
      <Card className="bg-black/40 border-white/10">
        <CardHeader>
          <CardTitle className="text-white">배팅 목록</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-white/40">로딩 중...</div>
          ) : bets.length === 0 ? (
            <div className="p-8 text-center text-white/40">배팅 내역이 없습니다.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left p-4 text-white/60 font-medium">라운드</th>
                    <th className="text-left p-4 text-white/60 font-medium">방</th>
                    <th className="text-left p-4 text-white/60 font-medium">유저</th>
                    <th className="text-right p-4 text-white/60 font-medium">배팅금</th>
                    <th className="text-center p-4 text-white/60 font-medium">결과</th>
                    <th className="text-right p-4 text-white/60 font-medium">당첨금</th>
                    <th className="text-left p-4 text-white/60 font-medium">시간</th>
                    <th className="text-right p-4 text-white/60 font-medium">상세</th>
                  </tr>
                </thead>
                <tbody>
                  {bets.map((bet) => (
                    <tr key={bet.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="p-4 text-white font-mono">#{bet.roundNumber}</td>
                      <td className="p-4">
                        <Badge className="bg-cyan-500/20 text-cyan-400">
                          {getRoomName(bet.roomId)}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <div>
                          <p className="text-white font-medium">{bet.nickname}</p>
                          <p className="text-white/40 text-xs">{bet.userId}</p>
                        </div>
                      </td>
                      <td className="p-4 text-right text-white font-medium">
                        {formatMoney(bet.betAmount)}
                      </td>
                      <td className="p-4 text-center">
                        {bet.isWinner ? (
                          <Badge className="bg-amber-500/20 text-amber-400">
                            <Trophy className="w-3 h-3 mr-1" />
                            당첨 ({bet.linesCompleted}줄)
                          </Badge>
                        ) : (
                          <Badge className="bg-gray-500/20 text-gray-400">미당첨</Badge>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        {bet.isWinner ? (
                          <span className="text-amber-400 font-bold">{formatMoney(bet.prizeAmount)}</span>
                        ) : (
                          <span className="text-white/40">-</span>
                        )}
                      </td>
                      <td className="p-4 text-white/60 text-sm">
                        {new Date(bet.createdAt).toLocaleString('ko-KR')}
                      </td>
                      <td className="p-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDetail(bet)}
                          className="text-cyan-400 hover:text-cyan-300"
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 페이지네이션 */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 p-4 border-t border-white/10">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                disabled={pagination.page <= 1}
                className="border-white/20 text-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-white/60">
                {pagination.page} / {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                disabled={pagination.page >= pagination.totalPages}
                className="border-white/20 text-white"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 상세 모달 */}
      <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>배팅 상세 정보</DialogTitle>
          </DialogHeader>
          {selectedBet && (
            <div className="space-y-4">
              {/* 기본 정보 */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/5 p-3 rounded-lg">
                  <p className="text-white/60 text-sm">라운드</p>
                  <p className="text-xl font-bold text-white">#{selectedBet.roundNumber}</p>
                </div>
                <div className="bg-white/5 p-3 rounded-lg">
                  <p className="text-white/60 text-sm">방</p>
                  <p className="text-xl font-bold text-cyan-400">{getRoomName(selectedBet.roomId)}</p>
                </div>
              </div>

              {/* 유저 정보 */}
              <div className="bg-white/5 p-4 rounded-lg">
                <p className="text-white/60 text-sm mb-2">유저 정보</p>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-white font-medium">{selectedBet.nickname}</p>
                    <p className="text-white/40 text-sm">{selectedBet.userId}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-white/60 text-sm">현재 잔액</p>
                    <p className="text-white font-medium">{formatMoney(selectedBet.currentBalance)}</p>
                  </div>
                </div>
              </div>

              {/* 배팅/당첨 정보 */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/5 p-3 rounded-lg">
                  <p className="text-white/60 text-sm">배팅금</p>
                  <p className="text-xl font-bold text-white">{formatMoney(selectedBet.betAmount)}</p>
                </div>
                <div className={`p-3 rounded-lg ${selectedBet.isWinner ? 'bg-amber-500/10 border border-amber-500/30' : 'bg-white/5'}`}>
                  <p className="text-white/60 text-sm">결과</p>
                  {selectedBet.isWinner ? (
                    <p className="text-xl font-bold text-amber-400">
                      당첨 +{formatMoney(selectedBet.prizeAmount)}
                    </p>
                  ) : (
                    <p className="text-xl font-bold text-gray-400">미당첨</p>
                  )}
                </div>
              </div>

              {selectedBet.isWinner && (
                <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-lg">
                  <p className="text-amber-200 text-sm">
                    {selectedBet.linesCompleted}줄 완성 (#{selectedBet.completedAtNumber}번째 숫자에서)
                  </p>
                </div>
              )}

              {/* 빙고 카드 */}
              <div className="bg-white/5 p-4 rounded-lg">
                <p className="text-white/60 text-sm mb-3">확정된 빙고판</p>
                {selectedBet.bingoCard && selectedBet.bingoCard.length > 0 ? (
                  <div className="grid grid-cols-5 gap-1">
                    {selectedBet.bingoCard.flat().map((num, idx) => (
                      <div
                        key={idx}
                        className={`
                          aspect-square flex items-center justify-center rounded text-sm font-bold
                          ${idx === 12 ? 'bg-amber-500 text-black' : 'bg-white/10 text-white'}
                        `}
                      >
                        {idx === 12 ? '★' : num}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-white/40">빙고판 데이터 없음</p>
                )}
              </div>

              {/* 시간 */}
              <div className="bg-white/5 p-3 rounded-lg">
                <p className="text-white/60 text-sm">배팅 시간</p>
                <p className="text-white">{new Date(selectedBet.createdAt).toLocaleString('ko-KR')}</p>
              </div>

              <Button
                variant="outline"
                className="w-full border-white/20 text-white"
                onClick={() => setShowDetailModal(false)}
              >
                닫기
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
