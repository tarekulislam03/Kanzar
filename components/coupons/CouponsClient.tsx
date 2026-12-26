'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import QRCode from 'qrcode'
import HallmarkSeal from '@/components/HallmarkSeal'
import {
  CheckCircle2,
  Clock,
  Copy,
  Check,
  Sparkles,
  Loader2,
  ShieldCheck,
  QrCode,
  X,
  Gift,
} from 'lucide-react'

export interface OfferRow {
  id: string
  title: string
  description: string | null
  discount_type: 'percentage' | 'fixed'
  discount_value: number
  valid_from: string
  valid_until: string
  is_active: boolean
}

export interface CouponRow {
  id: string
  offer_id: string
  code: string
  customer_name: string
  customer_phone: string
  expires_at: string
  status: 'active' | 'used'
  used_at: string | null
  created_at: string
}

interface LeadInfo {
  id: string
  full_name: string
  whatsapp_no: string
}

interface CouponsClientProps {
  userRole: 'customer' | 'staff' | 'admin' | null
  initialOffers: OfferRow[]
}

function formatDiscountLabel(type: 'percentage' | 'fixed', value: number) {
  return type === 'percentage'
    ? `${Number(value)}% Off`
    : `₹${Number(value).toLocaleString('en-IN')} Off`
}

function CouponQrImage({ code }: { code: string }) {
  const [dataUrl, setDataUrl] = useState<string>('')

  useEffect(() => {
    let active = true
    QRCode.toDataURL(code, {
      width: 240,
      margin: 2,
      color: { dark: '#1C1A17', light: '#FFFFFF' },
    }).then((url) => {
      if (active) setDataUrl(url)
    })
    return () => {
      active = false
    }
  }, [code])

  if (!dataUrl) {
    return (
      <div className="w-40 h-40 bg-[#FAF8F3] border border-[#E8DCDA] flex items-center justify-center">
        <QrCode className="w-8 h-8 text-[#9C7A45]/40 animate-pulse" />
      </div>
    )
  }

  return (
    <img
      src={dataUrl}
      alt={`QR code for ${code}`}
      className="w-40 h-40 border border-[#E8DCDA] bg-white p-1.5"
    />
  )
}

export default function CouponsClient({ userRole, initialOffers }: CouponsClientProps) {
  const [fullName, setFullName] = useState('')
  const [whatsappNo, setWhatsappNo] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [anniversaryDate, setAnniversaryDate] = useState('')
  const [address, setAddress] = useState('')
  const [consentOffers, setConsentOffers] = useState(true)

  const [submittingForm, setSubmittingForm] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const [lead, setLead] = useState<LeadInfo | null>(null)
  const [offers, setOffers] = useState<OfferRow[]>(initialOffers)
  const [coupons, setCoupons] = useState<CouponRow[]>([])
  const [isPopupOpen, setIsPopupOpen] = useState(false)

  const [redeemingOfferId, setRedeemingOfferId] = useState<string | null>(null)
  const [popupError, setPopupError] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setPopupError(null)
    setSubmittingForm(true)

    try {
      const res = await fetch('/api/customers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          whatsappNo,
          dateOfBirth,
          anniversaryDate,
          address,
          consentOffers,
          consentPrivacy: true,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFormError(data.error || 'Could not save your details. Please try again.')
        return
      }

      setLead(data.lead)
      setOffers(data.offers ?? initialOffers)
      setCoupons(data.coupons ?? [])
      setIsPopupOpen(true)
    } catch {
      setFormError('Network error while saving your details. Please try again.')
    } finally {
      setSubmittingForm(false)
    }
  }

  const handleRedeemOffer = async (offerId: string) => {
    if (!lead) return
    setPopupError(null)
    setRedeemingOfferId(offerId)

    try {
      const res = await fetch('/api/coupons/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offerId,
          leadId: lead.id,
          customerName: lead.full_name,
          customerPhone: lead.whatsapp_no,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setPopupError(data.error || 'Could not generate coupon.')
        return
      }

      if (data.coupon) {
        setCoupons((prev) => {
          const exists = prev.some((c) => c.id === data.coupon.id)
          return exists ? prev : [data.coupon, ...prev]
        })
      }
    } catch {
      setPopupError('Network error while generating your QR coupon.')
    } finally {
      setRedeemingOfferId(null)
    }
  }

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(code)
      setTimeout(() => setCopiedCode(null), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-32 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E8DCDA] pb-6 mb-10">
        <div>
          <div className="flex items-center gap-2 text-[#9C7A45] text-[10px] uppercase tracking-[0.25em] font-semibold">
            <HallmarkSeal size={18} />
            <span>Kanzar Atelier Privileges</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#1C1A17] mt-2">
            Exclusive Store Privileges
          </h1>
          <p className="text-xs text-[#1C1A17]/65 mt-1 font-light max-w-lg">
            Share your details to join the Kanzar Atelier circle and unlock running in-store offers
            with an instant QR privilege pass.
          </p>
        </div>

        {(userRole === 'staff' || userRole === 'admin') && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/staff/redeem"
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#9C7A45] text-[11px] uppercase tracking-[0.16em] text-[#9C7A45] hover:bg-[#9C7A45] hover:text-white transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Staff Redeem</span>
            </Link>
            {userRole === 'admin' && (
              <Link
                href="/admin/offers"
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#1C1A17] text-[11px] uppercase tracking-[0.16em] text-[#1C1A17] hover:bg-[#1C1A17] hover:text-white transition-colors"
              >
                <span>Admin Panel</span>
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Customer Form */}
      <div className="bg-white border border-[#E8DCDA] shadow-sm p-6 sm:p-8">
        <h2 className="font-serif text-2xl text-[#1C1A17]">Customer Privilege Form</h2>
        <p className="text-xs text-[#1C1A17]/60 mt-1 mb-6 font-light">
          Fill in your details below to check &amp; redeem active Kanzar offers.
        </p>

        {formError && (
          <div className="mb-5 border border-[#8B4A56]/30 bg-[#8B4A56]/5 px-4 py-3 text-xs text-[#8B4A56]">
            {formError}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#9C7A45] mb-1.5 font-semibold">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ayesha Rahman"
                className="w-full bg-[#FAF8F3] border border-[#DEDAD2] px-3 py-2.5 text-sm text-[#1C1A17] focus:outline-none focus:border-[#9C7A45]"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#9C7A45] mb-1.5 font-semibold">
                WhatsApp No. *
              </label>
              <input
                type="tel"
                required
                value={whatsappNo}
                onChange={(e) => setWhatsappNo(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full bg-[#FAF8F3] border border-[#DEDAD2] px-3 py-2.5 text-sm text-[#1C1A17] focus:outline-none focus:border-[#9C7A45]"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#9C7A45] mb-1.5 font-semibold">
                Date of Birth
              </label>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="w-full bg-[#FAF8F3] border border-[#DEDAD2] px-3 py-2.5 text-sm text-[#1C1A17] focus:outline-none focus:border-[#9C7A45]"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-[0.18em] text-[#9C7A45] mb-1.5 font-semibold">
                Anniversary Date
              </label>
              <input
                type="date"
                value={anniversaryDate}
                onChange={(e) => setAnniversaryDate(e.target.value)}
                className="w-full bg-[#FAF8F3] border border-[#DEDAD2] px-3 py-2.5 text-sm text-[#1C1A17] focus:outline-none focus:border-[#9C7A45]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-[0.18em] text-[#9C7A45] mb-1.5 font-semibold">
              Address
            </label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House / Street, City, PIN"
              className="w-full bg-[#FAF8F3] border border-[#DEDAD2] px-3 py-2.5 text-sm text-[#1C1A17] focus:outline-none focus:border-[#9C7A45]"
            />
          </div>

          {/* Consent Checkboxes */}
          <div className="space-y-3 pt-2 border-t border-[#E8DCDA]">
            <label className="flex items-start gap-2.5 text-xs text-[#1C1A17]/80 cursor-pointer">
              <input
                type="checkbox"
                checked={consentOffers}
                onChange={(e) => setConsentOffers(e.target.checked)}
                className="mt-0.5 accent-[#1C1A17]"
              />
              <span>
                I agree to receive exclusive Kanzar Jewellery offers, birthday/anniversary privileges,
                and festive updates on WhatsApp.
              </span>
            </label>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="submit"
              disabled={submittingForm}
              className="w-full sm:w-auto px-8 py-3 bg-[#1C1A17] text-[#FAF8F3] text-xs uppercase tracking-[0.2em] font-medium hover:bg-[#8B4A56] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submittingForm ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Gift className="w-4 h-4" />
                  <span>Submit &amp; View Offers</span>
                </>
              )}
            </button>

            {lead && (
              <button
                type="button"
                onClick={() => setIsPopupOpen(true)}
                className="text-xs uppercase tracking-[0.16em] text-[#9C7A45] hover:text-[#1C1A17] underline underline-offset-4"
              >
                Re-open Offers Pop-up ({coupons.length} claimed)
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Claimed Coupons Summary on Page */}
      {lead && coupons.length > 0 && (
        <div className="mt-10 space-y-4">
          <h2 className="font-serif text-2xl text-[#1C1A17]">Your Generated QR Coupons</h2>
          {coupons.map((coupon) => {
            const offer = offers.find((o) => o.id === coupon.offer_id)
            const isUsed = coupon.status === 'used'
            const isExpired = new Date(coupon.expires_at) <= new Date()
            return (
              <div
                key={coupon.id}
                className="bg-white border border-[#E8DCDA] p-6 flex flex-col sm:flex-row items-center gap-6"
              >
                <CouponQrImage code={coupon.code} />
                <div className="flex-1 w-full text-center sm:text-left space-y-2">
                  {offer && (
                    <span className="inline-block px-2.5 py-0.5 bg-[#D193A3]/20 text-[#8B4A56] text-[10px] uppercase tracking-[0.2em] font-semibold">
                      {formatDiscountLabel(offer.discount_type, offer.discount_value)} · {offer.title}
                    </span>
                  )}
                  <div className="flex items-center justify-center sm:justify-start gap-2 pt-1">
                    <code className="font-mono text-xl tracking-widest text-[#1C1A17] font-semibold">
                      {coupon.code}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyCode(coupon.code)}
                      className="p-1.5 border border-[#DEDAD2] hover:border-[#9C7A45]"
                      aria-label="Copy coupon code"
                    >
                      {copiedCode === coupon.code ? (
                        <Check className="w-4 h-4 text-emerald-700" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-[#1C1A17]/65">
                    {isUsed
                      ? `Redeemed on ${coupon.used_at ? new Date(coupon.used_at).toLocaleString('en-IN') : ''}`
                      : isExpired
                        ? 'Expired'
                        : `Valid until ${new Date(coupon.expires_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}`}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Offers Pop-up Modal */}
      {isPopupOpen && lead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-xl max-h-[90vh] bg-[#FAF8F3] border border-[#DEDAD2] shadow-2xl p-6 sm:p-8 text-[#1C1A17] overflow-y-auto my-auto">
            <button
              type="button"
              onClick={() => setIsPopupOpen(false)}
              className="absolute top-4 right-4 text-[#1C1A17]/60 hover:text-[#1C1A17] p-1"
              aria-label="Close offers popup"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-[#9C7A45] text-[10px] uppercase tracking-[0.22em] font-semibold mb-1">
              <HallmarkSeal size={20} />
              <span>Thank You, {lead.full_name}</span>
            </div>

            {offers.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <Sparkles className="w-7 h-7 text-[#9C7A45] mx-auto" />
                <h3 className="font-serif text-2xl text-[#1C1A17]">Details Saved</h3>
                <p className="text-xs text-[#1C1A17]/70 leading-relaxed max-w-sm mx-auto">
                  No seasonal offer is running at this exact moment, but your details are registered.
                  We will send your exclusive privileges directly to {lead.whatsapp_no}.
                </p>
                <button
                  type="button"
                  onClick={() => setIsPopupOpen(false)}
                  className="mt-2 px-6 py-2.5 bg-[#1C1A17] text-[#FAF8F3] text-xs uppercase tracking-[0.18em]"
                >
                  Done
                </button>
              </div>
            ) : (
              <div>
                <h3 className="font-serif text-2xl text-[#1C1A17]">
                  Kanzar Running Offers
                </h3>
                <p className="text-xs text-[#1C1A17]/65 mt-1 mb-5 font-light">
                  Tap <strong>Redeem</strong> to generate your unique in-store QR code pass.
                </p>

                {popupError && (
                  <div className="mb-4 border border-[#8B4A56]/30 bg-[#8B4A56]/5 px-4 py-2.5 text-xs text-[#8B4A56]">
                    {popupError}
                  </div>
                )}

                <div className="space-y-5">
                  {offers.map((offer) => {
                    const coupon = coupons.find((c) => c.offer_id === offer.id)
                    const isUsed = coupon?.status === 'used'
                    const isExpired = coupon ? new Date(coupon.expires_at) <= new Date() : false

                    return (
                      <div key={offer.id} className="bg-white border border-[#E8DCDA] p-5 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <span className="inline-block px-2.5 py-0.5 bg-[#D193A3]/20 text-[#8B4A56] text-[10px] uppercase tracking-[0.2em] font-semibold">
                              {formatDiscountLabel(offer.discount_type, offer.discount_value)}
                            </span>
                            <h4 className="font-serif text-xl text-[#1C1A17] mt-1.5">
                              {offer.title}
                            </h4>
                            {offer.description && (
                              <p className="text-xs text-[#1C1A17]/65 mt-0.5 font-light">
                                {offer.description}
                              </p>
                            )}
                          </div>
                          <div className="text-left sm:text-right shrink-0">
                            <span className="block text-[10px] uppercase tracking-wider text-[#9C7A45] font-semibold">
                              Valid Until
                            </span>
                            <span className="text-xs text-[#1C1A17]">
                              {new Date(offer.valid_until).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </span>
                          </div>
                        </div>

                        {coupon ? (
                          <div className="pt-4 border-t border-[#E8DCDA] flex flex-col sm:flex-row items-center gap-5">
                            <CouponQrImage code={coupon.code} />
                            <div className="flex-1 text-center sm:text-left space-y-2">
                              {isUsed ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#1C1A17]/10 text-[#1C1A17] text-[10px] uppercase tracking-wider font-semibold">
                                  <CheckCircle2 className="w-3 h-3" /> Redeemed
                                </span>
                              ) : isExpired ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#8B4A56]/15 text-[#8B4A56] text-[10px] uppercase tracking-wider font-semibold">
                                  <Clock className="w-3 h-3" /> Expired
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] uppercase tracking-wider font-semibold">
                                  <CheckCircle2 className="w-3 h-3" /> Ready to Scan in Store
                                </span>
                              )}

                              <div className="flex items-center justify-center sm:justify-start gap-2">
                                <code className="font-mono text-lg tracking-widest font-semibold text-[#1C1A17]">
                                  {coupon.code}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => copyCode(coupon.code)}
                                  className="p-1 border border-[#DEDAD2] hover:border-[#9C7A45]"
                                  aria-label="Copy coupon code"
                                >
                                  {copiedCode === coupon.code ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                              <p className="text-[11px] text-[#1C1A17]/60">
                                Present this QR code at the Kanzar counter to apply your discount.
                              </p>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRedeemOffer(offer.id)}
                            disabled={redeemingOfferId === offer.id}
                            className="w-full py-2.5 bg-[#1C1A17] text-[#FAF8F3] text-xs uppercase tracking-[0.18em] font-medium hover:bg-[#8B4A56] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                          >
                            {redeemingOfferId === offer.id ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Generating QR...</span>
                              </>
                            ) : (
                              <>
                                <QrCode className="w-4 h-4" />
                                <span>Redeem &amp; Generate QR</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
