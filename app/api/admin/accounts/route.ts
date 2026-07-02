import { NextRequest, NextResponse } from 'next/server';
import { dbAll, dbRun, dbGet } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

// 관리자 인증 확인
function checkAdmin(request: NextRequest) {
  const user = getUserFromRequest(request);
  if (!user || user.role !== 'ADMIN') return null;
  return user;
}

// GET: 활성화된 입금 계좌 목록 조회
export async function GET() {
  try {
    const accounts = await dbAll(
      `SELECT id, bank_name, account_number, account_holder 
       FROM admin_accounts 
       WHERE is_active = 1 
       ORDER BY sort_order ASC, created_at DESC`
    );
    
    return NextResponse.json({ success: true, accounts });
  } catch (error) {
    console.error('Accounts fetch error:', error);
    return NextResponse.json(
      { success: false, error: '계좌 목록을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

// POST: 새 계좌 등록 (관리자만)
export async function POST(request: NextRequest) {
  try {
    const admin = checkAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { bank_name, account_number, account_holder } = await request.json();

    if (!bank_name || !account_number || !account_holder) {
      return NextResponse.json({ success: false, error: '모든 필드를 입력해주세요.' }, { status: 400 });
    }

    const result = await dbRun(
      `INSERT INTO admin_accounts (bank_name, account_number, account_holder) VALUES (?, ?, ?)`,
      [bank_name, account_number, account_holder]
    );

    return NextResponse.json({ success: true, id: result.lastID });
  } catch (error) {
    console.error('Account create error:', error);
    return NextResponse.json(
      { success: false, error: '계좌 등록에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// DELETE: 계좌 삭제 (관리자만)
export async function DELETE(request: NextRequest) {
  try {
    const admin = checkAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: '계좌 ID가 필요합니다.' }, { status: 400 });
    }

    await dbRun('DELETE FROM admin_accounts WHERE id = ?', [id]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Account delete error:', error);
    return NextResponse.json(
      { success: false, error: '계좌 삭제에 실패했습니다.' },
      { status: 500 }
    );
  }
}
