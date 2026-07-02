import { NextRequest, NextResponse } from 'next/server';
import { dbRun, dbGet } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

// POST: 환전 신청
export async function POST(request: NextRequest) {
  try {
    const decoded = getUserFromRequest(request);
    if (!decoded) {
      return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const { amount } = await request.json();

    if (!amount || amount < 10000) {
      return NextResponse.json({ success: false, error: '최소 환전 금액은 10,000원입니다.' }, { status: 400 });
    }

    // 유저 정보 조회
    const user = await dbGet(
      'SELECT id, balance, bank_name, account_number, account_holder FROM users WHERE id = ?',
      [decoded.oduserId]
    );

    if (!user) {
      return NextResponse.json({ success: false, error: '사용자를 찾을 수 없습니다.' }, { status: 404 });
    }

    if (user.balance < amount) {
      return NextResponse.json({ success: false, error: '잔액이 부족합니다.' }, { status: 400 });
    }

    if (!user.bank_name || !user.account_number) {
      return NextResponse.json({ success: false, error: '등록된 계좌 정보가 없습니다.' }, { status: 400 });
    }

    // 환전 요청 생성 (한국시간)
    await dbRun(
      `INSERT INTO charge_requests (user_id, type, amount, status, bank_name, account_number, account_holder, created_at) 
       VALUES (?, 'WITHDRAW', ?, 'PENDING', ?, ?, ?, datetime('now', '+9 hours'))`,
      [user.id, amount, user.bank_name, user.account_number, user.account_holder]
    );

    // 잔액 차감 (환전 신청 시 바로 차감)
    const newBalance = user.balance - amount;
    await dbRun(
      `UPDATE users SET balance = ?, updated_at = datetime('now', '+9 hours') WHERE id = ?`,
      [newBalance, user.id]
    );

    // 거래 내역 기록 (한국시간)
    await dbRun(
      `INSERT INTO transactions (user_id, type, amount, balance_before, balance_after, status, description, created_at)
       VALUES (?, 'WITHDRAW', ?, ?, ?, 'PENDING', '환전 신청', datetime('now', '+9 hours'))`,
      [user.id, -amount, user.balance, newBalance]
    );

    return NextResponse.json({ 
      success: true, 
      message: '환전 신청이 완료되었습니다.',
      newBalance 
    });
  } catch (error) {
    console.error('Withdraw error:', error);
    return NextResponse.json(
      { success: false, error: '환전 신청에 실패했습니다.' },
      { status: 500 }
    );
  }
}
