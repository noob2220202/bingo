"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Wallet, Copy, Check, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useUserStore } from "@/store/userStore";
import { toast } from "@/store/toastStore";
import { formatMoney } from "@/lib/utils";

interface AdminAccount {
  id: number;
  bank_name: string;
  account_number: string;
  account_holder: string;
}

export default function ChargePage() {
  const router = useRouter();
  const { user, isLoggedIn, fetchUser } = useUserStore();
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);

  useEffect(() => {
    fetchUser();
    loadAccounts();
  }, [fetchUser]);

  useEffect(() => {
    if (!isLoggedIn) {
      router.push('/login');
    }
  }, [isLoggedIn, router]);

  const loadAccounts = async () => {
    try {
      const response = await fetch('/api/admin/accounts');
      const data = await response.json();
      if (data.success) {
        setAccounts(data.accounts);
      }
    } catch (error) {
      console.error('Failed to load accounts:', error);
    }
  };

  const handleCopy = (account: AdminAccount) => {
    navigator.clipboard.writeText(account.account_number);
    setCopied(account.id);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleCharge = async () => {
    const chargeAmount = parseInt(amount);
    if (!chargeAmount || chargeAmount < 10000) {
      toast.warning('최소 충전 금액은 10,000원입니다.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/wallet/charge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: chargeAmount }),
      });
      const data = await response.json();
      
      if (data.success) {
        toast.success('충전 신청이 완료되었습니다. 관리자 승인 후 반영됩니다.', { duration: 5000 });
        setAmount('');
      } else {
        toast.error(data.error || '충전 신청에 실패했습니다.');
      }
    } catch (error) {
      toast.error('충전 신청에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const quickAmounts = [10000, 30000, 50000, 100000, 300000, 500000];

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
          <h1 className="text-3xl font-bold text-white text-center mb-2">충전하기</h1>
          <p className="text-white/60 text-center mb-8">게임 머니를 충전하세요</p>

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

          {/* 입금 계좌 */}
          <Card className="bg-black/40 border-white/10 mb-6">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <span className="text-lg">입금 계좌</span>
                <Badge className="bg-green-500/20 text-green-400">실시간 확인</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {accounts.length === 0 ? (
                <p className="text-white/40 text-center py-4">등록된 입금 계좌가 없습니다.</p>
              ) : (
                accounts.map(account => (
                  <div 
                    key={account.id}
                    className="flex items-center justify-between p-4 bg-white/5 rounded-lg hover:bg-white/10 transition-colors"
                  >
                    <div>
                      <p className="text-white font-medium">{account.bank_name}</p>
                      <p className="text-cyan-400 font-mono">{account.account_number}</p>
                      <p className="text-white/60 text-sm">{account.account_holder}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleCopy(account)}
                      className="text-white hover:bg-white/10"
                    >
                      {copied === account.id ? (
                        <Check className="w-5 h-5 text-green-400" />
                      ) : (
                        <Copy className="w-5 h-5" />
                      )}
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* 충전 금액 */}
          <Card className="bg-black/40 border-white/10">
            <CardHeader>
              <CardTitle className="text-white">충전 금액</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 빠른 금액 선택 */}
              <div className="grid grid-cols-3 gap-2">
                {quickAmounts.map(amt => (
                  <Button
                    key={amt}
                    variant={parseInt(amount) === amt ? 'neonCyan' : 'outline'}
                    onClick={() => setAmount(amt.toString())}
                    className={parseInt(amount) !== amt ? 'border-white/20 text-white hover:bg-white/10' : ''}
                  >
                    {formatMoney(amt)}
                  </Button>
                ))}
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
                className="w-full bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600"
                disabled={loading || !amount || parseInt(amount) < 10000}
                onClick={handleCharge}
              >
                {loading ? '처리 중...' : '충전 신청'}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>

              <p className="text-center text-white/40 text-sm">
                위 계좌로 입금 후 충전 신청을 해주세요.<br />
                관리자 확인 후 잔액에 반영됩니다.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
