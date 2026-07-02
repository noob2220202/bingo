import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/jwt';
import { allAsync, ensureDBInitialized } from '@/lib/db';

export async function GET() {
  try {
    await ensureDBInitialized();

    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Invalid token' }, { status: 401 });
    }

    // BET과 WIN 트랜잭션 조회
    const transactions = await allAsync(`
      SELECT 
        id,
        type,
        amount,
        room_id,
        description,
        created_at
      FROM transactions 
      WHERE user_id = ? AND type IN ('BET', 'WIN')
      ORDER BY created_at DESC
      LIMIT 100
    `, [payload.oduserId]);

    // 게임 기록 생성 (BET 기준)
    const games: any[] = [];
    const betTxs = transactions.filter((t: any) => t.type === 'BET');

    for (const betTx of betTxs) {
      // 같은 room_id와 비슷한 시간대의 WIN 찾기 (10분 이내)
      const betTime = new Date(betTx.created_at).getTime();
      const winTx = transactions.find((t: any) => 
        t.type === 'WIN' && 
        t.room_id === betTx.room_id &&
        Math.abs(new Date(t.created_at).getTime() - betTime) < 10 * 60 * 1000
      );

      // room_id에서 방 이름 추출 (room_20000_1 → 2만원 방)
      let roomName = betTx.room_id || 'Unknown';
      if (betTx.room_id) {
        if (betTx.room_id.includes('100000')) roomName = '10만원 방';
        else if (betTx.room_id.includes('50000')) roomName = '5만원 방';
        else if (betTx.room_id.includes('20000')) roomName = '2만원 방';
      }

      games.push({
        id: betTx.id,
        room: roomName,
        result: winTx ? 'WIN' : 'LOSE',
        prize: winTx ? winTx.amount : 0,
        betAmount: Math.abs(betTx.amount),
        date: new Date(betTx.created_at).toLocaleString('ko-KR'),
      });
    }

    return NextResponse.json({
      success: true,
      games: games.slice(0, 20),
    });
  } catch (error) {
    console.error('Failed to get game records:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
