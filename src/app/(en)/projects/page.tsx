import type { Metadata } from 'next'
import { ProjectsHome } from '@/components/projects/ProjectsHome'

export const metadata: Metadata = {
  title: 'Your projects',
  alternates: { canonical: '/projects' },
  robots: { index: false, follow: false },
}

export default function ProjectsPage() {
  return <ProjectsHome />
}
