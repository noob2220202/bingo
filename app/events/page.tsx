"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Megaphone, Gift, X, Calendar, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  created_at: string;
  views: number;
}

export default function EventsPage() {
  const [activeTab, setActiveTab] = useState<'EVENT' | 'NOTICE'>('EVENT');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [showModal, setShowModal] = useState(false);

  // 이벤트/공지 목록 로드
  useEffect(() => {
    loadEvents();
  }, [activeTab]);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/events?type=${activeTab}`);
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

  // 상세 보기
  const handleViewDetail = async (event: EventItem) => {
    setSelectedEvent(event);
    setShowModal(true);
    
    // 조회수 증가
    try {
      await fetch(`/api/events/${event.id}/view`, { method: 'POST' });
    } catch (error) {
      console.error('Failed to increment views:', error);
    }
  };

  return (
    <div className="min-h-screen cyber-grid-bg py-8 pt-24">
      <div className="container mx-auto px-4">
        {/* 헤더 */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">이벤트 & 공지사항</h1>
          <p className="text-white/60">최신 이벤트와 공지사항을 확인하세요</p>
        </div>

        {/* 탭 */}
        <div className="flex justify-center gap-2 mb-8">
          <Button
            variant={activeTab === 'EVENT' ? 'neonCyan' : 'outline'}
            size="lg"
            onClick={() => setActiveTab('EVENT')}
            className={cn(
              "flex items-center gap-2",
              activeTab !== 'EVENT' && 'border-white/20 text-white hover:bg-white/10'
            )}
          >
            <Gift className="w-5 h-5" />
            이벤트
          </Button>
          <Button
            variant={activeTab === 'NOTICE' ? 'neonCyan' : 'outline'}
            size="lg"
            onClick={() => setActiveTab('NOTICE')}
            className={cn(
              "flex items-center gap-2",
              activeTab !== 'NOTICE' && 'border-white/20 text-white hover:bg-white/10'
            )}
          >
            <Megaphone className="w-5 h-5" />
            공지사항
          </Button>
        </div>

        {/* 콘텐츠 */}
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-64 bg-white/5 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-6xl mb-4">{activeTab === 'EVENT' ? '🎁' : '📢'}</div>
            <p className="text-white/60 text-lg">
              {activeTab === 'EVENT' ? '진행 중인 이벤트가 없습니다.' : '공지사항이 없습니다.'}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence mode="popLayout">
              {events.map((event, i) => (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card 
                    className="bg-black/40 border-white/10 overflow-hidden cursor-pointer transition-all hover:scale-[1.02] hover:border-cyan-500/50"
                    onClick={() => handleViewDetail(event)}
                  >
                    {/* 이미지 */}
                    <div className="relative h-48 bg-gradient-to-br from-cyan-500/20 to-pink-500/20 overflow-hidden">
                      {event.image_url ? (
                        <img 
                          src={event.image_url} 
                          alt={event.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="text-6xl">
                            {activeTab === 'EVENT' ? '🎁' : '📢'}
                          </span>
                        </div>
                      )}
                      <Badge 
                        className={cn(
                          "absolute top-3 left-3",
                          activeTab === 'EVENT' ? 'bg-green-500' : 'bg-blue-500'
                        )}
                      >
                        {activeTab === 'EVENT' ? '이벤트' : '공지'}
                      </Badge>
                    </div>
                    
                    <CardContent className="p-4">
                      <h3 className="font-bold text-white text-lg mb-2 line-clamp-2">
                        {event.title}
                      </h3>
                      <div className="flex items-center justify-between text-sm text-white/40">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {new Date(event.created_at).toLocaleDateString('ko-KR')}
                        </div>
                        <div className="flex items-center gap-1">
                          <Eye className="w-4 h-4" />
                          {event.views || 0}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* 상세 모달 */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="bg-gray-900 border-white/10 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              {selectedEvent?.type === 'EVENT' ? (
                <Gift className="w-5 h-5 text-green-400" />
              ) : (
                <Megaphone className="w-5 h-5 text-blue-400" />
              )}
              {selectedEvent?.title}
            </DialogTitle>
          </DialogHeader>
          
          {selectedEvent && (
            <div className="space-y-4">
              {/* 이미지 */}
              {selectedEvent.image_url && (
                <div className="rounded-lg overflow-hidden">
                  <img 
                    src={selectedEvent.image_url} 
                    alt={selectedEvent.title}
                    className="w-full object-cover"
                  />
                </div>
              )}
              
              {/* 메타 정보 */}
              <div className="flex items-center gap-4 text-sm text-white/60">
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {new Date(selectedEvent.created_at).toLocaleDateString('ko-KR')}
                </div>
                <div className="flex items-center gap-1">
                  <Eye className="w-4 h-4" />
                  조회 {selectedEvent.views || 0}
                </div>
              </div>
              
              {/* 내용 */}
              <div 
                className="prose prose-invert max-w-none"
                dangerouslySetInnerHTML={{ __html: selectedEvent.content }}
              />
              
              <Button 
                className="w-full bg-cyan-600 hover:bg-cyan-700"
                onClick={() => setShowModal(false)}
              >
                확인
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
