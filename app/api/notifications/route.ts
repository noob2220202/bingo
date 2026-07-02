import { NextRequest, NextResponse } from 'next/server';
import { allAsync, runAsync, ensureDBInitialized } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

// 사용자 알림 목록 조회
export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 });
    }

    // 전체 대상 알림 + 나에게 온 알림
    const notifications = await allAsync(`
      SELECT 
        n.*,
        CASE WHEN nr.id IS NOT NULL THEN 1 ELSE 0 END as is_read
      FROM notifications n
      LEFT JOIN notification_reads nr ON nr.notification_id = n.id AND nr.user_id = ?
      WHERE n.is_active = 1 
        AND (n.target_type = 'ALL' OR (n.target_type = 'USER' AND n.target_user_id = ?))
      ORDER BY n.created_at DESC
      LIMIT 50
    `, [user.oduserId, user.oduserId]);

    // 안 읽은 알림 개수
    const unreadCount = notifications.filter((n: any) => !n.is_read).length;

    return NextResponse.json({ 
      success: true, 
      notifications,
      unreadCount,
    });
  } catch (error) {
    console.error('Get user notifications error:', error);
    return NextResponse.json({ success: false, error: '알림을 가져오는 중 오류가 발생했습니다.' }, { status: 500 });
  }
}

// 알림 읽음 처리
export async function POST(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    const user = getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const body = await request.json();
    const { notificationId, markAllRead } = body;

    if (markAllRead) {
      // 모든 알림 읽음 처리
      const notifications = await allAsync(`
        SELECT id FROM notifications n
        WHERE n.is_active = 1 
          AND (n.target_type = 'ALL' OR (n.target_type = 'USER' AND n.target_user_id = ?))
          AND NOT EXISTS (SELECT 1 FROM notification_reads nr WHERE nr.notification_id = n.id AND nr.user_id = ?)
      `, [user.oduserId, user.oduserId]);

      for (const notif of notifications) {
        await runAsync(
          'INSERT OR IGNORE INTO notification_reads (notification_id, user_id) VALUES (?, ?)',
          [notif.id, user.oduserId]
        );
      }
    } else if (notificationId) {
      // 특정 알림 읽음 처리
      await runAsync(
        'INSERT OR IGNORE INTO notification_reads (notification_id, user_id) VALUES (?, ?)',
        [notificationId, user.oduserId]
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Mark notification read error:', error);
    return NextResponse.json({ success: false, error: '알림 읽음 처리 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
