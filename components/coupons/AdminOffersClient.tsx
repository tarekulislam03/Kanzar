'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import SignOutButton from './SignOutButton'

export interface AdminOfferRow {
  id: string
  title: string
  description: string | null
  discount_type: 'percentage' | 'fixed'
  discount_value: number
  valid_from: string
  valid_until: string
  is_active: boolean
  claimed_count?: number
  redeemed_count?: number
}

export interface AdminLeadRow {
  id: string
  full_name: string
  whatsapp_no: string
  date_of_birth: string | null
  anniversary_date: string | null
  address: string | null
  consent_offers: boolean
  consent_privacy: boolean
  created_at: string
  coupons_claimed: number
  coupons_used: number
}

export interface AdminCatalogRow {
  id: string
  name: string
  category: 'necklace' | 'bangles' | 'earrings' | 'rings' | 'bridal sets'
  material: string
  images: string[]
  short_description: string
  price_display: string | null
  karat: string | null
  is_active: boolean
}

const CATEGORIES: AdminCatalogRow['category'][] = [
  'necklace',
  'bangles',
  'earrings',
  'rings',
  'bridal sets',
]

function toLocalDateTimeInput(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`
}

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read image file.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file.'))
      img.onload = () => {
        const maxDim = 1200
        let { width, height } = img
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width)
            width = maxDim
          } else {
            width = Math.round((width * maxDim) / height)
            height = maxDim
          }
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(reader.result as string)
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

export default function AdminOffersClient({
  adminEmail,
  initialOffers,
  initialLeads = [],
  initialCatalogItems = [],
}: {
  adminEmail: string
  initialOffers: AdminOfferRow[]
  initialLeads?: AdminLeadRow[]
  initialCatalogItems?: AdminCatalogRow[]
}) {
  const [activeTab, setActiveTab] = useState<'offers' | 'catalog' | 'leads'>('offers')
  const [error, setError] = useState<string | null>(null)

  // --- Offers State ---
  const [offers, setOffers] = useState<AdminOfferRow[]>(initialOffers)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage')
  const [discountValue, setDiscountValue] = useState('10')
  const [validFrom, setValidFrom] = useState(() => toLocalDateTimeInput(new Date().toISOString()))
  const [validUntil, setValidUntil] = useState(() => {
    const nextMonth = new Date()
    nextMonth.setDate(nextMonth.getDate() + 30)
    return toLocalDateTimeInput(nextMonth.toISOString())
  })
  const [isActive, setIsActive] = useState(true)
  const [creatingOffer, setCreatingOffer] = useState(false)
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null)
  const [editOfferForm, setEditOfferForm] = useState<{
    title: string
    discountType: 'percentage' | 'fixed'
    discountValue: string
    validUntil: string
    isActive: boolean
  } | null>(null)
  const [savingOfferId, setSavingOfferId] = useState<string | null>(null)

  // --- Catalog State ---
  const [catalogItems, setCatalogItems] = useState<AdminCatalogRow[]>(initialCatalogItems)
  const [catName, setCatName] = useState('')
  const [catCategory, setCatCategory] = useState<AdminCatalogRow['category']>('necklace')
  const [catMaterial, setCatMaterial] = useState('')
  const [catKarat, setCatKarat] = useState('22K Pure Gold')
  const [catPrice, setCatPrice] = useState('Price On Request')
  const [catImage, setCatImage] = useState('')
  const [catDesc, setCatDesc] = useState('')
  const [catActive, setCatActive] = useState(true)
  const [creatingCatalog, setCreatingCatalog] = useState(false)
  const [editingCatalogId, setEditingCatalogId] = useState<string | null>(null)
  const [editCatalogForm, setEditCatalogForm] = useState<{
    name: string
    category: AdminCatalogRow['category']
    material: string
    karat: string
    priceDisplay: string
    image: string
    shortDescription: string
    isActive: boolean
  } | null>(null)
  const [savingCatalogId, setSavingCatalogId] = useState<string | null>(null)
  const [confirmDeleteCatalogItem, setConfirmDeleteCatalogItem] = useState<AdminCatalogRow | null>(
    null
  )

  // --- Offer Handlers ---
  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setCreatingOffer(true)

    try {
      const res = await fetch('/api/admin/offers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          discountType,
          discountValue: Number(discountValue),
          validFrom,
          validUntil,
          isActive,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to create offer.')
        return
      }
      setOffers((prev) => [{ ...data.offer, claimed_count: 0, redeemed_count: 0 }, ...prev])
      setTitle('')
      setDescription('')
    } catch {
      setError('Network error while creating offer.')
    } finally {
      setCreatingOffer(false)
    }
  }

  const startEditOffer = (offer: AdminOfferRow) => {
    setEditingOfferId(offer.id)
    setEditOfferForm({
      title: offer.title,
      discountType: offer.discount_type,
      discountValue: String(offer.discount_value),
      validUntil: toLocalDateTimeInput(offer.valid_until),
      isActive: offer.is_active,
    })
  }

  const saveEditOffer = async (id: string) => {
    if (!editOfferForm) return
    setSavingOfferId(id)
    setError(null)

    try {
      const res = await fetch('/api/admin/offers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          title: editOfferForm.title,
          discountType: editOfferForm.discountType,
          discountValue: Number(editOfferForm.discountValue),
          validUntil: editOfferForm.validUntil,
          isActive: editOfferForm.isActive,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to update offer.')
        return
      }
      setOffers((prev) =>
        prev.map((o) =>
          o.id === id
            ? {
                ...data.offer,
                claimed_count: o.claimed_count,
                redeemed_count: o.redeemed_count,
              }
            : o
        )
      )
      setEditingOfferId(null)
      setEditOfferForm(null)
    } catch {
      setError('Network error while updating offer.')
    } finally {
      setSavingOfferId(null)
    }
  }

  const toggleOfferActive = async (offer: AdminOfferRow) => {
    setSavingOfferId(offer.id)
    try {
      const res = await fetch('/api/admin/offers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: offer.id, isActive: !offer.is_active }),
      })
      const data = await res.json()
      if (res.ok && data.offer) {
        setOffers((prev) =>
          prev.map((o) =>
            o.id === offer.id
              ? { ...data.offer, claimed_count: o.claimed_count, redeemed_count: o.redeemed_count }
              : o
          )
        )
      }
    } finally {
      setSavingOfferId(null)
    }
  }

  const deleteOffer = async (id: string) => {
    setSavingOfferId(id)
    setError(null)
    try {
      const res = await fetch(`/api/admin/offers?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to delete offer.')
        return
      }
      setOffers((prev) => prev.filter((o) => o.id !== id))
    } finally {
      setSavingOfferId(null)
    }
  }

  // --- Catalog Handlers ---
  const handlePickNewImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    try {
      const dataUrl = await readImageAsDataUrl(file)
      setCatImage(dataUrl)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load image.')
    }
  }

  const handlePickEditImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !editCatalogForm) return
    setError(null)
    try {
      const dataUrl = await readImageAsDataUrl(file)
      setEditCatalogForm({ ...editCatalogForm, image: dataUrl })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load image.')
    }
  }

  const handleCreateCatalog = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!catImage) {
      setError('Please select an image from your device.')
      return
    }
    setError(null)
    setCreatingCatalog(true)

    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: catName,
          category: catCategory,
          material: catMaterial,
          karat: catKarat,
          priceDisplay: catPrice,
          images: [catImage],
          shortDescription: catDesc,
          isActive: catActive,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to add catalog item.')
        return
      }
      setCatalogItems((prev) => [data.item, ...prev])
      setCatName('')
      setCatMaterial('')
      setCatDesc('')
      setCatImage('')
    } catch {
      setError('Network error while adding catalog item.')
    } finally {
      setCreatingCatalog(false)
    }
  }

  const startEditCatalog = (item: AdminCatalogRow) => {
    setEditingCatalogId(item.id)
    setEditCatalogForm({
      name: item.name,
      category: item.category,
      material: item.material,
      karat: item.karat || '22K Gold',
      priceDisplay: item.price_display || 'Price On Request',
      image: item.images?.[0] || '/images/catalog-1.png',
      shortDescription: item.short_description,
      isActive: item.is_active,
    })
  }

  const saveEditCatalog = async (id: string) => {
    if (!editCatalogForm) return
    setSavingCatalogId(id)
    setError(null)

    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          name: editCatalogForm.name,
          category: editCatalogForm.category,
          material: editCatalogForm.material,
          karat: editCatalogForm.karat,
          priceDisplay: editCatalogForm.priceDisplay,
          images: [editCatalogForm.image],
          shortDescription: editCatalogForm.shortDescription,
          isActive: editCatalogForm.isActive,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to update catalog item.')
        return
      }
      setCatalogItems((prev) => prev.map((c) => (c.id === id ? data.item : c)))
      setEditingCatalogId(null)
      setEditCatalogForm(null)
    } catch {
      setError('Network error while updating catalog item.')
    } finally {
      setSavingCatalogId(null)
    }
  }

  const deleteCatalog = async (id: string) => {
    setSavingCatalogId(id)
    setError(null)
    try {
      const res = await fetch(`/api/admin/catalog?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to delete catalog item.')
        return
      }
      setCatalogItems((prev) => prev.filter((c) => c.id !== id))
      setConfirmDeleteCatalogItem(null)
    } catch {
      setError('Network error while deleting catalog item.')
    } finally {
      setSavingCatalogId(null)
    }
  }

  const inputCls =
    'w-full bg-white border border-[#999999] px-2.5 py-1.5 text-sm text-[#111111] focus:outline-none focus:border-[#111111]'
  const labelCls = 'block text-xs font-semibold text-[#111111] mb-1'

  return (
    <div className="max-w-6xl mx-auto px-4 py-5">
      {/* Simple Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#CCCCCC] pb-3 mb-4">
        <div>
          <h1 className="text-lg font-bold text-[#111111]">Kanzar Admin</h1>
          <p className="text-xs text-[#555555]">Logged in as {adminEmail}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Link href="/" className="underline text-[#111111]">
            View Storefront
          </Link>
          <Link href="/staff/redeem" className="underline text-[#111111]">
            Staff Redeem
          </Link>
          <SignOutButton />
        </div>
      </div>

      {/* Classic Folder Tabs */}
      <div className="flex flex-wrap border-b border-[#999999] mb-5 gap-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab('offers')
            setError(null)
          }}
          className={`px-4 py-1.5 text-xs border border-b-0 ${
            activeTab === 'offers'
              ? 'bg-white border-[#999999] font-bold text-[#111111] -mb-px pb-2'
              : 'bg-[#EAEAEA] border-[#CCCCCC] text-[#444444] hover:text-[#111111]'
          }`}
        >
          Offers ({offers.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('catalog')
            setError(null)
          }}
          className={`px-4 py-1.5 text-xs border border-b-0 ${
            activeTab === 'catalog'
              ? 'bg-white border-[#999999] font-bold text-[#111111] -mb-px pb-2'
              : 'bg-[#EAEAEA] border-[#CCCCCC] text-[#444444] hover:text-[#111111]'
          }`}
        >
          Catalog ({catalogItems.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('leads')
            setError(null)
          }}
          className={`px-4 py-1.5 text-xs border border-b-0 ${
            activeTab === 'leads'
              ? 'bg-white border-[#999999] font-bold text-[#111111] -mb-px pb-2'
              : 'bg-[#EAEAEA] border-[#CCCCCC] text-[#444444] hover:text-[#111111]'
          }`}
        >
          Customer Submissions ({initialLeads.length})
        </button>
      </div>

      {error && (
        <div className="mb-4 border border-[#991B1B] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {/* TAB 1: OFFERS */}
      {activeTab === 'offers' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#999999] p-4">
            <h2 className="text-sm font-bold text-[#111111] mb-3 border-b border-[#CCCCCC] pb-2">
              New Offer
            </h2>
            <form onSubmit={handleCreateOffer} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className={labelCls}>Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Festive Bridal Privilege"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Discount Type *</label>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
                  className={inputCls}
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (₹)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Discount Value *</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={discountType === 'percentage' ? '100' : undefined}
                  step="any"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Valid From *</label>
                <input
                  type="datetime-local"
                  required
                  value={validFrom}
                  onChange={(e) => setValidFrom(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Valid Until *</label>
                <input
                  type="datetime-local"
                  required
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-3">
                <label className={labelCls}>Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional details"
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-3 flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span>Active immediately</span>
                </label>
                <button
                  type="submit"
                  disabled={creatingOffer}
                  className="px-4 py-1.5 bg-[#111111] text-white text-xs font-medium hover:bg-[#333333] disabled:opacity-50"
                >
                  {creatingOffer ? 'Saving...' : '+ Add Offer'}
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-[#CCCCCC] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F5F5F5] border-b border-[#CCCCCC] text-[#111111]">
                  <th className="py-2.5 px-3 font-semibold">Offer</th>
                  <th className="py-2.5 px-3 font-semibold">Discount</th>
                  <th className="py-2.5 px-3 font-semibold">Valid Until</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold">Usage</th>
                  <th className="py-2.5 px-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DCDA]">
                {offers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 px-3 text-[#666666]">
                      No offers found.
                    </td>
                  </tr>
                ) : (
                  offers.map((offer) => {
                    const isEditing = editingOfferId === offer.id && editOfferForm !== null
                    if (isEditing && editOfferForm) {
                      return (
                        <tr key={offer.id} className="bg-[#F5F5F5]">
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={editOfferForm.title}
                              onChange={(e) =>
                                setEditOfferForm({ ...editOfferForm, title: e.target.value })
                              }
                              className={inputCls}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex gap-1">
                              <select
                                value={editOfferForm.discountType}
                                onChange={(e) =>
                                  setEditOfferForm({
                                    ...editOfferForm,
                                    discountType: e.target.value as 'percentage' | 'fixed',
                                  })
                                }
                                className="border border-[#999999] bg-white px-1.5 py-1 text-xs"
                              >
                                <option value="percentage">%</option>
                                <option value="fixed">₹</option>
                              </select>
                              <input
                                type="number"
                                value={editOfferForm.discountValue}
                                onChange={(e) =>
                                  setEditOfferForm({
                                    ...editOfferForm,
                                    discountValue: e.target.value,
                                  })
                                }
                                className="w-20 border border-[#999999] bg-white px-2 py-1 text-xs"
                              />
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="datetime-local"
                              value={editOfferForm.validUntil}
                              onChange={(e) =>
                                setEditOfferForm({ ...editOfferForm, validUntil: e.target.value })
                              }
                              className={inputCls}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <label className="inline-flex items-center gap-1">
                              <input
                                type="checkbox"
                                checked={editOfferForm.isActive}
                                onChange={(e) =>
                                  setEditOfferForm({ ...editOfferForm, isActive: e.target.checked })
                                }
                              />
                              Active
                            </label>
                          </td>
                          <td className="py-2 px-3">—</td>
                          <td className="py-2 px-3 whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => saveEditOffer(offer.id)}
                              disabled={savingOfferId === offer.id}
                              className="px-2 py-1 bg-[#111111] text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingOfferId(null)
                                setEditOfferForm(null)
                              }}
                              className="px-2 py-1 border border-[#CCCCCC]"
                            >
                              Cancel
                            </button>
                          </td>
                        </tr>
                      )
                    }

                    return (
                      <tr key={offer.id}>
                        <td className="py-2.5 px-3 font-medium text-[#111111]">{offer.title}</td>
                        <td className="py-2.5 px-3 text-[#111111] font-semibold">
                          {offer.discount_type === 'percentage'
                            ? `${Number(offer.discount_value)}%`
                            : `₹${Number(offer.discount_value).toLocaleString('en-IN')}`}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {new Date(offer.valid_until).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3">
                          {offer.is_active ? 'Active' : 'Paused'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {offer.claimed_count ?? 0} / {offer.redeemed_count ?? 0} used
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => startEditOffer(offer)}
                            className="underline text-[#111111] hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleOfferActive(offer)}
                            disabled={savingOfferId === offer.id}
                            className="underline text-[#111111] hover:text-[#111111]"
                          >
                            {offer.is_active ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteOffer(offer.id)}
                            disabled={savingOfferId === offer.id}
                            className="underline text-[#991B1B] hover:text-[#111111]"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: CATALOG */}
      {activeTab === 'catalog' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#999999] p-4">
            <h2 className="text-sm font-bold text-[#111111] mb-3 border-b border-[#CCCCCC] pb-2">
              Add Catalog Item
            </h2>
            <form onSubmit={handleCreateCatalog} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Name *</label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Royal Kundan Choker"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Category *</label>
                <select
                  value={catCategory}
                  onChange={(e) => setCatCategory(e.target.value as AdminCatalogRow['category'])}
                  className={`${inputCls} capitalize`}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Material *</label>
                <input
                  type="text"
                  required
                  value={catMaterial}
                  onChange={(e) => setCatMaterial(e.target.value)}
                  placeholder="22K Yellow Gold"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Karat</label>
                <input
                  type="text"
                  value={catKarat}
                  onChange={(e) => setCatKarat(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Price Display</label>
                <input
                  type="text"
                  value={catPrice}
                  onChange={(e) => setCatPrice(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Image (from device) *</label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePickNewImage}
                    className="w-full text-xs text-[#111111] file:mr-2 file:py-1.5 file:px-2.5 file:border file:border-[#999999] file:bg-[#F5F5F5] file:text-xs file:font-medium file:text-[#111111] hover:file:bg-[#EAEAEA]"
                  />
                  {catImage && (
                    <img
                      src={catImage}
                      alt="Preview"
                      className="w-9 h-9 object-cover border border-[#CCCCCC] shrink-0"
                    />
                  )}
                </div>
              </div>
              <div className="sm:col-span-3">
                <label className={labelCls}>Description *</label>
                <input
                  type="text"
                  required
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description..."
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-3 flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catActive}
                    onChange={(e) => setCatActive(e.target.checked)}
                  />
                  <span>Visible on catalog</span>
                </label>
                <button
                  type="submit"
                  disabled={creatingCatalog}
                  className="px-4 py-1.5 bg-[#111111] text-white text-xs font-medium hover:bg-[#333333] disabled:opacity-50"
                >
                  {creatingCatalog ? 'Adding...' : '+ Add Item'}
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white border border-[#CCCCCC] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F5F5F5] border-b border-[#CCCCCC] text-[#111111]">
                  <th className="py-2.5 px-3 font-semibold">Item</th>
                  <th className="py-2.5 px-3 font-semibold">Category</th>
                  <th className="py-2.5 px-3 font-semibold">Material</th>
                  <th className="py-2.5 px-3 font-semibold">Price</th>
                  <th className="py-2.5 px-3 font-semibold">Visible</th>
                  <th className="py-2.5 px-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DCDA]">
                {catalogItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 px-3 text-[#666666]">
                      No catalog items found.
                    </td>
                  </tr>
                ) : (
                  catalogItems.map((item) => {
                    const isEditing = editingCatalogId === item.id && editCatalogForm !== null
                    if (isEditing && editCatalogForm) {
                      return (
                        <tr key={item.id} className="bg-[#F5F5F5]">
                          <td className="py-2 px-3 space-y-1">
                            <input
                              type="text"
                              value={editCatalogForm.name}
                              onChange={(e) =>
                                setEditCatalogForm({ ...editCatalogForm, name: e.target.value })
                              }
                              className={inputCls}
                            />
                            <div className="flex items-center gap-2">
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handlePickEditImage}
                                className="w-full text-[11px] text-[#111111] file:mr-2 file:py-1 file:px-2 file:border file:border-[#999999] file:bg-white file:text-[11px]"
                              />
                              {editCatalogForm.image && (
                                <img
                                  src={editCatalogForm.image}
                                  alt="Preview"
                                  className="w-8 h-8 object-cover border border-[#CCCCCC] shrink-0"
                                />
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <select
                              value={editCatalogForm.category}
                              onChange={(e) =>
                                setEditCatalogForm({
                                  ...editCatalogForm,
                                  category: e.target.value as AdminCatalogRow['category'],
                                })
                              }
                              className={inputCls}
                            >
                              {CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-3 space-y-1">
                            <input
                              type="text"
                              value={editCatalogForm.material}
                              onChange={(e) =>
                                setEditCatalogForm({ ...editCatalogForm, material: e.target.value })
                              }
                              className={inputCls}
                            />
                            <input
                              type="text"
                              value={editCatalogForm.shortDescription}
                              onChange={(e) =>
                                setEditCatalogForm({
                                  ...editCatalogForm,
                                  shortDescription: e.target.value,
                                })
                              }
                              placeholder="Description"
                              className={inputCls}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={editCatalogForm.priceDisplay}
                              onChange={(e) =>
                                setEditCatalogForm({
                                  ...editCatalogForm,
                                  priceDisplay: e.target.value,
                                })
                              }
                              className={inputCls}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <label className="inline-flex items-center gap-1">
                              <input
                                type="checkbox"
                                checked={editCatalogForm.isActive}
                                onChange={(e) =>
                                  setEditCatalogForm({
                                    ...editCatalogForm,
                                    isActive: e.target.checked,
                                  })
                                }
                              />
                              Yes
                            </label>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => saveEditCatalog(item.id)}
                              disabled={savingCatalogId === item.id}
                              className="px-2 py-1 bg-[#111111] text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatalogId(null)
                                setEditCatalogForm(null)
                              }}
                              className="px-2 py-1 border border-[#CCCCCC]"
                            >
                              Cancel
                            </button>
                          </td>
                        </tr>
                      )
                    }

                    return (
                      <tr key={item.id}>
                        <td className="py-2.5 px-3 font-medium text-[#111111]">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={item.images?.[0] || '/images/catalog-1.png'}
                              alt={item.name}
                              className="w-9 h-9 object-cover border border-[#CCCCCC] shrink-0"
                            />
                            <span>{item.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 capitalize">{item.category}</td>
                        <td className="py-2.5 px-3 text-[#333333]">{item.material}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {item.price_display || 'Price On Request'}
                        </td>
                        <td className="py-2.5 px-3">{item.is_active ? 'Yes' : 'No'}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => startEditCatalog(item)}
                            className="underline text-[#111111] hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCatalogItem(item)}
                            disabled={savingCatalogId === item.id}
                            className="underline text-[#991B1B] hover:text-[#111111]"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CUSTOMER SUBMISSIONS */}
      {activeTab === 'leads' && (
        <div className="bg-white border border-[#CCCCCC] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F5F5F5] border-b border-[#CCCCCC] text-[#111111]">
                <th className="py-2.5 px-3 font-semibold">Name</th>
                <th className="py-2.5 px-3 font-semibold">WhatsApp</th>
                <th className="py-2.5 px-3 font-semibold">DOB</th>
                <th className="py-2.5 px-3 font-semibold">Anniversary</th>
                <th className="py-2.5 px-3 font-semibold">Address</th>
                <th className="py-2.5 px-3 font-semibold">Offers</th>
                <th className="py-2.5 px-3 font-semibold">Coupons</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DCDA]">
              {initialLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-4 px-3 text-[#666666]">
                    No customer submissions yet.
                  </td>
                </tr>
              ) : (
                initialLeads.map((lead) => (
                  <tr key={lead.id}>
                    <td className="py-2.5 px-3 font-medium text-[#111111] whitespace-nowrap">
                      {lead.full_name}
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">{lead.whatsapp_no}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{lead.date_of_birth || '—'}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {lead.anniversary_date || '—'}
                    </td>
                    <td className="py-2.5 px-3 max-w-xs truncate">{lead.address || '—'}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {lead.consent_offers ? 'Yes' : 'No'}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {lead.coupons_claimed} / {lead.coupons_used} used
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* DELETE CATALOG CONFIRMATION MODAL */}
      {confirmDeleteCatalogItem && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => {
            if (!savingCatalogId) setConfirmDeleteCatalogItem(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-catalog-title"
            className="bg-white border border-[#999999] max-w-md w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 id="delete-catalog-title" className="text-sm font-bold text-[#111111]">
                Confirm Delete
              </h3>
              <p className="text-xs text-[#333333] leading-relaxed">
                Are you sure you want to delete{' '}
                <span className="font-bold text-[#111111]">
                  &ldquo;{confirmDeleteCatalogItem.name}&rdquo;
                </span>{' '}
                from the catalog? This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteCatalogItem(null)}
                disabled={savingCatalogId === confirmDeleteCatalogItem.id}
                className="px-3.5 py-1.5 text-xs font-medium border border-[#999999] bg-[#F5F5F5] text-[#111111] hover:bg-[#EAEAEA] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteCatalog(confirmDeleteCatalogItem.id)}
                disabled={savingCatalogId === confirmDeleteCatalogItem.id}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#991B1B] text-white hover:bg-[#7F1D1D] disabled:opacity-50"
              >
                {savingCatalogId === confirmDeleteCatalogItem.id ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
