import { NextRequest, NextResponse } from 'next/server';
import { allAsync, runAsync, getAsync, ensureDBInitialized } from '@/lib/db';
import { isAdminFromRequest } from '@/lib/jwt';
import bcrypt from 'bcryptjs';

// 랜덤 총판 코드 생성
function generateDistributorCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'D';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || 'all';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = (page - 1) * limit;

    let whereClause = "1=1";
    const params: any[] = [];

    if (search) {
      whereClause += " AND (id LIKE ? OR nickname LIKE ? OR email LIKE ?)";
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (status !== 'all') {
      whereClause += " AND status = ?";
      params.push(status);
    }

    const users = await allAsync(
      `SELECT id, nickname, email, phone, balance, total_bet, total_win, role, status, 
              bank_name, account_number, account_holder, referral_code, referred_by,
              is_distributor, distributor_code, created_at 
       FROM users 
       WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const total = await getAsync(
      `SELECT COUNT(*) as count FROM users WHERE ${whereClause}`,
      params
    );

    return NextResponse.json({
      success: true,
      users: users.map(u => ({
        id: u.id,
        nickname: u.nickname,
        email: u.email,
        phone: u.phone,
        balance: u.balance,
        totalBet: u.total_bet,
        totalWin: u.total_win,
        role: u.role,
        status: u.status,
        bank_name: u.bank_name,
        account_number: u.account_number,
        account_holder: u.account_holder,
        referral_code: u.referral_code,
        referred_by: u.referred_by,
        is_distributor: u.is_distributor,
        distributor_code: u.distributor_code,
        created_at: u.created_at,
      })),
      pagination: {
        page,
        limit,
        total: total?.count || 0,
        totalPages: Math.ceil((total?.count || 0) / limit),
      },
    });
  } catch (error) {
    console.error('Admin users error:', error);
    return NextResponse.json({ success: false, error: '회원 목록을 가져오는 중 오류가 발생했습니다.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { userId, action, value, data } = await request.json();

    if (!userId || !action) {
      return NextResponse.json({ success: false, error: '필수 파라미터가 없습니다.' }, { status: 400 });
    }

    switch (action) {
      case 'status':
        await runAsync('UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [value, userId]);
        break;

      case 'role':
        await runAsync('UPDATE users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [value, userId]);
        break;

      case 'balance':
        // 잔액 조정 (양수면 추가, 음수면 차감)
        const user = await getAsync('SELECT balance FROM users WHERE id = ?', [userId]);
        if (!user) {
          return NextResponse.json({ success: false, error: '사용자를 찾을 수 없습니다.' }, { status: 404 });
        }
        const newBalance = Math.max(0, user.balance + value);
        await runAsync('UPDATE users SET balance = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newBalance, userId]);
        
        // 거래 내역 기록
        const txType = value > 0 ? 'BONUS' : 'WITHDRAW';
        const txDesc = value > 0 ? '관리자 지급' : '관리자 차감';
        await runAsync(
          `INSERT INTO transactions (user_id, type, amount, balance_before, balance_after, status, description)
           VALUES (?, ?, ?, ?, ?, 'COMPLETED', ?)`,
          [userId, txType, value, user.balance, newBalance, txDesc]
        );
        break;

      case 'password':
        if (!value || value.length < 6) {
          return NextResponse.json({ success: false, error: '비밀번호는 6자 이상이어야 합니다.' }, { status: 400 });
        }
        const hashedPassword = await bcrypt.hash(value, 10);
        await runAsync('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [hashedPassword, userId]);
        break;

      case 'update':
        // 사용자 정보 업데이트
        if (!data) {
          return NextResponse.json({ success: false, error: '업데이트할 데이터가 없습니다.' }, { status: 400 });
        }
        await runAsync(
          `UPDATE users SET 
            nickname = ?, phone = ?, 
            bank_name = ?, account_number = ?, account_holder = ?,
            referral_code = ?, updated_at = CURRENT_TIMESTAMP 
           WHERE id = ?`,
          [data.nickname, data.phone, data.bank_name, data.account_number, data.account_holder, data.referral_code, userId]
        );
        break;

      case 'distributor':
        // 총판 설정/해제
        if (value === 1) {
          // 총판 등록
          let distributorCode = generateDistributorCode();
          let attempts = 0;
          while (attempts < 10) {
            const existing = await getAsync('SELECT id FROM users WHERE distributor_code = ?', [distributorCode]);
            if (!existing) break;
            distributorCode = generateDistributorCode();
            attempts++;
          }
          await runAsync(
            'UPDATE users SET is_distributor = 1, distributor_code = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [distributorCode, userId]
          );
          return NextResponse.json({ success: true, distributorCode, message: '총판으로 등록되었습니다.' });
        } else {
          // 총판 해제
          await runAsync(
            'UPDATE users SET is_distributor = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [userId]
          );
        }
        break;

      default:
        return NextResponse.json({ success: false, error: '유효하지 않은 액션입니다.' }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: '회원 정보가 수정되었습니다.' });
  } catch (error) {
    console.error('Admin user update error:', error);
    return NextResponse.json({ success: false, error: '회원 정보 수정 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
