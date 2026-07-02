"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Wallet, ArrowRight, Building, CreditCard, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useUserStore } from "@/store/userStore";
import { toast } from "@/store/toastStore";
import { formatMoney } from "@/lib/utils";

export default function WithdrawPage() {
  const router = useRouter();
  const { user, isLoggedIn, fetchUser } = useUserStore();
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  useEffect(() => {
    if (!isLoggedIn) {
      router.push('/login');
    }
  }, [isLoggedIn, router]);

  const handleWithdraw = async () => {
    const withdrawAmount = parseInt(amount);
    if (!withdrawAmount || withdrawAmount < 10000) {
      toast.warning('최소 환전 금액은 10,000원입니다.');
      return;
    }

    if (withdrawAmount > (user?.balance || 0)) {
      toast.warning('잔액이 부족합니다.');
      return;
    }

    if (!user?.bankName || !user?.accountNumber) {
      toast.warning('계좌 정보가 등록되지 않았습니다. 관리자에게 문의하세요.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/wallet/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: withdrawAmount }),
      });
      const data = await response.json();
      
      if (data.success) {
        toast.success('환전 신청이 완료되었습니다. 관리자 승인 후 입금됩니다.', { duration: 5000 });
        setAmount('');
        fetchUser(); // 잔액 갱신
      } else {
        toast.error(data.error || '환전 신청에 실패했습니다.');
      }
    } catch (error) {
      toast.error('환전 신청에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const quickAmounts = [10000, 30000, 50000, 100000, 300000];

  if (!user) {
    return (
      <div className="min-h-screen cyber-grid-bg flex items-center justify-center">
        <div className="text-white">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen cyber-grid-bg py-8 pt-24">
      <div className="container mx-auto px-4 max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-3xl font-bold text-white text-center mb-2">환전하기</h1>
          <p className="text-white/60 text-center mb-8">게임 머니를 출금하세요</p>

          {/* 현재 잔액 */}
          <Card className="bg-black/40 border-white/10 mb-6">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Wallet className="w-8 h-8 text-neon-gold" />
                <div>
                  <p className="text-white/60 text-sm">현재 잔액</p>
                  <p className="text-2xl font-bold text-neon-gold">{formatMoney(user.balance || 0)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 출금 계좌 (회원가입 시 등록한 계좌) */}
          <Card className="bg-black/40 border-white/10 mb-6">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <span className="text-lg">출금 계좌</span>
                <Badge className="bg-blue-500/20 text-blue-400">본인 계좌</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {user.bankName && user.accountNumber ? (
                <div className="p-4 bg-white/5 rounded-lg space-y-3">
                  <div className="flex items-center gap-3">
                    <Building className="w-5 h-5 text-cyan-400" />
                    <div>
                      <p className="text-white/60 text-sm">은행</p>
                      <p className="text-white font-medium">{user.bankName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <CreditCard className="w-5 h-5 text-cyan-400" />
                    <div>
                      <p className="text-white/60 text-sm">계좌번호</p>
                      <p className="text-white font-mono">{user.accountNumber}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <User className="w-5 h-5 text-cyan-400" />
                    <div>
                      <p className="text-white/60 text-sm">예금주</p>
                      <p className="text-white">{user.accountHolder}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 text-white/40">
                  <p>등록된 계좌 정보가 없습니다.</p>
                  <p className="text-sm mt-1">관리자에게 문의하여 계좌를 등록하세요.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 환전 금액 */}
          <Card className="bg-black/40 border-white/10">
            <CardHeader>
              <CardTitle className="text-white">환전 금액</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 빠른 금액 선택 */}
              <div className="grid grid-cols-3 gap-2">
                {quickAmounts.map(amt => (
                  <Button
                    key={amt}
                    variant={parseInt(amount) === amt ? 'neonCyan' : 'outline'}
                    onClick={() => setAmount(amt.toString())}
                    disabled={amt > (user.balance || 0)}
                    className={parseInt(amount) !== amt ? 'border-white/20 text-white hover:bg-white/10' : ''}
                  >
                    {formatMoney(amt)}
                  </Button>
                ))}
                <Button
                  variant={amount === (user.balance || 0).toString() ? 'neonCyan' : 'outline'}
                  onClick={() => setAmount((user.balance || 0).toString())}
                  className={amount !== (user.balance || 0).toString() ? 'border-white/20 text-white hover:bg-white/10' : ''}
                >
                  전액
                </Button>
              </div>

              {/* 직접 입력 */}
              <div className="flex gap-2">
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="직접 입력"
                  value={amount ? parseInt(amount).toLocaleString() : ''}
                  onChange={e => {
                    const value = e.target.value.replace(/[^0-9]/g, '');
                    setAmount(value);
                  }}
                  className="bg-white/5 border-white/10 text-white"
                />
                <span className="flex items-center text-white/60">원</span>
              </div>

              <Button
                className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600"
                disabled={loading || !amount || parseInt(amount) < 10000 || parseInt(amount) > (user.balance || 0) || !user.bankName}
                onClick={handleWithdraw}
              >
                {loading ? '처리 중...' : '환전 신청'}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>

              <p className="text-center text-white/40 text-sm">
                환전 신청 후 관리자 확인을 거쳐<br />
                등록된 계좌로 입금됩니다.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
