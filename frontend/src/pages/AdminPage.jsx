import { Navbar } from '../components/Navbar'

export function AdminPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold text-slate-900">Admin Console</h1>
      </main>
    </div>
  )
}
