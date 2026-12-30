import { db } from '@/lib/prisma'
import { buildBoard } from '@/lib/wbs/progress'
import { toFa, faDate } from '@/lib/jalali'
import type { Column, Row } from '@/components/ui/data-table'

export type ReportData = { title: string; subtitle: string; columns: Column[]; rows: Row[]; empty: string; scrollX?: number }

const CONTRACT_STATE: Record<string, string> = { DRAFT: 'پیش‌نویس', ACTIVE: 'جاری', CLOSED: 'بسته', TERMINATED: 'فسخ', ENDED: 'خاتمه' }
const PERMIT_STATE: Record<string, string> = { PENDING: 'در انتظار ناظر', SUP_REVIEW: 'بازبینی ناظر', APPROVED: 'تأییدشده', REJECTED: 'ردشده', CLOSED: 'بسته‌شده' }
const STAGE_STATE: Record<string, string> = {
  TECHNICAL: 'دفتر فنی',
  MANAGER: 'مدیر فنی',
  DEPUTY: 'معاون عمرانی',
  FINANCE: 'مالی',
  APPROVED: 'تأییدشده',
  REJECTED: 'عودت',
}

export async function reportProgress(): Promise<ReportData> {
  const board = await buildBoard()
  const rows: Row[] = board.blocks.map((b) => ({
    id: b.code,
    cells: {
      code: b.code,
      share: `${toFa(b.share.toFixed(2))}٪`,
      sk: `${toFa(b.skeletonPct.toFixed(0))}٪`,
      wbs: `${toFa((b.total - 30 * (b.skeletonPct / 100)).toFixed(2))}٪`,
      pct: { text: `${toFa(b.total.toFixed(2))}٪`, tone: b.total >= 99.5 ? 'green' : b.total > 0 ? 'blue' : 'default' },
      effect: toFa(((b.share * b.total) / 100).toFixed(3)),
      src: (() => {
        const live = b.phases.filter((p) => p.pct > 0)
        const marks = [
          live.some((p) => p.from === 'daily') ? 'گزارش روزانه' : '',
          live.some((p) => p.from === 'manual') || b.skeletonFrom === 'manual' ? 'اصلاحِ دستی' : '',
          b.skeletonPct > 0 ? 'اسکلت' : '',
        ].filter(Boolean)
        return marks.length ? `${marks.join(' + ')} (${toFa(live.length)} فاز)` : '—'
      })(),
    },
  }))
  return {
    title: 'گزارش پیشرفت',
    subtitle:
      board.daily.activityCards === 0
        ? `${toFa(board.blocks.length)} بلوک وزن‌دار آماده است — هنوز کارتِ فعالیتی در گزارش‌های روزانه نیست`
        : `پیشرفت از ${toFa(board.daily.reports)} گزارش روزانه (${toFa(board.daily.mappedCards)} کارتِ فعالیت) محاسبه شده — پیشرفت کل پروژه ${toFa(board.project.toFixed(2))}٪`,
    empty: 'بلوکی برای سنجش پیشرفت نیست',
    scrollX: 1150,
    columns: [
      { title: 'بلوک', key: 'code', width: 110, mono: true },
      { title: 'سهم از پروژه', key: 'share', width: 130, align: 'center' },
      { title: 'اسکلت (وزن ۳۰)', key: 'sk', width: 130, align: 'center' },
      { title: 'فازها (وزن ۷۰)', key: 'wbs', width: 140, align: 'center' },
      { title: 'پیشرفت بلوک', key: 'pct', width: 140, align: 'center' },
      { title: 'اثر در پروژه (٪)', key: 'effect', width: 150, align: 'center', mono: true },
      { title: 'منبعِ عدد', key: 'src', width: 210 },
    ],
    rows,
  }
}

export async function reportFinancial(): Promise<ReportData> {
  const [contracts, payments, statements] = await Promise.all([
    db.contracts.findMany({ include: { contractors: { select: { companyName: true, firstName: true, lastName: true } } } }),
    db.contract_payments.findMany({ orderBy: { date: 'desc' } }),
    db.statement_requests.count(),
  ])
  return {
    title: 'گزارش مالی',
    subtitle: `${toFa(contracts.length)} عقد و ${toFa(payments.length)} پرداخت ثبت‌شده — ${toFa(statements)} صورت‌وضعیت`,
    empty: 'هنوز عقدی تعریف نشده است',
    scrollX: 1050,
    columns: [
      { title: 'شماره عقد', key: 'no', width: 140, mono: true },
      { title: 'موضوع', key: 'subject' },
      { title: 'پیمانکار', key: 'contractor', width: 190 },
      { title: 'مبلغ اولیه (ریال)', key: 'initial', width: 170, align: 'center', mono: true },
      { title: 'مبلغ فعلی (ریال)', key: 'current', width: 170, align: 'center', mono: true },
      { title: 'ضریب افزایش', key: 'inc', width: 120, align: 'center' },
      { title: 'وضعیت', key: 'status', width: 120 },
    ],
    rows: contracts.map((c) => ({
      id: c.id,
      cells: {
        no: c.contractNo,
        subject: c.subject ?? '',
        contractor:
          c.contractors?.companyName ||
          [c.contractors?.firstName, c.contractors?.lastName].filter(Boolean).join(' ') ||
          '',
        initial: toFa(Number(c.initialAmount)),
        current: toFa(Number(c.currentAmount)),
        inc: `%${toFa(Number(c.increasePct))}`,
        status: CONTRACT_STATE[c.status] ?? c.status,
      },
    })),
  }
}

export async function reportDaily(): Promise<ReportData> {
  const reports = await db.daily_reports.findMany({ orderBy: { date: 'desc' }, take: 200 })
  return {
    title: 'گزارش روزانه',
    subtitle: `${toFa(reports.length)} گزارش روزانه ثبت شده است`,
    empty: 'هنوز گزارش روزانه‌ای ثبت نشده است',
    scrollX: 950,
    columns: [
      { title: 'تاریخ', key: 'date', width: 130, mono: true },
      { title: 'زون', key: 'zone', width: 130 },
      { title: 'آب‌وهوا', key: 'weather', width: 150 },
      { title: 'دما (°C)', key: 'temp', width: 110, align: 'center' },
      { title: 'نیروی انسانی', key: 'personnel', width: 150, align: 'center' },
      { title: 'سرپرست', key: 'supervisor' },
    ],
    rows: reports.map((r) => ({
      id: r.id,
      cells: {
        date: toFa(r.date),
        zone: r.zoneLabel,
        weather: r.weather,
        temp: toFa(r.temperature),
        personnel: toFa(Array.isArray(r.personnel) ? r.personnel.length : Object.keys(r.personnel as object).length),
        supervisor: r.supervisorName,
      },
    })),
  }
}

export async function reportPermits(): Promise<ReportData> {
  const rows = await db.permit_requests.findMany({ orderBy: { submittedAt: 'desc' }, take: 300 })
  const byState: Record<string, number> = {}
  for (const r of rows) byState[r.status] = (byState[r.status] ?? 0) + 1
  return {
    title: 'گزارش پرمیت‌ها',
    subtitle:
      rows.length === 0
        ? 'هیچ پرمیتی ثبت نشده است'
        : Object.entries(byState)
            .map(([k, v]) => `${toFa(v)} ${PERMIT_STATE[k] ?? k}`)
            .join(' · '),
    empty: 'موردی برای نمایش نیست',
    scrollX: 1150,
    columns: [
      { title: 'کد', key: 'code', width: 130, mono: true },
      { title: 'نوع پرمیت', key: 'permitName', width: 170 },
      { title: 'بلوک / طبقه', key: 'place', width: 140, mono: true },
      { title: 'پیمانکار', key: 'contractor', width: 160 },
      { title: 'وضعیت', key: 'status', width: 140 },
      { title: 'ثبت', key: 'submitted', width: 130, mono: true },
      { title: 'بازبینی ناظر', key: 'reviewed', width: 150, mono: true },
    ],
    rows: rows.map((r) => ({
      id: r.id,
      cells: {
        code: r.code,
        permitName: r.permitName,
        place: [r.blockCode, r.floorCode].filter(Boolean).join(' / '),
        contractor: r.contractor,
        status: PERMIT_STATE[r.status] ?? r.status,
        submitted: faDate(r.submittedAt),
        reviewed: r.reviewedAt ? faDate(r.reviewedAt) : '',
      },
    })),
  }
}

export async function reportContractors(): Promise<ReportData> {
  const list = await db.contractors.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { contracts: true } } },
  })
  return {
    title: 'گزارش پیمانکاران',
    subtitle: `${toFa(list.length)} پیمانکار در فهرست سامانه`,
    empty: 'پیمانکاری ثبت نشده است',
    scrollX: 1000,
    columns: [
      { title: 'نام / شرکت', key: 'name', width: 240 },
      { title: 'نوع', key: 'type', width: 110 },
      { title: 'کد ملی / شناسه', key: 'nid', width: 150, mono: true },
      { title: 'تلفن', key: 'phone', width: 130, mono: true },
      { title: 'عقود', key: 'contracts', width: 90, align: 'center' },
      { title: 'وضعیت', key: 'active', width: 110 },
    ],
    rows: list.map((c) => ({
      id: c.id,
      cells: {
        name: c.companyName || [c.firstName, c.lastName].filter(Boolean).join(' '),
        type: c.type === 'LEGAL' ? 'حقوقی' : 'حقیقی',
        nid: c.nationalId ?? c.registrationNo ?? '',
        phone: c.phone ?? '',
        contracts: toFa(c._count.contracts),
        active: c.active ? 'فعال' : 'غیرفعال',
      },
    })),
  }
}

export async function reportWarehouse(): Promise<ReportData> {
  const [stock, receipts, exits, settings] = await Promise.all([
    db.warehouse_stock.findMany({ include: { materials: { include: { units: true } } } }),
    db.warehouse_receipts.count(),
    db.warehouse_exits.count(),
    db.warehouse_settings.findFirst(),
  ])
  return {
    title: 'گزارش انبار',
    subtitle: `${toFa(receipts)} رسید و ${toFa(exits)} حواله — ${toFa(stock.length)} قلم موجودی`,
    empty: 'موجودی انبار خالی است',
    scrollX: 900,
    columns: [
      { title: 'کالا', key: 'title', width: 260 },
      { title: 'واحد', key: 'unit', width: 140 },
      { title: 'موجودی', key: 'qty', width: 140, align: 'center', mono: true },
      { title: 'کنترل موجودی', key: 'ctl', width: 150 },
    ],
    rows: stock.map((s) => ({
      id: s.id,
      cells: {
        title: s.materials.title,
        unit: s.materials.units.name,
        qty: s.unlimited ? 'نامحدود' : toFa(Number(s.quantity)),
        ctl: settings?.stockControl ? 'فعال' : 'غیرفعال',
      },
    })),
  }
}

export async function reportBottleneck(): Promise<ReportData> {
  const [dates, orders, defects] = await Promise.all([
    db.wbs_task_dates.findMany({ orderBy: { endDate: 'asc' }, take: 100 }),
    db.work_orders.count(),
    db.permit_requests.count({ where: { status: { in: ['PENDING', 'SUP_REVIEW'] } } }),
  ])
  return {
    title: 'گلوگاه‌های اجرا',
    subtitle: `${toFa(defects)} پرمیت در انتظار و ${toFa(orders)} دستور کار باز`,
    empty: 'کار بی‌تکلیفی روی مسیر نیست',
    scrollX: 950,
    columns: [
      { title: 'کد برگ', key: 'leaf', width: 150, mono: true },
      { title: 'محل', key: 'place', width: 140, mono: true },
      { title: 'آغاز', key: 'start', width: 130, mono: true },
      { title: 'پایان', key: 'end', width: 130, mono: true },
      { title: 'مدت (روز)', key: 'dur', width: 120, align: 'center' },
      { title: 'منبع', key: 'source', width: 120 },
    ],
    rows: dates.map((d) => ({
      id: d.id,
      cells: {
        leaf: d.leafCode,
        place: [d.blockCode, d.floorCode].filter(Boolean).join(' / '),
        start: toFa(d.startDate),
        end: toFa(d.endDate),
        dur: toFa(d.durationDays),
        source: d.source === 'msp' ? 'msp' : 'دستی',
      },
    })),
  }
}

export async function reportProfitability(): Promise<ReportData> {
  const [contracts, statements] = await Promise.all([
    db.contracts.findMany({ orderBy: { contractNo: 'asc' } }),
    db.statement_requests.findMany({ select: { contractNo: true } }),
  ])
  const perContract: Record<string, number> = {}
  for (const s of statements) perContract[s.contractNo] = (perContract[s.contractNo] ?? 0) + 1
  return {
    title: 'سودآوری عقود',
    subtitle: 'مقایسهٔ مبلغ اولیه با مبلغ فعلی هر عقد و تعداد صورت‌وضعیت‌های آن',
    empty: 'عقدی برای محاسبه نیست',
    scrollX: 950,
    columns: [
      { title: 'شماره عقد', key: 'no', width: 150, mono: true },
      { title: 'مبلغ اولیه (ریال)', key: 'initial', width: 180, align: 'center', mono: true },
      { title: 'مبلغ فعلی (ریال)', key: 'current', width: 180, align: 'center', mono: true },
      { title: 'تغییر', key: 'delta', width: 140, align: 'center', mono: true },
      { title: 'صورت‌وضعیت‌ها', key: 'st', width: 140, align: 'center' },
    ],
    rows: contracts.map((c) => {
      const delta = Number(c.currentAmount) - Number(c.initialAmount)
      return {
        id: c.id,
        cells: {
          no: c.contractNo,
          initial: toFa(Number(c.initialAmount)),
          current: toFa(Number(c.currentAmount)),
          delta: delta ? (delta > 0 ? '+' : '−') + toFa(Math.abs(delta)) : '۰',
          st: toFa(perContract[c.contractNo] ?? 0),
        },
      }
    }),
  }
}

export async function reportForecast(): Promise<ReportData> {
  const contracts = await db.contracts.findMany({ orderBy: { contractNo: 'asc' } })
  return {
    title: 'پیش‌بینی پایان کار',
    subtitle: 'تاریخ قراردادی پایان در برابر بازه‌های زمانی ثبت‌شده در گانت',
    empty: 'عقدی برای پیش‌بینی نیست',
    scrollX: 900,
    columns: [
      { title: 'شماره عقد', key: 'no', width: 150, mono: true },
      { title: 'تاریخ ابلاغ', key: 'notice', width: 140, mono: true },
      { title: 'تحویل زمین', key: 'land', width: 140, mono: true },
      { title: 'پایان قراردادی', key: 'end', width: 150, mono: true },
      { title: 'وضعیت', key: 'status', width: 120 },
    ],
    rows: contracts.map((c) => ({
      id: c.id,
      cells: {
        no: c.contractNo,
        notice: c.noticeDate ? faDate(c.noticeDate) : '',
        land: c.landDate ? faDate(c.landDate) : '',
        end: c.endDate ? faDate(c.endDate) : '',
        status: CONTRACT_STATE[c.status] ?? c.status,
      },
    })),
  }
}

export async function reportUsers(): Promise<ReportData> {
  const users = await db.users.findMany({ orderBy: { lastName: 'asc' }, include: { roles: { select: { nameFa: true } } } })
  return {
    title: 'گزارش کاربران',
    subtitle: `${toFa(users.length)} کاربر — ${toFa(users.filter((u) => u.isActive).length)} نفر فعال`,
    empty: 'کاربری ثبت نشده است',
    scrollX: 1000,
    columns: [
      { title: 'نام و نام خانوادگی', key: 'name', width: 220 },
      { title: 'نام کاربری', key: 'username', width: 150, mono: true },
      { title: 'نقش', key: 'role', width: 180 },
      { title: 'وضعیت', key: 'active', width: 110 },
      { title: 'آخرین ورود', key: 'last', width: 180, mono: true },
    ],
    rows: users.map((u) => ({
      id: u.id,
      cells: {
        name: `${u.firstName} ${u.lastName}`.trim(),
        username: u.username,
        role: u.roles.nameFa,
        active: u.isActive ? 'فعال' : 'غیرفعال',
        last: u.lastLoginAt ? faDate(u.lastLoginAt) : 'هرگز',
      },
    })),
  }
}

export async function reportStatementStage(): Promise<ReportData> {
  const rows = await db.statement_requests.findMany({ orderBy: { createdAt: 'desc' }, take: 200 })
  return {
    title: 'صورت‌وضعیت‌ها',
    subtitle: `${toFa(rows.length)} صورت‌وضعیت ثبت شده است`,
    empty: 'صورت‌وضعیتی ثبت نشده است',
    scrollX: 1050,
    columns: [
      { title: 'کد', key: 'code', width: 140, mono: true },
      { title: 'شماره', key: 'no', width: 90, align: 'center' },
      { title: 'عقد', key: 'contract', width: 150, mono: true },
      { title: 'پیمانکار', key: 'contractor', width: 180 },
      { title: 'مبلغ اولیه (ریال)', key: 'amount', width: 180, align: 'center', mono: true },
      { title: 'مرحله', key: 'stage', width: 140 },
    ],
    rows: rows.map((s) => ({
      id: s.id,
      cells: {
        code: s.code,
        no: toFa(s.no),
        contract: s.contractNo,
        contractor: s.contractor,
        amount: toFa(Number(s.initialAmount)),
        stage: STAGE_STATE[s.stage] ?? s.stage,
      },
    })),
  }
}
