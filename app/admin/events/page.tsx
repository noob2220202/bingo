"use client";
import { toast } from "@/store/toastStore";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Edit, Trash2, Eye, EyeOff, Gift, Megaphone, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface EventItem {
  id: number;
  type: 'EVENT' | 'NOTICE';
  title: string;
  image_url: string | null;
  content: string;
  is_active: number;
  sort_order: number;
  views: number;
  created_at: string;
}

export default function AdminEventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'EVENT' | 'NOTICE'>('EVENT');
  const [showModal, setShowModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [formData, setFormData] = useState({
    type: 'EVENT' as 'EVENT' | 'NOTICE',
    title: '',
    image_url: '',
    content: '',
    is_active: 1,
    sort_order: 0,
  });

  useEffect(() => {
    loadEvents();
  }, [activeTab]);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/events?type=${activeTab}`);
      const data = await response.json();
      if (data.success) {
        setEvents(data.events);
      }
    } catch (error) {
      console.error('Failed to load events:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingEvent(null);
    setFormData({
      type: activeTab,
      title: '',
      image_url: '',
      content: '',
      is_active: 1,
      sort_order: 0,
    });
    setShowModal(true);
  };

  const handleEdit = (event: EventItem) => {
    setEditingEvent(event);
    setFormData({
      type: event.type,
      title: event.title,
      image_url: event.image_url || '',
      content: event.content,
      is_active: event.is_active,
      sort_order: event.sort_order,
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formData.title || !formData.content) {
      toast.warning('제목과 내용을 입력해주세요.');
      return;
    }

    try {
      const method = editingEvent ? 'PUT' : 'POST';
      const body = editingEvent 
        ? { id: editingEvent.id, ...formData }
        : formData;

      const response = await fetch('/api/admin/events', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        loadEvents();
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
      const response = await fetch(`/api/admin/events?id=${id}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        loadEvents();
      } else {
        toast.error(data.error || '삭제에 실패했습니다.');
      }
    } catch (error) {
      toast.error('삭제에 실패했습니다.');
    }
  };

  const handleToggleActive = async (event: EventItem) => {
    try {
      const response = await fetch('/api/admin/events', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: event.id,
          type: event.type,
          title: event.title,
          image_url: event.image_url,
          content: event.content,
          is_active: event.is_active ? 0 : 1,
          sort_order: event.sort_order,
        }),
      });
      const data = await response.json();
      if (data.success) {
        loadEvents();
      }
    } catch (error) {
      toast.error('상태 변경에 실패했습니다.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">이벤트/공지 관리</h1>
          <p className="text-white/60">이벤트와 공지사항을 관리합니다.</p>
        </div>
        <Button onClick={handleCreate} className="bg-cyan-600 hover:bg-cyan-700">
          <Plus className="w-4 h-4 mr-2" />
          새로 등록
        </Button>
      </div>

      {/* 탭 */}
      <div className="flex gap-2">
        <Button
          variant={activeTab === 'EVENT' ? 'neonCyan' : 'outline'}
          onClick={() => setActiveTab('EVENT')}
          className={activeTab !== 'EVENT' ? 'border-white/20 text-white' : ''}
        >
          <Gift className="w-4 h-4 mr-2" />
          이벤트
        </Button>
        <Button
          variant={activeTab === 'NOTICE' ? 'neonCyan' : 'outline'}
          onClick={() => setActiveTab('NOTICE')}
          className={activeTab !== 'NOTICE' ? 'border-white/20 text-white' : ''}
        >
          <Megaphone className="w-4 h-4 mr-2" />
          공지사항
        </Button>
      </div>

      {/* 목록 */}
      <Card className="bg-black/40 border-white/10">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-white/40">로딩 중...</div>
          ) : events.length === 0 ? (
            <div className="p-8 text-center text-white/40">
              등록된 {activeTab === 'EVENT' ? '이벤트' : '공지사항'}가 없습니다.
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left p-4 text-white/60 font-medium">순서</th>
                  <th className="text-left p-4 text-white/60 font-medium">제목</th>
                  <th className="text-left p-4 text-white/60 font-medium">조회수</th>
                  <th className="text-left p-4 text-white/60 font-medium">상태</th>
                  <th className="text-left p-4 text-white/60 font-medium">등록일</th>
                  <th className="text-right p-4 text-white/60 font-medium">관리</th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr key={event.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="p-4 text-white">{event.sort_order}</td>
                    <td className="p-4 text-white">
                      <div className="flex items-center gap-2">
                        {event.image_url && (
                          <img 
                            src={event.image_url} 
                            alt="" 
                            className="w-10 h-10 object-cover rounded"
                          />
                        )}
                        <span className="line-clamp-1">{event.title}</span>
                      </div>
                    </td>
                    <td className="p-4 text-white/60">{event.views}</td>
                    <td className="p-4">
                      <Badge className={event.is_active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}>
                        {event.is_active ? '활성' : '비활성'}
                      </Badge>
                    </td>
                    <td className="p-4 text-white/60">
                      {new Date(event.created_at).toLocaleDateString('ko-KR')}
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleToggleActive(event)}
                          className="hover:bg-white/10"
                        >
                          {event.is_active ? (
                            <EyeOff className="w-4 h-4 text-red-400" />
                          ) : (
                            <Eye className="w-4 h-4 text-green-400" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(event)}
                          className="hover:bg-white/10"
                        >
                          <Edit className="w-4 h-4 text-cyan-400" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(event.id)}
                          className="hover:bg-white/10"
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* 등록/수정 모달 */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingEvent ? '수정하기' : '새로 등록'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* 타입 */}
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">타입</label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={formData.type === 'EVENT' ? 'neonCyan' : 'outline'}
                  onClick={() => setFormData({ ...formData, type: 'EVENT' })}
                  className={formData.type !== 'EVENT' ? 'border-white/20 text-white' : ''}
                >
                  이벤트
                </Button>
                <Button
                  type="button"
                  variant={formData.type === 'NOTICE' ? 'neonCyan' : 'outline'}
                  onClick={() => setFormData({ ...formData, type: 'NOTICE' })}
                  className={formData.type !== 'NOTICE' ? 'border-white/20 text-white' : ''}
                >
                  공지사항
                </Button>
              </div>
            </div>

            {/* 제목 */}
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">제목</label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="제목을 입력하세요"
                className="bg-white/5 border-white/10"
              />
            </div>

            {/* 이미지 URL */}
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">이미지 URL (선택)</label>
              <Input
                value={formData.image_url}
                onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                placeholder="https://..."
                className="bg-white/5 border-white/10"
              />
            </div>

            {/* 내용 */}
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">내용 (HTML 지원)</label>
              <textarea
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="내용을 입력하세요. HTML 태그를 사용할 수 있습니다."
                rows={10}
                className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white resize-none"
              />
            </div>

            {/* 순서 */}
            <div>
              <label className="block text-sm font-medium text-white/60 mb-2">정렬 순서</label>
              <Input
                type="number"
                value={formData.sort_order}
                onChange={(e) => setFormData({ ...formData, sort_order: parseInt(e.target.value) || 0 })}
                className="bg-white/5 border-white/10 w-32"
              />
              <p className="text-xs text-white/40 mt-1">숫자가 작을수록 위에 표시됩니다.</p>
            </div>

            {/* 활성화 */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_active"
                checked={formData.is_active === 1}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked ? 1 : 0 })}
                className="w-4 h-4"
              />
              <label htmlFor="is_active" className="text-white">활성화</label>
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
