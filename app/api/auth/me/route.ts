import { NextRequest, NextResponse } from 'next/server';
import { getAsync, ensureDBInitialized } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: '인증이 필요합니다.' }, { status: 401 });
    }

    const user = await getAsync(
      `SELECT id, nickname, email, phone, balance, total_bet, total_win, role, status,
              bank_name, account_number, account_holder, referral_code, is_distributor, distributor_code
       FROM users WHERE id = ?`,
      [payload.oduserId]
    );

    if (!user) {
      return NextResponse.json({ success: false, error: '사용자를 찾을 수 없습니다.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        nickname: user.nickname,
        email: user.email,
        phone: user.phone,
        balance: user.balance,
        totalBet: user.total_bet || 0,
        totalWin: user.total_win || 0,
        role: user.role,
        status: user.status,
        // 계좌 정보
        bankName: user.bank_name || null,
        accountNumber: user.account_number || null,
        accountHolder: user.account_holder || null,
        // 총판 정보
        isDistributor: user.is_distributor === 1,
        distributorCode: user.distributor_code || null,
        referralCode: user.referral_code || null,
      },
    });
  } catch (error) {
    console.error('Get user error:', error);
    return NextResponse.json({ success: false, error: '사용자 정보를 가져오는 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
