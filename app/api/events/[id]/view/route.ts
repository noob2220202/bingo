import { NextRequest, NextResponse } from 'next/server';
import { dbRun } from '@/lib/db';

// POST: 조회수 증가
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const eventId = parseInt(params.id);
    
    if (isNaN(eventId)) {
      return NextResponse.json(
        { success: false, error: '유효하지 않은 이벤트 ID입니다.' },
        { status: 400 }
      );
    }
    
    await dbRun(
      'UPDATE events SET views = views + 1 WHERE id = ?',
      [eventId]
    );
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('View increment error:', error);
    return NextResponse.json(
      { success: false, error: '조회수 업데이트에 실패했습니다.' },
      { status: 500 }
    );
  }
}
