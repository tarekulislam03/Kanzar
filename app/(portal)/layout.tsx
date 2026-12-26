import React from 'react'
import Link from 'next/link'

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#111111] flex flex-col font-sans">
      <header className="border-b border-[#CCCCCC] bg-white">
        <div className="max-w-6xl mx-auto px-4 h-12 flex items-center justify-between">
          <Link
            href="/"
            className="text-sm font-bold tracking-wider text-[#111111] uppercase"
          >
            Kanzar Admin
          </Link>
          <div className="flex items-center gap-4 text-xs">
            <Link href="/" className="text-[#111111] hover:underline">
              Storefront
            </Link>
            <Link href="/admin/offers" className="text-[#111111] hover:underline">
              Admin
            </Link>
            <Link href="/staff/redeem" className="text-[#111111] hover:underline">
              Staff
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  )
}
