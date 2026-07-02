"use client";
import { toast } from "@/store/toastStore";

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Search, UserX, UserCheck, RefreshCw, Loader2, Edit, Save, X, Key, Wallet, Building2, Download, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatMoney, formatDate } from "@/lib/utils";

interface User {
  id: string;
  nickname: string;
  email: string;
  phone: string;
  balance: number;
  totalBet: number;
  totalWin: number;
  role: string;
  status: string;
  created_at: string;
  bank_name?: string;
  account_number?: string;
  account_holder?: string;
  referral_code?: string;
  referred_by?: string;
  is_distributor?: number;
  distributor_code?: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'ACTIVE' | 'SUSPENDED'>('all');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);
  
  // 수정 모드
  const [editMode, setEditMode] = useState(false);
  const [editData, setEditData] = useState({
    nickname: '',
    phone: '',
    bank_name: '',
    account_number: '',
    account_holder: '',
    referral_code: '',
  });
  const [newPassword, setNewPassword] = useState('');
  const [balanceAdjust, setBalanceAdjust] = useState('');
  
  // 백업/마스킹 관련
  const [unmaskedCount, setUnmaskedCount] = useState(0);
  const [showMaskConfirm, setShowMaskConfirm] = useState(false);
  const [masking, setMasking] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filter !== 'all') params.set('status', filter);

      const response = await fetch(`/api/admin/users?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setUsers(data.users);
        }
      }
    } catch (error) {
      console.error('Failed to load users:', error);
    } finally {
      setLoading(false);
    }
  }, [search, filter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // 마스킹 안 된 연락처 수 확인
  const loadUnmaskedCount = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/users/mask');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setUnmaskedCount(data.unmaskedCount);
        }
      }
    } catch (error) {
      console.error('Failed to check unmasked count:', error);
    }
  }, []);

  useEffect(() => {
    loadUnmaskedCount();
  }, [loadUnmaskedCount]);

  // 엑셀 백업 다운로드
  const handleExport = async () => {
    try {
      const response = await fetch('/api/admin/users/export');
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `members_backup_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        toast.success('백업 파일이 다운로드되었습니다.');
      } else {
        toast.error('백업 다운로드에 실패했습니다.');
      }
    } catch (error) {
      toast.error('백업 다운로드에 실패했습니다.');
    }
  };

  // 연락처 마스킹
  const handleMask = async () => {
    setMasking(true);
    try {
      const response = await fetch('/api/admin/users/mask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'MASK_ALL_PHONES' }),
      });

      const data = await response.json();
      if (data.success) {
        toast.warning(data.message);
        setShowMaskConfirm(false);
        loadUsers();
        loadUnmaskedCount();
      } else {
        toast.error(data.error || '마스킹에 실패했습니다.');
      }
    } catch (error) {
      toast.error('마스킹에 실패했습니다.');
    } finally {
      setMasking(false);
    }
  };

  const handleStatusChange = async (userId: string, newStatus: 'ACTIVE' | 'SUSPENDED') => {
    setUpdating(userId);
    try {
      const response = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, action: 'status', value: newStatus }),
      });

      if (response.ok) {
        setUsers(users.map(u => 
          u.id === userId ? { ...u, status: newStatus } : u
        ));
        if (selectedUser?.id === userId) {
          setSelectedUser({ ...selectedUser, status: newStatus });
        }
      }
    } catch (error) {
      console.error('Failed to update user status:', error);
    } finally {
      setUpdating(null);
    }
  };

  const handleOpenDetail = (user: User) => {
    setSelectedUser(user);
    setEditData({
      nickname: user.nickname,
      phone: user.phone,
      bank_name: user.bank_name || '',
      account_number: user.account_number || '',
      account_holder: user.account_holder || '',
      referral_code: user.referral_code || '',
    });
    setNewPassword('');
    setBalanceAdjust('');
    setEditMode(false);
    setShowDetail(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedUser) return;
    
    setUpdating(selectedUser.id);
    try {
      const response = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId: selectedUser.id, 
          action: 'update',
          data: editData
        }),
      });

      const result = await response.json();
      if (result.success) {
        toast.success('저장되었습니다.');
        setEditMode(false);
        loadUsers();
        setSelectedUser({ ...selectedUser, ...editData });
      } else {
        toast.error(result.error || '저장에 실패했습니다.');
      }
    } catch (error) {
      toast.error('저장에 실패했습니다.');
    } finally {
      setUpdating(null);
    }
  };

  const handleChangePassword = async () => {
    if (!selectedUser || !newPassword) return;
    if (newPassword.length < 6) {
      toast.warning('비밀번호는 6자 이상이어야 합니다.');
      return;
    }

    setUpdating(selectedUser.id);
    try {
      const response = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId: selectedUser.id, 
          action: 'password',
          value: newPassword
        }),
      });

      const result = await response.json();
      if (result.success) {
        toast.success('비밀번호가 변경되었습니다.');
        setNewPassword('');
      } else {
        toast.error(result.error || '비밀번호 변경에 실패했습니다.');
      }
    } catch (error) {
      toast.error('비밀번호 변경에 실패했습니다.');
    } finally {
      setUpdating(null);
    }
  };

  const handleAdjustBalance = async (type: 'add' | 'subtract') => {
    if (!selectedUser || !balanceAdjust) return;
    const amount = parseInt(balanceAdjust);
    if (isNaN(amount) || amount <= 0) {
      toast.warning('올바른 금액을 입력하세요.');
      return;
    }

    setUpdating(selectedUser.id);
    try {
      const response = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId: selectedUser.id, 
          action: 'balance',
          value: type === 'add' ? amount : -amount
        }),
      });

      const result = await response.json();
      if (result.success) {
        toast.success(`잔액이 ${type === 'add' ? '추가' : '차감'}되었습니다.`);
        setBalanceAdjust('');
        const newBalance = selectedUser.balance + (type === 'add' ? amount : -amount);
        setSelectedUser({ ...selectedUser, balance: newBalance });
        setUsers(users.map(u => u.id === selectedUser.id ? { ...u, balance: newBalance } : u));
      } else {
        toast.error(result.error || '잔액 조정에 실패했습니다.');
      }
    } catch (error) {
      toast.error('잔액 조정에 실패했습니다.');
    } finally {
      setUpdating(null);
    }
  };

  const handleToggleDistributor = async () => {
    if (!selectedUser) return;

    setUpdating(selectedUser.id);
    try {
      const response = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          userId: selectedUser.id, 
          action: 'distributor',
          value: selectedUser.is_distributor ? 0 : 1
        }),
      });

      const result = await response.json();
      if (result.success) {
        const isDistributor = !selectedUser.is_distributor;
        toast.success(isDistributor ? `총판으로 등록되었습니다. 코드: ${result.distributorCode}` : '총판이 해제되었습니다.');
        setSelectedUser({ 
          ...selectedUser, 
          is_distributor: isDistributor ? 1 : 0,
          distributor_code: result.distributorCode || selectedUser.distributor_code
        });
        loadUsers();
      } else {
        toast.error(result.error || '총판 설정에 실패했습니다.');
      }
    } catch (error) {
      toast.error('총판 설정에 실패했습니다.');
    } finally {
      setUpdating(null);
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
          <h1 className="text-3xl font-display font-bold text-white mb-2">회원 관리</h1>
          <p className="text-white/60">회원 목록을 조회하고 관리합니다.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="w-4 h-4 mr-2" />엑셀 백업
          </Button>
          <Button 
            variant={unmaskedCount > 0 ? "destructive" : "outline"} 
            size="sm" 
            onClick={() => setShowMaskConfirm(true)}
            disabled={unmaskedCount === 0}
          >
            <ShieldAlert className="w-4 h-4 mr-2" />
            연락처 마스킹 {unmaskedCount > 0 && `(${unmaskedCount})`}
          </Button>
          <Button variant="outline" size="sm" onClick={loadUsers}>
            <RefreshCw className="w-4 h-4 mr-2" />새로고침
          </Button>
        </div>
      </div>

      {/* 검색 & 필터 */}
      <div className="flex flex-wrap gap-4 mb-6">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
          <Input 
            placeholder="아이디, 닉네임, 이메일 검색..." 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            className="pl-10" 
          />
        </div>
        <div className="flex gap-2">
          {[
            { key: 'all', label: '전체' },
            { key: 'ACTIVE', label: '활성' },
            { key: 'SUSPENDED', label: '정지' },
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
      </div>

      {/* 회원 목록 */}
      <Card className="bg-black/40 border-white/10">
        <CardContent className="p-0">
          {users.length === 0 ? (
            <div className="text-center py-12 text-white/40">
              {search || filter !== 'all' ? '검색 결과가 없습니다' : '등록된 회원이 없습니다'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-white/5 border-b border-white/10">
                  <tr>
                    <th className="text-left p-4 text-sm font-medium text-white/60">회원</th>
                    <th className="text-left p-4 text-sm font-medium text-white/60">잔액</th>
                    <th className="text-left p-4 text-sm font-medium text-white/60">총배팅/당첨</th>
                    <th className="text-left p-4 text-sm font-medium text-white/60">등급</th>
                    <th className="text-left p-4 text-sm font-medium text-white/60">상태</th>
                    <th className="text-left p-4 text-sm font-medium text-white/60">가입일</th>
                    <th className="text-right p-4 text-sm font-medium text-white/60">관리</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user, i) => (
                    <motion.tr 
                      key={user.id} 
                      initial={{ opacity: 0 }} 
                      animate={{ opacity: 1 }} 
                      transition={{ delay: i * 0.03 }}
                      className="border-b border-white/5 hover:bg-white/5 cursor-pointer"
                      onClick={() => handleOpenDetail(user)}
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-cyan to-neon-magenta flex items-center justify-center font-bold text-sm">
                            {user.nickname[0]}
                          </div>
                          <div>
                            <p className="font-medium text-white flex items-center gap-2">
                              {user.nickname}
                              {user.is_distributor ? <Badge className="bg-amber-500 text-xs">총판</Badge> : null}
                            </p>
                            <p className="text-xs text-white/40">{user.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="font-bold text-neon-gold">{formatMoney(user.balance)}</span>
                      </td>
                      <td className="p-4">
                        <div className="text-sm">
                          <p className="text-white">{formatMoney(user.totalBet)}</p>
                          <p className="text-neon-cyan">{formatMoney(user.totalWin)}</p>
                        </div>
                      </td>
                      <td className="p-4">
                        <Badge className={
                          user.role === 'VIP' ? 'bg-yellow-500' : 
                          user.role === 'ADMIN' ? 'bg-pink-500' : 'bg-gray-500'
                        }>
                          {user.role}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <Badge className={user.status === 'ACTIVE' ? 'bg-green-500' : 'bg-red-500'}>
                          {user.status === 'ACTIVE' ? '활성' : '정지'}
                        </Badge>
                      </td>
                      <td className="p-4 text-sm text-white/60">
                        {formatDate(user.created_at)}
                      </td>
                      <td className="p-4 text-right">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDetail(user);
                          }}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 상세/수정 다이얼로그 */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="bg-gray-900 border-white/10 max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center justify-between">
              <span>회원 상세 정보</span>
              {!editMode && (
                <Button variant="ghost" size="sm" onClick={() => setEditMode(true)}>
                  <Edit className="w-4 h-4 mr-1" /> 수정
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-6">
              {/* 기본 정보 */}
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-neon-cyan to-neon-magenta flex items-center justify-center text-2xl font-bold">
                  {selectedUser.nickname[0]}
                </div>
                <div>
                  <p className="text-xl font-bold text-white flex items-center gap-2">
                    {selectedUser.nickname}
                    {selectedUser.is_distributor ? <Badge className="bg-amber-500">총판</Badge> : null}
                  </p>
                  <p className="text-white/40">{selectedUser.id}</p>
                </div>
              </div>

              {editMode ? (
                /* 수정 모드 */
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-white/60">닉네임</label>
                      <Input 
                        value={editData.nickname}
                        onChange={e => setEditData({...editData, nickname: e.target.value})}
                        className="bg-white/5 border-white/10"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-white/60">연락처</label>
                      <Input 
                        value={editData.phone}
                        onChange={e => setEditData({...editData, phone: e.target.value})}
                        className="bg-white/5 border-white/10"
                      />
                    </div>
                  </div>
                  
                  <div className="border-t border-white/10 pt-4">
                    <p className="text-sm text-white/60 mb-2">계좌 정보</p>
                    <div className="grid grid-cols-3 gap-2">
                      <Input 
                        placeholder="은행명"
                        value={editData.bank_name}
                        onChange={e => setEditData({...editData, bank_name: e.target.value})}
                        className="bg-white/5 border-white/10"
                      />
                      <Input 
                        placeholder="계좌번호"
                        value={editData.account_number}
                        onChange={e => setEditData({...editData, account_number: e.target.value})}
                        className="bg-white/5 border-white/10"
                      />
                      <Input 
                        placeholder="예금주"
                        value={editData.account_holder}
                        onChange={e => setEditData({...editData, account_holder: e.target.value})}
                        className="bg-white/5 border-white/10"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-white/60">추천인 코드</label>
                    <Input 
                      value={editData.referral_code}
                      onChange={e => setEditData({...editData, referral_code: e.target.value})}
                      className="bg-white/5 border-white/10"
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => setEditMode(false)}>
                      <X className="w-4 h-4 mr-1" /> 취소
                    </Button>
                    <Button className="flex-1 bg-cyan-600 hover:bg-cyan-700" onClick={handleSaveEdit} disabled={updating === selectedUser.id}>
                      <Save className="w-4 h-4 mr-1" /> 저장
                    </Button>
                  </div>
                </div>
              ) : (
                /* 보기 모드 */
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 rounded-lg bg-white/5">
                      <p className="text-xs text-white/40">이메일</p>
                      <p className="text-white">{selectedUser.email}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-white/5">
                      <p className="text-xs text-white/40">연락처</p>
                      <p className="text-white">{selectedUser.phone}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-white/5">
                      <p className="text-xs text-white/40">잔액</p>
                      <p className="text-neon-gold font-bold">{formatMoney(selectedUser.balance)}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-white/5">
                      <p className="text-xs text-white/40">상태</p>
                      <Badge className={selectedUser.status === 'ACTIVE' ? 'bg-green-500' : 'bg-red-500'}>
                        {selectedUser.status === 'ACTIVE' ? '활성' : '정지'}
                      </Badge>
                    </div>
                    <div className="p-3 rounded-lg bg-white/5">
                      <p className="text-xs text-white/40">총 배팅</p>
                      <p className="text-white">{formatMoney(selectedUser.totalBet)}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-white/5">
                      <p className="text-xs text-white/40">총 당첨</p>
                      <p className="text-neon-cyan">{formatMoney(selectedUser.totalWin)}</p>
                    </div>
                  </div>

                  {/* 계좌 정보 */}
                  <div className="p-4 rounded-lg bg-white/5">
                    <p className="text-sm text-white/60 mb-2 flex items-center gap-1">
                      <Building2 className="w-4 h-4" /> 계좌 정보
                    </p>
                    {selectedUser.bank_name ? (
                      <p className="text-white">
                        {selectedUser.bank_name} {selectedUser.account_number} ({selectedUser.account_holder})
                      </p>
                    ) : (
                      <p className="text-white/40">등록된 계좌 없음</p>
                    )}
                  </div>

                  {/* 추천인 */}
                  <div className="p-4 rounded-lg bg-white/5">
                    <p className="text-sm text-white/60 mb-2">추천인 코드</p>
                    <p className="text-white">{selectedUser.referral_code || '없음'}</p>
                  </div>

                  {/* 총판 코드 */}
                  {selectedUser.is_distributor ? (
                    <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/30">
                      <p className="text-sm text-amber-400 mb-2">총판 코드</p>
                      <p className="text-amber-300 font-mono text-lg">{selectedUser.distributor_code}</p>
                    </div>
                  ) : null}
                </>
              )}

              {/* 액션 버튼들 */}
              {!editMode && (
                <div className="space-y-4 border-t border-white/10 pt-4">
                  {/* 비밀번호 변경 */}
                  <div className="flex gap-2">
                    <Input 
                      type="password"
                      placeholder="새 비밀번호 (6자 이상)"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      className="flex-1 bg-white/5 border-white/10"
                    />
                    <Button onClick={handleChangePassword} disabled={!newPassword || updating === selectedUser.id}>
                      <Key className="w-4 h-4 mr-1" /> 변경
                    </Button>
                  </div>

                  {/* 잔액 조정 */}
                  <div className="flex gap-2">
                    <Input 
                      type="text"
                      inputMode="numeric"
                      placeholder="금액"
                      value={balanceAdjust}
                      onChange={e => setBalanceAdjust(e.target.value.replace(/[^0-9]/g, ''))}
                      className="flex-1 bg-white/5 border-white/10"
                    />
                    <Button 
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => handleAdjustBalance('add')} 
                      disabled={!balanceAdjust || updating === selectedUser.id}
                    >
                      추가
                    </Button>
                    <Button 
                      variant="destructive"
                      onClick={() => handleAdjustBalance('subtract')} 
                      disabled={!balanceAdjust || updating === selectedUser.id}
                    >
                      차감
                    </Button>
                  </div>

                  {/* 하단 버튼 */}
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      className="flex-1"
                      onClick={() => setShowDetail(false)}
                    >
                      닫기
                    </Button>
                    <Button
                      className={selectedUser.is_distributor ? 'bg-gray-600 hover:bg-gray-700' : 'bg-amber-600 hover:bg-amber-700'}
                      onClick={handleToggleDistributor}
                      disabled={updating === selectedUser.id}
                    >
                      <Building2 className="w-4 h-4 mr-1" />
                      {selectedUser.is_distributor ? '총판 해제' : '총판 등록'}
                    </Button>
                    {selectedUser.status === 'ACTIVE' ? (
                      <Button 
                        variant="destructive" 
                        onClick={() => handleStatusChange(selectedUser.id, 'SUSPENDED')}
                        disabled={updating === selectedUser.id}
                      >
                        <UserX className="w-4 h-4 mr-1" />정지
                      </Button>
                    ) : (
                      <Button 
                        className="bg-green-600 hover:bg-green-700"
                        onClick={() => handleStatusChange(selectedUser.id, 'ACTIVE')}
                        disabled={updating === selectedUser.id}
                      >
                        <UserCheck className="w-4 h-4 mr-1" />해제
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 마스킹 확인 다이얼로그 */}
      <Dialog open={showMaskConfirm} onOpenChange={setShowMaskConfirm}>
        <DialogContent className="bg-gray-900 border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-red-400" />
              연락처 마스킹 확인
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-red-400 font-bold mb-2">⚠️ 경고: 이 작업은 되돌릴 수 없습니다!</p>
              <p className="text-white/70 text-sm">
                모든 회원의 연락처가 마스킹됩니다.<br />
                예: 010-1234-5678 → 010-****-5678
              </p>
            </div>
            <p className="text-white/60">
              마스킹되지 않은 연락처: <span className="text-white font-bold">{unmaskedCount}건</span>
            </p>
            <p className="text-yellow-400 text-sm">
              💡 먼저 [엑셀 백업] 버튼으로 원본 데이터를 백업하세요!
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowMaskConfirm(false)}>
                취소
              </Button>
              <Button 
                variant="destructive" 
                className="flex-1"
                onClick={handleMask}
                disabled={masking}
              >
                {masking ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                {masking ? '처리 중...' : '마스킹 실행'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
