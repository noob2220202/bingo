import { NextRequest, NextResponse } from 'next/server';
import { dbAll, dbGet, ensureDBInitialized } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

// 관리자 인증 확인
function checkAdmin(request: NextRequest) {
  const user = getUserFromRequest(request);
  if (!user || user.role !== 'ADMIN') return null;
  return user;
}

// GET: 배팅 내역 조회
export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    const admin = checkAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const roundNumber = searchParams.get('round');
    const roomId = searchParams.get('roomId');
    const userId = searchParams.get('userId');
    const date = searchParams.get('date'); // YYYY-MM-DD
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = (page - 1) * limit;

    let whereClause = '1=1';
    const params: any[] = [];

    if (roundNumber) {
      whereClause += ' AND gb.round_number = ?';
      params.push(roundNumber);
    }

    if (roomId) {
      whereClause += ' AND gb.room_id = ?';
      params.push(roomId);
    }

    if (userId) {
      whereClause += ' AND gb.user_id = ?';
      params.push(userId);
    }

    if (date) {
      whereClause += " AND date(gb.created_at) = ?";
      params.push(date);
    }

    // 배팅 내역 조회
    const bets = await dbAll(`
      SELECT 
        gb.*,
        u.phone,
        u.balance as current_balance
      FROM game_bets gb
      LEFT JOIN users u ON gb.user_id = u.id
      WHERE ${whereClause}
      ORDER BY gb.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset]);

    // 총 개수
    const total = await dbGet(`
      SELECT COUNT(*) as count FROM game_bets gb WHERE ${whereClause}
    `, params);

    // 통계 (해당 필터 기준)
    const stats = await dbGet(`
      SELECT 
        COUNT(*) as total_bets,
        SUM(bet_amount) as total_bet_amount,
        SUM(CASE WHEN is_winner = 1 THEN 1 ELSE 0 END) as total_winners,
        SUM(prize_amount) as total_prize_amount
      FROM game_bets gb
      WHERE ${whereClause}
    `, params);

    return NextResponse.json({
      success: true,
      bets: bets.map((b: any) => ({
        id: b.id,
        roundNumber: b.round_number,
        roomId: b.room_id,
        userId: b.user_id,
        nickname: b.nickname,
        phone: b.phone,
        betAmount: b.bet_amount,
        bingoCard: JSON.parse(b.bingo_card || '[]'),
        isWinner: b.is_winner === 1,
        prizeAmount: b.prize_amount,
        linesCompleted: b.lines_completed,
        completedAtNumber: b.completed_at_number,
        currentBalance: b.current_balance,
        createdAt: b.created_at,
      })),
      pagination: {
        page,
        limit,
        total: total?.count || 0,
        totalPages: Math.ceil((total?.count || 0) / limit),
      },
      stats: {
        totalBets: stats?.total_bets || 0,
        totalBetAmount: stats?.total_bet_amount || 0,
        totalWinners: stats?.total_winners || 0,
        totalPrizeAmount: stats?.total_prize_amount || 0,
      },
    });
  } catch (error) {
    console.error('Admin bets error:', error);
    return NextResponse.json(
      { success: false, error: '배팅 내역을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}
