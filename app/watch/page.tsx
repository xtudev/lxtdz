'use client';

import React, { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Smartphone,
  Copy,
  Check,
  Send,
  ShieldCheck,
  Clock,
  RefreshCw,
  AlertCircle,
  MessageSquare,
  Sparkles,
} from 'lucide-react';

interface WatchSession {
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
}

function WatchContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [session, setSession] = useState<WatchSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [toNumber, setToNumber] = useState('');
  const [smsBody, setSmsBody] = useState('');
  const [sending, setSending] = useState(false);

  const [secondsLeft, setSecondsLeft] = useState(0);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [copiedOtp, setCopiedOtp] = useState(false);

  const fetchSession = useCallback(async () => {
    if (!token) {
      setError('Thiếu mã token truy cập.');
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/sessions?token=${encodeURIComponent(token)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!data.ok) {
        setError(data.error || 'Link không hợp lệ hoặc đã hết hạn.');
        setSession(null);
      } else {
        setSession(data.session);
        setError('');
      }
    } catch {
      setError('Không thể kết nối tới máy chủ GSM.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  useEffect(() => {
    if (!session || session.status !== 'waiting_otp' || !session.otpReadyAt) {
      setSecondsLeft(0);
      return;
    }

    const updateTimer = () => {
      const diff = Math.max(0, Math.ceil((session.otpReadyAt! - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0) {
        fetchSession();
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [session, fetchSession]);

  const handleCopy = (text: string, type: 'phone' | 'otp') => {
    navigator.clipboard.writeText(text);
    if (type === 'phone') {
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 1800);
    } else {
      setCopiedOtp(true);
      setTimeout(() => setCopiedOtp(false), 1800);
    }
  };

  const handleSendSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toNumber.trim() || !smsBody.trim() || sending) return;

    setSending(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_sms',
          token,
          to: toNumber,
          content: smsBody,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setSession(data.session);
      } else {
        alert(data.error || 'Gửi SMS thất bại');
      }
    } finally {
      setSending(false);
    }
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090b] bg-grid-pattern flex items-center justify-center">
        <div className="flex items-center gap-3 text-zinc-400 text-sm">
          <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
          <span>Đang đồng bộ kênh GSM...</span>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen bg-[#09090b] bg-grid-pattern flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-zinc-800/80 bg-zinc-950/90 p-7 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-semibold text-zinc-100">Phiên truy cập không khả dụng</h1>
          <p className="mt-2 text-sm text-zinc-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] bg-grid-pattern text-zinc-100 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="relative overflow-hidden rounded-2xl border border-zinc-800/90 bg-gradient-to-b from-zinc-900/90 to-zinc-950 p-6 shadow-2xl">
          <div className="absolute -top-24 -right-24 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                GSM ONLINE • {session.carrier}
              </div>
              <div className="flex items-center gap-3 pt-1">
                <Smartphone className="w-6 h-6 text-zinc-400" />
                <span className="font-mono text-2xl sm:text-3xl font-bold tracking-wider text-white">
                  {session.phone}
                </span>
              </div>
              <p className="text-xs text-zinc-500 font-mono">
                TOKEN: {session.token}
              </p>
            </div>

            <button
              onClick={() => handleCopy(session.phone, 'phone')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700/80 bg-zinc-900 hover:bg-zinc-800 hover:border-zinc-600 px-4 py-3 text-sm font-medium text-zinc-100 transition active:scale-[0.98]"
            >
              {copiedPhone ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-400">Đã copy số</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-zinc-400" />
                  <span>Copy số điện thoại</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center gap-2.5 mb-5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">1. Soạn tin nhắn SMS</h2>
                  <p className="text-xs text-zinc-500">Gửi SMS kích hoạt trước khi nhận OTP</p>
                </div>
              </div>

              <form onSubmit={handleSendSms} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Số nhận / Đầu số dịch vụ
                  </label>
                  <input
                    type="text"
                    value={toNumber}
                    onChange={(e) => setToNumber(e.target.value)}
                    disabled={session.status !== 'idle'}
                    placeholder="VD: 8085 hoặc 0912345678"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2.5 text-sm font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-sky-500/60 focus:outline-none disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Nội dung tin nhắn
                  </label>
                  <textarea
                    rows={3}
                    value={smsBody}
                    onChange={(e) => setSmsBody(e.target.value)}
                    disabled={session.status !== 'idle'}
                    placeholder="Nhập cú pháp SMS cần gửi..."
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-sky-500/60 focus:outline-none disabled:opacity-50 resize-none"
                  />
                </div>

                {session.status === 'idle' ? (
                  <button
                    type="submit"
                    disabled={sending || !toNumber.trim() || !smsBody.trim()}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-zinc-800 disabled:text-zinc-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition"
                  >
                    <Send className="w-4 h-4" />
                    <span>{sending ? 'Đang gửi lệnh SMS...' : 'Gửi SMS ngay'}</span>
                  </button>
                ) : (
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 text-xs text-zinc-400 space-y-1">
                    <div className="flex items-center justify-between text-emerald-400 font-medium">
                      <span>✓ Đã gửi SMS thành công</span>
                      <span className="font-mono">{session.smsSentTo}</span>
                    </div>
                    <p className="text-zinc-500 truncate">Nội dung: {session.smsContent}</p>
                  </div>
                )}
              </form>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-6 flex flex-col justify-between shadow-xl">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">2. Nhận mã OTP</h2>
                  <p className="text-xs text-zinc-500">Tự động trả mã sau 1 – 2 phút</p>
                </div>
              </div>

              <button
                onClick={fetchSession}
                title="Làm mới trạng thái"
                className="rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 p-2 text-zinc-400 hover:text-zinc-200 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {session.status === 'idle' && (
              <div className="my-auto rounded-xl border border-dashed border-zinc-800 bg-zinc-900/20 p-6 text-center space-y-2">
                <Clock className="w-7 h-7 text-zinc-600 mx-auto" />
                <p className="text-sm font-medium text-zinc-300">Chưa có yêu cầu nhận OTP</p>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  Vui lòng hoàn tất bước <span className="text-zinc-300">Soạn tin nhắn SMS</span> bên cạnh, hệ thống sẽ bắt đầu đợi OTP trả về trong 1–2 phút.
                </p>
              </div>
            )}

            {session.status === 'waiting_otp' && (
              <div className="my-auto rounded-xl border border-amber-500/25 bg-amber-500/5 p-6 text-center space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 border border-amber-500/20 px-3 py-1 text-xs font-medium text-amber-400">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  Đang chờ nhà mạng trả OTP...
                </div>
                <div className="font-mono text-4xl font-bold tracking-widest text-amber-300">
                  {formatCountdown(secondsLeft)}
                </div>
                <p className="text-xs text-zinc-400">
                  Hệ thống đang lắng nghe tin nhắn phản hồi. Bạn có thể tải lại trang, thời gian chờ vẫn được giữ nguyên.
                </p>
              </div>
            )}

            {session.status === 'received' && session.otpCode && (
              <div className="my-auto rounded-xl border border-emerald-500/30 bg-gradient-to-b from-emerald-500/10 to-zinc-900/80 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    {session.otpSender || 'VERIFY'}
                  </span>
                  <span className="text-[11px] font-mono text-emerald-400">● ĐÃ NHẬN MÃ</span>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/90 px-4 py-3">
                  <span className="font-mono text-3xl font-bold tracking-[0.22em] text-white">
                    {session.otpCode}
                  </span>
                  <button
                    onClick={() => handleCopy(session.otpCode!, 'otp')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-2 text-xs font-semibold text-zinc-950 transition"
                  >
                    {copiedOtp ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedOtp ? 'Đã copy' : 'Copy OTP'}</span>
                  </button>
                </div>

                <p className="text-[11px] text-zinc-400 font-mono">
                  SMS: [{session.otpSender}] Ma xac thuc cua ban la {session.otpCode}.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function WatchPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#09090b]" />}>
      <WatchContent />
    </Suspense>
  );
}
