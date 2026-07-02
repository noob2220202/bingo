"use client";
import { toast } from "@/store/toastStore";

import { useEffect, useState, useCallback } from "react";
import { Bell, Plus, Edit, Trash2, Users, User, Megaphone, Gift, AlertCircle, ExternalLink, RefreshCw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate } from "@/lib/utils";

interface Notification {
  id: number;
  type: string;
  title: string;
  message: string;
  link_url: string | null;
  target_type: string;
  target_user_id: string | null;
  target_nickname: string | null;
  is_active: number;
  read_count: number;
  created_at: string;
}

const notificationTypes = [
  { value: 'NOTICE', label: '공지', icon: Megaphone, color: 'cyan' },
  { value: 'EVENT', label: '이벤트', icon: Gift, color: 'green' },
  { value: 'SYSTEM', label: '시스템', icon: AlertCircle, color: 'yellow' },
  { value: 'PERSONAL', label: '개인', icon: User, color: 'purple' },
];

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingNotification, setEditingNotification] = useState<Notification | null>(null);
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');
  
  const [form, setForm] = useState({
    type: 'NOTICE',
    title: '',
    message: '',
    linkUrl: '',
    targetType: 'ALL',
    targetUserId: '',
  });

  const loadNotifications = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/notifications');
      const data = await response.json();
      if (data.success) {
        setNotifications(data.notifications);
      }
    } catch (error) {
      console.error('Failed to load notifications:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const resetForm = () => {
    setForm({
      type: 'NOTICE',
      title: '',
      message: '',
      linkUrl: '',
      targetType: 'ALL',
      targetUserId: '',
    });
    setEditingNotification(null);
  };

  const handleSubmit = async () => {
    if (!form.title || !form.message) {
      toast.warning('제목과 내용을 입력해주세요.');
      return;
    }

    if (form.targetType === 'USER' && !form.targetUserId) {
      toast.warning('대상 사용자 ID를 입력해주세요.');
      return;
    }

    try {
      const url = '/api/admin/notifications';
      const method = editingNotification ? 'PUT' : 'POST';
      const body = editingNotification 
        ? { ...form, id: editingNotification.id }
        : form;

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        resetForm();
        loadNotifications();
        toast.success(editingNotification ? '알림이 수정되었습니다.' : '알림이 생성되었습니다.');
      } else {
        toast.error(data.error || '처리에 실패했습니다.');
      }
    } catch (error) {
      console.error('Submit error:', error);
      toast.error('처리 중 오류가 발생했습니다.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('이 알림을 삭제하시겠습니까?')) return;

    try {
      const response = await fetch(`/api/admin/notifications?id=${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();
      if (data.success) {
        loadNotifications();
      } else {
        toast.error(data.error || '삭제에 실패했습니다.');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('삭제 중 오류가 발생했습니다.');
    }
  };

  const handleToggleActive = async (notification: Notification) => {
    try {
      const response = await fetch('/api/admin/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: notification.id,
          type: notification.type,
          title: notification.title,
          message: notification.message,
          linkUrl: notification.link_url,
          targetType: notification.target_type,
          targetUserId: notification.target_user_id,
          isActive: !notification.is_active,
        }),
      });

      const data = await response.json();
      if (data.success) {
        loadNotifications();
      }
    } catch (error) {
      console.error('Toggle error:', error);
    }
  };

  const handleEdit = (notification: Notification) => {
    setEditingNotification(notification);
    setForm({
      type: notification.type,
      title: notification.title,
      message: notification.message,
      linkUrl: notification.link_url || '',
      targetType: notification.target_type,
      targetUserId: notification.target_user_id || '',
    });
    setShowModal(true);
  };

  const getTypeInfo = (type: string) => {
    return notificationTypes.find(t => t.value === type) || notificationTypes[0];
  };

  const filteredNotifications = notifications.filter(n => {
    if (filter === 'active') return n.is_active;
    if (filter === 'inactive') return !n.is_active;
    return true;
  });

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
          <h1 className="text-3xl font-display font-bold text-white mb-2">알림 관리</h1>
          <p className="text-white/60">회원에게 전송할 알림을 관리합니다.</p>
        </div>
        <div className="flex gap-2">
          <Button 
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="bg-neon-cyan hover:bg-neon-cyan/80 text-black"
          >
            <Plus className="w-4 h-4 mr-2" />새 알림
          </Button>
          <Button variant="outline" size="sm" onClick={loadNotifications}>
            <RefreshCw className="w-4 h-4 mr-2" />새로고침
          </Button>
        </div>
      </div>

      {/* 통계 카드 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-white/10">
                <Bell className="w-5 h-5 text-neon-cyan" />
              </div>
              <div>
                <p className="text-white/60 text-sm">전체 알림</p>
                <p className="text-2xl font-bold text-white">{notifications.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/20">
                <Bell className="w-5 h-5 text-green-400" />
              </div>
              <div>
                <p className="text-white/60 text-sm">활성 알림</p>
                <p className="text-2xl font-bold text-green-400">
                  {notifications.filter(n => n.is_active).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/20">
                <Users className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <p className="text-white/60 text-sm">전체 대상</p>
                <p className="text-2xl font-bold text-blue-400">
                  {notifications.filter(n => n.target_type === 'ALL').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-black/40 border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/20">
                <User className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <p className="text-white/60 text-sm">개인 대상</p>
                <p className="text-2xl font-bold text-purple-400">
                  {notifications.filter(n => n.target_type === 'USER').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 필터 */}
      <div className="flex gap-2 mb-6">
        {[
          { key: 'all', label: '전체' },
          { key: 'active', label: '활성' },
          { key: 'inactive', label: '비활성' },
        ].map(f => (
          <Button 
            key={f.key} 
            variant={filter === f.key ? 'default' : 'outline'} 
            size="sm"
            onClick={() => setFilter(f.key as typeof filter)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      {/* 알림 목록 */}
      <Card className="bg-black/40 border-white/10">
        <CardContent className="p-0">
          {filteredNotifications.length === 0 ? (
            <div className="text-center py-12 text-white/40">
              등록된 알림이 없습니다.
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {filteredNotifications.map((notification) => {
                const typeInfo = getTypeInfo(notification.type);
                const TypeIcon = typeInfo.icon;
                
                return (
                  <div
                    key={notification.id}
                    className={`p-4 ${!notification.is_active ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 flex-1">
                        <div className={`p-2 rounded-lg ${
                          typeInfo.color === 'cyan' ? 'bg-cyan-500/20' :
                          typeInfo.color === 'green' ? 'bg-green-500/20' :
                          typeInfo.color === 'yellow' ? 'bg-yellow-500/20' :
                          'bg-purple-500/20'
                        }`}>
                          <TypeIcon className={`w-5 h-5 ${
                            typeInfo.color === 'cyan' ? 'text-cyan-400' :
                            typeInfo.color === 'green' ? 'text-green-400' :
                            typeInfo.color === 'yellow' ? 'text-yellow-400' :
                            'text-purple-400'
                          }`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h3 className="font-semibold text-white">{notification.title}</h3>
                            <Badge variant="secondary" className="text-xs">
                              {typeInfo.label}
                            </Badge>
                            {notification.target_type === 'USER' ? (
                              <Badge className="text-xs bg-purple-500/20 text-purple-400 border-0">
                                {notification.target_nickname || notification.target_user_id}
                              </Badge>
                            ) : (
                              <Badge className="text-xs bg-blue-500/20 text-blue-400 border-0">
                                전체
                              </Badge>
                            )}
                            {!notification.is_active && (
                              <Badge variant="outline" className="text-xs">비활성</Badge>
                            )}
                          </div>
                          <p className="text-sm text-white/70 mb-2 break-words">{notification.message}</p>
                          {notification.link_url && (
                            <div className="flex items-center gap-1 text-xs text-neon-cyan mb-2">
                              <ExternalLink className="w-3 h-3" />
                              <span className="truncate">{notification.link_url}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-4 text-xs text-white/40">
                            <span>읽음: {notification.read_count}명</span>
                            <span>{formatDate(notification.created_at)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleActive(notification)}
                          className={notification.is_active ? 'text-green-400 hover:text-green-300' : 'text-white/40 hover:text-white'}
                        >
                          {notification.is_active ? '비활성화' : '활성화'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(notification)}
                          className="text-white/40 hover:text-white"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(notification.id)}
                          className="text-white/40 hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 알림 생성/수정 모달 */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingNotification ? '알림 수정' : '새 알림 생성'}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* 알림 종류 */}
            <div>
              <label className="block text-sm text-white/60 mb-2">알림 종류</label>
              <div className="grid grid-cols-4 gap-2">
                {notificationTypes.map((type) => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.value}
                      onClick={() => setForm({ ...form, type: type.value })}
                      className={`p-3 rounded-lg border text-center transition-all ${
                        form.type === type.value
                          ? 'border-neon-cyan bg-neon-cyan/10'
                          : 'border-white/10 hover:border-white/30'
                      }`}
                    >
                      <Icon className={`w-5 h-5 mx-auto mb-1 ${
                        type.color === 'cyan' ? 'text-cyan-400' :
                        type.color === 'green' ? 'text-green-400' :
                        type.color === 'yellow' ? 'text-yellow-400' :
                        'text-purple-400'
                      }`} />
                      <span className="text-xs text-white/80">{type.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 대상 선택 */}
            <div>
              <label className="block text-sm text-white/60 mb-2">대상</label>
              <div className="flex gap-2 mb-2">
                <Button
                  type="button"
                  variant={form.targetType === 'ALL' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setForm({ ...form, targetType: 'ALL', targetUserId: '' })}
                >
                  <Users className="w-4 h-4 mr-1" />전체
                </Button>
                <Button
                  type="button"
                  variant={form.targetType === 'USER' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setForm({ ...form, targetType: 'USER' })}
                >
                  <User className="w-4 h-4 mr-1" />특정 회원
                </Button>
              </div>
              {form.targetType === 'USER' && (
                <Input
                  placeholder="회원 ID 입력"
                  value={form.targetUserId}
                  onChange={(e) => setForm({ ...form, targetUserId: e.target.value })}
                />
              )}
            </div>

            {/* 제목 */}
            <div>
              <label className="block text-sm text-white/60 mb-2">제목</label>
              <Input
                placeholder="알림 제목"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            {/* 내용 */}
            <div>
              <label className="block text-sm text-white/60 mb-2">내용</label>
              <textarea
                className="w-full h-24 px-3 py-2 bg-black/40 border border-white/10 rounded-lg text-white placeholder:text-white/40 focus:outline-none focus:border-neon-cyan resize-none"
                placeholder="알림 내용을 입력하세요..."
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
              />
            </div>

            {/* 링크 */}
            <div>
              <label className="block text-sm text-white/60 mb-2">링크 (선택)</label>
              <Input
                placeholder="https://..."
                value={form.linkUrl}
                onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
              />
            </div>

            {/* 버튼 */}
            <div className="flex gap-2 pt-4">
              <Button variant="outline" className="flex-1" onClick={() => setShowModal(false)}>
                취소
              </Button>
              <Button className="flex-1 bg-neon-cyan hover:bg-neon-cyan/80 text-black" onClick={handleSubmit}>
                {editingNotification ? '수정' : '생성'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
