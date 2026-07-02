import { NextRequest, NextResponse } from 'next/server';
import { allAsync, runAsync, getAsync, ensureDBInitialized } from '@/lib/db';
import { isAdminFromRequest } from '@/lib/jwt';

// 알림 목록 조회
export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '권한이 없습니다.' }, { status: 403 });
    }

    const notifications = await allAsync(`
      SELECT 
        n.*,
        u.nickname as target_nickname,
        (SELECT COUNT(*) FROM notification_reads nr WHERE nr.notification_id = n.id) as read_count
      FROM notifications n
      LEFT JOIN users u ON n.target_user_id = u.id
      ORDER BY n.created_at DESC
      LIMIT 100
    `);

    return NextResponse.json({ success: true, notifications });
  } catch (error) {
    console.error('Get notifications error:', error);
    return NextResponse.json({ success: false, error: '알림 목록을 가져오는 중 오류가 발생했습니다.' }, { status: 500 });
  }
}

// 알림 생성
export async function POST(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '권한이 없습니다.' }, { status: 403 });
    }

    const body = await request.json();
    const { type, title, message, linkUrl, targetType, targetUserId } = body;

    if (!title || !message) {
      return NextResponse.json({ success: false, error: '제목과 내용을 입력해주세요.' }, { status: 400 });
    }

    // 특정 사용자 대상인 경우 사용자 존재 여부 확인
    if (targetType === 'USER' && targetUserId) {
      const user = await getAsync('SELECT id FROM users WHERE id = ?', [targetUserId]);
      if (!user) {
        return NextResponse.json({ success: false, error: '해당 사용자를 찾을 수 없습니다.' }, { status: 404 });
      }
    }

    const result = await runAsync(`
      INSERT INTO notifications (type, title, message, link_url, target_type, target_user_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [
      type || 'NOTICE',
      title,
      message,
      linkUrl || null,
      targetType || 'ALL',
      targetType === 'USER' ? targetUserId : null
    ]);

    return NextResponse.json({ 
      success: true, 
      notification: { 
        id: result.lastID,
        type: type || 'NOTICE',
        title,
        message,
        linkUrl,
        targetType: targetType || 'ALL',
        targetUserId: targetType === 'USER' ? targetUserId : null,
      }
    });
  } catch (error) {
    console.error('Create notification error:', error);
    return NextResponse.json({ success: false, error: '알림 생성 중 오류가 발생했습니다.' }, { status: 500 });
  }
}

// 알림 수정/삭제
export async function PUT(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '권한이 없습니다.' }, { status: 403 });
    }

    const body = await request.json();
    const { id, type, title, message, linkUrl, targetType, targetUserId, isActive } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: '알림 ID가 필요합니다.' }, { status: 400 });
    }

    await runAsync(`
      UPDATE notifications 
      SET type = ?, title = ?, message = ?, link_url = ?, target_type = ?, target_user_id = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [
      type || 'NOTICE',
      title,
      message,
      linkUrl || null,
      targetType || 'ALL',
      targetType === 'USER' ? targetUserId : null,
      isActive !== undefined ? (isActive ? 1 : 0) : 1,
      id
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Update notification error:', error);
    return NextResponse.json({ success: false, error: '알림 수정 중 오류가 발생했습니다.' }, { status: 500 });
  }
}

// 알림 삭제
export async function DELETE(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '권한이 없습니다.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: '알림 ID가 필요합니다.' }, { status: 400 });
    }

    // 읽음 기록 먼저 삭제
    await runAsync('DELETE FROM notification_reads WHERE notification_id = ?', [id]);
    // 알림 삭제
    await runAsync('DELETE FROM notifications WHERE id = ?', [id]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete notification error:', error);
    return NextResponse.json({ success: false, error: '알림 삭제 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
