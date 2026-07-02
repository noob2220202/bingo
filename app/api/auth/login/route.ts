import { NextRequest, NextResponse } from 'next/server';
import { getAsync, runAsync, ensureDBInitialized } from '@/lib/db';
import { generateToken } from '@/lib/jwt';
import bcrypt from 'bcryptjs';

export async function POST(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    const { id, password } = await request.json();

    if (!id || !password) {
      return NextResponse.json({ success: false, error: '아이디와 비밀번호를 입력해주세요.' }, { status: 400 });
    }

    const user = await getAsync(
      'SELECT id, password, nickname, email, phone, balance, role, status FROM users WHERE id = ?',
      [id]
    );

    if (!user) {
      return NextResponse.json({ success: false, error: '존재하지 않는 계정입니다.' }, { status: 401 });
    }

    // 비밀번호 검증 (bcrypt 또는 평문 비교 - 마이그레이션 지원)
    let isValidPassword = false;
    if (user.password.startsWith('$2')) {
      // bcrypt 해시된 비밀번호
      isValidPassword = await bcrypt.compare(password, user.password);
    } else {
      // 평문 비밀번호 (레거시) - 로그인 성공 시 해시로 업데이트
      isValidPassword = user.password === password;
      if (isValidPassword) {
        const hashedPassword = await bcrypt.hash(password, 10);
        await runAsync('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, user.id]);
      }
    }

    if (!isValidPassword) {
      return NextResponse.json({ success: false, error: '비밀번호가 올바르지 않습니다.' }, { status: 401 });
    }

    if (user.status === 'SUSPENDED' || user.status === 'BANNED') {
      return NextResponse.json({ success: false, error: '정지된 계정입니다.' }, { status: 403 });
    }

    // IP 주소 및 마지막 로그인 시간 업데이트
    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
    await runAsync('UPDATE users SET last_ip = ?, last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [ip, user.id]);

    const token = generateToken({
      oduserId: user.id,
      nickname: user.nickname,
      role: user.role,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        nickname: user.nickname,
        role: user.role,
        balance: user.balance,
      },
      token,
    });

    response.cookies.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 2, // 2시간
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ success: false, error: '로그인 처리 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
