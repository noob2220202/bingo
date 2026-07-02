import { NextRequest, NextResponse } from 'next/server';
import { getAsync, allAsync, runAsync, ensureDBInitialized } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

// 방 목록 조회
export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();

    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // 관리자 권한 확인
    const user = await getAsync('SELECT role FROM users WHERE id = ?', [payload.oduserId]);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const rooms = await allAsync(`
      SELECT id, type, name, bet_amount, max_players, status, created_at
      FROM rooms
      ORDER BY bet_amount ASC, id ASC
    `);

    return NextResponse.json({
      success: true,
      rooms: rooms.map(r => ({
        id: r.id,
        type: r.type,
        name: r.name,
        betAmount: r.bet_amount,
        maxPlayers: r.max_players,
        status: r.status,
        createdAt: r.created_at,
      })),
    });
  } catch (error) {
    console.error('Get rooms error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// 방 상태 변경 (잠금/해제) 및 설정 변경
export async function PATCH(request: NextRequest) {
  try {
    await ensureDBInitialized();

    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    // 관리자 권한 확인
    const user = await getAsync('SELECT role FROM users WHERE id = ?', [payload.oduserId]);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const { roomId, action, value } = await request.json();

    if (!roomId || !action) {
      return NextResponse.json({ success: false, error: 'Invalid request' }, { status: 400 });
    }

    switch (action) {
      case 'status':
        if (!['OPEN', 'LOCKED'].includes(value)) {
          return NextResponse.json({ success: false, error: 'Invalid status' }, { status: 400 });
        }
        await runAsync('UPDATE rooms SET status = ? WHERE id = ?', [value, roomId]);
        break;

      case 'maxPlayers':
        const maxP = parseInt(value);
        if (isNaN(maxP) || maxP < 1 || maxP > 100) {
          return NextResponse.json({ success: false, error: '최대 인원은 1~100 사이여야 합니다.' }, { status: 400 });
        }
        await runAsync('UPDATE rooms SET max_players = ? WHERE id = ?', [maxP, roomId]);
        break;

      default:
        return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Update room error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
