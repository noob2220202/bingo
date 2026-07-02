import { NextRequest, NextResponse } from 'next/server';
import { runAsync, getAsync, ensureDBInitialized } from '@/lib/db';
import bcrypt from 'bcryptjs';

export async function POST(request: NextRequest) {
  try {
    await ensureDBInitialized();
    
    const { 
      id, 
      password, 
      nickname, 
      email, 
      phone,
      bankName,
      accountNumber,
      accountHolder,
      referralCode 
    } = await request.json();

    // 유효성 검사 (필수 항목)
    if (!id || id.length < 4) {
      return NextResponse.json({ success: false, error: '아이디는 4자 이상이어야 합니다.' }, { status: 400 });
    }
    if (!password || password.length < 6) {
      return NextResponse.json({ success: false, error: '비밀번호는 6자 이상이어야 합니다.' }, { status: 400 });
    }
    if (!nickname || nickname.length < 2) {
      return NextResponse.json({ success: false, error: '닉네임은 2자 이상이어야 합니다.' }, { status: 400 });
    }
    if (!email || !email.includes('@')) {
      return NextResponse.json({ success: false, error: '올바른 이메일을 입력해주세요.' }, { status: 400 });
    }
    if (!phone) {
      return NextResponse.json({ success: false, error: '전화번호를 입력해주세요.' }, { status: 400 });
    }

    // 추천코드 필수 검증
    if (!referralCode || !referralCode.trim()) {
      return NextResponse.json({ success: false, error: '추천인 코드는 필수입니다.' }, { status: 400 });
    }

    // 중복 검사
    const existingId = await getAsync('SELECT id FROM users WHERE id = ?', [id]);
    if (existingId) {
      return NextResponse.json({ success: false, error: '이미 사용 중인 아이디입니다.' }, { status: 400 });
    }

    const existingNickname = await getAsync('SELECT id FROM users WHERE nickname = ?', [nickname]);
    if (existingNickname) {
      return NextResponse.json({ success: false, error: '이미 사용 중인 닉네임입니다.' }, { status: 400 });
    }

    const existingEmail = await getAsync('SELECT id FROM users WHERE email = ?', [email]);
    if (existingEmail) {
      return NextResponse.json({ success: false, error: '이미 사용 중인 이메일입니다.' }, { status: 400 });
    }

    // 추천코드 검증 (필수)
    const referrer = await getAsync(
      'SELECT id FROM users WHERE distributor_code = ? AND is_distributor = 1',
      [referralCode.trim()]
    );
    if (!referrer) {
      return NextResponse.json({ success: false, error: '유효하지 않은 추천코드입니다.' }, { status: 400 });
    }
    const referrerId = referrer.id;

    // 비밀번호 해시
    const hashedPassword = await bcrypt.hash(password, 10);

    // 사용자 생성
    await runAsync(
      `INSERT INTO users (id, password, nickname, email, phone, balance, role, status, 
                          bank_name, account_number, account_holder, referral_code, referred_by) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, hashedPassword, nickname, email, phone, 0, 'USER', 'ACTIVE',
       bankName || null, accountNumber || null, accountHolder || null, 
       referralCode.trim(), referrerId]
    );

    return NextResponse.json({ success: true, message: '회원가입이 완료되었습니다.' });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ success: false, error: '회원가입 처리 중 오류가 발생했습니다.' }, { status: 500 });
  }
}
