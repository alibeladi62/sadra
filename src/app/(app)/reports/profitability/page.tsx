import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ReportView } from '@/components/ui/report-view'
import { reportProfitability } from '@/lib/reports-data'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P5', 'P39', 'P40')) redirect('/taskbox')
  const d = await reportProfitability()
  return <ReportView {...d} />
}
