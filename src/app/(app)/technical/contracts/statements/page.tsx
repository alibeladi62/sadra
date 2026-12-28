import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ReportView } from '@/components/ui/report-view'
import { reportStatementStage } from '@/lib/reports-data'

export const dynamic = 'force-dynamic'

export default async function StatementsPage() {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P14', 'P2', 'P13')) redirect('/taskbox')
  const d = await reportStatementStage()
  return <ReportView {...d} />
}
