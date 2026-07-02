import { NextRequest, NextResponse } from 'next/server';
import { allAsync, ensureDBInitialized } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: '인증이 필요합니다.' }, { status: 401 });
    }

    const transactions = await allAsync(
      `SELECT id, type, amount, balance_before, balance_after, status, description, created_at 
       FROM transactions 
       WHERE user_id = ? 
       ORDER BY created_at DESC 
       LIMIT 50`,
      [payload.oduserId]
    );

    return NextResponse.json({
      success: true,
      data: transactions.map(t => ({
        id: t.id,
        type: t.type,
        amount: t.amount,
        balanceBefore: t.balance_before,
        balanceAfter: t.balance_after,
        status: t.status,
        description: t.description,
        createdAt: t.created_at,
      })),
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    return NextResponse.json({ success: false, error: '거래 내역을 가져오는 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
