"use client";
import { toast } from "@/store/toastStore";

import { useEffect, useState, useCallback, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { motion } from "framer-motion";
import { Users, Wallet, Gamepad2, TrendingUp, DollarSign, Clock, CheckCircle, XCircle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoney, formatNumber, formatDate } from "@/lib/utils";

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  todayNewUsers: number;
  totalRounds: number;
  todayRounds: number;
  totalBets: number;
  todayBets: number;
  totalCommission: number;
  todayCommission: number;
  pendingDeposits: number;
  pendingWithdraws: number;
}

interface RecentActivity {
  type: 'deposit' | 'win' | 'withdraw' | 'register';
  user: string;
  amount?: number;
  room?: string;
  time: string;
  createdAt: string;
}

interface PendingRequest {
  id: number;
  type: 'DEPOSIT' | 'WITHDRAW';
  user: string;
  nickname: string;
  amount: number;
  time: string;
  createdAt: string;
}

export default function AdminDashboard() {
  const socketRef = useRef<Socket | null>(null);
  const [onlineCount, setOnlineCount] = useState(0);
  const [stats, setStats] = useState<AdminStats>({
    totalUsers: 0,
    activeUsers: 0,
    todayNewUsers: 0,
    totalRounds: 0,
    todayRounds: 0,
    totalBets: 0,
    todayBets: 0,
    totalCommission: 0,
    todayCommission: 0,
    pendingDeposits: 0,
    pendingWithdraws: 0,
  });
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // 통계 로드
  const loadStats = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/stats');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setStats(data.stats);
        }
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  }, []);

  // 대기 중 요청 로드
  const loadPendingRequests = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/charges?status=PENDING&limit=5');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setPendingRequests(data.charges.map((c: any) => ({
            id: c.id,
            type: c.type,
            user: c.user_id,
            nickname: c.nickname || c.user_id,
            amount: c.amount,
            time: formatDate(c.created_at),
            createdAt: c.created_at,
          })));
        }
      }
    } catch (error) {
      console.error('Failed to load pending requests:', error);
    }
  }, []);

  // 최근 활동 로드
  const loadRecentActivities = useCallback(async () => {
    try {
      // 충전 요청 가져오기
      const chargesRes = await fetch('/api/admin/charges?limit=10');
      const chargesData = chargesRes.ok ? await chargesRes.json() : { charges: [] };
      
      // 최근 가입자 가져오기
      const usersRes = await fetch('/api/admin/users?limit=5&sort=created_at&order=desc');
      const usersData = usersRes.ok ? await usersRes.json() : { users: [] };

      const activities: RecentActivity[] = [];

      // 충전/출금 활동 추가
      if (chargesData.charges) {
        chargesData.charges.forEach((c: any) => {
          activities.push({
            type: c.type === 'DEPOSIT' ? 'deposit' : 'withdraw',
            user: c.nickname || c.user_id,
            amount: c.amount,
            time: formatDate(c.created_at),
            createdAt: c.created_at,
          });
        });
      }

      // 신규 가입 활동 추가
      if (usersData.users) {
        usersData.users.forEach((u: any) => {
          activities.push({
            type: 'register',
            user: u.nickname,
            time: formatDate(u.created_at),
            createdAt: u.created_at,
          });
        });
      }

      // 시간순 정렬
      activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setRecentActivities(activities.slice(0, 10));
    } catch (error) {
      console.error('Failed to load recent activities:', error);
    }
  }, []);

  // 소켓 연결 - 실시간 접속자 수
  useEffect(() => {
    const socket = io({
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('stats:update', (data) => {
      if (data.onlineUsers !== undefined) {
        setOnlineCount(data.onlineUsers);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // 초기 로드
  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      await Promise.all([loadStats(), loadPendingRequests(), loadRecentActivities()]);
      setLoading(false);
    };
    loadAll();
  }, [loadStats, loadPendingRequests, loadRecentActivities]);

  // 새로고침
  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadStats(), loadPendingRequests(), loadRecentActivities()]);
    setRefreshing(false);
  };

  // 요청 처리
  const handleProcessRequest = async (id: number, action: 'approve' | 'reject') => {
    try {
      const response = await fetch('/api/admin/charges', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      
      if (response.ok) {
        await Promise.all([loadStats(), loadPendingRequests(), loadRecentActivities()]);
      } else {
        const data = await response.json();
        toast.error(data.error || '처리에 실패했습니다.');
      }
    } catch (error) {
      console.error('Failed to process request:', error);
      toast.error('처리 중 오류가 발생했습니다.');
    }
  };

  if (loading) {
    return (
      <div className="p-6 lg:p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-neon-cyan border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-white/60">로딩 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white mb-2">대시보드</h1>
          <p className="text-white/60">BINGO BLITZ 관리자 페이지에 오신 것을 환영합니다.</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleRefresh} disabled={refreshing}>
          <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
          새로고침
        </Button>
      </div>

      {/* 통계 카드 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: '총 회원', value: formatNumber(stats.totalUsers), sub: `오늘 +${stats.todayNewUsers}`, icon: Users, color: 'cyan' },
          { label: '접속 중', value: formatNumber(onlineCount), sub: '현재 활성', icon: Users, color: 'green' },
          { label: '오늘 수익', value: formatMoney(stats.todayCommission), sub: `총 ${formatMoney(stats.totalCommission)}`, icon: DollarSign, color: 'gold' },
          { label: '대기 요청', value: stats.pendingDeposits + stats.pendingWithdraws, sub: `충전 ${stats.pendingDeposits} / 출금 ${stats.pendingWithdraws}`, icon: Clock, color: 'magenta' },
        ].map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <Card>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-white/60 mb-1">{stat.label}</p>
                    <p className={`text-2xl font-display font-bold text-neon-${stat.color}`}>{stat.value}</p>
                    <p className="text-xs text-white/40 mt-1">{stat.sub}</p>
                  </div>
                  <div className={`w-12 h-12 rounded-xl bg-neon-${stat.color}/20 flex items-center justify-center`}>
                    <stat.icon className={`w-6 h-6 text-neon-${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* 최근 활동 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />최근 활동
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentActivities.length === 0 ? (
              <p className="text-center text-white/40 py-8">최근 활동이 없습니다.</p>
            ) : (
              <div className="space-y-3">
                {recentActivities.map((activity, i) => (
                  <motion.div 
                    key={`${activity.type}-${i}`} 
                    initial={{ opacity: 0, x: -10 }} 
                    animate={{ opacity: 1, x: 0 }} 
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center justify-between p-3 rounded-lg bg-white/5"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        activity.type === 'win' ? 'bg-neon-gold/20' :
                        activity.type === 'deposit' ? 'bg-neon-green/20' :
                        activity.type === 'withdraw' ? 'bg-neon-red/20' : 'bg-neon-cyan/20'
                      }`}>
                        {activity.type === 'win' ? '🏆' : 
                         activity.type === 'deposit' ? '💰' : 
                         activity.type === 'withdraw' ? '💸' : '👤'}
                      </div>
                      <div>
                        <p className="font-medium text-white">{activity.user}</p>
                        <p className="text-xs text-white/40">
                          {activity.type === 'win' && `${activity.room}에서 ${formatMoney(activity.amount || 0)} 당첨`}
                          {activity.type === 'deposit' && `${formatMoney(activity.amount || 0)} 충전 요청`}
                          {activity.type === 'withdraw' && `${formatMoney(activity.amount || 0)} 출금 요청`}
                          {activity.type === 'register' && '신규 가입'}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-white/40">{activity.time}</span>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 대기 중 요청 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />대기 중 요청
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pendingRequests.length === 0 ? (
              <p className="text-center text-white/40 py-8">대기 중인 요청이 없습니다.</p>
            ) : (
              <div className="space-y-3">
                {pendingRequests.map((req, i) => (
                  <motion.div 
                    key={req.id} 
                    initial={{ opacity: 0, x: -10 }} 
                    animate={{ opacity: 1, x: 0 }} 
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center justify-between p-3 rounded-lg bg-white/5"
                  >
                    <div className="flex items-center gap-3">
                      <Badge variant={req.type === 'DEPOSIT' ? 'success' : 'warning'}>
                        {req.type === 'DEPOSIT' ? '충전' : '출금'}
                      </Badge>
                      <div>
                        <p className="font-medium text-white">{req.nickname}</p>
                        <p className="text-xs text-white/40">{req.time}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-white">{formatMoney(req.amount)}</span>
                      <button 
                        className="p-1 rounded hover:bg-neon-green/20 text-neon-green transition-colors"
                        onClick={() => handleProcessRequest(req.id, 'approve')}
                      >
                        <CheckCircle className="w-5 h-5" />
                      </button>
                      <button 
                        className="p-1 rounded hover:bg-neon-red/20 text-neon-red transition-colors"
                        onClick={() => handleProcessRequest(req.id, 'reject')}
                      >
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 게임 통계 */}
      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: '오늘 게임', value: formatNumber(stats.todayRounds), icon: Gamepad2 },
          { label: '총 게임', value: formatNumber(stats.totalRounds), icon: Gamepad2 },
          { label: '오늘 배팅', value: formatMoney(stats.todayBets), icon: Wallet },
          { label: '총 배팅', value: formatMoney(stats.totalBets), icon: Wallet },
        ].map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 + i * 0.1 }}>
            <Card>
              <CardContent className="p-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center">
                  <stat.icon className="w-5 h-5 text-white/60" />
                </div>
                <div>
                  <p className="text-lg font-display font-bold text-white">{stat.value}</p>
                  <p className="text-xs text-white/40">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
