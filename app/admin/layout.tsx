"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { 
  LayoutDashboard, 
  Users, 
  Wallet, 
  Gamepad2, 
  Settings, 
  LogOut,
  Menu,
  X,
  Bell,
  Image,
  Megaphone,
  Building,
  UserCheck,
  History
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useUserStore } from "@/store/userStore";
import { toast } from "@/store/toastStore";

const adminMenus = [
  { href: '/admin', label: '대시보드', icon: LayoutDashboard },
  { href: '/admin/users', label: '회원 관리', icon: Users },
  { href: '/admin/charges', label: '충전/출금 관리', icon: Wallet },
  { href: '/admin/bets', label: '배팅 내역', icon: History },
  { href: '/admin/rooms', label: '방 관리', icon: Gamepad2 },
  { href: '/admin/events', label: '이벤트/공지', icon: Megaphone },
  { href: '/admin/accounts', label: '입금계좌 관리', icon: Building },
  { href: '/admin/distributors', label: '총판 관리', icon: UserCheck },
  { href: '/admin/notifications', label: '알림 관리', icon: Bell },
  { href: '/admin/banners', label: '배너 관리', icon: Image },
  { href: '/admin/settings', label: '설정', icon: Settings },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoggedIn, logout } = useUserStore();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) {
      router.push('/login');
      return;
    }
    if (user?.role !== 'ADMIN') {
      toast.error('관리자 권한이 필요합니다.');
      router.push('/');
    }
  }, [isLoggedIn, user]);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (!user || user.role !== 'ADMIN') {
    return <div className="min-h-screen bg-game-dark flex items-center justify-center"><div className="spinner" /></div>;
  }

  return (
    <div className="min-h-screen">
      {/* 모바일 헤더 */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-game-card border-b border-white/10 z-50 flex items-center justify-between px-4">
        <Button variant="ghost" size="icon" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
          {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </Button>
        <span className="font-display font-bold text-white">BINGO ADMIN</span>
        <Button variant="ghost" size="icon"><Bell className="w-5 h-5" /></Button>
      </div>

      {/* 사이드바 */}
      <aside className={`fixed top-0 left-0 h-full w-64 bg-[#04050d]/80 backdrop-blur-2xl border-r border-white/[0.07] z-40 transform transition-transform duration-300 lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-6 border-b border-white/10">
          <Link href="/admin" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-neon-cyan to-neon-magenta flex items-center justify-center">
              <span className="text-lg font-bold text-game-dark">B</span>
            </div>
            <div>
              <span className="font-display font-bold text-white">BINGO</span>
              <span className="text-neon-cyan">BLITZ</span>
              <Badge variant="magenta" className="ml-2 text-[10px]">ADMIN</Badge>
            </div>
          </Link>
        </div>

        <nav className="p-4 space-y-1">
          {adminMenus.map((menu) => {
            const isActive = pathname === menu.href || (menu.href !== '/admin' && pathname.startsWith(menu.href));
            return (
              <Link
                key={menu.href}
                href={menu.href}
                onClick={() => setIsSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-neon-cyan/20 text-neon-cyan'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                <menu.icon className="w-5 h-5" />
                <span className="font-medium">{menu.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-white/10">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-cyan to-neon-magenta flex items-center justify-center font-bold">
              {user.nickname[0]}
            </div>
            <div>
              <p className="font-medium text-white">{user.nickname}</p>
              <p className="text-xs text-white/40">{user.id}</p>
            </div>
          </div>
          <Button variant="ghost" className="w-full justify-start text-white/60 hover:text-neon-red" onClick={handleLogout}>
            <LogOut className="w-5 h-5 mr-3" />로그아웃
          </Button>
        </div>
      </aside>

      {/* 오버레이 */}
      {isSidebarOpen && (
        <div className="lg:hidden fixed inset-0 bg-black/50 z-30" onClick={() => setIsSidebarOpen(false)} />
      )}

      {/* 메인 콘텐츠 */}
      <main className="lg:ml-64 pt-16 lg:pt-0 min-h-screen">
        {children}
      </main>
    </div>
  );
}
