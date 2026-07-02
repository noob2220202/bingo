import { NextRequest, NextResponse } from 'next/server';
import { allAsync, ensureDBInitialized } from '@/lib/db';
import { isAdminFromRequest } from '@/lib/jwt';

export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const users = await allAsync(`
      SELECT id, nickname, email, phone, balance, total_bet, total_win, 
             role, status, bank_name, account_number, account_holder,
             referral_code, is_distributor, distributor_code, created_at
      FROM users
      ORDER BY created_at DESC
    `);

    // CSV 생성
    const headers = ['아이디', '닉네임', '이메일', '연락처', '잔액', '총배팅', '총당첨', '등급', '상태', '은행', '계좌번호', '예금주', '추천인코드', '총판여부', '총판코드', '가입일'];
    
    const rows = users.map(u => [
      u.id,
      u.nickname,
      u.email,
      u.phone,
      u.balance,
      u.total_bet,
      u.total_win,
      u.role,
      u.status,
      u.bank_name || '',
      u.account_number || '',
      u.account_holder || '',
      u.referral_code || '',
      u.is_distributor ? 'Y' : 'N',
      u.distributor_code || '',
      u.created_at,
    ]);

    // BOM + CSV
    const BOM = '\uFEFF';
    const csvContent = BOM + [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const filename = `members_backup_${new Date().toISOString().split('T')[0]}.csv`;

    return new NextResponse(csvContent, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error('Export users error:', error);
    return NextResponse.json({ success: false, error: '내보내기 실패' }, { status: 500 });
  }
}
