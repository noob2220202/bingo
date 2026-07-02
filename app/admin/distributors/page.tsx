"use client";
import { toast } from "@/store/toastStore";

import { useEffect, useState } from "react";
import { 
  Plus, Trash2, Copy, Check, UserCheck, Users, Coins, 
  Settings, History, Eye, Edit, ArrowRightLeft, DollarSign,
  Ban, CheckCircle, Wallet, X, ChevronDown
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatMoney } from "@/lib/utils";

interface Distributor {
  id: string;
  nickname: string;
  phone: string;
  distributor_code: string;
  balance: number;
  commission_rate: number;
  referral_count: number;
  total_referral_bets: number;
  total_referral_charge: number;
  total_referral_withdraw: number;
  period_charge: number;
  period_withdraw: number;
  current_commission: number;
  carryover_amount: number;
  settlement_amount: number;
  created_at: string;
}

interface ReferralMember {
  id: string;
  nickname: string;
  phone: string;
  balance: number;
  status: string;
  total_bet: number;
  total_win: number;
  total_charge: number;
  total_withdraw: number;
  profit: number;
  created_at: string;
  last_login_at: string;
}

interface Settlement {
  id: number;
  distributor_id: string;
  period_charge: number;
  period_withdraw: number;
  commission_rate: number;
  carryover_amount: number;
  settlement_amount: number;
  processed_by: string;
  admin_nickname: string;
  settled_at: string;
  created_at: string;
}

interface SimpleDistributor {
  id: string;
  nickname: string;
  distributor_code: string;
}

export default function AdminDistributorsPage() {
  const [distributors, setDistributors] = useState<Distributor[]>([]);
  const [allDistributors, setAllDistributors] = useState<SimpleDistributor[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  
  // 모달 상태
  const [showAddModal, setShowAddModal] = useState(false);
  const [showReferralsModal, setShowReferralsModal] = useState(false);
  const [showSettlementModal, setShowSettlementModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showBalanceModal, setShowBalanceModal] = useState(false);
  
  // 선택된 데이터
  const [selectedDistributor, setSelectedDistributor] = useState<Distributor | null>(null);
  const [selectedMember, setSelectedMember] = useState<ReferralMember | null>(null);
  const [referrals, setReferrals] = useState<ReferralMember[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  
  // 폼 데이터
  const [newUserId, setNewUserId] = useState('');
  const [newCommissionRate, setNewCommissionRate] = useState(5);
  const [editCode, setEditCode] = useState('');
  const [editRate, setEditRate] = useState(5);
  const [transferToId, setTransferToId] = useState('');
  const [balanceAmount, setBalanceAmount] = useState(0);
  const [balanceReason, setBalanceReason] = useState('');

  useEffect(() => {
    loadDistributors();
    loadAllDistributors();
  }, []);

  const loadDistributors = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/distributors');
      const data = await response.json();
      if (data.success) {
        setDistributors(data.distributors);
      }
    } catch (error) {
      console.error('Failed to load distributors:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAllDistributors = async () => {
    try {
      const response = await fetch('/api/admin/distributors?action=list');
      const data = await response.json();
      if (data.success) {
        setAllDistributors(data.distributors);
      }
    } catch (error) {
      console.error('Failed to load all distributors:', error);
    }
  };

  const loadReferrals = async (distributorId: string) => {
    try {
      const response = await fetch(`/api/admin/distributors?distributorId=${distributorId}&action=referrals`);
      const data = await response.json();
      if (data.success) {
        setReferrals(data.referrals);
      }
    } catch (error) {
      console.error('Failed to load referrals:', error);
    }
  };

  const loadSettlements = async (distributorId: string) => {
    try {
      const response = await fetch(`/api/admin/distributors?distributorId=${distributorId}&action=settlements`);
      const data = await response.json();
      if (data.success) {
        setSettlements(data.settlements);
      }
    } catch (error) {
      console.error('Failed to load settlements:', error);
    }
  };

  // 총판 등록
  const handleAddDistributor = async () => {
    if (!newUserId.trim()) {
      toast.warning('회원 ID를 입력해주세요.');
      return;
    }

    try {
      const response = await fetch('/api/admin/distributors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action: 'register',
          userId: newUserId.trim(),
          commissionRate: newCommissionRate
        }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success(`총판 등록 완료!\n총판 코드: ${data.distributorCode}\n요율: ${data.commissionRate}%`);
        setShowAddModal(false);
        setNewUserId('');
        setNewCommissionRate(5);
        loadDistributors();
        loadAllDistributors();
      } else {
        toast.error(data.error || '총판 등록에 실패했습니다.');
      }
    } catch (error) {
      toast.error('총판 등록에 실패했습니다.');
    }
  };

  // 총판 해제
  const handleRemoveDistributor = async (userId: string, nickname: string) => {
    if (!confirm(`${nickname}님의 총판 권한을 해제하시겠습니까?`)) return;

    try {
      const response = await fetch(`/api/admin/distributors?userId=${userId}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        loadDistributors();
        loadAllDistributors();
      } else {
        toast.error(data.error || '총판 해제에 실패했습니다.');
      }
    } catch (error) {
      toast.error('총판 해제에 실패했습니다.');
    }
  };

  // 요율 수정
  const handleUpdateRate = async () => {
    if (!selectedDistributor) return;
    
    try {
      const response = await fetch('/api/admin/distributors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action: 'updateRate',
          distributorId: selectedDistributor.id,
          commissionRate: editRate
        }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success('요율이 수정되었습니다.');
        setShowEditModal(false);
        loadDistributors();
      } else {
        toast.error(data.error || '요율 수정에 실패했습니다.');
      }
    } catch (error) {
      toast.error('요율 수정에 실패했습니다.');
    }
  };

  // 코드 변경
  const handleUpdateCode = async () => {
    if (!selectedDistributor || !editCode.trim()) return;
    
    try {
      const response = await fetch('/api/admin/distributors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action: 'updateCode',
          distributorId: selectedDistributor.id,
          newCode: editCode.trim().toUpperCase()
        }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success('총판 코드가 변경되었습니다.');
        setShowEditModal(false);
        loadDistributors();
        loadAllDistributors();
      } else {
        toast.error(data.error || '코드 변경에 실패했습니다.');
      }
    } catch (error) {
      toast.error('코드 변경에 실패했습니다.');
    }
  };

  // 정산 처리
  const handleSettle = async () => {
    if (!selectedDistributor) return;
    
    const { settlement_amount, period_charge, period_withdraw, carryover_amount } = selectedDistributor;
    
    if (settlement_amount < 0) {
      if (!confirm(`정산 금액이 마이너스입니다.\n${Math.abs(settlement_amount).toLocaleString()}원이 다음 달로 이월됩니다.\n계속하시겠습니까?`)) {
        return;
      }
    } else {
      if (!confirm(`${selectedDistributor.nickname}님에게\n${settlement_amount.toLocaleString()}원을 정산하시겠습니까?`)) {
        return;
      }
    }

    try {
      const response = await fetch('/api/admin/distributors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action: 'settle',
          distributorId: selectedDistributor.id,
          settlementAmount: settlement_amount,
          periodCharge: period_charge,
          periodWithdraw: period_withdraw,
          carryoverAmount: carryover_amount
        }),
      });

      const data = await response.json();
      if (data.success) {
        toast.warning(data.message);
        setShowSettlementModal(false);
        loadDistributors();
      } else {
        toast.error(data.error || '정산에 실패했습니다.');
      }
    } catch (error) {
      toast.error('정산에 실패했습니다.');
    }
  };

  // 회원 총판 이동
  const handleTransferMember = async () => {
    if (!selectedMember) return;

    try {
      const response = await fetch('/api/admin/distributors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action: 'transferMember',
          memberId: selectedMember.id,
          newDistributorId: transferToId || null
        }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success('회원이 이동되었습니다.');
        setShowTransferModal(false);
        setTransferToId('');
        if (selectedDistributor) {
          loadReferrals(selectedDistributor.id);
        }
        loadDistributors();
      } else {
        toast.error(data.error || '회원 이동에 실패했습니다.');
      }
    } catch (error) {
      toast.error('회원 이동에 실패했습니다.');
    }
  };

  // 회원 상태 변경
  const handleUpdateMemberStatus = async (memberId: string, status: string) => {
    try {
      const response = await fetch('/api/admin/distributors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action: 'updateMemberStatus',
          memberId,
          status
        }),
      });

      const data = await response.json();
      if (data.success) {
        if (selectedDistributor) {
          loadReferrals(selectedDistributor.id);
        }
      } else {
        toast.error(data.error || '상태 변경에 실패했습니다.');
      }
    } catch (error) {
      toast.error('상태 변경에 실패했습니다.');
    }
  };

  // 회원 잔액 조정
  const handleAdjustBalance = async () => {
    if (!selectedMember || balanceAmount === 0) return;

    try {
      const response = await fetch('/api/admin/distributors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action: 'adjustBalance',
          memberId: selectedMember.id,
          amount: balanceAmount,
          reason: balanceReason
        }),
      });

      const data = await response.json();
      if (data.success) {
        toast.success('잔액이 조정되었습니다.');
        setShowBalanceModal(false);
        setBalanceAmount(0);
        setBalanceReason('');
        if (selectedDistributor) {
          loadReferrals(selectedDistributor.id);
        }
      } else {
        toast.error(data.error || '잔액 조정에 실패했습니다.');
      }
    } catch (error) {
      toast.error('잔액 조정에 실패했습니다.');
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const openReferralsModal = (dist: Distributor) => {
    setSelectedDistributor(dist);
    loadReferrals(dist.id);
    setShowReferralsModal(true);
  };

  const openSettlementModal = (dist: Distributor) => {
    setSelectedDistributor(dist);
    setShowSettlementModal(true);
  };

  const openHistoryModal = (dist: Distributor) => {
    setSelectedDistributor(dist);
    loadSettlements(dist.id);
    setShowHistoryModal(true);
  };

  const openEditModal = (dist: Distributor) => {
    setSelectedDistributor(dist);
    setEditCode(dist.distributor_code);
    setEditRate(dist.commission_rate);
    setShowEditModal(true);
  };

  // 통계 계산
  const totalReferrals = distributors.reduce((sum, d) => sum + d.referral_count, 0);
  const totalReferralCharge = distributors.reduce((sum, d) => sum + (d.total_referral_charge || 0), 0);
  const totalReferralWithdraw = distributors.reduce((sum, d) => sum + (d.total_referral_withdraw || 0), 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">총판 관리</h1>
          <p className="text-white/60">총판을 관리하고 정산을 처리합니다.</p>
        </div>
        <Button onClick={() => setShowAddModal(true)} className="bg-amber-600 hover:bg-amber-700">
          <Plus className="w-4 h-4 mr-2" />
          총판 등록
        </Button>
      </div>

      {/* 통계 카드 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-amber-500/20 flex items-center justify-center">
              <UserCheck className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">총 총판 수</p>
              <p className="text-2xl font-bold text-white">{distributors.length}명</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-cyan-500/20 flex items-center justify-center">
              <Users className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">총 추천 회원</p>
              <p className="text-2xl font-bold text-white">{totalReferrals}명</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-green-500/20 flex items-center justify-center">
              <Coins className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">총 충전</p>
              <p className="text-2xl font-bold text-green-400">{formatMoney(totalReferralCharge)}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-red-500/20 flex items-center justify-center">
              <Wallet className="w-6 h-6 text-red-400" />
            </div>
            <div>
              <p className="text-white/60 text-sm">총 환전</p>
              <p className="text-2xl font-bold text-red-400">{formatMoney(totalReferralWithdraw)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 총판 목록 */}
      <Card className="bg-black/40 border-white/10">
        <CardHeader>
          <CardTitle className="text-white">총판 목록</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-white/40">로딩 중...</div>
          ) : distributors.length === 0 ? (
            <div className="p-8 text-center text-white/40">
              등록된 총판이 없습니다.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left p-4 text-white/60 font-medium">총판</th>
                    <th className="text-left p-4 text-white/60 font-medium">코드</th>
                    <th className="text-center p-4 text-white/60 font-medium">요율</th>
                    <th className="text-center p-4 text-white/60 font-medium">회원</th>
                    <th className="text-right p-4 text-white/60 font-medium">충전</th>
                    <th className="text-right p-4 text-white/60 font-medium">환전</th>
                    <th className="text-right p-4 text-white/60 font-medium">이월</th>
                    <th className="text-right p-4 text-white/60 font-medium">정산가능</th>
                    <th className="text-right p-4 text-white/60 font-medium">관리</th>
                  </tr>
                </thead>
                <tbody>
                  {distributors.map((dist) => (
                    <tr key={dist.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="p-4">
                        <div>
                          <p className="text-white font-medium">{dist.nickname}</p>
                          <p className="text-white/40 text-sm">{dist.id}</p>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <code className="bg-amber-500/20 text-amber-400 px-2 py-1 rounded text-sm font-mono">
                            {dist.distributor_code}
                          </code>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => copyCode(dist.distributor_code)}
                          >
                            {copiedCode === dist.distributor_code ? (
                              <Check className="w-4 h-4 text-green-400" />
                            ) : (
                              <Copy className="w-4 h-4 text-white/40" />
                            )}
                          </Button>
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <Badge className="bg-purple-500/20 text-purple-400">
                          {dist.commission_rate}%
                        </Badge>
                      </td>
                      <td className="p-4 text-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openReferralsModal(dist)}
                          className="text-cyan-400 hover:text-cyan-300"
                        >
                          <Users className="w-4 h-4 mr-1" />
                          {dist.referral_count}명
                        </Button>
                      </td>
                      <td className="p-4 text-right text-green-400 font-medium">
                        {formatMoney(dist.period_charge)}
                      </td>
                      <td className="p-4 text-right text-red-400 font-medium">
                        {formatMoney(dist.period_withdraw)}
                      </td>
                      <td className="p-4 text-right">
                        <span className={dist.carryover_amount < 0 ? 'text-red-400' : 'text-white/60'}>
                          {formatMoney(dist.carryover_amount)}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <span className={dist.settlement_amount < 0 ? 'text-red-400 font-medium' : 'text-amber-400 font-bold'}>
                          {formatMoney(dist.settlement_amount)}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openSettlementModal(dist)}
                            className="h-8 w-8 hover:bg-green-500/20 hover:text-green-400"
                            title="정산"
                          >
                            <DollarSign className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openHistoryModal(dist)}
                            className="h-8 w-8 hover:bg-blue-500/20 hover:text-blue-400"
                            title="정산내역"
                          >
                            <History className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditModal(dist)}
                            className="h-8 w-8 hover:bg-purple-500/20 hover:text-purple-400"
                            title="설정"
                          >
                            <Settings className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRemoveDistributor(dist.id, dist.nickname)}
                            className="h-8 w-8 hover:bg-red-500/20 hover:text-red-400"
                            title="해제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 총판 등록 모달 */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>총판 등록</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">회원 ID</label>
              <Input
                value={newUserId}
                onChange={(e) => setNewUserId(e.target.value)}
                placeholder="총판으로 등록할 회원 ID"
                className="bg-white/5 border-white/10"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">커미션 요율 (%)</label>
              <Input
                type="number"
                min={1}
                max={50}
                value={newCommissionRate}
                onChange={(e) => setNewCommissionRate(Number(e.target.value))}
                className="bg-white/5 border-white/10"
              />
              <p className="text-white/40 text-sm mt-1">1% ~ 50% 사이로 설정</p>
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowAddModal(false)} className="border-white/20 text-white">
                취소
              </Button>
              <Button onClick={handleAddDistributor} className="bg-amber-600 hover:bg-amber-700">
                총판 등록
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 추천 회원 목록 모달 */}
      <Dialog open={showReferralsModal} onOpenChange={setShowReferralsModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {selectedDistributor?.nickname}님의 추천 회원 ({referrals.length}명)
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1">
            {referrals.length === 0 ? (
              <div className="p-8 text-center text-white/40">추천 회원이 없습니다.</div>
            ) : (
              <table className="w-full">
                <thead className="sticky top-0 bg-gray-900">
                  <tr className="border-b border-white/10">
                    <th className="text-left p-3 text-white/60 font-medium">회원</th>
                    <th className="text-right p-3 text-white/60 font-medium">보유금</th>
                    <th className="text-right p-3 text-white/60 font-medium">충전</th>
                    <th className="text-right p-3 text-white/60 font-medium">환전</th>
                    <th className="text-right p-3 text-white/60 font-medium">손익</th>
                    <th className="text-center p-3 text-white/60 font-medium">상태</th>
                    <th className="text-right p-3 text-white/60 font-medium">관리</th>
                  </tr>
                </thead>
                <tbody>
                  {referrals.map((member) => (
                    <tr key={member.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="p-3">
                        <div>
                          <p className="text-white font-medium">{member.nickname}</p>
                          <p className="text-white/40 text-xs">{member.id}</p>
                          <p className="text-white/40 text-xs">
                            최근: {member.last_login_at ? new Date(member.last_login_at).toLocaleDateString('ko-KR') : '-'}
                          </p>
                        </div>
                      </td>
                      <td className="p-3 text-right text-white font-medium">
                        {formatMoney(member.balance)}
                      </td>
                      <td className="p-3 text-right text-green-400">
                        {formatMoney(member.total_charge)}
                      </td>
                      <td className="p-3 text-right text-red-400">
                        {formatMoney(member.total_withdraw)}
                      </td>
                      <td className="p-3 text-right">
                        <span className={member.profit >= 0 ? 'text-green-400' : 'text-red-400'}>
                          {formatMoney(member.profit)}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <Badge className={member.status === 'ACTIVE' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}>
                          {member.status === 'ACTIVE' ? '정상' : '정지'}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setSelectedMember(member);
                              setBalanceAmount(0);
                              setBalanceReason('');
                              setShowBalanceModal(true);
                            }}
                            className="h-7 w-7 hover:bg-amber-500/20 hover:text-amber-400"
                            title="잔액조정"
                          >
                            <Wallet className="w-3 h-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setSelectedMember(member);
                              setTransferToId('');
                              setShowTransferModal(true);
                            }}
                            className="h-7 w-7 hover:bg-blue-500/20 hover:text-blue-400"
                            title="총판이동"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                          </Button>
                          {member.status === 'ACTIVE' ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleUpdateMemberStatus(member.id, 'BANNED')}
                              className="h-7 w-7 hover:bg-red-500/20 hover:text-red-400"
                              title="정지"
                            >
                              <Ban className="w-3 h-3" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleUpdateMemberStatus(member.id, 'ACTIVE')}
                              className="h-7 w-7 hover:bg-green-500/20 hover:text-green-400"
                              title="활성화"
                            >
                              <CheckCircle className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* 정산 모달 */}
      <Dialog open={showSettlementModal} onOpenChange={setShowSettlementModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>{selectedDistributor?.nickname}님 정산</DialogTitle>
          </DialogHeader>
          {selectedDistributor && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/5 p-4 rounded-lg">
                  <p className="text-white/60 text-sm">총 충전</p>
                  <p className="text-xl font-bold text-green-400">{formatMoney(selectedDistributor.period_charge)}</p>
                </div>
                <div className="bg-white/5 p-4 rounded-lg">
                  <p className="text-white/60 text-sm">총 환전</p>
                  <p className="text-xl font-bold text-red-400">{formatMoney(selectedDistributor.period_withdraw)}</p>
                </div>
              </div>
              
              <div className="bg-white/5 p-4 rounded-lg">
                <p className="text-white/60 text-sm">순수익 (충전-환전)</p>
                <p className={`text-xl font-bold ${(selectedDistributor.period_charge - selectedDistributor.period_withdraw) >= 0 ? 'text-white' : 'text-red-400'}`}>
                  {formatMoney(selectedDistributor.period_charge - selectedDistributor.period_withdraw)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white/5 p-4 rounded-lg">
                  <p className="text-white/60 text-sm">요율</p>
                  <p className="text-xl font-bold text-purple-400">{selectedDistributor.commission_rate}%</p>
                </div>
                <div className="bg-white/5 p-4 rounded-lg">
                  <p className="text-white/60 text-sm">이월금액</p>
                  <p className={`text-xl font-bold ${selectedDistributor.carryover_amount >= 0 ? 'text-white' : 'text-red-400'}`}>
                    {formatMoney(selectedDistributor.carryover_amount)}
                  </p>
                </div>
              </div>

              <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-lg">
                <p className="text-amber-200 text-sm">정산 예정 금액</p>
                <p className={`text-2xl font-bold ${selectedDistributor.settlement_amount >= 0 ? 'text-amber-400' : 'text-red-400'}`}>
                  {formatMoney(selectedDistributor.settlement_amount)}
                </p>
                {selectedDistributor.settlement_amount < 0 && (
                  <p className="text-red-400 text-sm mt-1">* 마이너스 금액은 다음 달로 이월됩니다.</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowSettlementModal(false)} className="border-white/20 text-white">
                  취소
                </Button>
                <Button 
                  onClick={handleSettle} 
                  className={selectedDistributor.settlement_amount >= 0 ? "bg-green-600 hover:bg-green-700" : "bg-orange-600 hover:bg-orange-700"}
                >
                  {selectedDistributor.settlement_amount >= 0 ? '정산 처리' : '이월 처리'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 정산 히스토리 모달 */}
      <Dialog open={showHistoryModal} onOpenChange={setShowHistoryModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>{selectedDistributor?.nickname}님 정산 내역</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1">
            {settlements.length === 0 ? (
              <div className="p-8 text-center text-white/40">정산 내역이 없습니다.</div>
            ) : (
              <table className="w-full">
                <thead className="sticky top-0 bg-gray-900">
                  <tr className="border-b border-white/10">
                    <th className="text-left p-3 text-white/60 font-medium">정산일</th>
                    <th className="text-right p-3 text-white/60 font-medium">충전</th>
                    <th className="text-right p-3 text-white/60 font-medium">환전</th>
                    <th className="text-center p-3 text-white/60 font-medium">요율</th>
                    <th className="text-right p-3 text-white/60 font-medium">이월</th>
                    <th className="text-right p-3 text-white/60 font-medium">정산액</th>
                    <th className="text-left p-3 text-white/60 font-medium">처리자</th>
                  </tr>
                </thead>
                <tbody>
                  {settlements.map((s) => (
                    <tr key={s.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="p-3 text-white">
                        {new Date(s.settled_at).toLocaleString('ko-KR')}
                      </td>
                      <td className="p-3 text-right text-green-400">
                        {formatMoney(s.period_charge)}
                      </td>
                      <td className="p-3 text-right text-red-400">
                        {formatMoney(s.period_withdraw)}
                      </td>
                      <td className="p-3 text-center text-purple-400">
                        {s.commission_rate}%
                      </td>
                      <td className="p-3 text-right">
                        <span className={s.carryover_amount >= 0 ? 'text-white/60' : 'text-red-400'}>
                          {formatMoney(s.carryover_amount)}
                        </span>
                      </td>
                      <td className="p-3 text-right font-bold">
                        <span className={s.settlement_amount > 0 ? 'text-amber-400' : 'text-white/60'}>
                          {formatMoney(s.settlement_amount)}
                        </span>
                      </td>
                      <td className="p-3 text-white/60">
                        {s.admin_nickname || s.processed_by}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* 설정 모달 (요율/코드 변경) */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>{selectedDistributor?.nickname}님 설정</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">커미션 요율 (%)</label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={editRate}
                  onChange={(e) => setEditRate(Number(e.target.value))}
                  className="bg-white/5 border-white/10 flex-1"
                />
                <Button onClick={handleUpdateRate} className="bg-purple-600 hover:bg-purple-700">
                  요율 변경
                </Button>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">총판 코드</label>
              <div className="flex gap-2">
                <Input
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                  className="bg-white/5 border-white/10 flex-1 font-mono"
                  maxLength={10}
                />
                <Button onClick={handleUpdateCode} className="bg-blue-600 hover:bg-blue-700">
                  코드 변경
                </Button>
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <Button variant="outline" onClick={() => setShowEditModal(false)} className="border-white/20 text-white">
                닫기
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 회원 이동 모달 */}
      <Dialog open={showTransferModal} onOpenChange={setShowTransferModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>{selectedMember?.nickname}님 총판 이동</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-white/60">이동할 총판을 선택하세요. 선택하지 않으면 총판 없음으로 설정됩니다.</p>
            
            <select
              value={transferToId}
              onChange={(e) => setTransferToId(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white"
            >
              <option value="">총판 없음</option>
              {allDistributors
                .filter(d => d.id !== selectedDistributor?.id)
                .map(d => (
                  <option key={d.id} value={d.id}>
                    {d.nickname} ({d.distributor_code})
                  </option>
                ))
              }
            </select>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowTransferModal(false)} className="border-white/20 text-white">
                취소
              </Button>
              <Button onClick={handleTransferMember} className="bg-blue-600 hover:bg-blue-700">
                이동
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 잔액 조정 모달 */}
      <Dialog open={showBalanceModal} onOpenChange={setShowBalanceModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>{selectedMember?.nickname}님 잔액 조정</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-white/5 p-4 rounded-lg">
              <p className="text-white/60 text-sm">현재 잔액</p>
              <p className="text-xl font-bold text-white">{formatMoney(selectedMember?.balance || 0)}</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">조정 금액</label>
              <Input
                type="number"
                value={balanceAmount}
                onChange={(e) => setBalanceAmount(Number(e.target.value))}
                placeholder="양수: 추가, 음수: 차감"
                className="bg-white/5 border-white/10"
              />
              <p className="text-white/40 text-sm mt-1">
                조정 후: {formatMoney((selectedMember?.balance || 0) + balanceAmount)}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">사유</label>
              <Input
                value={balanceReason}
                onChange={(e) => setBalanceReason(e.target.value)}
                placeholder="조정 사유 입력"
                className="bg-white/5 border-white/10"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowBalanceModal(false)} className="border-white/20 text-white">
                취소
              </Button>
              <Button 
                onClick={handleAdjustBalance} 
                className={balanceAmount >= 0 ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}
                disabled={balanceAmount === 0}
              >
                {balanceAmount >= 0 ? '추가' : '차감'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
