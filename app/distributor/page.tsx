"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { 
  Users, Coins, Copy, Check, TrendingUp, 
  ArrowLeft, RefreshCw, Wallet, ArrowUpRight, ArrowDownRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useUserStore } from "@/store/userStore";
import { toast } from "@/store/toastStore";
import { formatMoney } from "@/lib/utils";

interface ReferralUser {
  id: string;
  nickname: string;
  total_bet: number;
  balance: number;
  total_charge: number;
  total_withdraw: number;
  profit: number;
  created_at: string;
  last_login_at: string;
}

interface DistributorStats {
  referral_count: number;
  total_referral_bets: number;
  total_charge: number;
  total_withdraw: number;
  commission_rate: number;
  current_commission: number;
  carryover_amount: number;
  settlement_amount: number;
  referrals: ReferralUser[];
}

export default function DistributorPage() {
  const router = useRouter();
  const { user, isLoggedIn, fetchUser } = useUserStore();
  const [stats, setStats] = useState<DistributorStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  useEffect(() => {
    if (!isLoggedIn) {
      router.push('/login');
      return;
    }
    if (user && !user.isDistributor) {
      toast.error('총판 권한이 없습니다.');
      router.push('/');
      return;
    }
    if (user?.isDistributor) {
      loadStats();
    }
  }, [isLoggedIn, user]);

  const loadStats = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/distributor/stats');
      const data = await response.json();
      if (data.success) {
        setStats(data);
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const copyCode = () => {
    if (user?.distributorCode) {
      navigator.clipboard.writeText(user.distributorCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!user || !user.isDistributor) {
    return (
      <div className="min-h-screen cyber-grid-bg flex items-center justify-center">
        <div className="text-white">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen cyber-grid-bg py-8 pt-24">
      <div className="container mx-auto px-4 max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* 헤더 */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-white">총판 대시보드</h1>
              <p className="text-white/60">추천 회원 및 수익 현황</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => router.push('/lobby')}
                className="border-white/20 text-white"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                로비로
              </Button>
              <Button
                variant="outline"
                onClick={loadStats}
                className="border-white/20 text-white"
              >
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* 총판 코드 */}
          <Card className="bg-gradient-to-r from-amber-900/40 to-orange-900/40 border-amber-500/30 mb-6">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-amber-200 text-sm mb-1">내 총판 코드</p>
                  <div className="flex items-center gap-3">
                    <code className="text-3xl font-bold text-amber-400 font-mono">
                      {user.distributorCode}
                    </code>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={copyCode}
                      className="hover:bg-amber-500/20"
                    >
                      {copied ? (
                        <Check className="w-5 h-5 text-green-400" />
                      ) : (
                        <Copy className="w-5 h-5 text-amber-400" />
                      )}
                    </Button>
                  </div>
                  <p className="text-white/40 text-sm mt-2">
                    회원가입 시 이 코드를 입력하면 추천인으로 등록됩니다.
                  </p>
                </div>
                {stats && (
                  <div className="text-right">
                    <p className="text-white/60 text-sm">내 요율</p>
                    <p className="text-2xl font-bold text-purple-400">{stats.commission_rate}%</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 통계 카드 */}
          {loading ? (
            <div className="text-center text-white/60 py-8">로딩 중...</div>
          ) : stats ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <Card className="bg-black/40 border-white/10">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-cyan-500/20 flex items-center justify-center">
                        <Users className="w-6 h-6 text-cyan-400" />
                      </div>
                      <div>
                        <p className="text-white/60 text-sm">추천 회원</p>
                        <p className="text-2xl font-bold text-white">{stats.referral_count}명</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-black/40 border-white/10">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-green-500/20 flex items-center justify-center">
                        <ArrowUpRight className="w-6 h-6 text-green-400" />
                      </div>
                      <div>
                        <p className="text-white/60 text-sm">회원 총 충전</p>
                        <p className="text-2xl font-bold text-green-400">{formatMoney(stats.total_charge)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-black/40 border-white/10">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-red-500/20 flex items-center justify-center">
                        <ArrowDownRight className="w-6 h-6 text-red-400" />
                      </div>
                      <div>
                        <p className="text-white/60 text-sm">회원 총 환전</p>
                        <p className="text-2xl font-bold text-red-400">{formatMoney(stats.total_withdraw)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-black/40 border-white/10">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-amber-500/20 flex items-center justify-center">
                        <TrendingUp className="w-6 h-6 text-amber-400" />
                      </div>
                      <div>
                        <p className="text-white/60 text-sm">예상 수익</p>
                        <p className={`text-2xl font-bold ${stats.settlement_amount >= 0 ? 'text-amber-400' : 'text-red-400'}`}>
                          {formatMoney(stats.settlement_amount)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 수익 상세 */}
              <Card className="bg-black/40 border-white/10 mb-6">
                <CardHeader>
                  <CardTitle className="text-white">수익 상세</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-white/5 p-4 rounded-lg">
                      <p className="text-white/60 text-sm">순수익 (충전-환전)</p>
                      <p className={`text-xl font-bold ${(stats.total_charge - stats.total_withdraw) >= 0 ? 'text-white' : 'text-red-400'}`}>
                        {formatMoney(stats.total_charge - stats.total_withdraw)}
                      </p>
                    </div>
                    <div className="bg-white/5 p-4 rounded-lg">
                      <p className="text-white/60 text-sm">이월 금액</p>
                      <p className={`text-xl font-bold ${stats.carryover_amount >= 0 ? 'text-white/60' : 'text-red-400'}`}>
                        {formatMoney(stats.carryover_amount)}
                      </p>
                    </div>
                    <div className="bg-amber-500/10 p-4 rounded-lg border border-amber-500/30">
                      <p className="text-amber-200 text-sm">정산 예정 금액</p>
                      <p className={`text-xl font-bold ${stats.settlement_amount >= 0 ? 'text-amber-400' : 'text-red-400'}`}>
                        {formatMoney(stats.settlement_amount)}
                      </p>
                    </div>
                  </div>
                  {stats.settlement_amount < 0 && (
                    <p className="text-red-400 text-sm mt-3">
                      * 마이너스 금액은 다음 정산 시 이월됩니다.
                    </p>
                  )}
                  <p className="text-white/40 text-sm mt-3">
                    * 정산은 관리자가 처리합니다. 정산 시 위 금액이 포인트로 지급됩니다.
                  </p>
                </CardContent>
              </Card>

              {/* 추천 회원 목록 */}
              <Card className="bg-black/40 border-white/10">
                <CardHeader>
                  <CardTitle className="text-white flex items-center gap-2">
                    추천 회원 목록
                    <Badge className="bg-cyan-500/20 text-cyan-400">{stats.referral_count}명</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {stats.referrals.length === 0 ? (
                    <div className="p-8 text-center text-white/40">
                      아직 추천 회원이 없습니다.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-white/10">
                            <th className="text-left p-4 text-white/60 font-medium">닉네임</th>
                            <th className="text-right p-4 text-white/60 font-medium">보유금</th>
                            <th className="text-right p-4 text-white/60 font-medium">충전</th>
                            <th className="text-right p-4 text-white/60 font-medium">환전</th>
                            <th className="text-right p-4 text-white/60 font-medium">손익</th>
                            <th className="text-left p-4 text-white/60 font-medium">가입일</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stats.referrals.map((ref) => (
                            <tr key={ref.id} className="border-b border-white/5 hover:bg-white/5">
                              <td className="p-4 text-white">{ref.nickname}</td>
                              <td className="p-4 text-right text-white font-medium">
                                {formatMoney(ref.balance)}
                              </td>
                              <td className="p-4 text-right text-green-400">
                                {formatMoney(ref.total_charge)}
                              </td>
                              <td className="p-4 text-right text-red-400">
                                {formatMoney(ref.total_withdraw)}
                              </td>
                              <td className="p-4 text-right">
                                <span className={ref.profit >= 0 ? 'text-green-400' : 'text-red-400'}>
                                  {formatMoney(ref.profit)}
                                </span>
                              </td>
                              <td className="p-4 text-white/60 text-sm">
                                {new Date(ref.created_at).toLocaleDateString('ko-KR')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <div className="text-center text-white/60 py-8">
              데이터를 불러오는데 실패했습니다.
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
