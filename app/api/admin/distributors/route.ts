import { NextRequest, NextResponse } from 'next/server';
import { dbAll, dbRun, dbGet } from '@/lib/db';
import { getUserFromRequest } from '@/lib/jwt';

// 관리자 인증 확인
function checkAdmin(request: NextRequest) {
  const user = getUserFromRequest(request);
  if (!user || user.role !== 'ADMIN') return null;
  return user;
}

// 랜덤 총판 코드 생성
function generateDistributorCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'D';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// GET: 총판 목록 조회 (상세 정보 포함)
export async function GET(request: NextRequest) {
  try {
    const admin = checkAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const distributorId = searchParams.get('distributorId');
    const action = searchParams.get('action');

    // 특정 총판의 추천 회원 목록 조회
    if (distributorId && action === 'referrals') {
      const referrals = await dbAll(`
        SELECT 
          u.id, u.nickname, u.phone, u.balance, u.status,
          u.total_bet, u.total_win, 
          COALESCE(u.total_charge, 0) as total_charge, 
          COALESCE(u.total_withdraw, 0) as total_withdraw,
          u.created_at, u.last_login_at,
          (COALESCE(u.total_charge, 0) - COALESCE(u.total_withdraw, 0) + COALESCE(u.balance, 0)) as profit
        FROM users u
        WHERE u.referred_by = ?
        ORDER BY u.created_at DESC
      `, [distributorId]);

      return NextResponse.json({ success: true, referrals });
    }

    // 정산 히스토리 조회
    if (distributorId && action === 'settlements') {
      const settlements = await dbAll(`
        SELECT 
          ds.*,
          u.nickname as admin_nickname
        FROM distributor_settlements ds
        LEFT JOIN users u ON ds.processed_by = u.id
        WHERE ds.distributor_id = ?
        ORDER BY ds.created_at DESC
      `, [distributorId]);

      return NextResponse.json({ success: true, settlements });
    }

    // 모든 총판 목록 (회원 이동용)
    if (action === 'list') {
      const allDistributors = await dbAll(`
        SELECT id, nickname, distributor_code 
        FROM users 
        WHERE is_distributor = 1 
        ORDER BY nickname
      `);
      return NextResponse.json({ success: true, distributors: allDistributors });
    }

    // 총판 목록 + 추천인 수 + 하위 회원들의 충전/환전 금액
    const distributors = await dbAll(`
      SELECT 
        u.id, u.nickname, u.phone, u.distributor_code, u.balance,
        u.commission_rate, u.created_at,
        (SELECT COUNT(*) FROM users WHERE referred_by = u.id) as referral_count,
        (SELECT COALESCE(SUM(total_bet), 0) FROM users WHERE referred_by = u.id) as total_referral_bets,
        (SELECT COALESCE(SUM(COALESCE(total_charge, 0)), 0) FROM users WHERE referred_by = u.id) as total_referral_charge,
        (SELECT COALESCE(SUM(COALESCE(total_withdraw, 0)), 0) FROM users WHERE referred_by = u.id) as total_referral_withdraw
      FROM users u
      WHERE u.is_distributor = 1
      ORDER BY u.created_at DESC
    `);

    // 각 총판의 이월 금액 및 정산 가능 금액 계산
    const distributorsWithSettlement = await Promise.all(distributors.map(async (dist: any) => {
      // 이월 금액 조회
      const carryover = await dbGet(
        `SELECT amount FROM distributor_carryover WHERE distributor_id = ? ORDER BY created_at DESC LIMIT 1`,
        [dist.id]
      );
      const carryoverAmount = carryover?.amount || 0;

      const periodCharge = dist.total_referral_charge || 0;
      const periodWithdraw = dist.total_referral_withdraw || 0;

      const netAmount = periodCharge - periodWithdraw;
      const commissionRate = dist.commission_rate || 5;
      const currentCommission = Math.floor(netAmount * (commissionRate / 100));
      const settlementAmount = currentCommission + carryoverAmount;

      return {
        ...dist,
        commission_rate: commissionRate,
        carryover_amount: carryoverAmount,
        period_charge: periodCharge,
        period_withdraw: periodWithdraw,
        current_commission: currentCommission,
        settlement_amount: settlementAmount,
      };
    }));

    return NextResponse.json({ success: true, distributors: distributorsWithSettlement });
  } catch (error) {
    console.error('Distributors fetch error:', error);
    return NextResponse.json(
      { success: false, error: '총판 목록을 불러오는데 실패했습니다.' },
      { status: 500 }
    );
  }
}

// POST: 총판 등록 / 정산 / 회원 관리
export async function POST(request: NextRequest) {
  try {
    const admin = checkAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const body = await request.json();
    const { action } = body;

    // 총판 등록
    if (action === 'register' || !action) {
      const { userId, commissionRate = 5 } = body;

      if (!userId) {
        return NextResponse.json({ success: false, error: '회원 ID를 입력해주세요.' }, { status: 400 });
      }

      if (commissionRate < 1 || commissionRate > 50) {
        return NextResponse.json({ success: false, error: '요율은 1~50% 사이로 설정해주세요.' }, { status: 400 });
      }

      // 회원 확인
      const user = await dbGet('SELECT id, is_distributor FROM users WHERE id = ?', [userId]);
      if (!user) {
        return NextResponse.json({ success: false, error: '존재하지 않는 회원입니다.' }, { status: 404 });
      }

      if (user.is_distributor) {
        return NextResponse.json({ success: false, error: '이미 총판으로 등록된 회원입니다.' }, { status: 400 });
      }

      // 고유한 총판 코드 생성
      let distributorCode = generateDistributorCode();
      let attempts = 0;
      while (attempts < 10) {
        const existing = await dbGet('SELECT id FROM users WHERE distributor_code = ?', [distributorCode]);
        if (!existing) break;
        distributorCode = generateDistributorCode();
        attempts++;
      }

      // 총판으로 설정
      await dbRun(
        'UPDATE users SET is_distributor = 1, distributor_code = ?, commission_rate = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [distributorCode, commissionRate, userId]
      );

      return NextResponse.json({ 
        success: true, 
        distributorCode,
        commissionRate,
        message: '총판으로 등록되었습니다.'
      });
    }

    // 요율 수정
    if (action === 'updateRate') {
      const { distributorId, commissionRate } = body;

      if (!distributorId) {
        return NextResponse.json({ success: false, error: '총판 ID가 필요합니다.' }, { status: 400 });
      }

      if (commissionRate < 1 || commissionRate > 50) {
        return NextResponse.json({ success: false, error: '요율은 1~50% 사이로 설정해주세요.' }, { status: 400 });
      }

      await dbRun(
        'UPDATE users SET commission_rate = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND is_distributor = 1',
        [commissionRate, distributorId]
      );

      return NextResponse.json({ success: true, message: '요율이 수정되었습니다.' });
    }

    // 총판 코드 변경
    if (action === 'updateCode') {
      const { distributorId, newCode } = body;

      if (!distributorId || !newCode) {
        return NextResponse.json({ success: false, error: '총판 ID와 새 코드가 필요합니다.' }, { status: 400 });
      }

      // 코드 중복 확인
      const existing = await dbGet('SELECT id FROM users WHERE distributor_code = ? AND id != ?', [newCode, distributorId]);
      if (existing) {
        return NextResponse.json({ success: false, error: '이미 사용 중인 코드입니다.' }, { status: 400 });
      }

      await dbRun(
        'UPDATE users SET distributor_code = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [newCode, distributorId]
      );

      return NextResponse.json({ success: true, message: '총판 코드가 변경되었습니다.' });
    }

    // 회원 총판 변경 (타 총판 아래로 이동)
    if (action === 'transferMember') {
      const { memberId, newDistributorId } = body;

      if (!memberId) {
        return NextResponse.json({ success: false, error: '회원 ID가 필요합니다.' }, { status: 400 });
      }

      // newDistributorId가 null이면 총판 없음으로 변경
      if (newDistributorId) {
        const newDist = await dbGet('SELECT id, is_distributor FROM users WHERE id = ? AND is_distributor = 1', [newDistributorId]);
        if (!newDist) {
          return NextResponse.json({ success: false, error: '유효하지 않은 총판입니다.' }, { status: 400 });
        }
      }

      await dbRun(
        'UPDATE users SET referred_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [newDistributorId || null, memberId]
      );

      return NextResponse.json({ success: true, message: '회원의 소속 총판이 변경되었습니다.' });
    }

    // 정산 처리
    if (action === 'settle') {
      const { distributorId, settlementAmount, periodCharge, periodWithdraw, carryoverAmount } = body;

      if (!distributorId) {
        return NextResponse.json({ success: false, error: '총판 ID가 필요합니다.' }, { status: 400 });
      }

      const distributor = await dbGet('SELECT id, balance, commission_rate FROM users WHERE id = ? AND is_distributor = 1', [distributorId]);
      if (!distributor) {
        return NextResponse.json({ success: false, error: '총판을 찾을 수 없습니다.' }, { status: 404 });
      }

      // 정산 금액이 마이너스인 경우 이월 처리
      if (settlementAmount < 0) {
        // 이월 금액 저장
        await dbRun(
          `INSERT INTO distributor_carryover (distributor_id, amount, created_at) VALUES (?, ?, CURRENT_TIMESTAMP)`,
          [distributorId, settlementAmount]
        );

        // 정산 기록 (마이너스 이월)
        await dbRun(
          `INSERT INTO distributor_settlements 
           (distributor_id, period_charge, period_withdraw, commission_rate, carryover_amount, settlement_amount, processed_by, settled_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
          [distributorId, periodCharge, periodWithdraw, distributor.commission_rate, carryoverAmount, 0, admin.oduserId]
        );

        return NextResponse.json({ 
          success: true, 
          message: `마이너스 ${Math.abs(settlementAmount).toLocaleString()}원이 다음 달로 이월되었습니다.`,
          carryover: settlementAmount
        });
      }

      // 정산 금액 지급 (총판 잔액에 추가)
      await dbRun(
        'UPDATE users SET balance = balance + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [settlementAmount, distributorId]
      );

      // 이월 금액 초기화
      await dbRun(
        `INSERT INTO distributor_carryover (distributor_id, amount, created_at) VALUES (?, 0, CURRENT_TIMESTAMP)`,
        [distributorId]
      );

      // 정산 기록 저장
      await dbRun(
        `INSERT INTO distributor_settlements 
         (distributor_id, period_charge, period_withdraw, commission_rate, carryover_amount, settlement_amount, processed_by, settled_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [distributorId, periodCharge, periodWithdraw, distributor.commission_rate, carryoverAmount, settlementAmount, admin.oduserId]
      );

      return NextResponse.json({ 
        success: true, 
        message: `${settlementAmount.toLocaleString()}원이 정산되었습니다.`,
        settledAmount: settlementAmount
      });
    }

    // 회원 상태 변경
    if (action === 'updateMemberStatus') {
      const { memberId, status } = body;

      if (!memberId || !status) {
        return NextResponse.json({ success: false, error: '회원 ID와 상태가 필요합니다.' }, { status: 400 });
      }

      await dbRun(
        'UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [status, memberId]
      );

      return NextResponse.json({ success: true, message: '회원 상태가 변경되었습니다.' });
    }

    // 회원 잔액 조정
    if (action === 'adjustBalance') {
      const { memberId, amount, reason } = body;

      if (!memberId || amount === undefined) {
        return NextResponse.json({ success: false, error: '회원 ID와 금액이 필요합니다.' }, { status: 400 });
      }

      await dbRun(
        'UPDATE users SET balance = balance + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [amount, memberId]
      );

      // 트랜잭션 기록
      await dbRun(
        `INSERT INTO transactions (user_id, type, amount, status, memo, created_at)
         VALUES (?, ?, ?, 'COMPLETED', ?, CURRENT_TIMESTAMP)`,
        [memberId, amount >= 0 ? 'ADMIN_ADD' : 'ADMIN_SUB', Math.abs(amount), reason || '관리자 조정']
      );

      return NextResponse.json({ success: true, message: '잔액이 조정되었습니다.' });
    }

    return NextResponse.json({ success: false, error: '알 수 없는 요청입니다.' }, { status: 400 });
  } catch (error) {
    console.error('Distributor action error:', error);
    return NextResponse.json(
      { success: false, error: '처리에 실패했습니다.' },
      { status: 500 }
    );
  }
}

// DELETE: 총판 해제
export async function DELETE(request: NextRequest) {
  try {
    const admin = checkAdmin(request);
    if (!admin) {
      return NextResponse.json({ success: false, error: '관리자 권한이 필요합니다.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ success: false, error: '회원 ID가 필요합니다.' }, { status: 400 });
    }

    // 총판 해제 (is_distributor = 0, 코드는 유지)
    await dbRun(
      'UPDATE users SET is_distributor = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [userId]
    );

    return NextResponse.json({ success: true, message: '총판이 해제되었습니다.' });
  } catch (error) {
    console.error('Distributor delete error:', error);
    return NextResponse.json(
      { success: false, error: '총판 해제에 실패했습니다.' },
      { status: 500 }
    );
  }
}
