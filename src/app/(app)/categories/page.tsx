import type { Metadata } from 'next'
import { CategoriesClient } from '@/components/finance/categories-client'
import { financeService } from '@/modules/finance/finance-service'

export const metadata: Metadata = {
  title: 'Categories',
  description: 'Organize and customize your income and expense categories.',
}

export default async function CategoriesPage() {
  const categories = await financeService.listCategories()
  return <CategoriesClient categories={categories} />
}
