import sqlite3 from 'sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';

const dbPath = path.join(process.cwd(), 'bingo.db');

const db = new sqlite3.Database(dbPath);

// Promise 래퍼 함수들
export const runAsync = (sql: string, params: any[] = []): Promise<any> => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
};

export const getAsync = (sql: string, params: any[] = []): Promise<any> => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

export const allAsync = (sql: string, params: any[] = []): Promise<any[]> => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
};

// 별칭 (API에서 사용)
export const dbRun = runAsync;
export const dbGet = getAsync;
export const dbAll = allAsync;

// DB 초기화 플래그
let dbInitialized = false;

// DB 초기화 보장
export async function ensureDBInitialized() {
  if (!dbInitialized) {
    await initDB();
    dbInitialized = true;
  }
}

// DB 초기화 - 모든 테이블 생성
export async function initDB() {
  // 유저 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      password TEXT NOT NULL,
      nickname TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      balance INTEGER NOT NULL DEFAULT 0,
      total_bet INTEGER NOT NULL DEFAULT 0,
      total_win INTEGER NOT NULL DEFAULT 0,
      total_charge INTEGER NOT NULL DEFAULT 0,
      total_withdraw INTEGER NOT NULL DEFAULT 0,
      role TEXT NOT NULL DEFAULT 'USER',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      last_ip TEXT DEFAULT '',
      last_login_at DATETIME,
      bank_name TEXT,
      account_number TEXT,
      account_holder TEXT,
      referral_code TEXT,
      referred_by TEXT,
      is_distributor INTEGER NOT NULL DEFAULT 0,
      distributor_code TEXT UNIQUE,
      commission_rate INTEGER NOT NULL DEFAULT 5,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  // 기존 테이블에 새 컬럼 추가 (ALTER TABLE은 에러 무시)
  try {
    await runAsync(`ALTER TABLE users ADD COLUMN total_charge INTEGER NOT NULL DEFAULT 0`);
  } catch (e) {}
  try {
    await runAsync(`ALTER TABLE users ADD COLUMN total_withdraw INTEGER NOT NULL DEFAULT 0`);
  } catch (e) {}
  try {
    await runAsync(`ALTER TABLE users ADD COLUMN commission_rate INTEGER NOT NULL DEFAULT 5`);
  } catch (e) {}
  try {
    await runAsync(`ALTER TABLE users ADD COLUMN last_login_at DATETIME`);
  } catch (e) {}

  // 거래 내역 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      balance_before INTEGER NOT NULL DEFAULT 0,
      balance_after INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING',
      description TEXT DEFAULT '',
      memo TEXT DEFAULT '',
      room_id TEXT,
      round_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);
  
  // memo 필드 추가 (기존 테이블용)
  try {
    await runAsync(`ALTER TABLE transactions ADD COLUMN memo TEXT DEFAULT ''`);
  } catch (e) {}

  // 충전/출금 요청 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS charge_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      bank_name TEXT,
      account_number TEXT,
      account_holder TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      processed_at DATETIME,
      processed_by TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // 게임 라운드 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS game_rounds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      round_number INTEGER NOT NULL UNIQUE,
      number_sequence TEXT NOT NULL,
      started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      ended_at DATETIME,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    )
  `);

  // 게임 결과 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS game_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      round_id INTEGER NOT NULL,
      room_id TEXT NOT NULL,
      total_players INTEGER NOT NULL,
      total_bet INTEGER NOT NULL,
      commission INTEGER NOT NULL,
      prize_pool INTEGER NOT NULL,
      winner_count INTEGER NOT NULL,
      prize_per_winner INTEGER NOT NULL,
      winners_data TEXT NOT NULL,
      completed_at DATETIME DEFAULT (datetime('now', '+9 hours')),
      FOREIGN KEY (round_id) REFERENCES game_rounds(id)
    )
  `);

  // 게임 배팅 내역 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS game_bets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      round_number INTEGER NOT NULL,
      room_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      nickname TEXT NOT NULL,
      bet_amount INTEGER NOT NULL,
      bingo_card TEXT NOT NULL,
      is_winner INTEGER NOT NULL DEFAULT 0,
      prize_amount INTEGER NOT NULL DEFAULT 0,
      lines_completed INTEGER NOT NULL DEFAULT 0,
      completed_at_number INTEGER,
      created_at DATETIME DEFAULT (datetime('now', '+9 hours')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // 방 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      bet_amount INTEGER NOT NULL,
      max_players INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'OPEN',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 공지사항 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'NORMAL',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 방문자 통계 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS visits (
      ip TEXT PRIMARY KEY,
      user_agent TEXT,
      visited_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 채팅 로그 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS chat_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      nickname TEXT NOT NULL,
      message TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'ko',
      room_id TEXT,
      is_system INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 광고 배너 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      position TEXT NOT NULL,
      image_url TEXT NOT NULL,
      link_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 사이트 설정 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 알림 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL DEFAULT 'NOTICE',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_url TEXT,
      target_type TEXT NOT NULL DEFAULT 'ALL',
      target_user_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 알림 읽음 상태 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS notification_reads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      notification_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      read_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (notification_id) REFERENCES notifications(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      UNIQUE(notification_id, user_id)
    )
  `);

  // 이벤트/공지 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL DEFAULT 'EVENT',
      title TEXT NOT NULL,
      image_url TEXT,
      content TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 관리자 입금 계좌 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS admin_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bank_name TEXT NOT NULL,
      account_number TEXT NOT NULL,
      account_holder TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 총판 정산 내역 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS distributor_settlements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      distributor_id TEXT NOT NULL,
      period_charge INTEGER NOT NULL DEFAULT 0,
      period_withdraw INTEGER NOT NULL DEFAULT 0,
      commission_rate INTEGER NOT NULL,
      carryover_amount INTEGER NOT NULL DEFAULT 0,
      settlement_amount INTEGER NOT NULL,
      processed_by TEXT NOT NULL,
      settled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (distributor_id) REFERENCES users(id),
      FOREIGN KEY (processed_by) REFERENCES users(id)
    )
  `);

  // 총판 이월 금액 테이블
  await runAsync(`
    CREATE TABLE IF NOT EXISTS distributor_carryover (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      distributor_id TEXT NOT NULL,
      amount INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (distributor_id) REFERENCES users(id)
    )
  `);

  // 기본 설정 추가
  await createDefaultSettings();

  // 기본 방 생성
  await createDefaultRooms();

  // 기본 관리자 계정 생성
  await createDefaultAdmin();

  console.log('[DB] Database initialized successfully');
}

// 기본 방 생성
async function createDefaultRooms() {
  const existingRooms = await allAsync('SELECT COUNT(*) as count FROM rooms');
  if (existingRooms[0]?.count > 0) return;

  // 1만원 방 10개
  for (let i = 0; i < 10; i++) {
    await runAsync(
      'INSERT OR IGNORE INTO rooms (id, type, name, bet_amount, max_players, status) VALUES (?, ?, ?, ?, ?, ?)',
      [`room_10000_${i + 1}`, 'ROOM_10000', `1만원 방 #${i + 1}`, 10000, 50, 'OPEN']
    );
  }

  // 2만원 방 5개
  for (let i = 0; i < 5; i++) {
    await runAsync(
      'INSERT OR IGNORE INTO rooms (id, type, name, bet_amount, max_players, status) VALUES (?, ?, ?, ?, ?, ?)',
      [`room_20000_${i + 1}`, 'ROOM_20000', `2만원 방 #${i + 1}`, 20000, 50, 'OPEN']
    );
  }

  // 5만원 방 5개
  for (let i = 0; i < 5; i++) {
    await runAsync(
      'INSERT OR IGNORE INTO rooms (id, type, name, bet_amount, max_players, status) VALUES (?, ?, ?, ?, ?, ?)',
      [`room_50000_${i + 1}`, 'ROOM_50000', `5만원 방 #${i + 1}`, 50000, 50, 'OPEN']
    );
  }

  // 10만원 방 1개
  await runAsync(
    'INSERT OR IGNORE INTO rooms (id, type, name, bet_amount, max_players, status) VALUES (?, ?, ?, ?, ?, ?)',
    ['room_100000_1', 'ROOM_100000', '10만원 방 #1', 100000, 50, 'OPEN']
  );

  console.log('[DB] Default rooms created');
}

// 기본 설정 생성
async function createDefaultSettings() {
  const defaults = [
    ['commission_rate', '20'],
    ['bonus_time_enabled', 'true'],
    ['bonus_time_threshold', '120'],
    ['bgm_enabled', 'true'],
    ['bgm_volume', '50'],
    ['shuffle_duration', '60'],
    ['draw_interval', '2500'],
    ['ad_duration', '15'],
    ['countdown_duration', '5'],
  ];

  for (const [key, value] of defaults) {
    await runAsync(
      'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
      [key, value]
    );
  }

  console.log('[DB] Default settings created');
}

// 기본 관리자 계정 생성
async function createDefaultAdmin() {
  // 기존 admin ID가 있으면 role을 ADMIN으로 업데이트
  const existingAdminById = await getAsync('SELECT id, role FROM users WHERE id = ?', ['admin']);
  if (existingAdminById) {
    if (existingAdminById.role !== 'ADMIN') {
      await runAsync('UPDATE users SET role = ? WHERE id = ?', ['ADMIN', 'admin']);
      console.log('[DB] Updated admin role to ADMIN');
    }
    return;
  }

  // ADMIN role 계정이 있는지 확인
  const existingAdmin = await getAsync('SELECT id FROM users WHERE role = ?', ['ADMIN']);
  if (existingAdmin) return;

  // 비밀번호 해시
  const hashedPassword = await bcrypt.hash('admin123', 10);

  await runAsync(
    `INSERT OR IGNORE INTO users (id, password, nickname, email, phone, balance, role, status) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ['admin', hashedPassword, 'Administrator', 'admin@bingo.com', '000-0000-0000', 0, 'ADMIN', 'ACTIVE']
  );

  console.log('[DB] Default admin created (admin/admin123)');
}

export default db;
