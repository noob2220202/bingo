import { NextRequest, NextResponse } from 'next/server';
import { allAsync, runAsync, getAsync, ensureDBInitialized } from '@/lib/db';
import { isAdminFromRequest, getUserFromRequest } from '@/lib/jwt';

export async function GET(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    if (!isAdminFromRequest(request)) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'all';
    const status = searchParams.get('status') || 'all';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;

    let whereClause = '1=1';
    const params: any[] = [];

    if (type !== 'all') {
      whereClause += ' AND cr.type = ?';
      params.push(type);
    }

    if (status !== 'all') {
      whereClause += ' AND cr.status = ?';
      params.push(status);
    }

    const requests = await allAsync(
      `SELECT cr.*, u.nickname 
       FROM charge_requests cr
       JOIN users u ON cr.user_id = u.id
       WHERE ${whereClause}
       ORDER BY cr.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const total = await getAsync(
      `SELECT COUNT(*) as count FROM charge_requests cr WHERE ${whereClause}`,
      params
    );

    return NextResponse.json({
      success: true,
      charges: requests.map(r => ({
        id: r.id,
        type: r.type,
        user_id: r.user_id,
        nickname: r.nickname,
        amount: r.amount,
        status: r.status,
        bank_name: r.bank_name,
        account_number: r.account_number,
        account_holder: r.account_holder,
        created_at: r.created_at,
        processed_at: r.processed_at,
        processed_by: r.processed_by,
      })),
      pagination: {
        page,
        limit,
        total: total?.count || 0,
        totalPages: Math.ceil((total?.count || 0) / limit),
      },
    });
  } catch (error) {
    console.error('Admin charges error:', error);
    return NextResponse.json({ success: false, error: '요청 목록을 가져오는 중 오류가 발생했습니다.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    const admin = getUserFromRequest(request);
    if (!admin || admin.role !== 'ADMIN') {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { id, action } = await request.json();

    if (!id || !['approve', 'reject'].includes(action)) {
      return NextResponse.json({ success: false, error: '유효하지 않은 요청입니다.' }, { status: 400 });
    }

    // 요청 정보 가져오기
    const chargeRequest = await getAsync(
      'SELECT * FROM charge_requests WHERE id = ? AND status = ?',
      [id, 'PENDING']
    );

    if (!chargeRequest) {
      return NextResponse.json({ success: false, error: '처리 대기 중인 요청을 찾을 수 없습니다.' }, { status: 404 });
    }

    const newStatus = action === 'approve' ? 'COMPLETED' : 'REJECTED';

    // 요청 상태 업데이트 (한국시간)
    await runAsync(
      `UPDATE charge_requests SET status = ?, processed_at = datetime('now', '+9 hours'), processed_by = ? WHERE id = ?`,
      [newStatus, admin.oduserId, id]
    );

    // 승인된 경우 잔액 업데이트
    if (action === 'approve') {
      const user = await getAsync('SELECT balance FROM users WHERE id = ?', [chargeRequest.user_id]);
      const balanceBefore = user?.balance || 0;
      let balanceAfter = balanceBefore;

      if (chargeRequest.type === 'DEPOSIT') {
        balanceAfter = balanceBefore + chargeRequest.amount;
        // 총 충전금액 업데이트
        await runAsync(
          'UPDATE users SET balance = ?, total_charge = total_charge + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', 
          [balanceAfter, chargeRequest.amount, chargeRequest.user_id]
        );
      } else if (chargeRequest.type === 'WITHDRAW') {
        if (balanceBefore < chargeRequest.amount) {
          return NextResponse.json({ success: false, error: '잔액이 부족합니다.' }, { status: 400 });
        }
        balanceAfter = balanceBefore - chargeRequest.amount;
        // 총 환전금액 업데이트
        await runAsync(
          'UPDATE users SET balance = ?, total_withdraw = total_withdraw + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', 
          [balanceAfter, chargeRequest.amount, chargeRequest.user_id]
        );
      }

      // 거래 내역 기록
      await runAsync(
        `INSERT INTO transactions (user_id, type, amount, balance_before, balance_after, status, description)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          chargeRequest.user_id,
          chargeRequest.type,
          chargeRequest.type === 'DEPOSIT' ? chargeRequest.amount : -chargeRequest.amount,
          balanceBefore,
          balanceAfter,
          'COMPLETED',
          chargeRequest.type === 'DEPOSIT' ? '충전 승인' : '출금 승인',
        ]
      );
    }

    return NextResponse.json({ 
      success: true, 
      message: action === 'approve' ? '요청이 승인되었습니다.' : '요청이 거절되었습니다.' 
    });
  } catch (error) {
    console.error('Admin charge process error:', error);
    return NextResponse.json({ success: false, error: '요청 처리 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
