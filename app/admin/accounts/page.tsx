"use client";
import { toast } from "@/store/toastStore";

import { useEffect, useState } from "react";
import { Plus, Edit, Trash2, Save, X, Building } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface AdminAccount {
  id: number;
  bank_name: string;
  account_number: string;
  account_holder: string;
  is_active: number;
  sort_order: number;
  created_at: string;
}

const BANKS = [
  '신한은행', '국민은행', '우리은행', '하나은행', 'NH농협',
  '기업은행', 'SC제일은행', '씨티은행', 'KEB하나은행',
  '카카오뱅크', '토스뱅크', '케이뱅크', '새마을금고', '신협'
];

export default function AdminAccountsPage() {
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AdminAccount | null>(null);
  const [formData, setFormData] = useState({
    bank_name: '',
    account_number: '',
    account_holder: '',
  });

  useEffect(() => {
    loadAccounts();
  }, []);

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/accounts');
      const data = await response.json();
      if (data.success) {
        setAccounts(data.accounts);
      }
    } catch (error) {
      console.error('Failed to load accounts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingAccount(null);
    setFormData({
      bank_name: '',
      account_number: '',
      account_holder: '',
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formData.bank_name || !formData.account_number || !formData.account_holder) {
      toast.warning('모든 필드를 입력해주세요.');
      return;
    }

    try {
      const response = await fetch('/api/admin/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        loadAccounts();
      } else {
        toast.error(data.error || '저장에 실패했습니다.');
      }
    } catch (error) {
      toast.error('저장에 실패했습니다.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('정말 삭제하시겠습니까?')) return;

    try {
      const response = await fetch(`/api/admin/accounts?id=${id}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        loadAccounts();
      } else {
        toast.error(data.error || '삭제에 실패했습니다.');
      }
    } catch (error) {
      toast.error('삭제에 실패했습니다.');
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">입금계좌 관리</h1>
          <p className="text-white/60">사용자 충전 시 보여줄 입금 계좌를 관리합니다.</p>
        </div>
        <Button onClick={handleCreate} className="bg-cyan-600 hover:bg-cyan-700">
          <Plus className="w-4 h-4 mr-2" />
          계좌 추가
        </Button>
      </div>

      {/* 계좌 목록 */}
      <div className="grid gap-4">
        {loading ? (
          <Card className="bg-black/40 border-white/10">
            <CardContent className="p-8 text-center text-white/40">
              로딩 중...
            </CardContent>
          </Card>
        ) : accounts.length === 0 ? (
          <Card className="bg-black/40 border-white/10">
            <CardContent className="p-8 text-center text-white/40">
              <Building className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>등록된 입금 계좌가 없습니다.</p>
              <p className="text-sm mt-1">계좌를 추가해주세요.</p>
            </CardContent>
          </Card>
        ) : (
          accounts.map((account) => (
            <Card key={account.id} className="bg-black/40 border-white/10">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-cyan-500/20 flex items-center justify-center">
                    <Building className="w-6 h-6 text-cyan-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{account.bank_name}</span>
                      <Badge className="bg-green-500/20 text-green-400">활성</Badge>
                    </div>
                    <p className="text-white/60 font-mono">{account.account_number}</p>
                    <p className="text-white/40 text-sm">예금주: {account.account_holder}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(account.id)}
                  className="hover:bg-red-500/20 hover:text-red-400"
                >
                  <Trash2 className="w-5 h-5" />
                </Button>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* 계좌 추가 모달 */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>입금 계좌 추가</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* 은행 선택 */}
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">은행</label>
              <select
                value={formData.bank_name}
                onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white"
              >
                <option value="">은행을 선택하세요</option>
                {BANKS.map(bank => (
                  <option key={bank} value={bank}>{bank}</option>
                ))}
              </select>
            </div>

            {/* 계좌번호 */}
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">계좌번호</label>
              <Input
                value={formData.account_number}
                onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
                placeholder="'-' 없이 숫자만 입력"
                className="bg-white/5 border-white/10"
              />
            </div>

            {/* 예금주 */}
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">예금주</label>
              <Input
                value={formData.account_holder}
                onChange={(e) => setFormData({ ...formData, account_holder: e.target.value })}
                placeholder="예금주명"
                className="bg-white/5 border-white/10"
              />
            </div>

            {/* 버튼 */}
            <div className="flex justify-end gap-2 pt-4">
              <Button
                variant="outline"
                onClick={() => setShowModal(false)}
                className="border-white/20 text-white"
              >
                <X className="w-4 h-4 mr-2" />
                취소
              </Button>
              <Button onClick={handleSave} className="bg-cyan-600 hover:bg-cyan-700">
                <Save className="w-4 h-4 mr-2" />
                저장
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
