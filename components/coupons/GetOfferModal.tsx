'use client'

import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  X,
  Gift,
  Loader2,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  Sparkles,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react'

interface OfferRow {
  id: string
  title: string
  description: string | null
  discount_type: 'percentage' | 'fixed'
  discount_value: number
  valid_from: string
  valid_until: string
}

interface CouponRow {
  id: string
  offer_id: string
  code: string
  customer_name: string
  customer_phone: string
  expires_at: string
  status: 'active' | 'used'
  used_at: string | null
}

interface LeadInfo {
  id: string
  full_name: string
  whatsapp_no: string
}

interface DraftState {
  slide: number
  fullName: string
  whatsappNo: string
  dateOfBirth: string
  anniversaryDate: string
  address: string
  consentOffers: boolean
}

const DRAFT_KEY = 'kanzar_offer_draft_v1'
const TOTAL_SLIDES = 5

const DEFAULT_DRAFT: DraftState = {
  slide: 0,
  fullName: '',
  whatsappNo: '',
  dateOfBirth: '',
  anniversaryDate: '',
  address: '',
  consentOffers: true,
}

function loadDraft(): DraftState {
  if (typeof window === 'undefined') return DEFAULT_DRAFT
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY)
    if (!raw) return DEFAULT_DRAFT
    const parsed = JSON.parse(raw) as Partial<DraftState>
    return {
      ...DEFAULT_DRAFT,
      ...parsed,
      slide:
        typeof parsed.slide === 'number' && parsed.slide >= 0 && parsed.slide < TOTAL_SLIDES
          ? parsed.slide
          : 0,
    }
  } catch {
    return DEFAULT_DRAFT
  }
}

function formatDiscountLabel(type: 'percentage' | 'fixed', value: number) {
  return type === 'percentage'
    ? `${Number(value)}% Off`
    : `₹${Number(value).toLocaleString('en-IN')} Off`
}

export default function GetOfferModal({
  isOpen,
  onClose,
  onSubmitted,
}: {
  isOpen: boolean
  onClose: () => void
  onSubmitted?: () => void
}) {
  const [step, setStep] = useState<'qa' | 'offers'>('qa')
  const [draft, setDraft] = useState<DraftState>(() => loadDraft())
  const [direction, setDirection] = useState<1 | -1>(1)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [lead, setLead] = useState<LeadInfo | null>(null)
  const [offers, setOffers] = useState<OfferRow[]>([])
  const [coupons, setCoupons] = useState<CouponRow[]>([])
  const [redeemingOfferId, setRedeemingOfferId] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  // Save answers & slide progress to draft automatically
  useEffect(() => {
    if (typeof window === 'undefined' || step !== 'qa') return
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    } catch {
      // ignore storage quota errors
    }
  }, [draft, step])

  if (!isOpen) return null

  const updateField = <K extends keyof DraftState>(key: K, value: DraftState[K]) => {
    setError(null)
    setDraft((prev) => ({ ...prev, [key]: value }))
  }

  const goToSlide = (nextSlide: number, dir: 1 | -1) => {
    setError(null)
    setDirection(dir)
    setDraft((prev) => ({ ...prev, slide: nextSlide }))
  }

  const handleNext = () => {
    if (draft.slide === 0 && !draft.fullName.trim()) {
      setError('Please enter your name to continue.')
      return
    }
    if (draft.slide === 1) {
      const digits = draft.whatsappNo.replace(/\D/g, '')
      if (digits.length < 10) {
        setError('Please enter a valid 10-digit WhatsApp number.')
        return
      }
    }
    if (draft.slide < TOTAL_SLIDES - 1) {
      goToSlide(draft.slide + 1, 1)
    }
  }

  const handleBack = () => {
    if (draft.slide > 0) {
      goToSlide(draft.slide - 1, -1)
    }
  }

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const res = await fetch('/api/customers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: draft.fullName,
          whatsappNo: draft.whatsappNo,
          dateOfBirth: draft.dateOfBirth,
          anniversaryDate: draft.anniversaryDate,
          address: draft.address,
          consentOffers: draft.consentOffers,
          consentPrivacy: true,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Could not save your details. Please try again.')
        return
      }

      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(DRAFT_KEY)
      }
      setLead(data.lead)
      setOffers(data.offers ?? [])
      setCoupons(data.coupons ?? [])
      setStep('offers')
      onSubmitted?.()
    } catch {
      setError('Network error while saving your details. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRedeemOffer = async (offerId: string) => {
    if (!lead) return
    setError(null)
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
        setError(data.error || 'Could not generate QR coupon.')
        return
      }
      if (data.coupon) {
        setCoupons((prev) => {
          const exists = prev.some((c) => c.id === data.coupon.id)
          return exists ? prev : [data.coupon, ...prev]
        })
      }
    } catch {
      setError('Network error while generating your QR coupon.')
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

  const underlineInputCls =
    'peer w-full bg-transparent border-0 border-b border-[#DEDAD2] px-0 py-2.5 text-base text-[#1C1A17] transition-colors duration-300 placeholder:transition-opacity placeholder:duration-300 focus:placeholder:opacity-50 focus:outline-none'
  const underlineBar = (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-full bg-[#9C7A45] scale-x-0 origin-center transition-transform duration-300 ease-out peer-focus:scale-x-100"
    />
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg max-h-[92vh] bg-[#FAF8F3] border border-[#C99A94]/60 shadow-[0_24px_70px_rgba(28,26,23,0.35)] text-[#1C1A17] overflow-y-auto my-auto animate-luxury-enter">
        <div className="relative p-6 sm:p-9">
          <button
            type="button"
            onClick={() => {
              setError(null)
              onClose()
            }}
            className="absolute top-4 right-4 text-[#1C1A17]/60 hover:text-[#1C1A17] p-1"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          {step === 'qa' ? (
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl leading-snug text-[#8B4A56] mb-5 pr-6">
                Please fill this details to get the offer!
              </h2>

              {error && (
                <div className="mb-4 border border-[#8B4A56]/30 bg-[#8B4A56]/5 px-3 py-2.5 text-xs text-[#8B4A56]">
                  {error}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (draft.slide < TOTAL_SLIDES - 1) {
                    handleNext()
                  } else {
                    handleFinalSubmit(e)
                  }
                }}
              >
                <div className="min-h-[175px] flex flex-col justify-center overflow-hidden">
                  <AnimatePresence mode="wait" custom={direction}>
                    <motion.div
                      key={draft.slide}
                      custom={direction}
                      initial={{ opacity: 0, x: direction * 36 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: direction * -36 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="space-y-4"
                    >
                      {draft.slide === 0 && (
                        <div>
                          <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1A17] mb-4">
                            May we have your name?
                          </h2>
                          <div className="relative">
                            <input
                              type="text"
                              autoFocus
                              value={draft.fullName}
                              onChange={(e) => updateField('fullName', e.target.value)}
                              placeholder="Type name here"
                              aria-label="Full name"
                              className={underlineInputCls}
                            />
                            {underlineBar}
                          </div>
                        </div>
                      )}

                      {draft.slide === 1 && (
                        <div>
                          <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1A17] mb-4">
                            What is your WhatsApp number?
                          </h2>
                          <div className="relative">
                            <input
                              type="tel"
                              autoFocus
                              value={draft.whatsappNo}
                              onChange={(e) => updateField('whatsappNo', e.target.value)}
                              placeholder="Enter your whatsapp number"
                              className={underlineInputCls}
                            />
                            {underlineBar}
                          </div>
                          <p className="text-[11px] text-[#1C1A17]/55 mt-2">
                            Used to link your one-per-offer store privilege pass.
                          </p>
                        </div>
                      )}

                      {draft.slide === 2 && (
                        <div>
                          <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1A17] mb-4">
                            When is your birthday?
                          </h2>
                          <div className="relative">
                            <input
                              type="date"
                              autoFocus
                              value={draft.dateOfBirth}
                              onChange={(e) => updateField('dateOfBirth', e.target.value)}
                              className={underlineInputCls}
                            />
                            {underlineBar}
                          </div>
                          <p className="text-[11px] text-[#1C1A17]/55 mt-2">
                            Receive a special birthday privilege from Kanzar Atelier.
                          </p>
                        </div>
                      )}

                      {draft.slide === 3 && (
                        <div>
                          <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1A17] mb-4">
                            Do you have an anniversary date?
                          </h2>
                          <div className="relative">
                            <input
                              type="date"
                              autoFocus
                              value={draft.anniversaryDate}
                              onChange={(e) => updateField('anniversaryDate', e.target.value)}
                              className={underlineInputCls}
                            />
                            {underlineBar}
                          </div>
                        </div>
                      )}

                      {draft.slide === 4 && (
                        <div className="space-y-3.5">
                          <div>
                            <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1A17] mb-3">
                              What is your address?
                            </h2>
                            <div className="relative">
                              <textarea
                                rows={2}
                                autoFocus
                                value={draft.address}
                                onChange={(e) => updateField('address', e.target.value)}
                                placeholder="House / Street, City, PIN (optional)"
                                className={`${underlineInputCls} resize-none`}
                              />
                              {underlineBar}
                            </div>
                          </div>

                          <label className="flex items-start gap-2.5 text-xs text-[#1C1A17]/80 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draft.consentOffers}
                              onChange={(e) => updateField('consentOffers', e.target.checked)}
                              className="mt-0.5 accent-[#1C1A17]"
                            />
                            <span>
                              Send me exclusive Kanzar Jewellery offers &amp; festive privileges on
                              WhatsApp.
                            </span>
                          </label>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Slide Controls */}
                <div className="mt-6 flex items-center justify-between gap-3">
                  {draft.slide > 0 ? (
                    <button
                      type="button"
                      onClick={handleBack}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#DEDAD2] bg-white text-xs uppercase tracking-[0.16em] text-[#1C1A17] hover:border-[#9C7A45] transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  {draft.slide < TOTAL_SLIDES - 1 ? (
                    <button
                      type="submit"
                      className="relative overflow-hidden inline-flex items-center gap-2 px-6 py-2.5 bg-[#1C1A17] text-[#FAF8F3] text-xs uppercase tracking-[0.18em] font-medium hover:bg-[#8B4A56] transition-colors"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent offer-glare-sweep"
                      />
                      <span className="relative z-10">
                        {draft.slide >= 2 && !draft[draft.slide === 2 ? 'dateOfBirth' : 'anniversaryDate']
                          ? 'Skip / Next'
                          : 'Next'}
                      </span>
                      <ArrowRight className="relative z-10 w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="relative overflow-hidden inline-flex items-center gap-2 px-6 py-3 bg-[#1C1A17] text-[#FAF8F3] text-xs uppercase tracking-[0.18em] font-medium hover:bg-[#8B4A56] transition-colors disabled:opacity-60"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent offer-glare-sweep"
                      />
                      {submitting ? (
                        <>
                          <Loader2 className="relative z-10 w-4 h-4 animate-spin" />
                          <span className="relative z-10">Saving...</span>
                        </>
                      ) : (
                        <>
                          <Gift className="relative z-10 w-4 h-4" />
                          <span className="relative z-10">Save &amp; View Offers</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </form>
            </div>
          ) : (
            <div>
              {error && (
                <div className="my-3 border border-[#8B4A56]/30 bg-[#8B4A56]/5 px-3 py-2.5 text-xs text-[#8B4A56]">
                  {error}
                </div>
              )}

              {offers.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <Sparkles className="w-7 h-7 text-[#9C7A45] mx-auto" />
                  <h3 className="font-serif text-2xl text-[#1C1A17]">Details Saved</h3>
                  <p className="text-xs text-[#1C1A17]/70 leading-relaxed max-w-sm mx-auto">
                    No seasonal offer is running right now, but your details are registered. We will
                    share upcoming privileges on {lead?.whatsapp_no}.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-2 px-6 py-2.5 bg-[#1C1A17] text-[#FAF8F3] text-xs uppercase tracking-[0.18em]"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <div>
                  <h3 className="font-serif text-xl sm:text-2xl text-[#1C1A17] mb-5">
                    Get Your Offer Now!
                  </h3>

                  <div className="divide-y divide-[#E8DCDA]/70">
                    {offers.map((offer) => {
                      const coupon = coupons.find((c) => c.offer_id === offer.id)
                      const isUsed = coupon?.status === 'used'
                      const isExpired = coupon ? new Date(coupon.expires_at) <= new Date() : false

                      return (
                        <div
                          key={offer.id}
                          className="py-4 first:pt-0 last:pb-0 space-y-5"
                        >
                          <div className="text-center space-y-2.5">
                            <motion.div
                              initial={{ opacity: 0, scale: 0.82, y: 8 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                              className="inline-block relative overflow-hidden px-3 py-1"
                            >
                              <motion.span
                                animate={{ scale: [1, 1.05, 1] }}
                                transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                                className="inline-block font-script text-5xl sm:text-6xl font-bold [-webkit-text-stroke:0.8px_currentColor] tracking-normal text-[#8B4A56] normal-case leading-tight"
                              >
                                {formatDiscountLabel(offer.discount_type, offer.discount_value)}
                              </motion.span>
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent offer-glare-sweep"
                              />
                            </motion.div>
                            <h4 className="font-serif text-xl sm:text-2xl text-[#1C1A17] leading-snug">
                              Congratulations
                            </h4>
                            {offer.description && (
                              <p className="text-sm text-[#1C1A17]/75 leading-relaxed max-w-md mx-auto">
                                {offer.description}
                              </p>
                            )}
                          </div>

                          {coupon ? (
                            <div className="pt-2 text-center space-y-3.5">
                              {(isUsed || isExpired) && (
                                <div>
                                  {isUsed ? (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#1C1A17]/10 text-[#1C1A17] text-[10px] uppercase tracking-wider font-semibold">
                                      <CheckCircle2 className="w-3 h-3" /> Redeemed
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#8B4A56]/15 text-[#8B4A56] text-[10px] uppercase tracking-wider font-semibold">
                                      <Clock className="w-3 h-3" /> Expired
                                    </span>
                                  )}
                                </div>
                              )}

                              <p className="text-sm sm:text-base text-[#8B4A56] font-medium leading-relaxed max-w-md mx-auto">
                                Please save or copy this coupon code carefully — you will need to
                                present it at the Kanzar store counter to avail your offer.
                              </p>

                              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                                <code className="font-mono text-3xl sm:text-4xl tracking-[0.16em] font-bold text-[#1C1A17] select-all">
                                  {coupon.code}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => copyCode(coupon.code)}
                                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1C1A17] text-[#FAF8F3] hover:bg-[#8B4A56] text-xs uppercase tracking-[0.16em] font-medium transition-colors shrink-0"
                                  aria-label="Copy coupon code"
                                >
                                  {copiedCode === coupon.code ? (
                                    <>
                                      <Check className="w-4 h-4 text-emerald-300" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-4 h-4" />
                                      <span>Copy Code</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRedeemOffer(offer.id)}
                              disabled={redeemingOfferId === offer.id}
                              className="relative overflow-hidden w-full py-2.5 bg-[#1C1A17] text-[#FAF8F3] text-xs uppercase tracking-[0.18em] font-medium hover:bg-[#8B4A56] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                            >
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent offer-glare-sweep"
                              />
                              {redeemingOfferId === offer.id ? (
                                <>
                                  <Loader2 className="relative z-10 w-4 h-4 animate-spin" />
                                  <span className="relative z-10">Claiming...</span>
                                </>
                              ) : (
                                <>
                                  <Gift className="relative z-10 w-4 h-4" />
                                  <span className="relative z-10">Claim Here</span>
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
          )}
        </div>
      </div>
    </div>
  )
}
