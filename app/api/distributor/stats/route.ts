import { NextRequest, NextResponse } from 'next/server';
import { dbAll, dbGet } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

// GET: 총판 통계 조회
export async function GET(request: NextRequest) {
  try {
    const decoded = getUserFromRequest(request);
    if (!decoded) {
      return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 });
    }

    // 사용자가 총판인지 확인
    const user = await dbGet(
      'SELECT id, is_distributor, commission_rate FROM users WHERE id = ?',
      [decoded.oduserId]
    );

    if (!user || !user.is_distributor) {
      return NextResponse.json({ success: false, error: '총판 권한이 없습니다.' }, { status: 403 });
    }

    // 추천 회원 목록 조회 (충전, 환전, 보유금 포함)
    const referrals = await dbAll(
      `SELECT id, nickname, total_bet, balance, total_charge, total_withdraw, created_at, last_login_at
       FROM users 
       WHERE referred_by = ?
       ORDER BY created_at DESC`,
      [user.id]
    );

    // 통계 계산
    const referralCount = referrals.length;
    const totalReferralBets = referrals.reduce((sum, r) => sum + (r.total_bet || 0), 0);
    const totalCharge = referrals.reduce((sum, r) => sum + (r.total_charge || 0), 0);
    const totalWithdraw = referrals.reduce((sum, r) => sum + (r.total_withdraw || 0), 0);
    
    // 커미션율 (DB에서 가져옴, 기본 5%)
    const commissionRate = user.commission_rate || 5;
    
    // 이번 달 정산 계산 (충전 - 환전) * 요율
    const netAmount = totalCharge - totalWithdraw;
    const currentCommission = Math.floor(netAmount * (commissionRate / 100));

    // 이월 금액 조회
    const carryover = await dbGet(
      `SELECT amount FROM distributor_carryover WHERE distributor_id = ? ORDER BY created_at DESC LIMIT 1`,
      [user.id]
    );
    const carryoverAmount = carryover?.amount || 0;

    // 최종 정산 가능 금액
    const settlementAmount = currentCommission + carryoverAmount;

    return NextResponse.json({
      success: true,
      referral_count: referralCount,
      total_referral_bets: totalReferralBets,
      total_charge: totalCharge,
      total_withdraw: totalWithdraw,
      commission_rate: commissionRate,
      current_commission: currentCommission,
      carryover_amount: carryoverAmount,
      settlement_amount: settlementAmount,
      referrals: referrals.map(r => ({
        id: r.id,
        nickname: r.nickname,
        total_bet: r.total_bet || 0,
        balance: r.balance || 0,
        total_charge: r.total_charge || 0,
        total_withdraw: r.total_withdraw || 0,
        profit: (r.total_charge || 0) - (r.total_withdraw || 0) + (r.balance || 0),
        created_at: r.created_at,
        last_login_at: r.last_login_at,
      })),
    });
  } catch (error) {
    console.error('Distributor stats error:', error);
    return NextResponse.json(
      { success: false, error: '통계를 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}
