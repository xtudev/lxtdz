import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

export interface WatchSession {
  token: string;
  phone: string;
  carrier: string;
  status: 'idle' | 'waiting_otp' | 'received';
  smsSentTo?: string;
  smsContent?: string;
  smsSentAt?: number;
  otpReadyAt?: number;
  otpCode?: string;
  otpSender?: string;
  createdAt: number;
}

const globalStore = globalThis as unknown as {
  gsmSessions?: Map<string, WatchSession>;
};

if (!globalStore.gsmSessions) {
  globalStore.gsmSessions = new Map<string, WatchSession>();
  globalStore.gsmSessions.set('knKHjsEIXDUte2gcXlQwFQ', {
    token: 'knKHjsEIXDUte2gcXlQwFQ',
    phone: '0987654321',
    carrier: 'Viettel',
    status: 'idle',
    createdAt: Date.now(),
  });
}

const sessions = globalStore.gsmSessions;

const RANDOM_SENDERS = [
  'VERIFY',
  'AUTH-SMS',
  'INFO-OTP',
  'GW-SMS',
  'OTP-CENTER',
  'NOTIFY',
  'SMS-GATE',
  'SYSTEM-ID',
];

function detectCarrier(phone: string): string {
  const p = phone.replace(/\D/g, '');
  if (/^(032|033|034|035|036|037|038|039|086|096|097|098)/.test(p)) return 'Viettel';
  if (/^(070|076|077|078|079|089|090|093)/.test(p)) return 'MobiFone';
  if (/^(081|082|083|084|085|088|091|094)/.test(p)) return 'VinaPhone';
  if (/^(052|056|058|092)/.test(p)) return 'Vietnamobile';
  if (/^(059|099)/.test(p)) return 'Gmobile';
  return 'GSM-VN';
}

function generateToken(length = 22): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.randomBytes(length);
  let res = '';
  for (let i = 0; i < length; i++) {
    res += chars[bytes[i] % chars.length];
  }
  return res;
}

function finalizeOtpIfReady(session: WatchSession): WatchSession {
  if (
    session.status === 'waiting_otp' &&
    session.otpReadyAt &&
    Date.now() >= session.otpReadyAt
  ) {
    session.status = 'received';
    session.otpCode = String(Math.floor(100000 + Math.random() * 900000));
    session.otpSender =
      RANDOM_SENDERS[Math.floor(Math.random() * RANDOM_SENDERS.length)];
  }
  return session;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const token = searchParams.get('token');

  if (token) {
    const session = sessions.get(token);
    if (!session) {
      return NextResponse.json({ ok: false, error: 'Token không tồn tại hoặc đã hết hạn' }, { status: 404 });
    }
    const updated = finalizeOtpIfReady(session);
    sessions.set(token, updated);
    return NextResponse.json({ ok: true, session: updated });
  }

  const auth = req.headers.get('x-admin-auth');
  if (auth !== 'admin:admin123') {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const list = Array.from(sessions.values())
    .map((s) => finalizeOtpIfReady(s))
    .sort((a, b) => b.createdAt - a.createdAt);

  return NextResponse.json({ ok: true, sessions: list });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { action } = body;

  if (action === 'send_sms') {
    const { token, to, content } = body;
    const session = sessions.get(token);
    if (!session) {
      return NextResponse.json({ ok: false, error: 'Phiên không hợp lệ' }, { status: 404 });
    }
    if (!to?.trim() || !content?.trim()) {
      return NextResponse.json({ ok: false, error: 'Vui lòng nhập đầy đủ số nhận và nội dung SMS' }, { status: 400 });
    }

    const waitSeconds = Math.floor(60 + Math.random() * 61);
    session.status = 'waiting_otp';
    session.smsSentTo = to.trim();
    session.smsContent = content.trim();
    session.smsSentAt = Date.now();
    session.otpReadyAt = Date.now() + waitSeconds * 1000;
    session.otpCode = undefined;
    session.otpSender = undefined;

    sessions.set(token, session);
    return NextResponse.json({ ok: true, session });
  }

  const auth = req.headers.get('x-admin-auth');
  if (auth !== 'admin:admin123') {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  if (action === 'bulk_create') {
    const { mode, prefix, quantity, rawList } = body;
    const created: WatchSession[] = [];

    if (mode === 'prefix') {
      const cleanPrefix = String(prefix || '098').replace(/\D/g, '');
      const count = Math.min(200, Math.max(1, Number(quantity) || 10));
      const remainLen = Math.max(1, 10 - cleanPrefix.length);

      for (let i = 0; i < count; i++) {
        let suffix = '';
        for (let j = 0; j < remainLen; j++) {
          suffix += Math.floor(Math.random() * 10);
        }
        const phone = cleanPrefix + suffix;
        const token = generateToken(22);
        const item: WatchSession = {
          token,
          phone,
          carrier: detectCarrier(phone),
          status: 'idle',
          createdAt: Date.now() + i,
        };
        sessions.set(token, item);
        created.push(item);
      }
    } else if (mode === 'paste') {
      const lines = String(rawList || '')
        .split(/[\n,;]+/)
        .map((l) => l.replace(/\D/g, ''))
        .filter((l) => l.length >= 9 && l.length <= 11);

      lines.forEach((phone, idx) => {
        const token = generateToken(22);
        const item: WatchSession = {
          token,
          phone,
          carrier: detectCarrier(phone),
          status: 'idle',
          createdAt: Date.now() + idx,
        };
        sessions.set(token, item);
        created.push(item);
      });
    }

    return NextResponse.json({ ok: true, createdCount: created.length, created });
  }

  if (action === 'force_otp') {
    const session = sessions.get(body.token);
    if (session) {
      session.status = 'received';
      session.otpReadyAt = Date.now();
      session.otpCode = String(Math.floor(100000 + Math.random() * 900000));
      session.otpSender =
        RANDOM_SENDERS[Math.floor(Math.random() * RANDOM_SENDERS.length)];
      sessions.set(body.token, session);
    }
    return NextResponse.json({ ok: true });
  }

  if (action === 'reset_session') {
    const session = sessions.get(body.token);
    if (session) {
      session.status = 'idle';
      session.smsSentTo = undefined;
      session.smsContent = undefined;
      session.smsSentAt = undefined;
      session.otpReadyAt = undefined;
      session.otpCode = undefined;
      session.otpSender = undefined;
      sessions.set(body.token, session);
    }
    return NextResponse.json({ ok: true });
  }

  if (action === 'delete_session') {
    sessions.delete(body.token);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: 'Invalid action' }, { status: 400 });
}
