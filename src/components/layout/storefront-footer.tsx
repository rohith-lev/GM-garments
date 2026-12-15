import Link from "next/link";
import Image from "next/image";
import { ShieldCheck, Truck, CreditCard, Award, MapPin, Mail, Phone } from "lucide-react";
import { STORE_POLICY_INFO } from "@/lib/config/policies";

export function StorefrontFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-[#17191F] text-white/80 pb-28 md:pb-0 w-full max-w-full overflow-hidden">
      {/* Brand Trust Strip (Soft Lime & Crisp Charcoal) */}
      <div className="border-b border-line bg-lime-light py-6 text-charcoal">
        <div className="container-page grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-gold-soft text-charcoal">
              <Award className="size-5 text-gold-dark" />
            </div>
            <div>
              <p className="text-xs font-bold text-charcoal">Tirupur Export Surplus</p>
              <p className="text-[11px] text-muted">Factory-direct 100% genuine</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-gold-soft text-charcoal">
              <CreditCard className="size-5 text-gold-dark" />
            </div>
            <div>
              <p className="text-xs font-bold text-charcoal">100% Online Payment</p>
              <p className="text-[11px] text-muted">Razorpay UPI &amp; Cards</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-gold-soft text-charcoal">
              <Truck className="size-5 text-gold-dark" />
            </div>
            <div>
              <p className="text-xs font-bold text-charcoal">Fast Nationwide Delivery</p>
              <p className="text-[11px] text-muted">Serviceable to 25,000+ PINs</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-gold-soft text-charcoal">
              <ShieldCheck className="size-5 text-gold-dark" />
            </div>
            <div>
              <p className="text-xs font-bold text-charcoal">GST-Inclusive Billing</p>
              <p className="text-[11px] text-muted">Transparent pricing on all items</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links & Brand Story */}
      <div className="container-page py-12">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-5">
          {/* Col 1: Brand Info & Logo */}
          <div className="space-y-4 md:col-span-2">
            <Link href="/" className="inline-flex items-center gap-3" aria-label="GM Garments home">
              <Image
                src="/brand/gm-logo-transparent.png"
                alt="GM GARMENTS - Wholesale Textile & Garment Solutions - Tirupur"
                width={56}
                height={56}
                className="size-14 rounded-lg object-contain"
              />
              <div>
                <span className="block font-serif text-lg font-black tracking-wider text-lime uppercase">
                  GM GARMENTS
                </span>
                <span className="block text-[10px] font-bold tracking-widest text-white/70 uppercase">
                  Wholesale &amp; Retail • Tirupur
                </span>
              </div>
            </Link>
            <p className="max-w-md text-xs leading-relaxed text-white/70">
              <strong className="text-white">GM Garments</strong> is your premier wholesale and retail destination for export quality textiles, garments, activewear, and fashion apparel, rooted directly in Tirupur&apos;s renowned textile manufacturing mills.
            </p>
            <div className="space-y-1.5 text-xs text-white/70">
              <p className="flex items-center gap-2">
                <MapPin className="size-3.5 text-primary shrink-0" />
                <span>{STORE_POLICY_INFO.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="size-3.5 text-primary shrink-0" />
                <a href={`mailto:${STORE_POLICY_INFO.email}`} className="hover:text-white transition-colors">
                  {STORE_POLICY_INFO.email}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="size-3.5 text-primary shrink-0" />
                <a
                  href={`tel:${STORE_POLICY_INFO.phone.replace(/\s+/g, "")}`}
                  className="hover:text-white transition-colors"
                >
                  {STORE_POLICY_INFO.phone} ({STORE_POLICY_INFO.supportHours})
                </a>
              </p>
            </div>
          </div>

          {/* Col 2: Categories */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-white">Categories</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/offers" className="text-gold font-bold hover:text-white transition-colors">
                  ⚡ Offers &amp; Combo Packs
                </Link>
              </li>
              <li>
                <Link href="/products?category=men" className="text-white/70 hover:text-primary transition-colors">
                  Men&apos;s Wear &amp; Polos
                </Link>
              </li>
              <li>
                <Link href="/products?category=women" className="text-white/70 hover:text-primary transition-colors">
                  Women&apos;s Apparel
                </Link>
              </li>
              <li>
                <Link href="/products?category=activewear-fitness" className="text-white/70 hover:text-primary transition-colors">
                  Activewear &amp; Gym Tech
                </Link>
              </li>
              <li>
                <Link href="/products?category=yoga-mats-props" className="text-white/70 hover:text-primary transition-colors">
                  ZenFlex Yoga Mats
                </Link>
              </li>
              <li>
                <Link href="/products?category=footwear" className="text-white/70 hover:text-primary transition-colors">
                  Footwear &amp; Trainers
                </Link>
              </li>
              <li>
                <Link href="/products?category=bags-luggage" className="text-white/70 hover:text-primary transition-colors">
                  Bags &amp; Duffels
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Customer Care */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-white">Customer Help &amp; Policies</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/account" className="text-white/70 hover:text-primary transition-colors">
                  Track Your Order
                </Link>
              </li>
              <li>
                <Link href="/policies/contact" className="text-white/70 hover:text-primary transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link href="/policies/shipping" className="text-white/70 hover:text-primary transition-colors">
                  Shipping &amp; Delivery Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/refund" className="text-white/70 hover:text-primary transition-colors">
                  Refund &amp; Cancellation Policy
                </Link>
              </li>
              <li>
                <Link href="/policies/terms" className="text-white/70 hover:text-primary transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/policies/privacy" className="text-white/70 hover:text-primary transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Tirupur Surplus Quality */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-white">Surplus Sourcing</h4>
            <p className="text-xs leading-relaxed text-white/60">
              All surplus garments undergo a multi-point quality check. Every product is 100% fresh, unused, with intact tags and standard Indian sizing.
            </p>
            <div className="rounded-control border border-white/10 bg-white/5 p-3">
              <span className="block text-[11px] font-bold text-primary">Need Bulk / Wholesale?</span>
              <span className="block text-[11px] text-white/70 mt-0.5">
                Contact our Tirupur warehouse team for bulk surplus cartons.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-white/10 py-5">
        <div className="container-page flex flex-col items-center justify-between gap-3 text-[11px] text-white/60 sm:flex-row">
          <p>© {new Date().getFullYear()} GM GARMENTS. All rights reserved. GST-registered Indian business entity.</p>
          <div className="flex items-center gap-4">
            <span className="text-white/50">Online Payments via Razorpay</span>
            <span>•</span>
            <span className="text-white/50">100% Secured SSL</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

