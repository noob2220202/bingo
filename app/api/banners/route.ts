import { NextRequest, NextResponse } from 'next/server';
import { allAsync, ensureDBInitialized } from '@/lib/db';

// 활성 배너 조회 (공개)
export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();

    const { searchParams } = new URL(request.url);
    const position = searchParams.get('position');

    let query = `
      SELECT id, position, image_url, link_url
      FROM banners
      WHERE is_active = 1
    `;
    const params: any[] = [];

    if (position) {
      query += ' AND position = ?';
      params.push(position);
    }

    query += ' ORDER BY position ASC, sort_order ASC';

    const banners = await allAsync(query, params);

    return NextResponse.json({
      success: true,
      banners: banners.map(b => ({
        id: b.id,
        position: b.position,
        imageUrl: b.image_url,
        linkUrl: b.link_url,
      })),
    });
  } catch (error) {
    console.error('Get public banners error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
