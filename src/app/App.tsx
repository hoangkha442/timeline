import { useState, useEffect, useMemo, useRef } from "react";
import {
  format, startOfWeek, addDays, addWeeks, subWeeks,
  getISOWeek, getYear, isToday, startOfMonth, endOfMonth,
  eachWeekOfInterval, addMonths, subMonths,
} from "date-fns";
import {
  ChevronLeft, ChevronRight, Plus, Copy, Clock, AlertTriangle,
  X, Edit2, Trash2, DollarSign, Users, TrendingUp, Filter,
  Building2, BookOpen, Menu, CalendarDays, BarChart3,
  GraduationCap, PanelLeftClose, PanelLeftOpen, CheckCircle2,
  RefreshCw, ShieldAlert, MapPin, Fuel,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import { Toaster, toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";

/* ══════════════════════════════════════════════════════════════
   TYPES
══════════════════════════════════════════════════════════════ */
interface Shift {
  shiftName: string;
  timeStart: string;
  timeEnd: string;
  standardHours: number;
}
interface SchoolProfile {
  schoolId: string;
  schoolName: string;
  address: string;
  brandColor: string;
  baseHourlyRate: number;
  standardShifts: Shift[];
}
type SessionStatus = "Chưa dạy" | "Đã hoàn thành" | "Đã đổi lịch" | "Đã hủy";
interface Session {
  sessionId: string;
  dayOfWeek: number;
  schoolId: string;
  subjectName: string;
  className: string;
  room: string;
  hasTA: boolean;
  taName: string;
  hasFuel: boolean;
  fuelAmount: number;
  appliedShift: string;
  customTimeStart: string;
  customTimeEnd: string;
  actualHours: number;
  status: SessionStatus;
  note: string;
}
interface WeeklySchedule {
  weekIdentifier: string;
  dateRange: { startDate: string; endDate: string };
  weeklySessions: Session[];
}
type ScheduleStore = Record<string, WeeklySchedule>;
type SectionId = "schedule" | "income" | "schools";

/* ══════════════════════════════════════════════════════════════
   CONSTANTS
══════════════════════════════════════════════════════════════ */
const DAYS = [
  { dow: 2, short: "T2", full: "Thứ Hai" },
  { dow: 3, short: "T3", full: "Thứ Ba" },
  { dow: 4, short: "T4", full: "Thứ Tư" },
  { dow: 5, short: "T5", full: "Thứ Năm" },
  { dow: 6, short: "T6", full: "Thứ Sáu" },
  { dow: 7, short: "T7", full: "Thứ Bảy" },
  { dow: 8, short: "CN", full: "Chủ Nhật" },
];
const STATUSES: SessionStatus[] = ["Chưa dạy", "Đã hoàn thành", "Đã đổi lịch", "Đã hủy"];
const STATUS_CFG: Record<SessionStatus, { label: string; cls: string; dot: string }> = {
  "Chưa dạy":      { label: "Chưa dạy",   cls: "bg-slate-100 text-slate-600",    dot: "bg-slate-400" },
  "Đã hoàn thành": { label: "Hoàn thành",  cls: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  "Đã đổi lịch":   { label: "Đổi lịch",    cls: "bg-amber-50 text-amber-700",     dot: "bg-amber-500" },
  "Đã hủy":        { label: "Đã hủy",      cls: "bg-red-50 text-red-500",         dot: "bg-red-400" },
};
const NAV_ITEMS: { id: SectionId; label: string; icon: typeof CalendarDays }[] = [
  { id: "schedule", label: "Lịch Tuần",        icon: CalendarDays },
  { id: "income",   label: "Báo Cáo Thu Nhập", icon: BarChart3 },
  { id: "schools",  label: "Quản Lý Trường",   icon: Building2 },
];

/* ══════════════════════════════════════════════════════════════
   SEED DATA
══════════════════════════════════════════════════════════════ */
const SEED_SCHOOLS: SchoolProfile[] = [
  {
    schoolId: "UEH", schoolName: "ĐH Kinh tế TP.HCM", address: "59C Nguyễn Đình Chiểu, P.6, Q.3, TP.HCM",
    brandColor: "#C0392B", baseHourlyRate: 80000,
    standardShifts: [
      { shiftName: "Ca sáng 1", timeStart: "07:30", timeEnd: "09:30", standardHours: 2 },
      { shiftName: "Ca sáng 2", timeStart: "09:45", timeEnd: "11:45", standardHours: 2 },
      { shiftName: "Ca chiều 1", timeStart: "13:00", timeEnd: "15:00", standardHours: 2 },
      { shiftName: "Ca chiều 2", timeStart: "15:15", timeEnd: "17:15", standardHours: 2 },
    ],
  },
  {
    schoolId: "UIT", schoolName: "ĐH Công nghệ Thông tin", address: "Khu phố 6, P. Linh Trung, TP. Thủ Đức, TP.HCM",
    brandColor: "#0047AB", baseHourlyRate: 85000,
    standardShifts: [
      { shiftName: "Ca 1", timeStart: "07:00", timeEnd: "09:00", standardHours: 2 },
      { shiftName: "Ca 2", timeStart: "09:15", timeEnd: "11:15", standardHours: 2 },
      { shiftName: "Ca 3", timeStart: "12:30", timeEnd: "14:30", standardHours: 2 },
      { shiftName: "Ca 4", timeStart: "14:45", timeEnd: "16:45", standardHours: 2 },
    ],
  },
  {
    schoolId: "HCMUTE", schoolName: "ĐH Sư phạm Kỹ thuật", address: "1 Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP.HCM",
    brandColor: "#137547", baseHourlyRate: 75000,
    standardShifts: [
      { shiftName: "Ca sáng", timeStart: "07:30", timeEnd: "10:30", standardHours: 3 },
      { shiftName: "Ca chiều", timeStart: "13:00", timeEnd: "16:00", standardHours: 3 },
      { shiftName: "Ca tối", timeStart: "17:30", timeEnd: "20:30", standardHours: 3 },
    ],
  },
];
const SEED_SESSIONS: Session[] = [
  { sessionId: "s1", dayOfWeek: 2, schoolId: "UEH",    subjectName: "Quản trị học",           className: "22DHQT01", room: "A.302", hasTA: false, taName: "",               hasFuel: false, fuelAmount: 50000, appliedShift: "Ca sáng 1",  customTimeStart: "07:30", customTimeEnd: "09:30", actualHours: 2, status: "Đã hoàn thành", note: "" },
  { sessionId: "s2", dayOfWeek: 2, schoolId: "UIT",    subjectName: "Lập trình Web",           className: "25DHTH02", room: "B.205", hasTA: true,  taName: "Trần Văn An",    hasFuel: true,  fuelAmount: 80000, appliedShift: "Ca 3",       customTimeStart: "12:30", customTimeEnd: "14:30", actualHours: 2, status: "Chưa dạy",     note: "" },
  { sessionId: "s3", dayOfWeek: 3, schoolId: "HCMUTE", subjectName: "Kỹ năng giao tiếp",      className: "24DHSP01", room: "C.101", hasTA: false, taName: "",               hasFuel: true,  fuelAmount: 60000, appliedShift: "Ca sáng",    customTimeStart: "07:30", customTimeEnd: "10:30", actualHours: 3, status: "Đã hoàn thành", note: "Sinh viên tích cực" },
  { sessionId: "s4", dayOfWeek: 4, schoolId: "UEH",    subjectName: "Kinh tế vi mô",           className: "23DHKT02", room: "A.105", hasTA: true,  taName: "Nguyễn Thị Bình", hasFuel: false, fuelAmount: 50000, appliedShift: "Ca sáng 2", customTimeStart: "09:45", customTimeEnd: "11:45", actualHours: 2, status: "Chưa dạy",    note: "" },
  { sessionId: "s5", dayOfWeek: 5, schoolId: "UIT",    subjectName: "Cơ sở dữ liệu nâng cao", className: "24DHTH01", room: "B.304", hasTA: false, taName: "",               hasFuel: true,  fuelAmount: 80000, appliedShift: "Ca 1",       customTimeStart: "07:00", customTimeEnd: "09:00", actualHours: 2, status: "Chưa dạy",     note: "" },
  { sessionId: "s6", dayOfWeek: 5, schoolId: "HCMUTE", subjectName: "Kỹ năng giao tiếp",      className: "24DHSP02", room: "C.205", hasTA: false, taName: "",               hasFuel: true,  fuelAmount: 60000, appliedShift: "Ca sáng",    customTimeStart: "07:30", customTimeEnd: "10:30", actualHours: 3, status: "Chưa dạy",     note: "Trùng giờ UIT" },
  { sessionId: "s7", dayOfWeek: 6, schoolId: "UEH",    subjectName: "Quản trị học",            className: "22DHQT02", room: "A.302", hasTA: false, taName: "",               hasFuel: false, fuelAmount: 50000, appliedShift: "Ca chiều 1", customTimeStart: "13:00", customTimeEnd: "15:00", actualHours: 2, status: "Chưa dạy",     note: "" },
  { sessionId: "s8", dayOfWeek: 7, schoolId: "UIT",    subjectName: "Lập trình Web",           className: "25DHTH03", room: "B.201", hasTA: true,  taName: "Lê Minh Khoa",  hasFuel: true,  fuelAmount: 80000, appliedShift: "Ca 2",       customTimeStart: "09:15", customTimeEnd: "11:15", actualHours: 2, status: "Đã đổi lịch",   note: "Đổi sang tuần sau" },
];

/* ══════════════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════════════ */
const getMonday = (d: Date) => startOfWeek(d, { weekStartsOn: 1 });
const makeWeekId = (m: Date) => `${getYear(m)}-W${String(getISOWeek(m)).padStart(2, "0")}`;
const dayDate = (m: Date, dow: number) => addDays(m, dow - 2);
const toMin = (t: string) => { if (!t || !t.includes(":")) return 0; const [h, min] = t.split(":").map(Number); return h * 60 + min; };
const sessionIncome = (s: Session, school?: SchoolProfile) =>
  (school?.baseHourlyRate ?? 0) * s.actualHours + (s.hasFuel ? s.fuelAmount : 0);

function overlaps(a: Session, b: Session) {
  return a.dayOfWeek === b.dayOfWeek && a.status !== "Đã hủy" && b.status !== "Đã hủy" &&
    !!a.customTimeStart && !!b.customTimeStart &&
    toMin(a.customTimeStart) < toMin(b.customTimeEnd) &&
    toMin(a.customTimeEnd) > toMin(b.customTimeStart);
}
function findConflicts(sessions: Session[]): Set<string> {
  const ids = new Set<string>();
  for (let i = 0; i < sessions.length; i++)
    for (let j = i + 1; j < sessions.length; j++)
      if (overlaps(sessions[i], sessions[j])) { ids.add(sessions[i].sessionId); ids.add(sessions[j].sessionId); }
  return ids;
}
const fmtMoney = (n: number) => new Intl.NumberFormat("vi-VN").format(n) + "đ";
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const toRgb = (hex: string) => {
  try { return `${parseInt(hex.slice(1,3),16)},${parseInt(hex.slice(3,5),16)},${parseInt(hex.slice(5,7),16)}`; }
  catch { return "100,100,100"; }
};

/* ══════════════════════════════════════════════════════════════
   MOTION VARIANTS
══════════════════════════════════════════════════════════════ */
const fadeUp = {
  hidden: { opacity: 0, y: 10 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } },
  exit:   { opacity: 0, y: -6, transition: { duration: 0.15 } },
};
const scaleIn = {
  hidden: { opacity: 0, scale: 0.94 },
  show:   { opacity: 1, scale: 1, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } },
  exit:   { opacity: 0, scale: 0.96, transition: { duration: 0.15 } },
};
const slideLeft = {
  hidden: { opacity: 0, x: -12 },
  show:   { opacity: 1, x: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } },
  exit:   { opacity: 0, x: -8, transition: { duration: 0.12 } },
};

/* ══════════════════════════════════════════════════════════════
   CONFIRM DIALOG
══════════════════════════════════════════════════════════════ */
interface ConfirmDialogProps {
  title: string;
  body: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "warning" | "info";
  onConfirm: () => void;
  onCancel: () => void;
}
function ConfirmDialog({ title, body, confirmText = "Xác nhận", cancelText = "Hủy", variant = "danger", onConfirm, onCancel }: ConfirmDialogProps) {
  const cfg = {
    danger:  { iconBg: "bg-red-50",   icon: <Trash2 size={22} className="text-red-500" />,       btn: "bg-red-500 hover:bg-red-600" },
    warning: { iconBg: "bg-amber-50", icon: <ShieldAlert size={22} className="text-amber-500" />, btn: "bg-amber-500 hover:bg-amber-600" },
    info:    { iconBg: "bg-blue-50",  icon: <RefreshCw size={22} className="text-[#1B365D]" />,   btn: "bg-[#1B365D] hover:opacity-90" },
  }[variant];

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <div className="absolute inset-0 bg-[#1B365D]/40 backdrop-blur-sm" onClick={onCancel} />
      <motion.div
        className="relative bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm"
        variants={scaleIn} initial="hidden" animate="show" exit="exit"
      >
        <div className={`w-14 h-14 rounded-2xl ${cfg.iconBg} flex items-center justify-center mb-4 mx-auto`}>{cfg.icon}</div>
        <h3 className="text-base font-bold text-[#1B365D] text-center mb-2">{title}</h3>
        <div className="text-sm text-slate-500 text-center mb-6 leading-relaxed">{body}</div>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 hover:bg-slate-50 transition-colors">{cancelText}</button>
          <button onClick={onConfirm} className={`flex-1 py-2.5 rounded-xl text-sm font-bold text-white transition-all active:scale-[0.97] ${cfg.btn}`}>{confirmText}</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════
   SIDEBAR
══════════════════════════════════════════════════════════════ */
interface SidebarProps {
  open: boolean;
  collapsed: boolean;
  activeSection: SectionId;
  schools: SchoolProfile[];
  onNavigate: (s: SectionId) => void;
  onClose: () => void;
  onToggleCollapse: () => void;
}
function Sidebar({ open, collapsed, activeSection, schools, onNavigate, onClose, onToggleCollapse }: SidebarProps) {
  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 bg-[#1B365D]/50 backdrop-blur-sm z-20 lg:hidden"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          />
        )}
      </AnimatePresence>

      <aside
        className={`
          fixed inset-y-0 left-0 z-30 flex flex-col
          lg:static lg:z-auto lg:translate-x-0
          bg-[#1B365D] text-white shrink-0
          ${open ? "translate-x-0" : "-translate-x-full"}
        `}
        style={{
          width: collapsed ? 68 : 240,
          transition: "width 320ms cubic-bezier(0.4, 0, 0.2, 1), transform 300ms cubic-bezier(0.4, 0, 0.2, 1)",
          boxShadow: "4px 0 32px rgba(27,54,93,0.22)",
          overflow: "hidden",
        }}
      >
        {/* Logo */}
        <div className="flex items-center h-[56px] border-b border-white/10 shrink-0 px-4 gap-3 overflow-hidden">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: "rgba(212,175,55,0.2)" }}>
            <GraduationCap size={16} style={{ color: "#D4AF37" }} />
          </div>
          <div
            className="flex-1 min-w-0 flex items-center justify-between"
            style={{
              opacity: collapsed ? 0 : 1,
              transform: collapsed ? "translateX(-8px)" : "translateX(0)",
              transition: "opacity 200ms ease, transform 220ms ease",
              pointerEvents: collapsed ? "none" : "auto",
              overflow: "hidden",
            }}
          >
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-white leading-none tracking-wide whitespace-nowrap">TeachSched</p>
              <p className="text-[9px] text-white/40 mt-1 leading-none uppercase tracking-widest whitespace-nowrap">Lịch Giảng Dạy</p>
            </div>
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition-colors lg:hidden shrink-0 ml-2">
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Nav */}
        <nav className={`flex-1 py-4 space-y-1 overflow-y-auto scrollbar-light px-2`}>
          <div
            style={{
              opacity: collapsed ? 0 : 1,
              transition: "opacity 180ms ease",
              overflow: "hidden",
              height: collapsed ? 0 : "auto",
              pointerEvents: collapsed ? "none" : "auto",
            }}
          >
            <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest px-3 mb-3 whitespace-nowrap">Menu chính</p>
          </div>
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                onClick={() => onNavigate(id)}
                title={collapsed ? label : undefined}
                className={`
                  w-full flex items-center rounded-xl text-[13px] font-semibold
                  transition-colors duration-150 overflow-hidden
                  ${isActive ? "text-[#1B365D] shadow-md" : "text-white/65 hover:bg-white/10 hover:text-white"}
                `}
                style={{
                  padding: collapsed ? "10px 0" : "10px 12px",
                  justifyContent: collapsed ? "center" : "flex-start",
                  gap: collapsed ? 0 : 12,
                  backgroundColor: isActive ? "#D4AF37" : undefined,
                  transition: "background-color 150ms ease, padding 320ms cubic-bezier(0.4, 0, 0.2, 1)",
                }}
              >
                <Icon size={16} className="shrink-0" />
                <span
                  style={{
                    opacity: collapsed ? 0 : 1,
                    maxWidth: collapsed ? 0 : 200,
                    overflow: "hidden",
                    whiteSpace: "nowrap",
                    transition: "opacity 200ms ease, max-width 320ms cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                >{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Schools quick list */}
        <div
          className="border-t border-white/8 scrollbar-light"
          style={{
            overflow: "hidden",
            maxHeight: collapsed ? 0 : 200,
            opacity: collapsed ? 0 : 1,
            transition: "max-height 320ms cubic-bezier(0.4, 0, 0.2, 1), opacity 200ms ease",
          }}
        >
          <div className="px-3 pt-3 pb-3 overflow-y-auto max-h-[200px] scrollbar-light">
            <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest px-3 mb-2.5 whitespace-nowrap">Trường liên kết</p>
            <div className="space-y-0.5">
              {schools.map(s => (
                <div key={s.schoolId} className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg group">
                  <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.brandColor }} />
                  <div className="min-w-0">
                    <span className="text-[11px] text-white/55 truncate block">{s.schoolName}</span>
                    {s.address && (
                      <span className="text-[9px] text-white/25 truncate block">{s.address}</span>
                    )}
                  </div>
                </div>
              ))}
              {schools.length === 0 && (
                <p className="text-[11px] text-white/30 px-3 italic">Chưa có trường nào</p>
              )}
            </div>
          </div>
        </div>

        {/* Collapse toggle */}
        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex items-center justify-center h-11 border-t border-white/10 text-white/35 hover:text-white hover:bg-white/8 transition-colors shrink-0"
          title={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
        >
          <div style={{ transition: "transform 320ms cubic-bezier(0.4, 0, 0.2, 1)", transform: collapsed ? "rotate(180deg)" : "rotate(0deg)" }}>
            <PanelLeftClose size={15} />
          </div>
        </button>
      </aside>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════
   SESSION CARD
══════════════════════════════════════════════════════════════ */
interface CardProps {
  session: Session;
  school?: SchoolProfile;
  isConflict: boolean;
  index: number;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (s: SessionStatus) => void;
}
function SessionCard({ session, school, isConflict, index, onEdit, onDelete, onStatusChange }: CardProps) {
  const color = school?.brandColor ?? "#64748b";
  const rgb = toRgb(color);
  const cfg = STATUS_CFG[session.status];
  return (
    <motion.div
      layout
      variants={fadeUp}
      initial="hidden"
      animate="show"
      exit="exit"
      transition={{ delay: index * 0.03 }}
      className={`relative group rounded-xl overflow-hidden cursor-default ${isConflict ? "ring-2 ring-red-500 ring-offset-1" : ""}`}
      style={{
        borderLeft: `4px solid ${color}`,
        backgroundColor: `rgba(${rgb}, 0.065)`,
        boxShadow: isConflict ? "0 0 0 2px #ef4444" : `0 1px 4px rgba(${rgb},0.18), 0 0 0 1px rgba(${rgb},0.08)`,
      }}
      whileHover={{ y: -1, boxShadow: isConflict ? undefined : `0 4px 16px rgba(${rgb},0.22), 0 0 0 1px rgba(${rgb},0.12)` }}
    >
      {isConflict && (
        <div className="absolute top-2 right-2 flex items-center gap-0.5 bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full z-10">
          <AlertTriangle size={8} /> Xung đột
        </div>
      )}
      <div className="p-3 pb-1.5">
        <div className="flex items-start justify-between gap-1 mb-2">
          <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full text-white tracking-wider shrink-0" style={{ backgroundColor: color }}>
            {school?.schoolId ?? "?"}
          </span>
          <span className="text-[10px] text-slate-400 font-medium shrink-0" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
            {session.customTimeStart}–{session.customTimeEnd}
          </span>
        </div>
        <p className="text-[13px] font-semibold text-[#1B365D] leading-snug mb-1.5 line-clamp-2">{session.subjectName}</p>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mb-1 flex-wrap">
          <span className="flex items-center gap-1"><BookOpen size={9} /><span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{session.className}</span></span>
          <span className="text-slate-200">|</span>
          <span>{session.room}</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap mb-1">
          {session.hasTA && (
            <div className="flex items-center gap-1 text-[11px]" style={{ color: "#0F766E" }}>
              <Users size={9} /><span>TA: {session.taName || "—"}</span>
            </div>
          )}
          {session.hasFuel && (
            <div className="flex items-center gap-1 text-[11px] text-amber-600">
              <Fuel size={9} /><span>{fmtMoney(session.fuelAmount)}</span>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between mt-2 mb-0.5">
          <span className="flex items-center gap-1 text-[10px] text-slate-400">
            <Clock size={9} /><span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{session.actualHours} tiết</span>
          </span>
          <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${cfg.cls}`}>{cfg.label}</span>
        </div>
        {session.note && <p className="text-[10px] text-slate-400 mt-1 italic line-clamp-1 pb-0.5">{session.note}</p>}
      </div>
      {/* hover overlay */}
      <div className="absolute inset-x-0 bottom-0 opacity-0 group-hover:opacity-100 transition-all duration-150 bg-white/96 backdrop-blur-sm border-t border-black/5 px-2 py-1.5 flex items-center gap-1">
        <div className="flex gap-1 flex-1 min-w-0 overflow-hidden flex-wrap">
          {STATUSES.filter(s => s !== session.status).map(s => (
            <button key={s} onClick={e => { e.stopPropagation(); onStatusChange(s); }}
              className={`text-[8px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap hover:opacity-70 transition-opacity ${STATUS_CFG[s].cls}`}>
              {STATUS_CFG[s].label}
            </button>
          ))}
        </div>
        <div className="flex gap-0.5 shrink-0 ml-1">
          <button onClick={e => { e.stopPropagation(); onEdit(); }} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-[#1B365D] transition-colors"><Edit2 size={12} /></button>
          <button onClick={e => { e.stopPropagation(); onDelete(); }} className="p-1 rounded-lg hover:bg-red-50 text-slate-300 hover:text-red-500 transition-colors"><Trash2 size={12} /></button>
        </div>
      </div>
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════
   SESSION MODAL
══════════════════════════════════════════════════════════════ */
const BLANK: Omit<Session, "sessionId"> = {
  dayOfWeek: 2, schoolId: "", subjectName: "", className: "", room: "",
  hasTA: false, taName: "", hasFuel: false, fuelAmount: 50000,
  appliedShift: "", customTimeStart: "", customTimeEnd: "", actualHours: 2, status: "Chưa dạy", note: "",
};
interface SessionModalProps {
  mode: "add" | "edit";
  initial: Partial<Session>;
  schools: SchoolProfile[];
  onSave: (s: Session) => void;
  onClose: () => void;
}
function SessionModal({ mode, initial, schools, onSave, onClose }: SessionModalProps) {
  const [form, setForm] = useState<typeof BLANK>(() => {
    const base = { ...BLANK, ...initial };
    if (!base.schoolId && schools[0]) {
      base.schoolId = schools[0].schoolId;
      const sh = schools[0].standardShifts[0];
      if (sh) { base.appliedShift = sh.shiftName; base.customTimeStart = sh.timeStart; base.customTimeEnd = sh.timeEnd; base.actualHours = sh.standardHours; }
    }
    return base;
  });
  const selectedSchool = schools.find(s => s.schoolId === form.schoolId);
  function sf<K extends keyof typeof BLANK>(k: K, v: (typeof BLANK)[K]) { setForm(f => ({ ...f, [k]: v })); }
  function handleSchool(id: string) {
    const sc = schools.find(s => s.schoolId === id);
    const sh = sc?.standardShifts[0];
    setForm(f => ({ ...f, schoolId: id, appliedShift: sh?.shiftName ?? "", customTimeStart: sh?.timeStart ?? "", customTimeEnd: sh?.timeEnd ?? "", actualHours: sh?.standardHours ?? 2 }));
  }
  function handleShift(val: string) {
    if (val === "__custom__") { sf("appliedShift", "__custom__"); return; }
    const sh = selectedSchool?.standardShifts.find(s => s.shiftName === val);
    setForm(f => ({ ...f, appliedShift: val, customTimeStart: sh?.timeStart ?? f.customTimeStart, customTimeEnd: sh?.timeEnd ?? f.customTimeEnd, actualHours: sh?.standardHours ?? f.actualHours }));
  }
  const baseIncome = selectedSchool ? selectedSchool.baseHourlyRate * form.actualHours : 0;
  const totalIncome = baseIncome + (form.hasFuel ? form.fuelAmount : 0);
  function handleSubmit(e: React.FormEvent) { e.preventDefault(); if (!form.subjectName.trim() || !form.schoolId) return; onSave({ sessionId: (initial as Session).sessionId ?? uid(), ...form }); }
  const inp = "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-[#1B365D] placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1B365D]/15 focus:border-[#1B365D]/30 transition-all";
  const lbl = "block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider";

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <div className="absolute inset-0 bg-[#1B365D]/40 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto"
        variants={scaleIn} initial="hidden" animate="show" exit="exit"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 sticky top-0 bg-white z-10 rounded-t-2xl">
          <div>
            <h2 className="text-base font-bold text-[#1B365D]">{mode === "add" ? "Thêm buổi dạy mới" : "Chỉnh sửa buổi dạy"}</h2>
            <p className="text-xs text-slate-400 mt-0.5">Điền đầy đủ thông tin buổi giảng dạy</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 transition-colors"><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={lbl}>Trường *</label>
              <select value={form.schoolId} onChange={e => handleSchool(e.target.value)} className={inp}>
                {schools.length === 0 && <option value="">— Chưa có trường —</option>}
                {schools.map(s => <option key={s.schoolId} value={s.schoolId}>{s.schoolName}</option>)}
              </select>
              {selectedSchool?.address && (
                <p className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                  <MapPin size={9} className="shrink-0" />
                  <span className="truncate">{selectedSchool.address}</span>
                </p>
              )}
            </div>
            <div>
              <label className={lbl}>Thứ *</label>
              <select value={form.dayOfWeek} onChange={e => sf("dayOfWeek", Number(e.target.value))} className={inp}>
                {DAYS.map(d => <option key={d.dow} value={d.dow}>{d.full}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className={lbl}>Tên môn học *</label>
            <input type="text" value={form.subjectName} required onChange={e => sf("subjectName", e.target.value)} placeholder="Vd: Quản trị học, Lập trình Web..." className={inp} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={lbl}>Lớp</label><input type="text" value={form.className} onChange={e => sf("className", e.target.value)} placeholder="26DHTH01" className={inp} /></div>
            <div><label className={lbl}>Phòng học</label><input type="text" value={form.room} onChange={e => sf("room", e.target.value)} placeholder="A.102" className={inp} /></div>
          </div>
          <div>
            <label className={lbl}>Ca dạy</label>
            <select value={form.appliedShift} onChange={e => handleShift(e.target.value)} className={inp}>
              {selectedSchool?.standardShifts.map(sh => <option key={sh.shiftName} value={sh.shiftName}>{sh.shiftName} — {sh.timeStart}–{sh.timeEnd} ({sh.standardHours} tiết)</option>)}
              <option value="__custom__">Tùy chỉnh giờ riêng</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className={lbl}>Bắt đầu</label><input type="time" value={form.customTimeStart} onChange={e => setForm(f => ({ ...f, customTimeStart: e.target.value, appliedShift: "__custom__" }))} className={inp} /></div>
            <div><label className={lbl}>Kết thúc</label><input type="time" value={form.customTimeEnd} onChange={e => setForm(f => ({ ...f, customTimeEnd: e.target.value, appliedShift: "__custom__" }))} className={inp} /></div>
            <div><label className={lbl}>Số tiết</label><input type="number" min={0.5} step={0.5} value={form.actualHours} onChange={e => sf("actualHours", Number(e.target.value))} className={inp} /></div>
          </div>

          {/* TA + Fuel toggles */}
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 space-y-3">
            {/* TA toggle */}
            <div>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => sf("hasTA", !form.hasTA)} className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${form.hasTA ? "bg-teal-500" : "bg-slate-200"}`}>
                  <motion.div
                    layout
                    className="absolute top-1 w-4 h-4 bg-white rounded-full shadow"
                    animate={{ x: form.hasTA ? 22 : 4 }}
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                </button>
                <div className="flex items-center gap-2">
                  <Users size={14} className={form.hasTA ? "text-teal-600" : "text-slate-400"} />
                  <span className="text-sm font-semibold text-[#1B365D]">Có trợ giảng (TA)</span>
                </div>
              </div>
              <AnimatePresence>
                {form.hasTA && (
                  <motion.div variants={fadeUp} initial="hidden" animate="show" exit="exit" className="mt-2">
                    <input type="text" value={form.taName} onChange={e => sf("taName", e.target.value)} placeholder="Tên trợ giảng..." className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1B365D] placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-400/20" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Fuel toggle */}
            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => sf("hasFuel", !form.hasFuel)} className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${form.hasFuel ? "bg-amber-500" : "bg-slate-200"}`}>
                  <motion.div
                    layout
                    className="absolute top-1 w-4 h-4 bg-white rounded-full shadow"
                    animate={{ x: form.hasFuel ? 22 : 4 }}
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                </button>
                <div className="flex items-center gap-2">
                  <Fuel size={14} className={form.hasFuel ? "text-amber-600" : "text-slate-400"} />
                  <span className="text-sm font-semibold text-[#1B365D]">Hỗ trợ xăng</span>
                </div>
              </div>
              <AnimatePresence>
                {form.hasFuel && (
                  <motion.div variants={fadeUp} initial="hidden" animate="show" exit="exit" className="mt-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={form.fuelAmount}
                        min={0}
                        step={5000}
                        onChange={e => sf("fuelAmount", Number(e.target.value))}
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#1B365D] focus:outline-none focus:ring-2 focus:ring-amber-400/20"
                        placeholder="50000"
                      />
                      <span className="text-xs text-slate-400 shrink-0">đ / buổi</span>
                    </div>
                    <p className="text-[10px] text-amber-600 mt-1">{fmtMoney(form.fuelAmount)} mỗi buổi dạy</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div>
            <label className={lbl}>Trạng thái</label>
            <div className="flex gap-2 flex-wrap">
              {STATUSES.map(s => (
                <button key={s} type="button" onClick={() => sf("status", s)}
                  className={`text-xs px-3 py-1.5 rounded-full font-semibold transition-all border-2 ${form.status === s ? `${STATUS_CFG[s].cls} border-current/40 shadow-sm` : "bg-white text-slate-400 border-slate-200 hover:border-slate-300"}`}>
                  {STATUS_CFG[s].label}
                </button>
              ))}
            </div>
          </div>
          <div><label className={lbl}>Ghi chú</label><textarea value={form.note} rows={2} onChange={e => sf("note", e.target.value)} placeholder="Ghi chú thêm..." className={`${inp} resize-none`} /></div>

          {selectedSchool && form.actualHours > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-amber-700">Tiền dạy ({form.actualHours} tiết × {fmtMoney(selectedSchool.baseHourlyRate)})</span>
                <span className="font-semibold text-amber-800 text-xs" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{fmtMoney(baseIncome)}</span>
              </div>
              {form.hasFuel && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-amber-700 flex items-center gap-1"><Fuel size={10} /> Hỗ trợ xăng</span>
                  <span className="font-semibold text-amber-800 text-xs" style={{ fontFamily: "'JetBrains Mono', monospace" }}>+{fmtMoney(form.fuelAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-amber-200 pt-1.5">
                <span className="text-sm font-semibold text-amber-800 flex items-center gap-1.5"><DollarSign size={13} /> Tổng dự kiến</span>
                <span className="font-extrabold text-amber-900" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{fmtMoney(totalIncome)}</span>
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 hover:bg-slate-50 transition-colors">Hủy</button>
            <button type="submit" disabled={!form.subjectName.trim() || !form.schoolId}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-40"
              style={{ backgroundColor: "#1B365D" }}>
              {mode === "add" ? "Thêm buổi dạy" : "Lưu thay đổi"}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════════
   SCHEDULE SECTION
══════════════════════════════════════════════════════════════ */
interface ScheduleSectionProps {
  currentMonday: Date;
  schools: SchoolProfile[];
  allSessions: Session[];
  filterSchools: string[];
  filterTA: boolean;
  onFilterSchool: (id: string) => void;
  onFilterTA: () => void;
  onAddSession: (dow?: number) => void;
  onEditSession: (s: Session) => void;
  onDeleteSession: (id: string) => void;
  onStatusChange: (id: string, status: SessionStatus) => void;
  onCopyPrev: () => void;
  prevCount: number;
}
function ScheduleSection({
  currentMonday, schools, allSessions,
  filterSchools, filterTA,
  onFilterSchool, onFilterTA,
  onAddSession, onEditSession, onDeleteSession,
  onStatusChange, onCopyPrev, prevCount,
}: ScheduleSectionProps) {
  const conflictIds = useMemo(() => findConflicts(allSessions), [allSessions]);
  const filtered = useMemo(() => {
    let s = allSessions;
    if (filterSchools.length > 0) s = s.filter(x => filterSchools.includes(x.schoolId));
    if (filterTA) s = s.filter(x => x.hasTA);
    return s;
  }, [allSessions, filterSchools, filterTA]);
  const sessionsByDay = useMemo(() => {
    const map: Record<number, Session[]> = {};
    DAYS.forEach(d => { map[d.dow] = []; });
    filtered.forEach(s => { map[s.dayOfWeek]?.push(s); });
    DAYS.forEach(d => { map[d.dow].sort((a, b) => toMin(a.customTimeStart) - toMin(b.customTimeStart)); });
    return map;
  }, [filtered]);
  const stats = useMemo(() => {
    const active = allSessions.filter(s => s.status !== "Đã hủy");
    const done = allSessions.filter(s => s.status === "Đã hoàn thành");
    const hours = active.reduce((s, x) => s + x.actualHours, 0);
    const income = active.reduce((s, x) => {
      const sc = schools.find(sc => sc.schoolId === x.schoolId);
      return s + sessionIncome(x, sc);
    }, 0);
    return { total: active.length, hours, income, done: done.length };
  }, [allSessions, schools]);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Stats + filters */}
      <div className="bg-white border-b border-slate-100 px-4 lg:px-6 py-3 shrink-0">
        <div className="flex items-center gap-3 overflow-x-auto pb-1 scrollbar-x-thin">
          {[
            { label: "Buổi dạy",   value: String(stats.total),                        icon: BookOpen,    color: "#1B365D" },
            { label: "Tổng tiết",  value: String(stats.hours),                         icon: Clock,       color: "#0047AB" },
            { label: "Dự kiến",    value: fmtMoney(stats.income),                      icon: DollarSign,  color: "#D4AF37" },
            { label: "Hoàn thành", value: `${stats.done}/${stats.total}`,              icon: CheckCircle2, color: "#137547" },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="flex items-center gap-3 bg-slate-50 rounded-xl px-4 py-2.5 shrink-0">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}18` }}>
                <Icon size={14} style={{ color }} />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-medium">{label}</p>
                <p className="text-sm font-bold text-[#1B365D] leading-tight" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{value}</p>
              </div>
            </div>
          ))}
          <div className="w-px h-8 bg-slate-100 shrink-0 mx-1" />
          <Filter size={11} className="text-slate-400 shrink-0" />
          {schools.map(s => {
            const active = filterSchools.includes(s.schoolId);
            return (
              <button key={s.schoolId} onClick={() => onFilterSchool(s.schoolId)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all border shrink-0 ${active ? "text-white border-transparent shadow-sm" : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"}`}
                style={active ? { backgroundColor: s.brandColor } : {}}>
                <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: active ? "rgba(255,255,255,0.7)" : s.brandColor }} />
                {s.schoolId}
              </button>
            );
          })}
          <button onClick={onFilterTA}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all border shrink-0 ${filterTA ? "text-white border-transparent" : "bg-white text-slate-500 border-slate-200"}`}
            style={filterTA ? { backgroundColor: "#0F766E" } : {}}>
            <Users size={11} /> Có TA
          </button>
          <button onClick={onCopyPrev}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-slate-200 bg-white hover:border-[#1B365D]/30 hover:text-[#1B365D] text-slate-500 transition-all shrink-0">
            <Copy size={10} /> Sao chép tuần trước {prevCount > 0 && `(${prevCount})`}
          </button>
        </div>
      </div>

      {/* Conflict banner */}
      <AnimatePresence>
        {conflictIds.size > 0 && (
          <motion.div
            variants={fadeUp} initial="hidden" animate="show" exit="exit"
            className="bg-red-50 border-b border-red-100 px-4 lg:px-6 py-2.5 flex items-center gap-2.5 shrink-0"
          >
            <div className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center shrink-0"><AlertTriangle size={11} className="text-white" /></div>
            <p className="text-xs text-red-700 font-semibold">
              Phát hiện <strong>{Math.floor(conflictIds.size / 2)} cặp xung đột lịch</strong> trong tuần — các buổi viền đỏ cần điều chỉnh.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grid */}
      <div className="flex-1 overflow-hidden">
        <div className="h-full overflow-x-auto overflow-y-auto">
          <div className="flex min-w-[860px] h-full">
            {DAYS.map(({ dow, short }) => {
              const date = dayDate(currentMonday, dow);
              const isT = isToday(date);
              const daySessions = sessionsByDay[dow] ?? [];
              return (
                <div key={dow} className={`flex-1 min-w-0 flex flex-col border-r border-slate-100 last:border-r-0 ${isT ? "bg-blue-50/25" : ""}`}>
                  <div className={`px-2.5 py-2.5 border-b border-slate-100 shrink-0 ${isT ? "bg-[#1B365D]" : "bg-white"}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className={`text-[9px] font-bold uppercase tracking-wider ${isT ? "text-white/50" : "text-slate-400"}`}>{short}</p>
                        <p className={`text-sm font-bold leading-tight ${isT ? "text-white" : "text-[#1B365D]"}`}>{format(date, "dd/MM")}</p>
                      </div>
                      {isT && <span className="text-[8px] font-extrabold bg-[#D4AF37] text-[#1B365D] px-1.5 py-0.5 rounded-full uppercase tracking-wide">Hôm nay</span>}
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 space-y-2">
                    <AnimatePresence mode="popLayout">
                      {daySessions.map((s, i) => (
                        <SessionCard key={s.sessionId} session={s} index={i}
                          school={schools.find(sc => sc.schoolId === s.schoolId)}
                          isConflict={conflictIds.has(s.sessionId)}
                          onEdit={() => onEditSession(s)}
                          onDelete={() => onDeleteSession(s.sessionId)}
                          onStatusChange={st => onStatusChange(s.sessionId, st)}
                        />
                      ))}
                    </AnimatePresence>
                    <button onClick={() => onAddSession(dow)}
                      className="w-full py-2 rounded-xl border border-dashed border-slate-200 text-[11px] text-slate-300 hover:border-[#1B365D]/30 hover:text-[#1B365D]/50 hover:bg-white transition-all flex items-center justify-center gap-1">
                      <Plus size={11} /> Thêm
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   INCOME SECTION
══════════════════════════════════════════════════════════════ */
interface IncomeSectionProps {
  schedules: ScheduleStore;
  schools: SchoolProfile[];
}
function IncomeSection({ schedules, schools }: IncomeSectionProps) {
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(new Date()));
  const weeksInMonth = useMemo(() =>
    eachWeekOfInterval({ start: startOfMonth(viewMonth), end: endOfMonth(viewMonth) }, { weekStartsOn: 1 }),
    [viewMonth]
  );
  const monthSessions = useMemo(() =>
    weeksInMonth.flatMap(m => schedules[makeWeekId(m)]?.weeklySessions ?? []),
    [weeksInMonth, schedules]
  );
  const bySchool = useMemo(() =>
    schools.map(school => {
      const active = monthSessions.filter(s => s.schoolId === school.schoolId && s.status !== "Đã hủy");
      const done = monthSessions.filter(s => s.schoolId === school.schoolId && s.status === "Đã hoàn thành");
      const expected = active.reduce((sum, s) => sum + sessionIncome(s, school), 0);
      const completed = done.reduce((sum, s) => sum + sessionIncome(s, school), 0);
      const fuelTotal = active.filter(s => s.hasFuel).reduce((sum, s) => sum + s.fuelAmount, 0);
      return { school, sessions: active.length, hours: active.reduce((s, x) => s + x.actualHours, 0), expected, completed, fuelTotal };
    }),
    [monthSessions, schools]
  );
  const chartData = useMemo(() =>
    weeksInMonth.map(monday => {
      const wSessions = schedules[makeWeekId(monday)]?.weeklySessions ?? [];
      const entry: Record<string, string | number> = { week: `T${getISOWeek(monday)}` };
      schools.forEach(sc => {
        entry[sc.schoolId] = Math.round(
          wSessions.filter(s => s.schoolId === sc.schoolId && s.status !== "Đã hủy")
            .reduce((sum, s) => sum + sessionIncome(s, sc), 0) / 1000
        );
      });
      return entry;
    }),
    [weeksInMonth, schedules, schools]
  );
  const totals = bySchool.reduce((a, r) => ({
    sessions: a.sessions + r.sessions, hours: a.hours + r.hours,
    expected: a.expected + r.expected, completed: a.completed + r.completed,
    fuelTotal: a.fuelTotal + r.fuelTotal,
  }), { sessions: 0, hours: 0, expected: 0, completed: 0, fuelTotal: 0 });
  const pct = totals.expected > 0 ? Math.round(totals.completed / totals.expected * 100) : 0;

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-4 lg:p-6 max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#1B365D]">Báo Cáo Thu Nhập</h2>
            <p className="text-sm text-slate-400 mt-0.5">Tổng hợp theo tháng · Bao gồm hỗ trợ xăng</p>
          </div>
          <div className="flex items-center gap-2 bg-white rounded-xl border border-slate-200 px-1 py-1">
            <button onClick={() => setViewMonth(d => subMonths(d, 1))} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"><ChevronLeft size={15} /></button>
            <span className="text-sm font-bold text-[#1B365D] min-w-[100px] text-center">{format(viewMonth, "MM/yyyy")}</span>
            <button onClick={() => setViewMonth(d => addMonths(d, 1))} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"><ChevronRight size={15} /></button>
          </div>
        </div>
        <motion.div className="grid grid-cols-2 lg:grid-cols-5 gap-3" variants={{ show: { transition: { staggerChildren: 0.06 } } }} initial="hidden" animate="show">
          {[
            { label: "Tổng buổi",     value: String(totals.sessions),    sub: "Không tính hủy",    icon: BookOpen,    color: "#1B365D" },
            { label: "Tổng tiết",     value: String(totals.hours),       sub: `${schools.length} trường`, icon: Clock, color: "#0047AB" },
            { label: "Hỗ trợ xăng",  value: fmtMoney(totals.fuelTotal), sub: "Cộng vào tổng",     icon: Fuel,        color: "#D97706" },
            { label: "Dự kiến",       value: fmtMoney(totals.expected),  sub: "Chưa tính hủy",     icon: DollarSign,  color: "#D4AF37" },
            { label: "Đã thực nhận",  value: fmtMoney(totals.completed), sub: `${pct}% hoàn thành`, icon: TrendingUp,  color: "#137547" },
          ].map(({ label, value, sub, icon: Icon, color }) => (
            <motion.div key={label} variants={fadeUp} className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-500">{label}</span>
                <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${color}15` }}>
                  <Icon size={14} style={{ color }} />
                </div>
              </div>
              <p className="text-lg font-extrabold text-[#1B365D] leading-none mb-1" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{value}</p>
              <p className="text-[11px] text-slate-400">{sub}</p>
            </motion.div>
          ))}
        </motion.div>
        <motion.div variants={fadeUp} initial="hidden" animate="show" transition={{ delay: 0.15 }} className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#1B365D] mb-1">Thu nhập theo tuần (nghìn đ, bao gồm xăng)</h3>
          <p className="text-xs text-slate-400 mb-4">{weeksInMonth.length} tuần trong tháng {format(viewMonth, "MM/yyyy")}</p>
          {monthSessions.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-sm text-slate-300 italic">Chưa có dữ liệu lịch dạy trong tháng này</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chartData} barCategoryGap="30%">
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={v => `${v}k`} />
                <Tooltip contentStyle={{ border: "1px solid #e2e8f0", borderRadius: 12, fontSize: 12, boxShadow: "0 4px 16px rgba(0,0,0,0.08)" }} formatter={(v: number, name: string) => [`${new Intl.NumberFormat("vi-VN").format(v)}k đ`, name]} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                {schools.map(sc => <Bar key={sc.schoolId} dataKey={sc.schoolId} name={sc.schoolName} fill={sc.brandColor} radius={[4, 4, 0, 0]} />)}
              </BarChart>
            </ResponsiveContainer>
          )}
        </motion.div>
        <motion.div variants={fadeUp} initial="hidden" animate="show" transition={{ delay: 0.2 }} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-sm font-bold text-[#1B365D]">Chi tiết theo trường</h3>
          </div>
          <div className="overflow-x-auto scrollbar-x-thin">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50">
                  {["Trường", "Buổi", "Tiết", "Đơn giá/tiết", "Xăng", "Dự kiến", "Đã nhận", "Tiến độ"].map(h => (
                    <th key={h} className={`px-4 py-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap ${h === "Trường" ? "text-left" : "text-right"}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {bySchool.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-slate-300 italic">Chưa có dữ liệu</td></tr>
                ) : bySchool.map(r => {
                  const p = r.expected > 0 ? Math.round(r.completed / r.expected * 100) : 0;
                  return (
                    <tr key={r.school.schoolId} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-3 h-10 rounded-full shrink-0" style={{ backgroundColor: r.school.brandColor }} />
                          <div>
                            <p className="font-semibold text-[#1B365D] text-sm">{r.school.schoolName}</p>
                            {r.school.address && (
                              <p className="text-[10px] text-slate-400 flex items-center gap-0.5">
                                <MapPin size={8} className="shrink-0" />{r.school.address}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right text-sm font-semibold text-[#1B365D]">{r.sessions}</td>
                      <td className="px-4 py-3.5 text-right text-sm font-semibold text-[#1B365D]">{r.hours}</td>
                      <td className="px-4 py-3.5 text-right text-xs text-slate-500" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{fmtMoney(r.school.baseHourlyRate)}</td>
                      <td className="px-4 py-3.5 text-right text-xs font-semibold text-amber-600" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{r.fuelTotal > 0 ? fmtMoney(r.fuelTotal) : "—"}</td>
                      <td className="px-4 py-3.5 text-right text-sm font-bold text-[#1B365D]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{fmtMoney(r.expected)}</td>
                      <td className="px-4 py-3.5 text-right text-sm font-bold text-emerald-600" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{fmtMoney(r.completed)}</td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <motion.div
                              className="h-full bg-emerald-500 rounded-full"
                              initial={{ width: 0 }}
                              animate={{ width: `${p}%` }}
                              transition={{ duration: 0.6, ease: "easeOut", delay: 0.3 }}
                            />
                          </div>
                          <span className="text-[11px] font-semibold text-slate-500 w-8 text-right">{p}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {bySchool.length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-[#1B365D]/10 bg-[#1B365D]/3">
                    <td className="px-4 py-3 text-sm font-extrabold text-[#1B365D]">Tổng cộng</td>
                    <td className="px-4 py-3 text-right text-sm font-extrabold text-[#1B365D]">{totals.sessions}</td>
                    <td className="px-4 py-3 text-right text-sm font-extrabold text-[#1B365D]">{totals.hours}</td>
                    <td className="px-4 py-3" />
                    <td className="px-4 py-3 text-right text-xs font-bold text-amber-600" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{totals.fuelTotal > 0 ? fmtMoney(totals.fuelTotal) : "—"}</td>
                    <td className="px-4 py-3 text-right text-sm font-extrabold text-[#1B365D]" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{fmtMoney(totals.expected)}</td>
                    <td className="px-4 py-3 text-right text-sm font-extrabold text-emerald-600" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{fmtMoney(totals.completed)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500 w-8 text-right">{pct}%</span>
                      </div>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   SCHOOLS SECTION
══════════════════════════════════════════════════════════════ */
const BLANK_SCHOOL: SchoolProfile = {
  schoolId: "", schoolName: "", address: "", brandColor: "#1B365D", baseHourlyRate: 75000,
  standardShifts: [{ shiftName: "Ca sáng", timeStart: "07:30", timeEnd: "09:30", standardHours: 2 }],
};
interface SchoolsSectionProps {
  schools: SchoolProfile[];
  onSave: (schools: SchoolProfile[]) => void;
}
function SchoolsSection({ schools, onSave }: SchoolsSectionProps) {
  const [list, setList] = useState<SchoolProfile[]>(() => JSON.parse(JSON.stringify(schools)));
  const [selectedId, setSelectedId] = useState<string | null>(schools[0]?.schoolId ?? null);
  const [form, setForm] = useState<SchoolProfile>(() => schools[0] ? JSON.parse(JSON.stringify(schools[0])) : { ...BLANK_SCHOOL });
  const [isAdding, setIsAdding] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [cancelConfirm, setCancelConfirm] = useState(false);

  useEffect(() => { setList(JSON.parse(JSON.stringify(schools))); }, [schools]);

  function selectSchool(s: SchoolProfile) { setForm(JSON.parse(JSON.stringify(s))); setSelectedId(s.schoolId); setIsAdding(false); setDirty(false); }
  function startAdd() { setForm({ ...BLANK_SCHOOL }); setSelectedId(null); setIsAdding(true); setDirty(false); }
  function updateForm(partial: Partial<SchoolProfile>) { setForm(f => ({ ...f, ...partial })); setDirty(true); }
  function addShift() { updateForm({ standardShifts: [...form.standardShifts, { shiftName: "", timeStart: "07:00", timeEnd: "09:00", standardHours: 2 }] }); }
  function removeShift(i: number) { updateForm({ standardShifts: form.standardShifts.filter((_, idx) => idx !== i) }); }
  function updateShift(i: number, k: keyof Shift, v: string | number) {
    updateForm({ standardShifts: form.standardShifts.map((sh, idx) => idx === i ? { ...sh, [k]: v } : sh) });
  }
  function saveForm() {
    if (!form.schoolName.trim() || !form.schoolId.trim()) return;
    let newList: SchoolProfile[];
    if (isAdding) {
      if (list.find(s => s.schoolId === form.schoolId)) { toast.error("Mã trường đã tồn tại!", { description: `"${form.schoolId}" đã được sử dụng.` }); return; }
      newList = [...list, { ...form }];
      toast.success("Đã tạo trường mới!", { description: form.schoolName });
    } else {
      newList = list.map(s => s.schoolId === selectedId ? { ...form } : s);
      toast.success("Đã lưu thông tin trường!", { description: form.schoolName });
    }
    setList(newList); onSave(newList); setSelectedId(form.schoolId); setIsAdding(false); setDirty(false);
  }
  function confirmRemoveSchool() {
    const target = list.find(s => s.schoolId === pendingDeleteId);
    if (!target) return;
    const newList = list.filter(s => s.schoolId !== pendingDeleteId);
    setList(newList); onSave(newList);
    toast.success("Đã xóa trường.", { description: target.schoolName });
    const next = newList[0];
    if (next) selectSchool(next); else { setForm({ ...BLANK_SCHOOL }); setSelectedId(null); setIsAdding(true); }
    setPendingDeleteId(null);
  }
  function handleCancel() { if (dirty) { setCancelConfirm(true); } else { doCancel(); } }
  function doCancel() {
    if (isAdding) { setIsAdding(false); if (list[0]) selectSchool(list[0]); }
    else { const orig = list.find(s => s.schoolId === selectedId); if (orig) selectSchool(orig); }
    setCancelConfirm(false); setDirty(false);
  }

  const inp = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-[#1B365D] placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1B365D]/15 transition-all";
  const lbl = "block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider";

  return (
    <div className="h-full flex overflow-hidden">
      <AnimatePresence>
        {pendingDeleteId && (
          <ConfirmDialog variant="danger" title="Xóa trường này?"
            body={<>Trường <strong className="text-[#1B365D]">{list.find(s => s.schoolId === pendingDeleteId)?.schoolName}</strong> sẽ bị xóa khỏi danh sách.</>}
            confirmText="Xóa trường" onConfirm={confirmRemoveSchool} onCancel={() => setPendingDeleteId(null)} />
        )}
        {cancelConfirm && (
          <ConfirmDialog variant="warning" title="Hủy thay đổi chưa lưu?"
            body="Bạn có thay đổi chưa được lưu. Nếu thoát, những thay đổi này sẽ bị mất."
            confirmText="Hủy thay đổi" cancelText="Tiếp tục chỉnh sửa"
            onConfirm={doCancel} onCancel={() => setCancelConfirm(false)} />
        )}
      </AnimatePresence>

      {/* Left: school list */}
      <div className="w-[260px] shrink-0 border-r border-slate-100 bg-white flex flex-col overflow-hidden">
        <div className="px-4 py-4 border-b border-slate-100 shrink-0">
          <h3 className="text-sm font-bold text-[#1B365D]">Trường liên kết</h3>
          <p className="text-xs text-slate-400 mt-0.5">{list.length} trường đã cấu hình</p>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          <AnimatePresence>
            {list.map(s => {
              const isSelected = !isAdding && selectedId === s.schoolId;
              return (
                <motion.div key={s.schoolId} variants={slideLeft} initial="hidden" animate="show" exit="exit" layout
                  onClick={() => selectSchool(s)}
                  className={`flex items-center gap-3 px-3 py-3 rounded-xl cursor-pointer transition-colors group ${isSelected ? "bg-[#1B365D]" : "hover:bg-slate-50"}`}>
                  <div className="w-3 h-10 rounded-full shrink-0" style={{ backgroundColor: s.brandColor }} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-[13px] font-semibold truncate ${isSelected ? "text-white" : "text-[#1B365D]"}`}>{s.schoolName}</p>
                    <p className={`text-[10px] font-mono ${isSelected ? "text-white/50" : "text-slate-400"}`}>{s.schoolId} · {fmtMoney(s.baseHourlyRate)}/tiết</p>
                    {s.address && (
                      <p className={`text-[9px] flex items-center gap-0.5 mt-0.5 truncate ${isSelected ? "text-white/35" : "text-slate-400"}`}>
                        <MapPin size={7} className="shrink-0" />{s.address}
                      </p>
                    )}
                  </div>
                  <button onClick={e => { e.stopPropagation(); setPendingDeleteId(s.schoolId); }}
                    className={`p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-all ${isSelected ? "hover:bg-white/10 text-white/50 hover:text-white" : "hover:bg-red-50 text-slate-300 hover:text-red-500"}`}>
                    <Trash2 size={12} />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
        <div className="p-3 border-t border-slate-100 shrink-0">
          <button onClick={startAdd}
            className={`w-full py-2.5 rounded-xl border-2 border-dashed text-xs font-semibold transition-all flex items-center justify-center gap-2 ${isAdding ? "border-[#D4AF37] text-[#D4AF37] bg-amber-50" : "border-slate-200 text-slate-400 hover:border-[#1B365D]/30 hover:text-[#1B365D]"}`}>
            <Plus size={13} /> Thêm trường mới
          </button>
        </div>
      </div>

      {/* Right: form */}
      <div className="flex-1 overflow-y-auto bg-[#F6F8FC]">
        {!selectedId && !isAdding ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-300 italic">Chọn một trường để chỉnh sửa</div>
        ) : (
          <motion.div variants={fadeUp} initial="hidden" animate="show" key={selectedId ?? "new"} className="p-6 max-w-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#1B365D]">{isAdding ? "Thêm trường mới" : "Chỉnh sửa trường"}</h3>
                {!isAdding && <p className="text-xs text-slate-400 mt-0.5">ID: <span className="font-mono">{selectedId}</span></p>}
              </div>
              <AnimatePresence>
                {dirty && (
                  <motion.div variants={scaleIn} initial="hidden" animate="show" exit="exit"
                    className="flex items-center gap-1.5 text-[11px] text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-full border border-amber-200">
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                    Chưa lưu
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 p-5 space-y-4 shadow-sm">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Thông tin cơ bản</p>
              <div className="grid grid-cols-2 gap-4">
                <div><label className={lbl}>Tên trường *</label><input type="text" value={form.schoolName} onChange={e => updateForm({ schoolName: e.target.value })} placeholder="ĐH Công nghệ..." className={inp} /></div>
                <div><label className={lbl}>Mã trường *</label><input type="text" value={form.schoolId} onChange={e => updateForm({ schoolId: e.target.value.toUpperCase() })} placeholder="VD: UEH" disabled={!isAdding} className={`${inp} ${!isAdding ? "opacity-50 cursor-not-allowed" : ""} font-mono uppercase`} /></div>
              </div>
              <div>
                <label className={lbl}>Địa chỉ</label>
                <div className="relative">
                  <MapPin size={13} className="absolute left-3 top-3 text-slate-400 shrink-0" />
                  <input type="text" value={form.address} onChange={e => updateForm({ address: e.target.value })} placeholder="Số nhà, đường, phường, quận, TP..." className={`${inp} pl-8`} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={lbl}>Màu nhận diện</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={form.brandColor} onChange={e => updateForm({ brandColor: e.target.value })} className="w-11 h-10 rounded-xl border border-slate-200 cursor-pointer p-0.5 bg-white" />
                    <input type="text" value={form.brandColor} onChange={e => updateForm({ brandColor: e.target.value })} className={`${inp} font-mono uppercase flex-1`} />
                  </div>
                  <div className="mt-2 h-2 rounded-full transition-colors duration-300" style={{ backgroundColor: form.brandColor }} />
                </div>
                <div>
                  <label className={lbl}>Đơn giá / tiết (đ)</label>
                  <input type="number" value={form.baseHourlyRate} min={0} step={5000} onChange={e => updateForm({ baseHourlyRate: Number(e.target.value) })} className={inp} />
                  <p className="text-[10px] text-slate-400 mt-1">{fmtMoney(form.baseHourlyRate)} mỗi tiết dạy</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Khung giờ chuẩn</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{form.standardShifts.length} ca được cấu hình</p>
                </div>
                <button type="button" onClick={addShift} className="flex items-center gap-1.5 text-xs font-semibold text-[#1B365D] hover:text-[#D4AF37] transition-colors border border-[#1B365D]/20 px-3 py-1.5 rounded-xl hover:border-[#D4AF37]/50">
                  <Plus size={12} /> Thêm ca
                </button>
              </div>
              <div className="space-y-2">
                <AnimatePresence>
                  {form.standardShifts.map((sh, i) => (
                    <motion.div key={i} variants={fadeUp} initial="hidden" animate="show" exit="exit" layout
                      className="flex items-center gap-2 bg-slate-50 rounded-xl p-2.5">
                      <input type="text" value={sh.shiftName} placeholder="Tên ca" onChange={e => updateShift(i, "shiftName", e.target.value)} className="flex-1 min-w-0 text-xs px-2.5 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-[#1B365D]/15 text-[#1B365D] placeholder:text-slate-300" />
                      <input type="time" value={sh.timeStart} onChange={e => updateShift(i, "timeStart", e.target.value)} className="text-xs px-2 py-2 rounded-lg border border-slate-200 bg-white text-[#1B365D] focus:outline-none w-[88px]" />
                      <span className="text-slate-300 text-xs shrink-0">–</span>
                      <input type="time" value={sh.timeEnd} onChange={e => updateShift(i, "timeEnd", e.target.value)} className="text-xs px-2 py-2 rounded-lg border border-slate-200 bg-white text-[#1B365D] focus:outline-none w-[88px]" />
                      <input type="number" value={sh.standardHours} min={0.5} step={0.5} onChange={e => updateShift(i, "standardHours", Number(e.target.value))} className="w-14 text-xs px-2 py-2 rounded-lg border border-slate-200 bg-white text-[#1B365D] focus:outline-none text-center" />
                      <span className="text-[10px] text-slate-400 shrink-0">tiết</span>
                      <button type="button" onClick={() => removeShift(i)} className="p-1.5 text-slate-300 hover:text-red-400 transition-colors shrink-0 hover:bg-red-50 rounded-lg"><X size={12} /></button>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {form.standardShifts.length === 0 && (
                  <div className="text-center py-6 text-sm text-slate-300 italic">Chưa có ca dạy nào — nhấn "Thêm ca"</div>
                )}
              </div>
            </div>

            <div className="flex gap-3">
              <button type="button" onClick={handleCancel} className="flex-1 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 hover:bg-white transition-colors bg-white/50">Hủy thay đổi</button>
              <button type="button" onClick={saveForm} disabled={!form.schoolName.trim() || !form.schoolId.trim()}
                className="flex-2 px-8 py-3 rounded-xl text-sm font-bold text-white hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-40"
                style={{ backgroundColor: "#1B365D" }}>
                {isAdding ? "Tạo trường" : "Lưu thay đổi"}
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   MAIN APP
══════════════════════════════════════════════════════════════ */
export default function App() {
  const [schools, setSchools] = useState<SchoolProfile[]>(() => {
    try { const s = localStorage.getItem("tsm_schools"); return s ? JSON.parse(s) : SEED_SCHOOLS; } catch { return SEED_SCHOOLS; }
  });
  const [schedules, setSchedules] = useState<ScheduleStore>(() => {
    try {
      const s = localStorage.getItem("tsm_schedules");
      if (s) return JSON.parse(s);
      const monday = getMonday(new Date());
      const wid = makeWeekId(monday);
      return { [wid]: { weekIdentifier: wid, dateRange: { startDate: format(monday, "yyyy-MM-dd"), endDate: format(addDays(monday, 6), "yyyy-MM-dd") }, weeklySessions: SEED_SESSIONS } };
    } catch { return {}; }
  });
  const [currentMonday, setCurrentMonday] = useState(() => getMonday(new Date()));
  const [filterSchools, setFilterSchools] = useState<string[]>([]);
  const [filterTA, setFilterTA] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>("schedule");
  const [sessionModal, setSessionModal] = useState<{ open: boolean; mode: "add" | "edit"; session: Partial<Session> }>({ open: false, mode: "add", session: {} });
  const [deleteSessionId, setDeleteSessionId] = useState<string | null>(null);
  const [copyConfirm, setCopyConfirm] = useState(false);

  useEffect(() => { try { localStorage.setItem("tsm_schools", JSON.stringify(schools)); } catch {} }, [schools]);
  useEffect(() => { try { localStorage.setItem("tsm_schedules", JSON.stringify(schedules)); } catch {} }, [schedules]);

  const currentWeekId = makeWeekId(currentMonday);
  const prevMonday = subWeeks(currentMonday, 1);
  const prevWeekId = makeWeekId(prevMonday);
  const allSessions: Session[] = useMemo(() => schedules[currentWeekId]?.weeklySessions ?? [], [schedules, currentWeekId]);
  const prevSessions = schedules[prevWeekId]?.weeklySessions ?? [];

  function upsertSession(session: Session, isNew: boolean) {
    setSchedules(prev => {
      const cur = prev[currentWeekId] ?? { weekIdentifier: currentWeekId, dateRange: { startDate: format(currentMonday, "yyyy-MM-dd"), endDate: format(addDays(currentMonday, 6), "yyyy-MM-dd") }, weeklySessions: [] };
      const exists = cur.weeklySessions.find(s => s.sessionId === session.sessionId);
      return { ...prev, [currentWeekId]: { ...cur, weeklySessions: exists ? cur.weeklySessions.map(s => s.sessionId === session.sessionId ? session : s) : [...cur.weeklySessions, session] } };
    });
    const dayLabel = DAYS.find(d => d.dow === session.dayOfWeek)?.full ?? "";
    toast.success(isNew ? "Đã thêm buổi dạy!" : "Đã lưu thay đổi!", { description: `${session.subjectName} · ${dayLabel}` });
  }
  function confirmDeleteSession() {
    if (!deleteSessionId) return;
    const target = allSessions.find(s => s.sessionId === deleteSessionId);
    setSchedules(prev => { const cur = prev[currentWeekId]; if (!cur) return prev; return { ...prev, [currentWeekId]: { ...cur, weeklySessions: cur.weeklySessions.filter(s => s.sessionId !== deleteSessionId) } }; });
    toast.success("Đã xóa buổi dạy.", { description: target?.subjectName });
    setDeleteSessionId(null);
  }
  function changeStatus(id: string, status: SessionStatus) {
    const target = allSessions.find(s => s.sessionId === id);
    setSchedules(prev => { const cur = prev[currentWeekId]; if (!cur) return prev; return { ...prev, [currentWeekId]: { ...cur, weeklySessions: cur.weeklySessions.map(s => s.sessionId === id ? { ...s, status } : s) } }; });
    toast.success(`Cập nhật: ${STATUS_CFG[status].label}`, { description: target?.subjectName ?? "" });
  }
  function doCopy() {
    const newSessions = prevSessions.map(s => ({ ...s, sessionId: uid(), status: "Chưa dạy" as SessionStatus }));
    setSchedules(prev => ({ ...prev, [currentWeekId]: { weekIdentifier: currentWeekId, dateRange: { startDate: format(currentMonday, "yyyy-MM-dd"), endDate: format(addDays(currentMonday, 6), "yyyy-MM-dd") }, weeklySessions: newSessions } }));
    toast.success(`Đã sao chép ${newSessions.length} buổi từ tuần trước!`, { description: `${prevWeekId} → ${currentWeekId}` });
    setCopyConfirm(false);
  }
  function openAdd(dow?: number) {
    const base: Partial<Session> = { dayOfWeek: dow ?? 2, status: "Chưa dạy" };
    if (filterSchools.length === 1) base.schoolId = filterSchools[0];
    setSessionModal({ open: true, mode: "add", session: base });
  }

  const isCurrentWeek = makeWeekId(getMonday(new Date())) === currentWeekId;
  const weekLabel = `${format(currentMonday, "dd/MM")}–${format(addDays(currentMonday, 6), "dd/MM/yyyy")}`;
  const SECTION_TITLES: Record<SectionId, string> = { schedule: "Lịch Tuần", income: "Báo Cáo Thu Nhập", schools: "Quản Lý Trường" };
  const deleteTarget = allSessions.find(s => s.sessionId === deleteSessionId);

  return (
    <div className="flex h-screen overflow-hidden bg-[#F6F8FC]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      <Toaster position="bottom-right" richColors expand={false}
        toastOptions={{ style: { fontFamily: "'Inter', system-ui, sans-serif", fontSize: 13 }, duration: 3500 }}
      />

      <Sidebar
        open={sidebarOpen} collapsed={sidebarCollapsed}
        activeSection={activeSection} schools={schools}
        onNavigate={s => { setActiveSection(s); setSidebarOpen(false); }}
        onClose={() => setSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed(c => !c)}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-slate-100 shrink-0 flex items-center h-[56px] px-4 lg:px-5 gap-3">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors shrink-0">
            <Menu size={18} />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs text-slate-400 font-medium hidden sm:block">TeachSched</span>
            <span className="text-slate-200 hidden sm:block">/</span>
            <h1 className="text-[15px] font-bold text-[#1B365D] truncate">{SECTION_TITLES[activeSection]}</h1>
          </div>
          {activeSection === "schedule" && (
            <div className="flex items-center gap-1.5 ml-auto">
              <div className="flex items-center gap-0.5 bg-slate-50 rounded-xl border border-slate-100 px-0.5 py-0.5">
                <button onClick={() => setCurrentMonday(d => subWeeks(d, 1))} className="p-2 rounded-lg hover:bg-white hover:shadow-sm transition-all text-slate-500 hover:text-[#1B365D]"><ChevronLeft size={15} /></button>
                <span className="text-xs font-bold text-[#1B365D] px-2 whitespace-nowrap hidden sm:block" style={{ fontFamily: "'JetBrains Mono', monospace" }}>{weekLabel}</span>
                <button onClick={() => setCurrentMonday(d => addWeeks(d, 1))} className="p-2 rounded-lg hover:bg-white hover:shadow-sm transition-all text-slate-500 hover:text-[#1B365D]"><ChevronRight size={15} /></button>
              </div>
              {!isCurrentWeek && (
                <button onClick={() => setCurrentMonday(getMonday(new Date()))} className="px-3 py-2 rounded-xl text-xs font-bold transition-all hover:opacity-90 active:scale-[0.97]" style={{ backgroundColor: "#D4AF37", color: "#1B365D" }}>Hôm nay</button>
              )}
              <button onClick={() => openAdd()} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.97] ml-1" style={{ backgroundColor: "#1B365D" }}>
                <Plus size={13} /><span className="hidden sm:inline">Thêm buổi</span>
              </button>
            </div>
          )}
          {(activeSection === "income" || activeSection === "schools") && <div className="ml-auto" />}
        </header>

        {/* Section content with animated transitions */}
        <div className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              className="absolute inset-0"
              variants={fadeUp}
              initial="hidden"
              animate="show"
              exit="exit"
            >
              {activeSection === "schedule" && (
                <ScheduleSection
                  currentMonday={currentMonday} schools={schools} allSessions={allSessions}
                  filterSchools={filterSchools} filterTA={filterTA}
                  onFilterSchool={id => setFilterSchools(f => f.includes(id) ? f.filter(x => x !== id) : [...f, id])}
                  onFilterTA={() => setFilterTA(f => !f)}
                  onAddSession={openAdd}
                  onEditSession={s => setSessionModal({ open: true, mode: "edit", session: s })}
                  onDeleteSession={id => setDeleteSessionId(id)}
                  onStatusChange={changeStatus}
                  onCopyPrev={() => setCopyConfirm(true)}
                  prevCount={prevSessions.length}
                />
              )}
              {activeSection === "income" && <IncomeSection schedules={schedules} schools={schools} />}
              {activeSection === "schools" && <SchoolsSection schools={schools} onSave={setSchools} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {sessionModal.open && (
          <SessionModal
            mode={sessionModal.mode} initial={sessionModal.session} schools={schools}
            onSave={s => { upsertSession(s, sessionModal.mode === "add"); setSessionModal(m => ({ ...m, open: false })); }}
            onClose={() => setSessionModal(m => ({ ...m, open: false }))}
          />
        )}
        {deleteSessionId && (
          <ConfirmDialog variant="danger" title="Xóa buổi dạy này?"
            body={<span>Buổi dạy <strong className="text-[#1B365D]">{deleteTarget?.subjectName}</strong>{deleteTarget?.className ? ` · ${deleteTarget.className}` : ""} sẽ bị xóa vĩnh viễn.</span>}
            confirmText="Xóa buổi dạy" onConfirm={confirmDeleteSession} onCancel={() => setDeleteSessionId(null)} />
        )}
        {copyConfirm && (
          <ConfirmDialog variant="info" title="Sao chép tuần trước?"
            body={prevSessions.length === 0
              ? <span className="text-amber-600">Tuần trước <strong>chưa có buổi dạy nào</strong> để sao chép.</span>
              : <span>Sao chép <strong className="text-[#1B365D]">{prevSessions.length} buổi</strong> từ tuần trước? Lịch hiện tại sẽ bị <strong className="text-red-500">thay thế</strong>.</span>}
            confirmText={prevSessions.length === 0 ? "Đã hiểu" : "Sao chép"} cancelText="Hủy"
            onConfirm={prevSessions.length === 0 ? () => setCopyConfirm(false) : doCopy}
            onCancel={() => setCopyConfirm(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
