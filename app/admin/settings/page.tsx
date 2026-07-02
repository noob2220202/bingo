"use client";

import { useEffect, useState, useCallback } from "react";
import { Settings, Save, RefreshCw, Loader2, Volume2, Clock, Percent, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface SettingsData {
  commission_rate: string;
  bonus_time_enabled: string;
  bonus_time_threshold: string;
  bgm_enabled: string;
  bgm_volume: string;
  shuffle_duration: string;
  draw_interval: string;
  ad_duration: string;
  countdown_duration: string;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<SettingsData>({
    commission_rate: '20',
    bonus_time_enabled: 'true',
    bonus_time_threshold: '120',
    bgm_enabled: 'true',
    bgm_volume: '50',
    shuffle_duration: '60',
    draw_interval: '2500',
    ad_duration: '15',
    countdown_duration: '5',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/settings');
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setSettings(prev => ({ ...prev, ...data.settings }));
        }
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });

      if (response.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } catch (error) {
      console.error('Failed to save settings:', error);
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = (key: keyof SettingsData, value: string) => {
    setSettings(prev => ({ ...prev, [key]: value }));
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
          <h1 className="text-3xl font-display font-bold text-white mb-2">사이트 설정</h1>
          <p className="text-white/60">게임 및 사이트 설정을 관리합니다.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={loadSettings}>
            <RefreshCw className="w-4 h-4 mr-2" />새로고침
          </Button>
          <Button variant="neonCyan" size="sm" onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            {saved ? '저장됨!' : '저장'}
          </Button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* 게임 설정 */}
        <Card className="bg-black/40 border-white/10">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Clock className="w-5 h-5" />게임 타이밍 설정
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm text-white/60 mb-2">
                셔플 시간 (초) - 배팅 가능 시간
              </label>
              <Input
                type="number"
                value={settings.shuffle_duration}
                onChange={(e) => updateSetting('shuffle_duration', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-2">
                추첨 간격 (밀리초) - 숫자 추첨 간격
              </label>
              <Input
                type="number"
                value={settings.draw_interval}
                onChange={(e) => updateSetting('draw_interval', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-2">
                광고 시간 (초) - 결과 발표 후 대기
              </label>
              <Input
                type="number"
                value={settings.ad_duration}
                onChange={(e) => updateSetting('ad_duration', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-2">
                카운트다운 (초) - 다음 라운드 전 대기
              </label>
              <Input
                type="number"
                value={settings.countdown_duration}
                onChange={(e) => updateSetting('countdown_duration', e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* 수수료 설정 */}
        <Card className="bg-black/40 border-white/10">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Percent className="w-5 h-5" />수수료 설정
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm text-white/60 mb-2">
                수수료율 (%)
              </label>
              <Input
                type="number"
                value={settings.commission_rate}
                onChange={(e) => updateSetting('commission_rate', e.target.value)}
                min="0"
                max="100"
              />
              <p className="text-xs text-white/40 mt-1">
                승자에게 지급되는 상금에서 차감되는 비율
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 보너스 타임 설정 */}
        <Card className="bg-black/40 border-white/10">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Zap className="w-5 h-5" />보너스 타임 설정
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm text-white/60">보너스 타임 활성화</label>
              <button
                onClick={() => updateSetting('bonus_time_enabled', 
                  settings.bonus_time_enabled === 'true' ? 'false' : 'true'
                )}
                className={`w-12 h-6 rounded-full transition-colors ${
                  settings.bonus_time_enabled === 'true' 
                    ? 'bg-neon-cyan' 
                    : 'bg-white/20'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.bonus_time_enabled === 'true' 
                    ? 'translate-x-6' 
                    : 'translate-x-0.5'
                }`} />
              </button>
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-2">
                보너스 타임 기준 (초)
              </label>
              <Input
                type="number"
                value={settings.bonus_time_threshold}
                onChange={(e) => updateSetting('bonus_time_threshold', e.target.value)}
                disabled={settings.bonus_time_enabled !== 'true'}
              />
              <p className="text-xs text-white/40 mt-1">
                3줄 빙고가 이 시간 전에 나오면 남은 시간이 다음 배팅 시간에 추가됨
              </p>
            </div>
          </CardContent>
        </Card>

        {/* BGM 설정 */}
        <Card className="bg-black/40 border-white/10">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Volume2 className="w-5 h-5" />BGM 설정
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm text-white/60">BGM 활성화</label>
              <button
                onClick={() => updateSetting('bgm_enabled', 
                  settings.bgm_enabled === 'true' ? 'false' : 'true'
                )}
                className={`w-12 h-6 rounded-full transition-colors ${
                  settings.bgm_enabled === 'true' 
                    ? 'bg-neon-cyan' 
                    : 'bg-white/20'
                }`}
              >
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  settings.bgm_enabled === 'true' 
                    ? 'translate-x-6' 
                    : 'translate-x-0.5'
                }`} />
              </button>
            </div>
            <div>
              <label className="block text-sm text-white/60 mb-2">
                기본 볼륨 (0-100)
              </label>
              <Input
                type="number"
                value={settings.bgm_volume}
                onChange={(e) => updateSetting('bgm_volume', e.target.value)}
                min="0"
                max="100"
                disabled={settings.bgm_enabled !== 'true'}
              />
            </div>
            <p className="text-xs text-white/40">
              BGM 파일: /public/sounds/bgm.mp3 에 배치하세요
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
