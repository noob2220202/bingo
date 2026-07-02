import { NextRequest, NextResponse } from 'next/server';
import { getAsync, ensureDBInitialized } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: '아이디를 입력해주세요.' }, { status: 400 });
    }

    const existing = await getAsync('SELECT id FROM users WHERE id = ?', [id]);

    return NextResponse.json({
      success: true,
      available: !existing,
    });
  } catch (error) {
    console.error('Check ID error:', error);
    return NextResponse.json({ success: false, error: '중복 확인 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
