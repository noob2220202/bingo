import { NextRequest, NextResponse } from 'next/server';
import { runAsync, getAsync, ensureDBInitialized } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

export async function POST(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: '인증이 필요합니다.' }, { status: 401 });
    }

    const { amount } = await request.json();

    if (!amount || amount < 10000) {
      return NextResponse.json({ success: false, error: '최소 충전 금액은 10,000원입니다.' }, { status: 400 });
    }

    // 충전 요청 생성 (한국시간)
    await runAsync(
      `INSERT INTO charge_requests (user_id, type, amount, status, created_at) 
       VALUES (?, 'DEPOSIT', ?, 'PENDING', datetime('now', '+9 hours'))`,
      [payload.oduserId, amount]
    );

    return NextResponse.json({ 
      success: true, 
      message: '충전 요청이 완료되었습니다. 관리자 승인 후 반영됩니다.'
    });
  } catch (error) {
    console.error('Charge request error:', error);
    return NextResponse.json({ success: false, error: '요청 처리 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
