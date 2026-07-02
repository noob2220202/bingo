import { NextRequest, NextResponse } from 'next/server';
import { dbAll, dbRun, dbGet } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

// 관리자 인증 확인
function checkAdmin(request: NextRequest) {
  const user = getUserFromRequest(request);
  if (!user || user.role !== 'ADMIN') return null;
  return user;
}

// GET: 이벤트/공지 목록 조회 (관리자용 - 비활성 포함)
export async function GET(request: NextRequest) {
  try {
    const admin = checkAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    
    let sql = 'SELECT * FROM events';
    const params: any[] = [];
    
    if (type) {
      sql += ' WHERE type = ?';
      params.push(type);
    }
    
    sql += ' ORDER BY sort_order ASC, created_at DESC';
    
    const events = await dbAll(sql, params);
    
    return NextResponse.json({ success: true, events });
  } catch (error) {
    console.error('Admin events fetch error:', error);
    return NextResponse.json(
      { success: false, error: '이벤트 목록을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

// POST: 새 이벤트/공지 등록
export async function POST(request: NextRequest) {
  try {
    const admin = checkAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { type, title, image_url, content, is_active, sort_order } = await request.json();

    if (!title || !content) {
      return NextResponse.json({ success: false, error: '제목과 내용은 필수입니다.' }, { status: 400 });
    }

    const result = await dbRun(
      `INSERT INTO events (type, title, image_url, content, is_active, sort_order) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [type || 'EVENT', title, image_url || null, content, is_active ?? 1, sort_order || 0]
    );

    return NextResponse.json({ success: true, id: result.lastID });
  } catch (error) {
    console.error('Event create error:', error);
    return NextResponse.json(
      { success: false, error: '이벤트 등록에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// PUT: 이벤트/공지 수정
export async function PUT(request: NextRequest) {
  try {
    const admin = checkAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { id, type, title, image_url, content, is_active, sort_order } = await request.json();

    if (!id) {
      return NextResponse.json({ success: false, error: '이벤트 ID가 필요합니다.' }, { status: 400 });
    }

    await dbRun(
      `UPDATE events SET type = ?, title = ?, image_url = ?, content = ?, 
       is_active = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [type, title, image_url, content, is_active, sort_order, id]
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Event update error:', error);
    return NextResponse.json(
      { success: false, error: '이벤트 수정에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// DELETE: 이벤트/공지 삭제
export async function DELETE(request: NextRequest) {
  try {
    const admin = checkAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: '이벤트 ID가 필요합니다.' }, { status: 400 });
    }

    await dbRun('DELETE FROM events WHERE id = ?', [id]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Event delete error:', error);
    return NextResponse.json(
      { success: false, error: '이벤트 삭제에 실패했습니다.' },
      { status: 500 }
    );
  }
}
