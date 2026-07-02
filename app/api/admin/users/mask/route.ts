import { NextRequest, NextResponse } from 'next/server';
import { runAsync, allAsync, ensureDBInitialized } from '@/lib/db';
import { isAdminFromRequest } from '@/lib/jwt';

// 연락처 마스킹 함수: 010-1234-5678 → 010-****-5678
function maskPhone(phone: string): string {
  if (!phone) return phone;
  
  // 이미 마스킹된 경우 그대로 반환
  if (phone.includes('****')) return phone;
  
  // 하이픈 있는 경우: 010-1234-5678
  if (phone.includes('-')) {
    const parts = phone.split('-');
    if (parts.length === 3) {
      return `${parts[0]}-****-${parts[2]}`;
    }
  }
  
  // 하이픈 없는 경우: 01012345678
  if (phone.length === 11) {
    return `${phone.slice(0, 3)}-****-${phone.slice(7)}`;
  }
  
  if (phone.length === 10) {
    return `${phone.slice(0, 3)}-****-${phone.slice(6)}`;
  }
  
  // 기타 형식은 중간 4자리 마스킹 시도
  if (phone.length >= 8) {
    const start = Math.floor((phone.length - 4) / 2);
    return phone.slice(0, start) + '****' + phone.slice(start + 4);
  }
  
  return phone;
}

export async function POST(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { confirm } = await request.json();
    
    if (confirm !== 'MASK_ALL_PHONES') {
      return NextResponse.json({ 
        success: false, 
        error: '확인 코드가 필요합니다. 이 작업은 되돌릴 수 없습니다.' 
      }, { status: 400 });
    }

    // 마스킹 안 된 연락처 조회
    const users = await allAsync(`
      SELECT id, phone FROM users 
      WHERE phone IS NOT NULL 
        AND phone != '' 
        AND phone NOT LIKE '%****%'
    `);

    let maskedCount = 0;

    for (const user of users) {
      const maskedPhone = maskPhone(user.phone);
      if (maskedPhone !== user.phone) {
        await runAsync('UPDATE users SET phone = ? WHERE id = ?', [maskedPhone, user.id]);
        maskedCount++;
      }
    }

    return NextResponse.json({ 
      success: true, 
      message: `${maskedCount}명의 연락처가 마스킹되었습니다.`,
      maskedCount,
    });
  } catch (error) {
    console.error('Mask phones error:', error);
    return NextResponse.json({ success: false, error: '마스킹 실패' }, { status: 500 });
  }
}

// 마스킹 안 된 연락처 수 확인
export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const result = await allAsync(`
      SELECT COUNT(*) as count FROM users 
      WHERE phone IS NOT NULL 
        AND phone != '' 
        AND phone NOT LIKE '%****%'
    `);

    return NextResponse.json({ 
      success: true, 
      unmaskedCount: result[0]?.count || 0,
    });
  } catch (error) {
    console.error('Check unmask error:', error);
    return NextResponse.json({ success: false, error: '확인 실패' }, { status: 500 });
  }
}
