'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Lock,
  LogOut,
  Plus,
  Layers,
  Copy,
  Check,
  Trash2,
  RotateCcw,
  Zap,
  ExternalLink,
  Smartphone,
  Search,
  Download,
} from 'lucide-react';

interface WatchSession {
  token: string;
  phone: string;
  carrier: string;
  status: 'idle' | 'waiting_otp' | 'received';
  smsSentTo?: string;
  otpReadyAt?: number;
  otpCode?: string;
  otpSender?: string;
  createdAt: number;
}

const CARRIER_PREFIXES = [
  { label: 'Viettel 098', prefix: '098', carrier: 'Viettel' },
  { label: 'Viettel 097', prefix: '097', carrier: 'Viettel' },
  { label: 'Viettel 038', prefix: '038', carrier: 'Viettel' },
  { label: 'Viettel 086', prefix: '086', carrier: 'Viettel' },
  { label: 'Mobi 090', prefix: '090', carrier: 'MobiFone' },
  { label: 'Mobi 070', prefix: '070', carrier: 'MobiFone' },
  { label: 'Vina 091', prefix: '091', carrier: 'VinaPhone' },
  { label: 'Vina 088', prefix: '088', carrier: 'VinaPhone' },
  { label: 'VNMB 056', prefix: '056', carrier: 'Vietnamobile' },
];

export default function AdminPortalPage() {
  const [authed, setAuthed] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');

  const [sessions, setSessions] = useState<WatchSession[]>([]);
  const [search, setSearch] = useState('');
  const [carrierFilter, setCarrierFilter] = useState('ALL');

  const [bulkMode, setBulkMode] = useState<'prefix' | 'paste'>('prefix');
  const [selectedPrefix, setSelectedPrefix] = useState('098');
  const [quantity, setQuantity] = useState(10);
  const [rawList, setRawList] = useState('');
  const [creating, setCreating] = useState(false);

  const [copiedKey, setCopiedKey] = useState('');

  const authHeader = 'admin:admin123';

  const loadSessions = useCallback(async () => {
    const res = await fetch('/api/sessions', {
      headers: { 'x-admin-auth': authHeader },
      cache: 'no-store',
    });
    const data = await res.json();
    if (data.ok) {
      setSessions(data.sessions);
    }
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem('gsm_admin_ok');
    if (saved === '1') {
      setAuthed(true);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    loadSessions();
    const timer = setInterval(loadSessions, 4000);
    return () => clearInterval(timer);
  }, [authed, loadSessions]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim() === 'admin' && password === 'admin123') {
      sessionStorage.setItem('gsm_admin_ok', '1');
      setAuthed(true);
      setLoginErr('');
    } else {
      setLoginErr('Sai tài khoản hoặc mật khẩu quản trị.');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('gsm_admin_ok');
    setAuthed(false);
  };

  const getWatchUrl = (token: string) => {
    if (typeof window === 'undefined') return `https://api.maicogsm.xyz/watch?token=${token}`;
    return `${window.location.origin}/watch?token=${token}`;
  };

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1600);
  };

  const handleBulkCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-auth': authHeader,
        },
        body: JSON.stringify({
          action: 'bulk_create',
          mode: bulkMode,
          prefix: selectedPrefix,
          quantity,
          rawList,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setRawList('');
        await loadSessions();
      }
    } finally {
      setCreating(false);
    }
  };

  const handleRowAction = async (action: string, token: string) => {
    await fetch('/api/sessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-auth': authHeader,
      },
      body: JSON.stringify({ action, token }),
    });
    loadSessions();
  };

  const copyAllLinks = () => {
    const lines = filteredSessions.map((s) => `${s.phone} | ${getWatchUrl(s.token)}`).join('\n');
    copyText(lines, 'ALL_LINKS');
  };

  const filteredSessions = sessions.filter((s) => {
    const matchSearch =
      s.phone.includes(search.trim()) ||
      s.token.toLowerCase().includes(search.trim().toLowerCase());
    const matchCarrier = carrierFilter === 'ALL' || s.carrier === carrierFilter;
    return matchSearch && matchCarrier;
  });

  if (!authed) {
    return (
      <div className="min-h-screen bg-[#09090b] bg-grid-pattern flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-zinc-800/90 bg-zinc-950/95 p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-40 w-64 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-emerald-400 shadow-inner">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">GSM API Gateway</h1>
            <p className="mt-1 text-xs text-zinc-500">Đăng nhập quản trị viên để cấp phát số & link OTP</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Tài khoản</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Mật khẩu</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            {loginErr && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                {loginErr}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 py-2.5 text-sm font-semibold text-zinc-950 transition shadow-lg shadow-emerald-500/10"
            >
              Đăng nhập hệ thống
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] bg-grid-pattern text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-sm tracking-tight text-white">MAICOGSM CONTROL</span>
              <span className="ml-2 rounded-md bg-zinc-900 border border-zinc-800 px-2 py-0.5 text-[11px] font-mono text-zinc-400">
                v2.4 VIP
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-4 text-xs text-zinc-400 mr-2">
              <span>
                Tổng số: <strong className="text-white font-mono">{sessions.length}</strong>
              </span>
              <span>
                Đang chờ OTP:{' '}
                <strong className="text-amber-400 font-mono">
                  {sessions.filter((s) => s.status === 'waiting_otp').length}
                </strong>
              </span>
              <span>
                Đã nhận:{' '}
                <strong className="text-emerald-400 font-mono">
                  {sessions.filter((s) => s.status === 'received').length}
                </strong>
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-6 shadow-xl">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">Thêm số lượng lớn</h2>
                <p className="text-xs text-zinc-500">Tự động sinh link /watch?token=...</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-900 p-1 border border-zinc-800 mb-5">
              <button
                type="button"
                onClick={() => setBulkMode('prefix')}
                className={`rounded-lg py-2 text-xs font-medium transition ${
                  bulkMode === 'prefix'
                    ? 'bg-zinc-800 text-white shadow'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Theo đầu số mạng
              </button>
              <button
                type="button"
                onClick={() => setBulkMode('paste')}
                className={`rounded-lg py-2 text-xs font-medium transition ${
                  bulkMode === 'paste'
                    ? 'bg-zinc-800 text-white shadow'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Dán danh sách số
              </button>
            </div>

            <form onSubmit={handleBulkCreate} className="space-y-4">
              {bulkMode === 'prefix' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-2">
                      Chọn nhanh đầu số nhà mạng
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {CARRIER_PREFIXES.map((item) => (
                        <button
                          key={item.prefix}
                          type="button"
                          onClick={() => setSelectedPrefix(item.prefix)}
                          className={`rounded-lg border px-2.5 py-2 text-left transition ${
                            selectedPrefix === item.prefix
                              ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300'
                              : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700'
                          }`}
                        >
                          <div className="font-mono text-xs font-bold">{item.prefix}x</div>
                          <div className="text-[10px] opacity-75">{item.carrier}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                        Đầu số tùy chỉnh
                      </label>
                      <input
                        type="text"
                        maxLength={5}
                        value={selectedPrefix}
                        onChange={(e) => setSelectedPrefix(e.target.value.replace(/\D/g, ''))}
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm font-mono text-white focus:border-emerald-500/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                        Số lượng tạo
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={quantity}
                        onChange={(e) => setQuantity(Number(e.target.value))}
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm font-mono text-white focus:border-emerald-500/60 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex gap-1.5">
                    {[10, 25, 50, 100].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setQuantity(num)}
                        className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 py-1.5 text-xs font-mono text-zinc-400 hover:text-white transition"
                      >
                        +{num}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Dán danh sách số điện thoại (mỗi số 1 dòng)
                  </label>
                  <textarea
                    rows={7}
                    value={rawList}
                    onChange={(e) => setRawList(e.target.value)}
                    placeholder={'0987654321\n0901234567\n0886668888'}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 p-3 text-xs font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={creating}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 py-2.5 text-sm font-semibold text-zinc-950 transition shadow-lg shadow-emerald-500/10"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {creating
                    ? 'Đang khởi tạo...'
                    : bulkMode === 'prefix'
                    ? `Tạo ${quantity} số đầu ${selectedPrefix}`
                    : 'Nhập danh sách & Cấp link'}
                </span>
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo số điện thoại hoặc token..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 pl-9 pr-3.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-700 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={carrierFilter}
                onChange={(e) => setCarrierFilter(e.target.value)}
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-300 focus:outline-none"
              >
                <option value="ALL">Tất cả nhà mạng</option>
                <option value="Viettel">Viettel</option>
                <option value="MobiFone">MobiFone</option>
                <option value="VinaPhone">VinaPhone</option>
                <option value="Vietnamobile">Vietnamobile</option>
              </select>

              <button
                onClick={copyAllLinks}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-200 transition whitespace-nowrap"
              >
                {copiedKey === 'ALL_LINKS' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">Đã xuất ({filteredSessions.length})</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Copy tất cả link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800/80 bg-zinc-900/40 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <th className="py-3.5 px-4">Số điện thoại</th>
                    <th className="py-3.5 px-4">Trạng thái</th>
                    <th className="py-3.5 px-4">OTP / Đầu số</th>
                    <th className="py-3.5 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-xs">
                  {filteredSessions.map((item) => {
                    const watchUrl = getWatchUrl(item.token);
                    return (
                      <tr key={item.token} className="hover:bg-zinc-900/40 transition">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-white">
                              {item.phone}
                            </span>
                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
                              {item.carrier}
                            </span>
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-zinc-500 truncate max-w-[230px]">
                            /watch?token={item.token}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {item.status === 'idle' && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-800/90 px-2.5 py-1 text-[11px] text-zinc-400">
                              Chờ khách gửi SMS
                            </span>
                          )}
                          {item.status === 'waiting_otp' && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 text-[11px] text-amber-400">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-ping" />
                              Đang đợi OTP (1-2p)
                            </span>
                          )}
                          {item.status === 'received' && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-[11px] text-emerald-400">
                              Đã trả OTP
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 font-mono">
                          {item.otpCode ? (
                            <div>
                              <span className="text-sm font-bold text-emerald-400">
                                {item.otpCode}
                              </span>
                              <span className="ml-1.5 text-[10px] text-zinc-400">
                                ({item.otpSender})
                              </span>
                            </div>
                          ) : (
                            <span className="text-zinc-600">—</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => copyText(watchUrl, item.token)}
                              title="Copy link khách"
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700/80 bg-zinc-900 hover:bg-zinc-800 px-2.5 py-1.5 text-[11px] font-medium text-zinc-200 transition"
                            >
                              {copiedKey === item.token ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-zinc-400" />
                              )}
                              <span>Copy Link</span>
                            </button>

                            <a
                              href={watchUrl}
                              target="_blank"
                              rel="noreferrer"
                              title="Mở trang khách"
                              className="rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 p-1.5 text-zinc-400 hover:text-white transition"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>

                            <button
                              onClick={() => handleRowAction('force_otp', item.token)}
                              title="Trả OTP random ngay"
                              className="rounded-lg border border-amber-500/20 bg-amber-500/10 hover:bg-amber-500/20 p-1.5 text-amber-400 transition"
                            >
                              <Zap className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleRowAction('reset_session', item.token)}
                              title="Reset phiên"
                              className="rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 p-1.5 text-zinc-400 hover:text-zinc-200 transition"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => handleRowAction('delete_session', item.token)}
                              title="Xóa số"
                              className="rounded-lg border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 p-1.5 text-rose-400 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredSessions.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-zinc-500">
                        Chưa có số điện thoại nào phù hợp bộ lọc.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
