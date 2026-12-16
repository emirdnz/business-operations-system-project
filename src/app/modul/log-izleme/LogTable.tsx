"use client";

import { useState, useMemo } from "react";
import { 
  Archive, 
  Search, 
  Filter, 
  User, 
  CalendarDays,
  Clock,
  Trash2,
  RefreshCcw,
  Edit,
  Plus,
  LogIn,
  AlertCircle,
  Layers,
  X
} from "lucide-react";

type AuditLog = {
  id: string;
  userId: string;
  userName: string | null;
  userRole: string;
  action: string;
  resource: string;
  resourceId: string;
  details: any;
  createdAt: Date;
};

type UserData = {
  id: string;
  fullName: string | null;
  email: string | null;
  role: string;
};

interface LogTableProps {
  initialLogs: AuditLog[];
  users: UserData[];
}

export default function LogTable({ initialLogs, users }: LogTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUser, setSelectedUser] = useState("ALL");
  const [selectedAction, setSelectedAction] = useState("ALL");
  const [selectedDate, setSelectedDate] = useState("ALL");
  const [selectedResource, setSelectedResource] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const resources = useMemo(
    () => [...new Set(initialLogs.map((l) => l.resource))].sort((a, b) => a.localeCompare(b, "tr")),
    [initialLogs],
  );

  const filteredLogs = useMemo(() => {
    let filtered = initialLogs;

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (log) =>
          log.userName?.toLowerCase().includes(q) ||
          log.resource.toLowerCase().includes(q) ||
          log.action.toLowerCase().includes(q) ||
          JSON.stringify(log.details || {}).toLowerCase().includes(q)
      );
    }

    if (selectedUser !== "ALL") {
      filtered = filtered.filter((log) => log.userId === selectedUser);
    }

    if (selectedAction !== "ALL") {
      filtered = filtered.filter((log) => log.action === selectedAction);
    }

    if (selectedResource !== "ALL") {
      filtered = filtered.filter((log) => log.resource === selectedResource);
    }

    if (dateFrom) {
      const from = new Date(`${dateFrom}T00:00:00`);
      filtered = filtered.filter((log) => new Date(log.createdAt) >= from);
    }
    if (dateTo) {
      const to = new Date(`${dateTo}T23:59:59.999`);
      filtered = filtered.filter((log) => new Date(log.createdAt) <= to);
    }

    if (selectedDate !== "ALL") {
      const today = new Date();
      filtered = filtered.filter((log) => {
        const logDate = new Date(log.createdAt);
        if (selectedDate === "TODAY") {
          return logDate.toDateString() === today.toDateString();
        }
        if (selectedDate === "YESTERDAY") {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          return logDate.toDateString() === yesterday.toDateString();
        }
        if (selectedDate === "WEEK") {
          const weekAgo = new Date();
          weekAgo.setDate(weekAgo.getDate() - 7);
          return logDate >= weekAgo;
        }
        return true;
      });
    }

    return filtered;
  }, [initialLogs, searchTerm, selectedUser, selectedAction, selectedDate, selectedResource, dateFrom, dateTo]);

  const getActionConfig = (action: string) => {
    switch (action) {
      case "SOFT_DELETE":
      case "DELETE":
        return { icon: Trash2, color: "text-rose-500", bg: "bg-rose-500/10", label: "Silme İşlemi" };
      case "RESTORE":
        return { icon: RefreshCcw, color: "text-emerald-500", bg: "bg-emerald-500/10", label: "Geri Alma" };
      case "CREATE":
        return { icon: Plus, color: "text-blue-500", bg: "bg-blue-500/10", label: "Oluşturma" };
      case "UPDATE":
        return { icon: Edit, color: "text-amber-500", bg: "bg-amber-500/10", label: "Güncelleme" };
      case "LOGIN":
        return { icon: LogIn, color: "text-indigo-500", bg: "bg-indigo-500/10", label: "Sisteme Giriş" };
      case "LOGIN_HATALI":
        return { icon: AlertCircle, color: "text-rose-500", bg: "bg-rose-500/10", label: "Hatalı Giriş Denemesi" };
      default:
        return { icon: AlertCircle, color: "text-slate-500", bg: "bg-slate-500/10", label: action };
    }
  };

  const getRoleBadgeColor = (role: string) => {
    if (role === "admin") return "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400";
    if (role === "yonetim") return "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-400";
    return "bg-slate-100 text-slate-700 dark:bg-slate-500/20 dark:text-slate-400";
  };

  const renderDetailsText = (details: any) => {
    if (!details) return "-";
    if (typeof details === "string") return details;
    
    if (details.reason) return `Sebep: ${details.reason}`;
    if (details.ip) return `Detay: ${details.ip}`;
    
    const entries = Object.entries(details);
    if (entries.length === 0) return "-";
    
    const text = entries.map(([k, v]) => {
      if (typeof v === "object") return `${k}: {...}`;
      return `${k}: ${v}`;
    }).join(", ");
    
    return text.length > 45 ? text.substring(0, 45) + "..." : text;
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl p-5 bg-slate-50 border border-slate-200 dark:bg-zinc-900/50 dark:border-white/10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Loglarda ara..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full rounded-xl py-2 pl-9 pr-4 text-sm border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            />
          </div>

          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <select
              value={selectedUser}
              onChange={e => setSelectedUser(e.target.value)}
              className="w-full rounded-xl py-2 pl-9 pr-4 text-sm font-medium border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            >
              <option value="ALL">Tüm Kullanıcılar</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>{u.fullName || u.email} ({u.role.toUpperCase()})</option>
              ))}
            </select>
          </div>

          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <select
              value={selectedAction}
              onChange={e => setSelectedAction(e.target.value)}
              className="w-full rounded-xl py-2 pl-9 pr-4 text-sm font-medium border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            >
              <option value="ALL">Tüm İşlemler</option>
              <option value="LOGIN">Giriş Yapanlar</option>
              <option value="LOGIN_HATALI">Hatalı Giriş Denemeleri</option>
              <option value="SOFT_DELETE">Silenler (İptal)</option>
              <option value="RESTORE">Geri Alanlar</option>
              <option value="CREATE">Oluşturanlar</option>
              <option value="UPDATE">Düzenleyenler</option>
            </select>
          </div>

          <div className="relative">
            <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <select
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="w-full rounded-xl py-2 pl-9 pr-4 text-sm font-medium border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            >
              <option value="ALL">Tüm Zamanlar</option>
              <option value="TODAY">Bugün</option>
              <option value="YESTERDAY">Dün</option>
              <option value="WEEK">Son 1 Hafta</option>
            </select>
          </div>

          <div className="relative">
            <Layers className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <select
              value={selectedResource}
              onChange={e => setSelectedResource(e.target.value)}
              className="w-full rounded-xl py-2 pl-9 pr-4 text-sm font-medium border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            >
              <option value="ALL">Tüm Modüller</option>
              {resources.map(r => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 md:col-span-2">
            <input
              type="date"
              value={dateFrom}
              onChange={e => setDateFrom(e.target.value)}
              aria-label="Başlangıç tarihi"
              className="w-full rounded-xl px-3 py-2 text-sm border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            />
            <span className="shrink-0 text-xs text-slate-400">—</span>
            <input
              type="date"
              value={dateTo}
              onChange={e => setDateTo(e.target.value)}
              aria-label="Bitiş tarihi"
              className="w-full rounded-xl px-3 py-2 text-sm border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
            />
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => { setDateFrom(""); setDateTo(""); }}
                title="Tarih aralığını temizle"
                className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/5 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden shadow-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/50 text-slate-500 dark:border-white/10 dark:bg-zinc-900/50 dark:text-zinc-400">
              <tr>
                <th className="px-6 py-4 font-semibold">Tarih & Saat</th>
                <th className="px-6 py-4 font-semibold">Kullanıcı</th>
                <th className="px-6 py-4 font-semibold">İşlem</th>
                <th className="px-6 py-4 font-semibold">Modül / Kayıt</th>
                <th className="px-6 py-4 font-semibold">Ekstra Detay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5 bg-white dark:bg-zinc-950/20">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                    <Archive className="mx-auto h-8 w-8 mb-3 opacity-20" />
                    Kayıt bulunamadı.
                  </td>
                </tr>
              ) : (
                filteredLogs.map(log => {
                  const conf = getActionConfig(log.action);
                  const Icon = conf.icon;
                  const logDate = new Date(log.createdAt);

                  return (
                    <tr key={log.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-zinc-800/50 group">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-slate-400" />
                          <div>
                            <div className="font-medium text-slate-700 dark:text-zinc-200">
                              {logDate.toLocaleTimeString("tr-TR")}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-zinc-500">
                              {logDate.toLocaleDateString("tr-TR")}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                            <User className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="font-medium text-slate-900 dark:text-white">
                              {log.userName || "Bilinmeyen Kullanıcı"}
                            </div>
                            <span className={`inline-block mt-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${getRoleBadgeColor(log.userRole)}`}>
                              {log.userRole}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${conf.bg} ${conf.color}`}>
                          <Icon className="h-3.5 w-3.5" />
                          {conf.label}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-slate-900 dark:text-zinc-100 font-medium">
                          {log.resource}
                        </div>
                        <div className="text-xs font-mono text-slate-400 truncate max-w-[150px]" title={log.resourceId}>
                          ID: {log.resourceId.substring(0, 8)}...
                        </div>
                      </td>
                      <td className="px-6 py-4 max-w-[250px] truncate text-slate-500 dark:text-zinc-400">
                        {log.details ? (
                          <span title={typeof log.details === 'object' ? JSON.stringify(log.details, null, 2) : String(log.details)} className="cursor-help border-b border-dashed border-slate-300 dark:border-slate-600">
                            {renderDetailsText(log.details)}
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
