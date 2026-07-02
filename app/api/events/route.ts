import { NextRequest, NextResponse } from 'next/server';
import { dbAll } from '@/lib/db';

// GET: 이벤트/공지 목록 조회
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'EVENT';
    
    const events = await dbAll(
      `SELECT * FROM events 
       WHERE type = ? AND is_active = 1 
       ORDER BY sort_order ASC, created_at DESC`,
      [type]
    );
    
    return NextResponse.json({ success: true, events });
  } catch (error) {
    console.error('Events fetch error:', error);
    return NextResponse.json(
      { success: false, error: '이벤트 목록을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}
