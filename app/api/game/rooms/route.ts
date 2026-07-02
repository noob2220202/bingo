import { NextRequest, NextResponse } from 'next/server';
import { allAsync, ensureDBInitialized } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();

    const rooms = await allAsync(
      `SELECT id, type, name, bet_amount, max_players, status FROM rooms ORDER BY bet_amount, id`
    );

    // 실제로는 Redis나 메모리에서 현재 플레이어 수를 가져와야 함
    // 여기서는 데모용으로 랜덤 값 사용
    const roomsWithPlayers = rooms.map(r => ({
      id: r.id,
      type: r.type,
      name: r.name,
      betAmount: r.bet_amount,
      maxPlayers: r.max_players,
      currentPlayers: Math.floor(Math.random() * r.max_players * 0.8),
      status: r.status,
      prizePool: 0,
      players: [],
    }));

    return NextResponse.json({
      success: true,
      rooms: roomsWithPlayers,
    });
  } catch (error) {
    console.error('Get rooms error:', error);
    return NextResponse.json({ success: false, error: '방 목록을 가져오는 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
