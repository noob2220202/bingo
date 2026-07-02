import jwt from 'jsonwebtoken';
import { cookies } from 'next/headers';

// 운영 환경에서는 JWT_SECRET을 반드시 환경변수로 주입해야 한다.
// 미설정 시 개발 환경에서만 임시 시크릿을 허용하고, 운영에서는 토큰 발급/검증을 차단한다.
const IS_PROD = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || (IS_PROD ? '' : 'bingo-blitz-dev-secret');
const JWT_EXPIRES_IN = '2h'; // 2시간

function getSecret(): string {
  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET 환경변수가 설정되지 않았습니다. 운영 환경에서는 필수입니다.');
  }
  return JWT_SECRET;
}

export interface JWTPayload {
  oduserId: string;
  nickname: string;
  role: string;
  iat?: number;
  exp?: number;
}

// JWT 토큰 생성
export function generateToken(payload: Omit<JWTPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, getSecret(), { expiresIn: JWT_EXPIRES_IN });
}

// JWT 토큰 검증
export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, getSecret()) as JWTPayload;
  } catch (error) {
    return null;
  }
}

// 토큰 디코드 (검증 없이)
export function decodeToken(token: string): JWTPayload | null {
  try {
    return jwt.decode(token) as JWTPayload;
  } catch (error) {
    return null;
  }
}

// 쿠키에서 토큰 가져오기
export async function getTokenFromCookies(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token');
    return token?.value || null;
  } catch {
    return null;
  }
}

// 현재 사용자 정보 가져오기
export async function getCurrentUser(): Promise<JWTPayload | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  return verifyToken(token);
}

// 관리자 확인
export async function isAdmin(): Promise<boolean> {
  const user = await getCurrentUser();
  return user?.role === 'ADMIN';
}

// Request에서 토큰 가져오기
export function getTokenFromRequest(request: Request): string | null {
  // Authorization 헤더에서 가져오기
  const authHeader = request.headers.get('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  // 쿠키에서 가져오기
  const cookieHeader = request.headers.get('Cookie');
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').map(c => c.trim());
    const authCookie = cookies.find(c => c.startsWith('auth_token='));
    if (authCookie) {
      return authCookie.split('=')[1];
    }
  }

  return null;
}

// Request에서 사용자 정보 가져오기
export function getUserFromRequest(request: Request): JWTPayload | null {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  return verifyToken(token);
}

// 관리자 권한 확인
export function isAdminFromRequest(request: Request): boolean {
  const user = getUserFromRequest(request);
  return user?.role === 'ADMIN';
}
