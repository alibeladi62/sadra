import { auth, can } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ReportView } from '@/components/ui/report-view'
import { reportContractors } from '@/lib/reports-data'

export const dynamic = 'force-dynamic'

export default async function ContractorsPage() {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')
  if (!can(user, 'P1', 'P13', 'P3')) redirect('/taskbox')
  const d = await reportContractors()
  return <ReportView {...d} />
}
