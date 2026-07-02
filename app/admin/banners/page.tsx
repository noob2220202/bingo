"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { Image as ImageIcon, Plus, Trash2, Link, Eye, EyeOff, RefreshCw, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface Banner {
  id: number;
  position: string;
  imageUrl: string;
  linkUrl: string;
  isActive: boolean;
  sortOrder: number;
}

const POSITIONS = [
  { key: 'left', label: '좌측', description: '메인 페이지 좌측 영역' },
  { key: 'bottom', label: '하단', description: '메인 페이지 하단 영역' },
  { key: 'lobby', label: '로비', description: '로비 페이지' },
  { key: 'game', label: '게임방', description: '게임방 내부' },
];

export default function AdminBannersPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedPosition, setSelectedPosition] = useState('left');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadBanners = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/banners');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setBanners(data.banners);
        }
      }
    } catch (error) {
      console.error('Failed to load banners:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBanners();
  }, [loadBanners]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('position', selectedPosition);
      formData.append('linkUrl', newLinkUrl);

      const response = await fetch('/api/admin/banners', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setBanners([...banners, data.banner]);
          setNewLinkUrl('');
        }
      }
    } catch (error) {
      console.error('Failed to upload banner:', error);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const toggleActive = async (id: number, isActive: boolean) => {
    try {
      const formData = new FormData();
      formData.append('id', String(id));
      formData.append('isActive', String(!isActive));

      const response = await fetch('/api/admin/banners', {
        method: 'PATCH',
        body: formData,
      });

      if (response.ok) {
        setBanners(banners.map(b => 
          b.id === id ? { ...b, isActive: !isActive } : b
        ));
      }
    } catch (error) {
      console.error('Failed to toggle banner:', error);
    }
  };

  const deleteBanner = async (id: number) => {
    if (!confirm('정말 삭제하시겠습니까?')) return;

    try {
      const response = await fetch(`/api/admin/banners?id=${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setBanners(banners.filter(b => b.id !== id));
      }
    } catch (error) {
      console.error('Failed to delete banner:', error);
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
          <h1 className="text-3xl font-display font-bold text-white mb-2">광고 배너 관리</h1>
          <p className="text-white/60">사이트에 표시될 광고 배너를 관리합니다.</p>
        </div>
        <Button variant="outline" size="sm" onClick={loadBanners}>
          <RefreshCw className="w-4 h-4 mr-2" />새로고침
        </Button>
      </div>

      {/* 배너 추가 */}
      <Card className="mb-8 bg-black/40 border-white/10">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <Plus className="w-5 h-5" />새 배너 추가
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm text-white/60 mb-2">위치</label>
              <select
                value={selectedPosition}
                onChange={(e) => setSelectedPosition(e.target.value)}
                className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-lg text-white"
              >
                {POSITIONS.map(p => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-2">링크 URL (선택)</label>
              <Input
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm text-white/60 mb-2">이미지</label>
              <div className="flex gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUpload}
                  className="hidden"
                />
                <Button
                  variant="neonCyan"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="flex-1"
                >
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Upload className="w-4 h-4 mr-2" />
                  )}
                  이미지 업로드
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 위치별 배너 목록 */}
      {POSITIONS.map(position => {
        const positionBanners = banners.filter(b => b.position === position.key);
        return (
          <Card key={position.key} className="mb-6 bg-black/40 border-white/10">
            <CardHeader>
              <CardTitle className="text-white flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <ImageIcon className="w-5 h-5" />
                  {position.label} 배너
                  <span className="text-sm text-white/40 font-normal">
                    ({position.description})
                  </span>
                </span>
                <Badge variant="outline">{positionBanners.length}개</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {positionBanners.length === 0 ? (
                <div className="text-center py-8 text-white/40">
                  등록된 배너가 없습니다
                </div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {positionBanners.map((banner, i) => (
                    <motion.div
                      key={banner.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className={cn(
                        "relative rounded-lg overflow-hidden border",
                        banner.isActive ? "border-neon-cyan/50" : "border-white/10 opacity-50"
                      )}
                    >
                      <div className="aspect-video bg-black/20">
                        <img
                          src={banner.imageUrl}
                          alt={`Banner ${banner.id}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-3 bg-black/40">
                        {banner.linkUrl && (
                          <div className="flex items-center gap-1 text-xs text-white/40 mb-2 truncate">
                            <Link className="w-3 h-3" />
                            {banner.linkUrl}
                          </div>
                        )}
                        <div className="flex gap-2">
                          <Button
                            variant={banner.isActive ? "outline" : "neonGreen"}
                            size="sm"
                            className="flex-1"
                            onClick={() => toggleActive(banner.id, banner.isActive)}
                          >
                            {banner.isActive ? (
                              <><EyeOff className="w-3 h-3 mr-1" />숨김</>
                            ) : (
                              <><Eye className="w-3 h-3 mr-1" />표시</>
                            )}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => deleteBanner(banner.id)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
