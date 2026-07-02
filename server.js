const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const sqlite3 = require('sqlite3');
const path = require('path');
const jwt = require('jsonwebtoken');

const dev = process.env.NODE_ENV !== 'production';

// ==========================================
// 인증 (JWT) - REST API와 동일한 시크릿 사용
// ==========================================
const JWT_SECRET =
  process.env.JWT_SECRET ||
  (dev ? 'bingo-blitz-dev-secret' : null);

if (!JWT_SECRET) {
  console.error('[FATAL] JWT_SECRET 환경변수가 설정되지 않았습니다. 운영 환경에서는 필수입니다.');
  process.exit(1);
}

// 요청 쿠키 문자열에서 특정 쿠키 값 추출
function parseCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  const cookies = cookieHeader.split(';');
  for (const c of cookies) {
    const [k, ...v] = c.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

// 소켓 핸드셰이크 쿠키에서 검증된 사용자 정보 추출 (스푸핑 방지)
function getVerifiedSocketUser(socket) {
  try {
    const token = parseCookie(socket.handshake.headers.cookie, 'auth_token');
    if (!token) return null;
    const payload = jwt.verify(token, JWT_SECRET);
    return {
      oduserId: payload.oduserId,
      nickname: payload.nickname,
      role: payload.role || 'USER',
    };
  } catch {
    return null;
  }
}
const hostname = process.env.HOSTNAME || 'localhost';
const port = parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// ==========================================
// 데이터베이스 연결
// ==========================================
const dbPath = path.join(process.cwd(), 'bingo.db');
const db = new sqlite3.Database(dbPath);

console.log('[DB] Connected to bingo.db');

// 관리자 계정 확인/생성
async function ensureAdminAccount() {
  const bcrypt = require('bcryptjs');
  
  try {
    // admin 계정 확인
    const adminUser = await dbGet('SELECT id, role FROM users WHERE id = ?', ['admin']);
    
    if (adminUser) {
      // 기존 admin 계정이 ADMIN role이 아니면 업데이트
      if (adminUser.role !== 'ADMIN') {
        await dbRun('UPDATE users SET role = ? WHERE id = ?', ['ADMIN', 'admin']);
        console.log('[DB] Updated admin role to ADMIN');
      } else {
        console.log('[DB] Admin account verified');
      }
    } else {
      // admin 계정이 없으면 생성
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await dbRun(
        `INSERT INTO users (id, password, nickname, email, phone, balance, role, status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ['admin', hashedPassword, 'Administrator', 'admin@bingo.com', '000-0000-0000', 0, 'ADMIN', 'ACTIVE']
      );
      console.log('[DB] Default admin created (admin/admin123)');
    }
  } catch (error) {
    console.error('[DB] Admin account error:', error);
  }
}

// DB 헬퍼 함수 (Promise 기반)
function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) {
        console.error('[DB] Run error:', err);
        reject(err);
      } else {
        resolve({ lastID: this.lastID, changes: this.changes });
      }
    });
  });
}

function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        console.error('[DB] Get error:', err);
        reject(err);
      } else {
        resolve(row);
      }
    });
  });
}

function dbAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        console.error('[DB] All error:', err);
        reject(err);
      } else {
        resolve(rows || []);
      }
    });
  });
}

// ==========================================
// 전역 통계
// ==========================================
const globalStats = {
  totalGames: 0,
  totalPrize: 0,
  onlineUsers: 0,
  jackpots: 0,
};

// 최근 우승자 (최대 10명)
const recentWinners = [];

// 전역 채팅 (최대 50개)
const globalChat = [];

// ==========================================
// 게임 상태 (타이밍만 전역으로 관리)
// ==========================================
const gameState = {
  round: 1,
  phase: 'SHUFFLE',
  phaseStartTime: Date.now(),
  phaseEndTime: Date.now() + 60000,
  bonusTime: 0,
};

// 게임 설정
const gameSettings = {
  shuffleDuration: 60,
  drawInterval: 2500,
  adDuration: 15,
  countdownDuration: 5,
  bonusTimeEnabled: true,
  bonusTimeThreshold: 120,
  commissionRate: 20,
};

// 방 상태 (각 방마다 독립적인 숫자 시퀀스)
const rooms = new Map();

// 관리자가 잠근 방 목록
const lockedRooms = new Set();

// 재입장용 세션 저장 (유저별 게임 상태 유지)
const playerSessions = new Map(); // oduserId -> { roomId, bingoCard, hasBet, ... }

// 게임 종료 플래그 (race condition 방지)
let gameEnded = false;

// ==========================================
// 유틸리티 함수
// ==========================================
function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function generateBingoCard() {
  const numbers = shuffleArray(Array.from({ length: 40 }, (_, i) => i + 1)).slice(0, 25);
  const card = [];
  for (let i = 0; i < 5; i++) {
    card.push(numbers.slice(i * 5, (i + 1) * 5));
  }
  return card;
}

function checkBingoLines(card, markedNumbers) {
  if (!card || !Array.isArray(card)) return { lines: 0, completedLines: [] };
  const marked = new Set(markedNumbers);
  let lines = 0;
  const completedLines = [];

  // 가로 5줄
  for (let row = 0; row < 5; row++) {
    if (card[row]?.every(num => marked.has(num))) {
      lines++;
      completedLines.push({ type: 'row', index: row });
    }
  }

  // 세로 5줄
  for (let col = 0; col < 5; col++) {
    if (card.every(row => row[col] && marked.has(row[col]))) {
      lines++;
      completedLines.push({ type: 'col', index: col });
    }
  }

  // 대각선 2줄
  const diag1 = [0, 1, 2, 3, 4].map(i => card[i]?.[i]).filter(Boolean);
  const diag2 = [0, 1, 2, 3, 4].map(i => card[i]?.[4 - i]).filter(Boolean);
  if (diag1.length === 5 && diag1.every(num => marked.has(num))) {
    lines++;
    completedLines.push({ type: 'diag', index: 0 });
  }
  if (diag2.length === 5 && diag2.every(num => marked.has(num))) {
    lines++;
    completedLines.push({ type: 'diag', index: 1 });
  }

  return { lines, completedLines };
}

function getRoomPlayerCounts() {
  const counts = {};
  rooms.forEach((room, roomId) => {
    counts[roomId] = room.players.size;
  });
  return counts;
}

// 방 금액 추출
function getRoomBetAmount(roomId) {
  if (roomId.includes('100000')) return 100000;
  if (roomId.includes('50000')) return 50000;
  if (roomId.includes('20000')) return 20000;
  if (roomId.includes('10000')) return 10000;
  return 20000; // 기본값
}

// 방 초기화 함수
function initRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      players: new Map(),
      winners: [],
      numberSequence: shuffleArray(Array.from({ length: 40 }, (_, i) => i + 1)),
      drawnNumbers: [],
      currentNumberIndex: 0,
      bettingPlayers: new Set(),
      gameEnded: false, // 게임 종료 플래그
    });
  }
  return rooms.get(roomId);
}

// 방 숫자 시퀀스 리셋
function resetRoomSequence(roomId) {
  const room = rooms.get(roomId);
  if (room) {
    room.numberSequence = shuffleArray(Array.from({ length: 40 }, (_, i) => i + 1));
    room.drawnNumbers = [];
    room.currentNumberIndex = 0;
    room.winners = [];
    room.bettingPlayers = new Set();
    room.gameEnded = false; // 게임 종료 플래그 리셋
  }
}

// ==========================================
// DB 트랜잭션 함수들
// ==========================================

// 배팅 처리 (잔액 차감 + 거래 기록)
async function processBet(userId, roomId, betAmount) {
  try {
    // 원자적 차감: 잔액이 충분할 때만 1행이 변경된다 (동시 요청 중복 차감 방지)
    const result = await dbRun(
      'UPDATE users SET balance = balance - ?, total_bet = total_bet + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND balance >= ?',
      [betAmount, betAmount, userId, betAmount]
    );

    if (result.changes === 0) {
      return { success: false, error: '잔액 부족' };
    }

    // 차감이 성공했으므로 갱신 후 잔액을 조회 (원자적 갱신 이후 값이 정확)
    const user = await dbGet('SELECT balance FROM users WHERE id = ?', [userId]);
    const newBalance = user.balance;
    const balanceBefore = newBalance + betAmount;

    await dbRun(`INSERT INTO transactions (user_id, type, amount, balance_before, balance_after, status, description, room_id)
           VALUES (?, 'BET', ?, ?, ?, 'COMPLETED', ?, ?)`,
      [userId, -betAmount, balanceBefore, newBalance, `${roomId} 배팅`, roomId]);

    console.log(`[DB] Bet processed: ${userId} - ₩${betAmount}`);
    return { success: true, newBalance };
  } catch (error) {
    console.error('[DB] Bet error:', error);
    return { success: false, error: '배팅 처리 실패' };
  }
}

// 당첨금 지급
async function processWinning(userId, roomId, prizeAmount, isJackpot) {
  try {
    const user = await dbGet('SELECT balance, total_win FROM users WHERE id = ?', [userId]);
    if (!user) return { success: false };

    // 원자적 가산 (동시 갱신 손실 방지)
    await dbRun('UPDATE users SET balance = balance + ?, total_win = total_win + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [prizeAmount, prizeAmount, userId]);

    const refreshed = await dbGet('SELECT balance FROM users WHERE id = ?', [userId]);
    const newBalance = refreshed.balance;
    const balanceBefore = newBalance - prizeAmount;

    const description = isJackpot ? `${roomId} 잭팟 당첨!` : `${roomId} 당첨`;
    await dbRun(`INSERT INTO transactions (user_id, type, amount, balance_before, balance_after, status, description, room_id)
           VALUES (?, 'WIN', ?, ?, ?, 'COMPLETED', ?, ?)`,
      [userId, prizeAmount, balanceBefore, newBalance, description, roomId]);
    
    console.log(`[DB] Prize paid: ${userId} + ₩${prizeAmount}`);
    return { success: true, newBalance };
  } catch (error) {
    console.error('[DB] Prize error:', error);
    return { success: false };
  }
}

// 게임 라운드 기록
async function recordGameRound(roundNumber, roomId, winners, prizePool, totalPlayers, totalBet) {
  try {
    const commission = Math.floor(totalBet * 0.2);
    const winnersData = JSON.stringify(winners.map(w => ({
      oduserId: w.oduserId,
      nickname: w.nickname,
      lines: w.lines,
      prize: w.prize,
      isJackpot: w.isJackpot || false,
    })));
    
    await dbRun(`INSERT INTO game_results (round_id, room_id, total_players, total_bet, commission, prize_pool, winner_count, prize_per_winner, winners_data)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [roundNumber, roomId, totalPlayers || 0, totalBet || 0, commission, prizePool || 0, winners.length, winners.length > 0 ? Math.floor(prizePool / winners.length) : 0, winnersData]);
    console.log(`[DB] Game round ${roundNumber} recorded for ${roomId}`);
  } catch (error) {
    console.error('[DB] Round record error:', error);
  }
}

// ==========================================
// 서버 시작
// ==========================================
app.prepare().then(async () => {
  // 관리자 계정 확인/생성
  await ensureAdminAccount();

  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  const { Server } = require('socket.io');
  const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST'], credentials: true },
    transports: ['websocket', 'polling'],
  });

  // 연결 시 쿠키 JWT를 검증해 신원을 서버가 결정 (익명 관전은 허용)
  io.use((socket, next) => {
    const verified = getVerifiedSocketUser(socket);
    if (verified) {
      socket.oduserId = verified.oduserId;
      socket.nickname = verified.nickname;
      socket.role = verified.role;
    }
    next();
  });

  // ==========================================
  // 게임 루프
  // ==========================================
  const PHASE_DURATIONS = {
    SHUFFLE: 60000,
    DRAW: 100000,
    AD: 15000,
    COUNTDOWN: 5000,
  };

  let phaseTimer = null;
  let drawTimers = new Map();

  function broadcastGameState() {
    io.emit('game:state', {
      round: gameState.round,
      phase: gameState.phase,
      phaseStartTime: gameState.phaseStartTime,
      phaseEndTime: gameState.phaseEndTime,
    });

    rooms.forEach((room, roomId) => {
      io.to(roomId).emit('room:drawState', {
        drawnNumbers: room.drawnNumbers,
        currentNumber: room.drawnNumbers.length > 0 
          ? room.drawnNumbers[room.drawnNumbers.length - 1] 
          : null,
      });
    });
  }

  function broadcastStats() {
    globalStats.onlineUsers = io.engine.clientsCount;
    io.emit('stats:update', globalStats);
  }

  function broadcastRoomCounts() {
    io.emit('rooms:counts', getRoomPlayerCounts());
  }

  // 방별 베팅자 수 브로드캐스트
  function broadcastRoomBettingCounts() {
    const bettingCounts = {};
    rooms.forEach((room, roomId) => {
      bettingCounts[roomId] = {
        bettingCount: room.bettingPlayers.size,
        totalPlayers: room.players.size,
      };
    });
    io.emit('rooms:bettingCounts', bettingCounts);
  }

  // 방 상태 브로드캐스트 (잠금 여부)
  function broadcastRoomStatuses() {
    const statuses = {};
    
    // 메모리의 방들 상태
    rooms.forEach((room, roomId) => {
      // 관리자 잠금 또는 (DRAW 페이즈이고 베팅자가 있으면) 잠금
      const isAdminLocked = lockedRooms.has(roomId);
      const isGameLocked = gameState.phase === 'DRAW' && room.bettingPlayers.size > 0;
      statuses[roomId] = (isAdminLocked || isGameLocked) ? 'LOCKED' : 'OPEN';
    });
    
    // 관리자가 잠근 방 중 메모리에 없는 방도 포함
    lockedRooms.forEach(roomId => {
      if (!statuses[roomId]) {
        statuses[roomId] = 'LOCKED';
      }
    });
    
    io.emit('rooms:statuses', statuses);
  }

  async function startPhase(phase) {
    if (phaseTimer) clearTimeout(phaseTimer);
    
    drawTimers.forEach(timer => clearInterval(timer));
    drawTimers.clear();

    gameState.phase = phase;
    gameState.phaseStartTime = Date.now();

    let phaseDuration = PHASE_DURATIONS[phase];

    if (phase === 'SHUFFLE' && gameState.bonusTime > 0) {
      phaseDuration += gameState.bonusTime * 1000;
      console.log(`[Game] Bonus time applied: +${gameState.bonusTime}s`);
      io.emit('game:bonusTime', { bonusTime: gameState.bonusTime });
      gameState.bonusTime = 0;
    }

    gameState.phaseEndTime = Date.now() + phaseDuration;

    console.log(`[Game] Phase: ${phase}, Round: ${gameState.round}`);

    io.emit('game:phase', {
      phase,
      endTime: gameState.phaseEndTime,
      round: gameState.round,
    });

    if (phase === 'SHUFFLE') {
      rooms.forEach((room, roomId) => {
        resetRoomSequence(roomId);
        
        // socketId가 null인 플레이어 정리 (연결 끊긴 상태로 남아있던 플레이어)
        room.players.forEach((player, oduserId) => {
          if (player.socketId === null) {
            room.players.delete(oduserId);
            room.bettingPlayers.delete(oduserId);
            console.log(`[Room] Cleaned up disconnected player ${oduserId} from ${roomId}`);
          }
        });
        
        room.players.forEach((player) => {
          player.bingoCard = { numbers: generateBingoCard(), isConfirmed: false };
          player.lines = 0;
          player.completedLines = [];
          player.isReady = false;
          player.hasBet = false;
        });
        
        // bettingPlayers 초기화
        room.bettingPlayers.clear();
        
        io.to(roomId).emit('room:reset', { 
          drawnNumbers: [],
          currentNumber: null,
        });
        
        io.to(roomId).emit('room:info', { 
          players: Array.from(room.players.values()),
          drawnNumbers: [],
          currentNumber: null,
        });
      });

      broadcastGameState();
      broadcastRoomCounts();
      broadcastRoomStatuses(); // 방 상태 잠금 해제
    } 
    else if (phase === 'DRAW') {
      // 2인 이상 베팅 체크
      let totalBettingPlayers = 0;
      rooms.forEach((room) => {
        totalBettingPlayers += room.bettingPlayers.size;
      });

      if (totalBettingPlayers < 2) {
        // 베팅자 2인 미만이면 환불 후 SHUFFLE 재시작
        console.log('[Game] Less than 2 betting players. Refunding bets and restarting SHUFFLE.');
        
        // 모든 방의 베팅자에게 환불
        for (const [roomId, room] of rooms) {
          const betAmount = getRoomBetAmount(roomId);
          
          for (const oduserId of room.bettingPlayers) {
            const player = room.players.get(oduserId);
            if (player) {
              try {
                // 원자적 잔액 복구
                await dbRun('UPDATE users SET balance = balance + ? WHERE id = ?', [betAmount, oduserId]);
                const refreshed = await dbGet('SELECT balance FROM users WHERE id = ?', [oduserId]);
                const newBalance = refreshed?.balance || 0;
                const balanceBefore = newBalance - betAmount;

                // 거래 내역 기록
                await dbRun(
                  `INSERT INTO transactions (user_id, type, amount, balance_before, balance_after, status, description, created_at)
                   VALUES (?, 'REFUND', ?, ?, ?, 'COMPLETED', '인원 부족으로 환불', datetime('now', '+9 hours'))`,
                  [oduserId, betAmount, balanceBefore, newBalance]
                );
                
                // 클라이언트에 잔액 업데이트 전송
                if (player.socketId) {
                  io.to(player.socketId).emit('balance:update', { balance: newBalance });
                  io.to(player.socketId).emit('bet:refunded', { 
                    amount: betAmount, 
                    newBalance,
                    reason: '인원 부족으로 배팅이 취소되었습니다.' 
                  });
                }
                
                console.log(`[Refund] ${player.nickname} refunded ₩${betAmount}`);
              } catch (err) {
                console.error(`[Refund] Failed to refund ${oduserId}:`, err);
              }
            }
            
            // 베팅 상태 초기화
            if (player) {
              player.hasBet = false;
              player.isReady = false;
              if (player.bingoCard) {
                player.bingoCard.isConfirmed = false;
              }
            }
          }
          
          // 베팅자 목록 초기화
          room.bettingPlayers.clear();
        }
        
        gameState.bonusTime = 0; // 연장 없음
        io.emit('game:insufficientPlayers', { 
          message: '베팅 인원 부족으로 환불되었습니다. 대기 중...',
          bonusTime: 0 
        });
        startPhase('SHUFFLE');
        return;
      }

      console.log('[Game] Starting number draw for each room...');
      
      // 전역 게임 종료 플래그 리셋
      gameEnded = false;
      
      // 방 상태 잠금으로 브로드캐스트
      broadcastRoomStatuses();
      
      rooms.forEach((room, roomId) => {
        room.gameEnded = false; // 방별 게임 종료 플래그 리셋
        
        const timer = setInterval(() => {
          // 게임 종료 체크 (race condition 방지)
          if (room.gameEnded || gameEnded) {
            clearInterval(timer);
            drawTimers.delete(roomId);
            return;
          }
          
          if (room.currentNumberIndex < room.numberSequence.length) {
            const num = room.numberSequence[room.currentNumberIndex];
            room.drawnNumbers.push(num);
            room.currentNumberIndex++;
            
            console.log(`[Room ${roomId}] Drew: ${num} (${room.currentNumberIndex}/40)`);
            
            io.to(roomId).emit('game:number', {
              number: num,
              drawnNumbers: room.drawnNumbers,
              index: room.currentNumberIndex,
            });
            
            // 각 플레이어의 빙고 상태 업데이트 및 줄 체크
            room.players.forEach((player, oduserId) => {
              if (player.bingoCard?.numbers && player.bingoCard.isConfirmed) {
                const flat = player.bingoCard.numbers.flat();
                const marked = room.drawnNumbers.filter(n => flat.includes(n));
                const result = checkBingoLines(player.bingoCard.numbers, marked);
                
                const prevLines = player.lines || 0;
                player.lines = result.lines;
                player.completedLines = result.completedLines;
                
                // 새로운 줄이 완성되면 알림
                if (result.lines > prevLines) {
                  const socketId = player.socketId;
                  io.to(socketId).emit('bingo:lineComplete', {
                    lines: result.lines,
                    completedLines: result.completedLines,
                    newLines: result.lines - prevLines,
                  });
                }
              }
            });
            
            checkWinnersInRoom(roomId, io);
          }
        }, gameSettings.drawInterval);
        
        drawTimers.set(roomId, timer);
      });
    }
    else if (phase === 'AD') {
      drawTimers.forEach(timer => clearInterval(timer));
      drawTimers.clear();
      
      finalizeAllWinners(io);
      globalStats.totalGames++;
      broadcastStats();
    }

    phaseTimer = setTimeout(() => {
      const phases = ['SHUFFLE', 'DRAW', 'AD', 'COUNTDOWN'];
      const currentIndex = phases.indexOf(phase);
      const nextIndex = (currentIndex + 1) % phases.length;
      if (nextIndex === 0) gameState.round++;
      startPhase(phases[nextIndex]);
    }, phaseDuration);
  }

  // 특정 방에서 승자 체크
  function checkWinnersInRoom(roomId, io) {
    const room = rooms.get(roomId);
    if (!room) return;
    
    // 이미 게임이 종료되었으면 무시
    if (room.gameEnded || gameEnded) return;

    const winnersBeforeCheck = room.winners.length;

    room.players.forEach((player) => {
      if (!player.bingoCard?.numbers || !player.bingoCard.isConfirmed) return;
      if (!player.hasBet) return;
      
      const flat = player.bingoCard.numbers.flat();
      const marked = room.drawnNumbers.filter(n => flat.includes(n));
      const result = checkBingoLines(player.bingoCard.numbers, marked);
      
      player.lines = result.lines;
      player.completedLines = result.completedLines;
      
      if (result.lines >= 3 && !room.winners.find(w => w.oduserId === player.oduserId)) {
        room.winners.push({
          oduserId: player.oduserId,
          nickname: player.nickname,
          lines: result.lines,
          completedAt: Date.now(),
          prize: 0,
        });
        
        console.log(`[Room ${roomId}] BINGO! ${player.nickname} - ${result.lines} lines`);
        
        io.to(roomId).emit('room:winner', {
          oduserId: player.oduserId,
          nickname: player.nickname,
          lines: result.lines,
        });
        
        io.to(player.socketId).emit('bingo:complete', {
          lines: result.lines,
          completedLines: result.completedLines,
        });
      }
    });

    // 첫 번째 승자가 발생했을 때 즉시 라운드 종료
    if (winnersBeforeCheck === 0 && room.winners.length > 0) {
      // 즉시 게임 종료 플래그 설정 (race condition 방지)
      room.gameEnded = true;
      gameEnded = true;
      
      const remainingTime = Math.floor((gameState.phaseEndTime - Date.now()) / 1000);
      
      // 남은 시간을 보너스 시간으로 추가
      if (remainingTime > 0) {
        gameState.bonusTime = Math.max(gameState.bonusTime, remainingTime);
        console.log(`[Game] Winner found! Bonus time: ${remainingTime}s added to next round`);
        io.emit('game:bonusTimeEarned', { bonusTime: remainingTime, roomId });
      }
      
      // 즉시 라운드 종료 - AD 페이즈로 전환
      console.log(`[Game] Ending DRAW phase early due to winner in ${roomId}`);
      
      // 현재 타이머와 추첨 타이머 모두 즉시 정리
      if (phaseTimer) {
        clearTimeout(phaseTimer);
        phaseTimer = null;
      }
      
      // 모든 방의 draw 타이머 정리
      drawTimers.forEach((timer, rid) => {
        clearInterval(timer);
        const r = rooms.get(rid);
        if (r) r.gameEnded = true;
      });
      drawTimers.clear();
      
      // AD 페이즈로 즉시 전환 (약간의 딜레이로 승자 이펙트 표시)
      setTimeout(() => {
        startPhase('AD');
      }, 300);
    }
  }

  // 모든 방의 승자 정산
  async function finalizeAllWinners(io) {
    for (const [roomId, room] of rooms) {
      const betAmount = getRoomBetAmount(roomId);
      const bettingPlayersCount = room.bettingPlayers.size;
      
      if (bettingPlayersCount === 0) continue;
      
      const totalBet = bettingPlayersCount * betAmount;
      const prizePool = Math.floor(totalBet * (1 - gameSettings.commissionRate / 100));
      
      if (room.winners.length > 0) {
        const prizePerWinner = Math.floor(prizePool / room.winners.length);
        const roomLabel = betAmount === 10000 ? '1만원 방' :
                          betAmount === 20000 ? '2만원 방' : 
                          betAmount === 50000 ? '5만원 방' : '10만원 방';

        for (const w of room.winners) {
          w.prize = prizePerWinner;
          w.isJackpot = room.winners.length === 1 && bettingPlayersCount >= 5;
          
          const result = await processWinning(w.oduserId, roomId, prizePerWinner, w.isJackpot);
          
          if (result.success) {
            const player = room.players.get(w.oduserId);
            if (player) {
              io.to(player.socketId).emit('balance:update', { 
                balance: result.newBalance,
                prize: prizePerWinner,
              });
            }
          }
          
          // 배팅 내역 테이블에 승자 정보 업데이트
          try {
            await dbRun(
              `UPDATE game_bets SET is_winner = 1, prize_amount = ?, lines_completed = ?, completed_at_number = ?
               WHERE round_number = ? AND room_id = ? AND user_id = ?`,
              [prizePerWinner, w.lines || 3, w.completedAt || 0, gameState.round, roomId, w.oduserId]
            );
          } catch (err) {
            console.error('[Game] Failed to update winner in game_bets:', err);
          }
          
          recentWinners.unshift({
            oduserId: w.oduserId,
            nickname: w.nickname,
            prize: prizePerWinner,
            room: roomLabel,
            isJackpot: w.isJackpot,
            timestamp: Date.now(),
          });
          
          if (recentWinners.length > 10) recentWinners.pop();
          globalStats.totalPrize += prizePerWinner;
          if (w.isJackpot) globalStats.jackpots++;
        }

        await recordGameRound(gameState.round, roomId, room.winners, prizePool, bettingPlayersCount, totalBet);

        io.to(roomId).emit('game:winners', { 
          roomId, 
          winners: room.winners, 
          prizePool,
          totalPlayers: bettingPlayersCount,
        });
        
        io.emit('winners:update', recentWinners);

        if (room.winners.length === 1 && room.winners[0].isJackpot) {
          io.emit('game:jackpot', {
            roomId,
            winnerName: room.winners[0].nickname,
            prize: room.winners[0].prize,
          });
        }
      } else {
        io.to(roomId).emit('game:noWinners', { 
          roomId,
          totalPlayers: bettingPlayersCount,
          prizePool,
        });
      }
    }
  }

  // ==========================================
  // 소켓 이벤트 핸들러
  // ==========================================
  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    socket.emit('game:state', {
      round: gameState.round,
      phase: gameState.phase,
      phaseStartTime: gameState.phaseStartTime,
      phaseEndTime: gameState.phaseEndTime,
    });

    broadcastStats();

    // 신원은 핸드셰이크 쿠키(JWT)로만 결정한다. 클라이언트가 보낸 oduserId는 신뢰하지 않는다.
    socket.on('auth', () => {
      if (socket.oduserId) {
        console.log(`[Socket] Auth verified: ${socket.nickname} (${socket.oduserId})`);
      } else {
        console.log(`[Socket] Auth rejected: no valid token`);
      }
    });

    socket.on('join:main', () => {
      socket.emit('stats:update', globalStats);
      socket.emit('winners:update', recentWinners);
      socket.emit('chat:history', globalChat);
      socket.emit('rooms:counts', getRoomPlayerCounts());
    });

    socket.on('chat:global', (data) => {
      if (!socket.oduserId) return;
      
      const message = {
        id: `msg_${Date.now()}`,
        oduserId: socket.oduserId,
        nickname: socket.nickname,
        message: data.message,
        language: data.language || 'ko',
        timestamp: Date.now(),
      };
      
      globalChat.push(message);
      if (globalChat.length > 50) globalChat.shift();
      
      io.emit('chat:global', message);
    });

    socket.on('room:join', async (data) => {
      const { roomId } = data;
      if (!socket.oduserId) {
        socket.emit('room:error', { message: '로그인이 필요합니다.' });
        return;
      }

      // 관리자 잠금 체크
      if (lockedRooms.has(roomId)) {
        socket.emit('room:error', { message: '현재 이 방은 입장이 제한되어 있습니다.' });
        return;
      }

      // 기존 방에서 나가기 (다른 방에 있으면)
      rooms.forEach((room, rid) => {
        if (rid !== roomId && room.players.has(socket.oduserId)) {
          const existingPlayer = room.players.get(socket.oduserId);
          
          // 배팅 중이면 플레이어 정보 유지 (나중에 돌아올 수 있도록)
          if (existingPlayer && existingPlayer.hasBet) {
            existingPlayer.socketId = null;
            socket.leave(rid);
            console.log(`[Room] ${socket.nickname} moved to another room, keeping bet in ${rid}`);
          } else {
            room.players.delete(socket.oduserId);
            room.bettingPlayers.delete(socket.oduserId);
            socket.leave(rid);
            io.to(rid).emit('room:playerLeft', { oduserId: socket.oduserId, nickname: socket.nickname });
          }
        }
      });

      const room = initRoom(roomId);
      socket.join(roomId);
      socket.currentRoom = roomId;

      // 재입장 체크 - 세션에서 복구
      const savedSession = playerSessions.get(socket.oduserId);
      const existingPlayer = room.players.get(socket.oduserId);
      
      let player;
      let isRejoin = false;
      
      if (existingPlayer) {
        // 방에 플레이어 정보가 남아있는 경우 (소켓만 끊겼던 경우)
        console.log(`[Room] ${socket.nickname} rejoining ${roomId} from room (hasBet: ${existingPlayer.hasBet})`);
        player = existingPlayer;
        player.socketId = socket.id;
        isRejoin = true;
        
        // 배팅자 목록에 다시 추가 (혹시 빠져있으면)
        if (player.hasBet) {
          room.bettingPlayers.add(socket.oduserId);
        }
      } else if (savedSession && savedSession.roomId === roomId && savedSession.hasBet) {
        // 세션에 저장된 정보로 복구 (같은 방에 배팅했던 경우)
        console.log(`[Room] ${socket.nickname} rejoining ${roomId} from session`);
        player = {
          oduserId: socket.oduserId,
          nickname: socket.nickname,
          socketId: socket.id,
          bingoCard: savedSession.bingoCard,
          lines: savedSession.lines || 0,
          completedLines: savedSession.completedLines || [],
          isReady: true,
          hasBet: true,
        };
        room.players.set(socket.oduserId, player);
        room.bettingPlayers.add(socket.oduserId);
        isRejoin = true;
        
        // 마킹 재계산
        if (player.bingoCard?.numbers && room.drawnNumbers.length > 0) {
          const flat = player.bingoCard.numbers.flat();
          const marked = room.drawnNumbers.filter(n => flat.includes(n));
          const result = checkBingoLines(player.bingoCard.numbers, marked);
          player.lines = result.lines;
          player.completedLines = result.completedLines;
        }
      } else {
        // 새 입장: 새 플레이어 생성
        player = {
          oduserId: socket.oduserId,
          nickname: socket.nickname,
          socketId: socket.id,
          bingoCard: { numbers: generateBingoCard(), isConfirmed: false },
          lines: 0,
          completedLines: [],
          isReady: false,
          hasBet: false,
        };
        room.players.set(socket.oduserId, player);
      }

      // 세션 저장/업데이트
      playerSessions.set(socket.oduserId, {
        oduserId: socket.oduserId,
        nickname: socket.nickname,
        roomId: roomId,
        lastActive: Date.now(),
      });

      const user = await dbGet('SELECT balance FROM users WHERE id = ?', [socket.oduserId]);

      // 재입장 여부에 따라 다른 이벤트 전송
      if (isRejoin) {
        socket.emit('room:rejoin', {
          roomId,
          player: {
            oduserId: player.oduserId,
            nickname: player.nickname,
            bingoCard: player.bingoCard,
            lines: player.lines,
            completedLines: player.completedLines,
            hasBet: player.hasBet,
            isReady: player.isReady,
          },
          balance: user?.balance || 0,
          gameState: {
            phase: gameState.phase,
            phaseEndTime: gameState.phaseEndTime,
            round: gameState.round,
          },
          drawnNumbers: room.drawnNumbers,
          currentNumber: room.drawnNumbers.length > 0 
            ? room.drawnNumbers[room.drawnNumbers.length - 1] 
            : null,
          isRejoin: true,
        });
        
        // 다른 플레이어에게 재입장 알림
        socket.to(roomId).emit('room:playerReconnected', {
          oduserId: player.oduserId,
          nickname: player.nickname,
        });
      } else {
        socket.emit('room:joined', {
          roomId,
          player,
          balance: user?.balance || 0,
          gameState: {
            phase: gameState.phase,
            phaseEndTime: gameState.phaseEndTime,
            round: gameState.round,
          },
          drawnNumbers: room.drawnNumbers,
          currentNumber: room.drawnNumbers.length > 0 
            ? room.drawnNumbers[room.drawnNumbers.length - 1] 
            : null,
        });
        
        io.to(roomId).emit('room:playerJoined', player);
      }

      socket.emit('room:info', {
        players: Array.from(room.players.values()).map(p => ({
          oduserId: p.oduserId,
          nickname: p.nickname,
          isReady: p.isReady || p.hasBet,
          hasBet: p.hasBet,
        })),
        drawnNumbers: room.drawnNumbers,
      });

      broadcastRoomCounts();
      
      // 베팅자 수도 같이 전송
      io.to(roomId).emit('room:bettingCount', {
        bettingCount: room.bettingPlayers.size,
        totalPlayers: room.players.size,
      });

      console.log(`[Room] ${socket.nickname} ${isRejoin ? 'rejoined' : 'joined'} ${roomId} (${room.players.size} players, hasBet: ${player.hasBet})`);
    });

    socket.on('room:leave', () => {
      if (socket.currentRoom) {
        const room = rooms.get(socket.currentRoom);
        if (room) {
          const player = room.players.get(socket.oduserId);
          
          // 배팅한 플레이어는 세션 유지 (재입장 시 복원 가능)
          if (player && player.hasBet) {
            // 소켓만 연결 해제하고 플레이어 정보는 유지
            player.socketId = null;
            
            // 세션 저장
            playerSessions.set(socket.oduserId, {
              oduserId: socket.oduserId,
              nickname: socket.nickname,
              roomId: socket.currentRoom,
              bingoCard: player.bingoCard,
              hasBet: player.hasBet,
              lines: player.lines,
              completedLines: player.completedLines,
              disconnectedAt: Date.now(),
            });
            
            socket.leave(socket.currentRoom);
            console.log(`[Room] ${socket.nickname} temporarily left ${socket.currentRoom} (betting preserved)`);
            
            // 일시 이탈 알림
            io.to(socket.currentRoom).emit('room:playerDisconnected', { 
              oduserId: socket.oduserId, 
              nickname: socket.nickname,
              isTemporary: true,
            });
          } else {
            room.players.delete(socket.oduserId);
            room.bettingPlayers.delete(socket.oduserId);
            playerSessions.delete(socket.oduserId);
            socket.leave(socket.currentRoom);
            io.to(socket.currentRoom).emit('room:playerLeft', { 
              oduserId: socket.oduserId, 
              nickname: socket.nickname 
            });
            broadcastRoomCounts();
            console.log(`[Room] ${socket.nickname} left ${socket.currentRoom}`);
          }
        }
        socket.currentRoom = null;
      }
    });

    socket.on('card:refresh', () => {
      if (!socket.currentRoom || gameState.phase !== 'SHUFFLE') return;
      
      const room = rooms.get(socket.currentRoom);
      const player = room?.players.get(socket.oduserId);
      
      if (player && !player.bingoCard?.isConfirmed) {
        player.bingoCard = { numbers: generateBingoCard(), isConfirmed: false };
        socket.emit('card:refreshed', player.bingoCard);
      }
    });

    socket.on('card:confirm', async () => {
      if (!socket.currentRoom || gameState.phase !== 'SHUFFLE') return;
      
      // 5초 전까지만 카드 확정 가능
      const timeLeft = gameState.phaseEndTime - Date.now();
      if (timeLeft < 5000) {
        socket.emit('bet:failed', { error: '배팅 시간이 종료되었습니다. (5초 전 마감)' });
        return;
      }
      
      const room = rooms.get(socket.currentRoom);
      const player = room?.players.get(socket.oduserId);
      
      if (player && player.bingoCard && !player.hasBet) {
        const betAmount = getRoomBetAmount(socket.currentRoom);
        
        const betResult = await processBet(socket.oduserId, socket.currentRoom, betAmount);
        
        if (!betResult.success) {
          socket.emit('bet:failed', { error: betResult.error });
          return;
        }
        
        player.bingoCard.isConfirmed = true;
        player.isReady = true;
        player.hasBet = true;
        room.bettingPlayers.add(socket.oduserId);
        
        // 배팅 내역 저장 (한국시간)
        try {
          await dbRun(
            `INSERT INTO game_bets (round_number, room_id, user_id, nickname, bet_amount, bingo_card, created_at)
             VALUES (?, ?, ?, ?, ?, ?, datetime('now', '+9 hours'))`,
            [gameState.round, socket.currentRoom, socket.oduserId, socket.nickname, betAmount, JSON.stringify(player.bingoCard.numbers)]
          );
        } catch (err) {
          console.error('[Game] Failed to save bet record:', err);
        }
        
        socket.emit('card:confirmed', { 
          bingoCard: player.bingoCard,
          newBalance: betResult.newBalance,
          betAmount,
        });
        
        io.to(socket.currentRoom).emit('room:playerReady', { 
          oduserId: socket.oduserId, 
          nickname: socket.nickname 
        });
        
        // 실시간 베팅자 수 브로드캐스트
        io.to(socket.currentRoom).emit('room:bettingCount', {
          bettingCount: room.bettingPlayers.size,
          totalPlayers: room.players.size,
        });
        
        // 로비에도 베팅자 수 전송
        broadcastRoomBettingCounts();
        
        console.log(`[Room] ${socket.nickname} confirmed card and bet ₩${betAmount}`);
      }
    });

    socket.on('chat:send', (data) => {
      if (!socket.currentRoom || !socket.oduserId) return;
      
      const message = {
        id: `msg_${Date.now()}`,
        oduserId: socket.oduserId,
        nickname: socket.nickname,
        message: data.message,
        roomId: socket.currentRoom,
        timestamp: Date.now(),
      };
      
      io.to(socket.currentRoom).emit('chat:message', message);
    });

    socket.on('balance:get', async () => {
      if (!socket.oduserId) return;
      
      const user = await dbGet('SELECT balance FROM users WHERE id = ?', [socket.oduserId]);
      socket.emit('balance:update', { balance: user?.balance || 0 });
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.id}`);
      
      if (socket.currentRoom && socket.oduserId) {
        const room = rooms.get(socket.currentRoom);
        if (room) {
          const player = room.players.get(socket.oduserId);
          
          // 베팅한 플레이어면 무조건 세션 유지 (재입장 허용)
          if (player?.hasBet) {
            // 소켓 ID만 null로 설정하고 플레이어 정보는 유지
            player.socketId = null;
            player.disconnectedAt = Date.now();
            
            // 세션 정보 저장 (방 정보 포함)
            playerSessions.set(socket.oduserId, {
              oduserId: socket.oduserId,
              nickname: socket.nickname,
              roomId: socket.currentRoom,
              bingoCard: player.bingoCard,
              hasBet: player.hasBet,
              lines: player.lines,
              completedLines: player.completedLines,
              disconnectedAt: Date.now(),
            });
            
            console.log(`[Room] ${socket.nickname} disconnected but session preserved (hasBet: true)`);
            
            // 다른 플레이어에게 일시 연결 끊김 알림
            io.to(socket.currentRoom).emit('room:playerDisconnected', { 
              oduserId: socket.oduserId, 
              nickname: socket.nickname,
              isTemporary: true,
            });
          } else {
            // 베팅 안한 플레이어는 완전 삭제
            room.players.delete(socket.oduserId);
            room.bettingPlayers.delete(socket.oduserId);
            playerSessions.delete(socket.oduserId);
            io.to(socket.currentRoom).emit('room:playerLeft', { 
              oduserId: socket.oduserId, 
              nickname: socket.nickname 
            });
            broadcastRoomCounts();
          }
        }
      }
      
      broadcastStats();
    });

    // ==========================================
    // 관리자 이벤트
    // ==========================================
    // 관리자 권한 확인 (JWT role 기반). 미인가 시 이벤트 무시 + 에러 전송.
    function requireAdmin() {
      if (socket.role === 'ADMIN') return true;
      console.warn(`[Admin] Unauthorized admin action attempt by ${socket.oduserId || socket.id}`);
      socket.emit('admin:error', { message: '관리자 권한이 필요합니다.' });
      return false;
    }

    socket.on('admin:subscribe', () => {
      if (!requireAdmin()) return;
      socket.join('admin');
      console.log(`[Admin] ${socket.id} subscribed to admin events`);
      // 즉시 방 인원수 전송
      socket.emit('rooms:counts', getRoomPlayerCounts());
    });

    socket.on('admin:getRoomPlayers', ({ roomId }) => {
      if (!requireAdmin()) return;
      const room = rooms.get(roomId);
      if (!room) {
        socket.emit('admin:roomPlayers', { roomId, players: [] });
        return;
      }

      const players = Array.from(room.players.values()).map(p => ({
        oduserId: p.oduserId,
        odusernickname: p.nickname,
        hasBet: p.hasBet || false,
      }));

      socket.emit('admin:roomPlayers', { roomId, players });
    });

    socket.on('admin:kickPlayer', ({ roomId, oduserId }) => {
      if (!requireAdmin()) return;
      const room = rooms.get(roomId);
      if (!room) {
        socket.emit('admin:playerKicked', { success: false, message: '방을 찾을 수 없습니다.' });
        return;
      }

      const player = room.players.get(oduserId);
      if (!player) {
        socket.emit('admin:playerKicked', { success: false, message: '플레이어를 찾을 수 없습니다.' });
        return;
      }

      // 플레이어에게 추방 알림
      if (player.socketId) {
        io.to(player.socketId).emit('room:kicked', { message: '관리자에 의해 추방되었습니다.' });
        const playerSocket = io.sockets.sockets.get(player.socketId);
        if (playerSocket) {
          playerSocket.leave(roomId);
          playerSocket.currentRoom = null;
        }
      }

      // 플레이어 삭제
      room.players.delete(oduserId);
      room.bettingPlayers.delete(oduserId);
      playerSessions.delete(oduserId);

      // 방에 알림
      io.to(roomId).emit('room:playerLeft', { oduserId, nickname: player.nickname, kicked: true });
      
      broadcastRoomCounts();
      socket.emit('admin:playerKicked', { success: true });
      console.log(`[Admin] Player ${player.nickname} kicked from ${roomId}`);
    });

    // 방 잠금
    socket.on('admin:lockRoom', async ({ roomId }) => {
      if (!requireAdmin()) return;
      try {
        lockedRooms.add(roomId);
        // DB에도 저장
        await dbRun('UPDATE rooms SET status = ? WHERE id = ?', ['LOCKED', roomId]);
        
        // 모든 클라이언트에 알림
        io.emit('room:statusChanged', { roomId, status: 'LOCKED' });
        broadcastRoomStatuses(); // 상태 브로드캐스트
        socket.emit('admin:roomLocked', { success: true, roomId });
        console.log(`[Admin] Room ${roomId} locked`);
      } catch (error) {
        console.error('[Admin] Lock room error:', error);
        socket.emit('admin:roomLocked', { success: false, error: '방 잠금에 실패했습니다.' });
      }
    });

    // 방 잠금 해제
    socket.on('admin:unlockRoom', async ({ roomId }) => {
      if (!requireAdmin()) return;
      try {
        lockedRooms.delete(roomId);
        // DB에도 저장
        await dbRun('UPDATE rooms SET status = ? WHERE id = ?', ['OPEN', roomId]);
        
        // 모든 클라이언트에 알림
        io.emit('room:statusChanged', { roomId, status: 'OPEN' });
        broadcastRoomStatuses(); // 상태 브로드캐스트
        socket.emit('admin:roomUnlocked', { success: true, roomId });
        console.log(`[Admin] Room ${roomId} unlocked`);
      } catch (error) {
        console.error('[Admin] Unlock room error:', error);
        socket.emit('admin:roomUnlocked', { success: false, error: '방 잠금 해제에 실패했습니다.' });
      }
    });
  });

  setInterval(() => {
    broadcastStats();
    broadcastRoomCounts();
    broadcastRoomStatuses(); // 방 잠금 상태도 주기적으로
  }, 5000);

  // DB에서 잠긴 방 로드
  const loadLockedRooms = async () => {
    try {
      const locked = await dbAll('SELECT id FROM rooms WHERE status = ?', ['LOCKED']);
      locked.forEach(r => lockedRooms.add(r.id));
      console.log(`[Game] Loaded ${lockedRooms.size} locked rooms from DB`);
    } catch (error) {
      console.error('[Game] Failed to load locked rooms:', error);
    }
  };
  loadLockedRooms();

  console.log('[Game] Starting game loop...');
  startPhase('SHUFFLE');

  server.listen(port, () => {
    console.log('========================================');
    console.log('🎮 BINGO BLITZ Server Started!');
    console.log('========================================');
    console.log(`> URL: http://localhost:${port}`);
    console.log('> Socket.IO: Enabled');
    console.log('> Database: Connected');
    console.log('> Rooms: Independent draw per room');
    console.log('========================================');
  });
});
