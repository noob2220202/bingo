import { NextRequest, NextResponse } from 'next/server';
import { allAsync, getAsync, ensureDBInitialized } from '@/lib/db';
import { isAdminFromRequest } from '@/lib/jwt';

export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    // 총 회원 수
    const totalUsers = await getAsync('SELECT COUNT(*) as count FROM users WHERE role != ?', ['ADMIN']);
    
    // 오늘 가입자 (한국시간 기준)
    const todayNewUsers = await getAsync(
      "SELECT COUNT(*) as count FROM users WHERE date(created_at) = date('now', '+9 hours') AND role != ?",
      ['ADMIN']
    );

    // 총 게임 라운드 수 (game_bets에서 고유 라운드 수)
    const totalRounds = await getAsync('SELECT COUNT(DISTINCT round_number) as count FROM game_bets');
    
    // 오늘 게임 라운드 수 (한국시간 기준)
    const todayRounds = await getAsync(
      "SELECT COUNT(DISTINCT round_number) as count FROM game_bets WHERE date(created_at) = date('now', '+9 hours')"
    );

    // 총 배팅액 (game_bets 테이블에서)
    const totalBets = await getAsync(
      "SELECT COALESCE(SUM(bet_amount), 0) as total FROM game_bets"
    );

    // 오늘 배팅액 (한국시간 기준)
    const todayBets = await getAsync(
      "SELECT COALESCE(SUM(bet_amount), 0) as total FROM game_bets WHERE date(created_at) = date('now', '+9 hours')"
    );

    // 대기 중 충전 요청
    const pendingDeposits = await getAsync(
      "SELECT COUNT(*) as count FROM charge_requests WHERE type = 'DEPOSIT' AND status = 'PENDING'"
    );

    // 대기 중 출금 요청
    const pendingWithdraws = await getAsync(
      "SELECT COUNT(*) as count FROM charge_requests WHERE type = 'WITHDRAW' AND status = 'PENDING'"
    );

    // 수수료 계산 (settings 테이블에서 가져오기, 기본 20%)
    const commissionSetting = await getAsync("SELECT value FROM settings WHERE key = 'commission_rate'");
    const commissionRate = commissionSetting?.value ? parseInt(commissionSetting.value) : 20;
    const commission = Math.floor((totalBets?.total || 0) * (commissionRate / 100));
    const todayCommission = Math.floor((todayBets?.total || 0) * (commissionRate / 100));

    return NextResponse.json({
      success: true,
      stats: {
        totalUsers: totalUsers?.count || 0,
        todayNewUsers: todayNewUsers?.count || 0,
        activeUsers: 0, // 실시간은 소켓에서 관리
        totalRounds: totalRounds?.count || 0,
        todayRounds: todayRounds?.count || 0,
        totalBets: totalBets?.total || 0,
        todayBets: todayBets?.total || 0,
        totalCommission: commission,
        todayCommission: todayCommission,
        pendingDeposits: pendingDeposits?.count || 0,
        pendingWithdraws: pendingWithdraws?.count || 0,
      },
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    return NextResponse.json({ success: false, error: '통계를 가져오는 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
