import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { Shell } from '@/components/shell/shell'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  const user = session?.user
  if (!user?.id) redirect('/login')

  return (
    <Shell
      user={{
        firstName: user.firstName,
        lastName: user.lastName,
        roleNameFa: user.roleNameFa,
        permissions: user.permissions,
        contractorId: user.contractorId,
      }}
    >
      {children}
    </Shell>
  )
}
