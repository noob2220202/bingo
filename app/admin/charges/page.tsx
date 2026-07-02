"use client";
import { toast } from "@/store/toastStore";

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Search, CheckCircle, XCircle, RefreshCw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { formatMoney, formatDate } from "@/lib/utils";

interface ChargeRequest {
  id: number;
  type: 'DEPOSIT' | 'WITHDRAW';
  user_id: string;
  nickname: string;
  amount: number;
  status: 'PENDING' | 'COMPLETED' | 'REJECTED';
  bank_name: string;
  account_number: string;
  account_holder: string;
  created_at: string;
  processed_at: string | null;
  processed_by: string | null;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export default function AdminChargesPage() {
  const [requests, setRequests] = useState<ChargeRequest[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [filter, setFilter] = useState<'all' | 'PENDING' | 'COMPLETED' | 'REJECTED'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'DEPOSIT' | 'WITHDRAW'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<number | null>(null);
  
  const [selectedReq, setSelectedReq] = useState<ChargeRequest | null>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [action, setAction] = useState<'approve' | 'reject'>('approve');

  // 데이터 로드
  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: pagination.page.toString(),
        limit: pagination.limit.toString(),
      });
      
      if (filter !== 'all') params.append('status', filter);
      if (typeFilter !== 'all') params.append('type', typeFilter);

      const response = await fetch(`/api/admin/charges?${params}`);
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setRequests(data.charges);
          setPagination(data.pagination);
        }
      }
    } catch (error) {
      console.error('Failed to load charges:', error);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, filter, typeFilter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  // 검색 필터링 (클라이언트 사이드)
  const filtered = requests.filter(r => {
    if (search && !r.nickname.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  // 요청 처리 다이얼로그 열기
  const handleAction = (req: ChargeRequest, act: 'approve' | 'reject') => {
    setSelectedReq(req);
    setAction(act);
    setShowDialog(true);
  };

  // 요청 처리 확인
  const confirmAction = async () => {
    if (!selectedReq) return;
    
    setProcessing(selectedReq.id);
    try {
      const response = await fetch('/api/admin/charges', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedReq.id, action }),
      });

      const data = await response.json();
      
      if (data.success) {
        setShowDialog(false);
        await loadRequests();
      } else {
        toast.error(data.error || '처리에 실패했습니다.');
      }
    } catch (error) {
      console.error('Failed to process request:', error);
      toast.error('요청 처리 중 오류가 발생했습니다.');
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="p-6 lg:p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-white mb-2">충전/출금 관리</h1>
          <p className="text-white/60">충전 및 출금 요청을 처리합니다.</p>
        </div>
        <Button variant="outline" size="sm" onClick={loadRequests} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          새로고침
        </Button>
      </div>

      {/* 필터 */}
      <div className="flex flex-wrap gap-4 mb-6">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
          <Input 
            placeholder="회원 검색..." 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            className="pl-10" 
          />
        </div>
        
        {/* 유형 필터 */}
        <div className="flex gap-2">
          {[
            { key: 'all', label: '전체' },
            { key: 'DEPOSIT', label: '충전' },
            { key: 'WITHDRAW', label: '출금' },
          ].map(f => (
            <Button 
              key={f.key} 
              variant={typeFilter === f.key ? 'neonMagenta' : 'outline'} 
              size="sm" 
              onClick={() => setTypeFilter(f.key as any)}
            >
              {f.label}
            </Button>
          ))}
        </div>

        {/* 상태 필터 */}
        <div className="flex gap-2">
          {[
            { key: 'all', label: '전체' },
            { key: 'PENDING', label: '대기' },
            { key: 'COMPLETED', label: '완료' },
            { key: 'REJECTED', label: '거절' },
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

      {/* 테이블 */}
      <Card className="bg-black/40 border-white/10">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-neon-cyan" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20 text-white/40">
              요청 내역이 없습니다.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-white/5 border-b border-white/10">
                  <tr>
                    <th className="text-left p-4 text-sm text-white/60">ID</th>
                    <th className="text-left p-4 text-sm text-white/60">유형</th>
                    <th className="text-left p-4 text-sm text-white/60">회원</th>
                    <th className="text-left p-4 text-sm text-white/60">금액</th>
                    <th className="text-left p-4 text-sm text-white/60">계좌정보</th>
                    <th className="text-left p-4 text-sm text-white/60">상태</th>
                    <th className="text-left p-4 text-sm text-white/60">요청일시</th>
                    <th className="text-right p-4 text-sm text-white/60">처리</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((req, i) => (
                    <motion.tr 
                      key={req.id} 
                      initial={{ opacity: 0 }} 
                      animate={{ opacity: 1 }} 
                      transition={{ delay: i * 0.02 }}
                      className="border-b border-white/5 hover:bg-white/5"
                    >
                      <td className="p-4 text-white/60">#{req.id}</td>
                      <td className="p-4">
                        <Badge variant={req.type === 'DEPOSIT' ? 'success' : 'warning'}>
                          {req.type === 'DEPOSIT' ? '충전' : '출금'}
                        </Badge>
                      </td>
                      <td className="p-4">
                        <div>
                          <p className="text-white font-medium">{req.nickname}</p>
                          <p className="text-xs text-white/40">{req.user_id}</p>
                        </div>
                      </td>
                      <td className="p-4 font-display font-bold text-neon-gold">
                        {formatMoney(req.amount)}
                      </td>
                      <td className="p-4 text-sm text-white/60">
                        {req.bank_name && (
                          <>
                            {req.bank_name} {req.account_number}
                            {req.account_holder && <span className="block text-xs">({req.account_holder})</span>}
                          </>
                        )}
                        {!req.bank_name && '-'}
                      </td>
                      <td className="p-4">
                        <Badge 
                          variant={
                            req.status === 'COMPLETED' ? 'success' : 
                            req.status === 'REJECTED' ? 'destructive' : 
                            'warning'
                          }
                        >
                          {req.status === 'COMPLETED' ? '완료' : 
                           req.status === 'REJECTED' ? '거절' : '대기'}
                        </Badge>
                      </td>
                      <td className="p-4 text-sm text-white/60">
                        {formatDate(req.created_at)}
                      </td>
                      <td className="p-4">
                        {req.status === 'PENDING' ? (
                          <div className="flex justify-end gap-1">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="text-neon-green hover:bg-neon-green/20" 
                              onClick={() => handleAction(req, 'approve')}
                              disabled={processing === req.id}
                            >
                              {processing === req.id ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                              ) : (
                                <CheckCircle className="w-5 h-5" />
                              )}
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="text-neon-red hover:bg-neon-red/20" 
                              onClick={() => handleAction(req, 'reject')}
                              disabled={processing === req.id}
                            >
                              <XCircle className="w-5 h-5" />
                            </Button>
                          </div>
                        ) : (
                          <div className="text-right text-xs text-white/40">
                            {req.processed_at && formatDate(req.processed_at)}
                          </div>
                        )}
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 페이지네이션 */}
      {pagination.totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page <= 1}
            onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
          >
            이전
          </Button>
          <span className="px-4 py-2 text-white/60">
            {pagination.page} / {pagination.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
          >
            다음
          </Button>
        </div>
      )}

      {/* 확인 다이얼로그 */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="bg-game-card border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white">
              {action === 'approve' ? '요청 승인' : '요청 거절'}
            </DialogTitle>
            <DialogDescription>
              {selectedReq && (
                <div className="space-y-2 mt-2">
                  <p>
                    <span className="text-white">{selectedReq.nickname}</span>님의 
                    <span className={selectedReq.type === 'DEPOSIT' ? ' text-neon-green' : ' text-neon-red'}>
                      {selectedReq.type === 'DEPOSIT' ? ' 충전' : ' 출금'}
                    </span> 요청
                  </p>
                  <p className="text-2xl font-display font-bold text-neon-gold">
                    {formatMoney(selectedReq.amount)}
                  </p>
                  {selectedReq.bank_name && (
                    <p className="text-sm text-white/60">
                      {selectedReq.bank_name} {selectedReq.account_number}
                      {selectedReq.account_holder && ` (${selectedReq.account_holder})`}
                    </p>
                  )}
                  <p className="text-sm mt-4">
                    {action === 'approve' 
                      ? '이 요청을 승인하시겠습니까?' 
                      : '이 요청을 거절하시겠습니까?'}
                  </p>
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 mt-4">
            <Button 
              variant="outline" 
              className="flex-1" 
              onClick={() => setShowDialog(false)}
              disabled={processing !== null}
            >
              취소
            </Button>
            <Button 
              variant={action === 'approve' ? 'neonGreen' : 'destructive'} 
              className="flex-1" 
              onClick={confirmAction}
              disabled={processing !== null}
            >
              {processing !== null ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              {action === 'approve' ? '승인' : '거절'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
