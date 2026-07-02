import { NextRequest, NextResponse } from 'next/server';
import { getAsync, allAsync, runAsync, ensureDBInitialized } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

// 설정 조회
export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();

    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getAsync('SELECT role FROM users WHERE id = ?', [payload.oduserId]);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const settings = await allAsync('SELECT key, value FROM settings');

    const settingsObj: Record<string, string> = {};
    for (const s of settings) {
      settingsObj[s.key] = s.value;
    }

    return NextResponse.json({
      success: true,
      settings: settingsObj,
    });
  } catch (error) {
    console.error('Get settings error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

// 설정 업데이트
export async function POST(request: NextRequest) {
  try {
    await ensureDBInitialized();

    const payload = getUserFromRequest(request);
    if (!payload) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getAsync('SELECT role FROM users WHERE id = ?', [payload.oduserId]);
    if (!user || user.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const { settings } = await request.json();

    if (!settings || typeof settings !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid settings' }, { status: 400 });
    }

    for (const [key, value] of Object.entries(settings)) {
      await runAsync(`
        INSERT INTO settings (key, value, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP
      `, [key, String(value), String(value)]);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Update settings error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
