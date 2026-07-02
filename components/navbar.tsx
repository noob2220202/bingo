"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { 
  Home, 
  Gamepad2, 
  Wallet, 
  User, 
  LogOut, 
  Menu, 
  X,
  Bell,
  Shield,
  Megaphone,
  Gift,
  AlertCircle,
  ExternalLink,
  Check,
  CheckCheck,
  Plus,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useUserStore } from "@/store/userStore";
import { formatMoney } from "@/lib/utils";

interface Notification {
  id: number;
  type: string;
  title: string;
  message: string;
  link_url: string | null;
  is_read: number;
  created_at: string;
}

export function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoggedIn, logout, fetchUser } = useUserStore();

  // 마운트 시 사용자 정보 가져오기 (새로고침 시 로그인 유지)
  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  // 알림 목록 가져오기
  useEffect(() => {
    if (isLoggedIn) {
      loadNotifications();
      // 30초마다 알림 새로고침
      const interval = setInterval(loadNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [isLoggedIn]);

  const loadNotifications = async () => {
    try {
      const response = await fetch('/api/notifications');
      const data = await response.json();
      if (data.success) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      }
    } catch (error) {
      console.error('Failed to load notifications:', error);
    }
  };

  // 알림 읽음 처리
  const markAsRead = async (notificationId: number) => {
    try {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId }),
      });
      loadNotifications();
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  // 모든 알림 읽음 처리
  const markAllAsRead = async () => {
    try {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      });
      loadNotifications();
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  };

  // 알림 클릭 처리
  const handleNotificationClick = (notification: Notification) => {
    markAsRead(notification.id);
    if (notification.link_url) {
      setShowNotifications(false);
      router.push(notification.link_url);
    }
  };

  // 알림 아이콘 가져오기
  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'EVENT': return <Gift className="w-4 h-4 text-green-400" />;
      case 'SYSTEM': return <AlertCircle className="w-4 h-4 text-yellow-400" />;
      case 'PERSONAL': return <User className="w-4 h-4 text-purple-400" />;
      default: return <Megaphone className="w-4 h-4 text-blue-400" />;
    }
  };

  // 관리자 페이지, 로그인, 회원가입에서는 네비바 숨김
  if (pathname.startsWith('/admin') || pathname === '/login' || pathname === '/register') {
    return null;
  }

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  const navItems = [
    { href: '/', label: '메인', icon: Home },
    { href: '/lobby', label: '게임방', icon: Gamepad2 },
    { href: '/events', label: '이벤트/공지', icon: Megaphone },
    { href: '/charge', label: '충전', icon: Plus },
    { href: '/withdraw', label: '환전', icon: Wallet },
  ];

  // 관리자인 경우 관리자 페이지 링크 추가
  const isAdmin = user?.role === 'ADMIN';
  
  // 총판인 경우 총판 페이지 링크 추가
  const isDistributor = user?.isDistributor || user?.role === 'DISTRIBUTOR';

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/[0.07] bg-[#04050d]/70 backdrop-blur-2xl shadow-[0_8px_32px_-12px_rgba(0,0,0,0.8)]">
      {/* 하단 그라데이션 라인 */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-neon-cyan/40 to-transparent" />
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          {/* 로고 */}
          <Link href="/" className="group flex items-center gap-2.5">
            <div className="relative">
              <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-neon-cyan to-neon-magenta blur-md opacity-50 group-hover:opacity-90 transition-opacity" />
              <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-neon-cyan to-neon-magenta flex items-center justify-center shadow-inner">
                <span className="text-xl font-display font-black text-game-dark">B</span>
              </div>
            </div>
            <span className="text-xl font-display font-bold text-white hidden sm:block tracking-wide">
              BINGO<span className="text-gradient-animated">BLITZ</span>
            </span>
          </Link>

          {/* 데스크톱 네비게이션 */}
          <div className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-2 px-4 py-2 rounded-full transition-all duration-300 ${
                    isActive
                      ? 'bg-neon-cyan/15 text-neon-cyan shadow-[0_0_20px_-6px_rgba(0,245,255,0.5),inset_0_1px_0_rgba(255,255,255,0.08)] border border-neon-cyan/30'
                      : 'text-white/60 hover:text-white hover:bg-white/[0.07] border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="font-medium">{item.label}</span>
                </Link>
              );
            })}
            
            {/* 관리자 버튼 */}
            {isAdmin && (
              <Link
                href="/admin"
                className="flex items-center gap-2 px-4 py-2 rounded-lg transition-all duration-300 bg-pink-500/20 text-pink-400 hover:bg-pink-500/30"
              >
                <Shield className="w-4 h-4" />
                <span className="font-medium">관리자</span>
              </Link>
            )}
            
            {/* 총판 버튼 */}
            {isDistributor && (
              <Link
                href="/distributor"
                className="flex items-center gap-2 px-4 py-2 rounded-lg transition-all duration-300 bg-amber-500/20 text-amber-400 hover:bg-amber-500/30"
              >
                <Building2 className="w-4 h-4" />
                <span className="font-medium">총판</span>
              </Link>
            )}
          </div>

          {/* 우측 영역 */}
          <div className="flex items-center gap-3">
            {isLoggedIn && user ? (
              <>
                {/* 잔액 표시 */}
                <div className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full bg-neon-gold/[0.08] border border-neon-gold/25 shadow-[0_0_20px_-8px_rgba(255,215,0,0.5)]">
                  <Wallet className="w-4 h-4 text-neon-gold" />
                  <span className="font-display font-bold text-neon-gold tracking-wide">
                    {formatMoney(user.balance)}
                  </span>
                </div>

                {/* 알림 */}
                <div className="relative">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="relative"
                    onClick={() => setShowNotifications(!showNotifications)}
                  >
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-neon-red rounded-full text-[10px] flex items-center justify-center font-bold">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </Button>
                  
                  {/* 알림 드롭다운 */}
                  {showNotifications && (
                    <div className="absolute right-0 top-12 w-80 glass-card rounded-xl shadow-2xl z-50 overflow-hidden">
                      <div className="p-3 border-b border-white/10 flex items-center justify-between">
                        <h3 className="font-bold text-white">알림</h3>
                        {unreadCount > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={markAllAsRead}
                            className="text-xs text-cyan-400 hover:text-cyan-300"
                          >
                            <CheckCheck className="w-3 h-3 mr-1" />
                            모두 읽음
                          </Button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-white/40">
                            알림이 없습니다
                          </div>
                        ) : (
                          notifications.slice(0, 10).map((notif) => (
                            <div 
                              key={notif.id} 
                              onClick={() => handleNotificationClick(notif)}
                              className={`p-3 border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer ${
                                !notif.is_read ? 'bg-cyan-500/5' : ''
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <div className="mt-0.5">
                                  {getNotificationIcon(notif.type)}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <p className={`text-sm font-medium ${!notif.is_read ? 'text-white' : 'text-white/70'}`}>
                                      {notif.title}
                                    </p>
                                    {!notif.is_read && (
                                      <span className="w-2 h-2 bg-cyan-400 rounded-full flex-shrink-0" />
                                    )}
                                  </div>
                                  <p className="text-xs text-white/50 mt-0.5 line-clamp-2">{notif.message}</p>
                                  <div className="flex items-center gap-2 mt-1">
                                    <span className="text-xs text-white/30">
                                      {new Date(notif.created_at).toLocaleDateString('ko-KR')}
                                    </span>
                                    {notif.link_url && (
                                      <ExternalLink className="w-3 h-3 text-cyan-400" />
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="p-2 border-t border-white/10">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="w-full text-white/60 hover:text-white"
                          onClick={() => setShowNotifications(false)}
                        >
                          닫기
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 유저 메뉴 */}
                <div className="flex items-center gap-2">
                  <div className="hidden sm:block text-right">
                    <p className="text-sm font-medium text-white">{user.nickname}</p>
                    <Badge variant={user.role === 'VIP' ? 'gold' : user.role === 'ADMIN' ? 'magenta' : 'secondary'} className="text-[10px]">
                      {user.role}
                    </Badge>
                  </div>
                  <Button variant="ghost" size="icon" onClick={handleLogout}>
                    <LogOut className="w-5 h-5" />
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login">
                  <Button variant="ghost">로그인</Button>
                </Link>
                <Link href="/register">
                  <Button variant="neonCyan">회원가입</Button>
                </Link>
              </div>
            )}

            {/* 모바일 메뉴 버튼 */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>

        {/* 모바일 메뉴 */}
        {isMobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-white/10">
            <div className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-300 ${
                      isActive
                        ? 'bg-neon-cyan/20 text-neon-cyan'
                        : 'text-white/70 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="font-medium">{item.label}</span>
                  </Link>
                );
              })}
              
              {/* 모바일 관리자 버튼 */}
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg bg-pink-500/20 text-pink-400"
                >
                  <Shield className="w-5 h-5" />
                  <span className="font-medium">관리자 페이지</span>
                </Link>
              )}
              
              {/* 모바일 총판 버튼 */}
              {isDistributor && (
                <Link
                  href="/distributor"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg bg-amber-500/20 text-amber-400"
                >
                  <Building2 className="w-5 h-5" />
                  <span className="font-medium">총판 페이지</span>
                </Link>
              )}
              
              {isLoggedIn && user && (
                <div className="mt-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between px-4 py-2">
                    <span className="text-white/60">잔액</span>
                    <span className="font-display font-bold text-neon-gold">
                      {formatMoney(user.balance)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
