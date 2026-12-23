'use client';

import React, { useState } from 'react';
import { MapPin, Phone, Mail, Clock, Send } from 'lucide-react';
import { BRAND } from '@/lib/config';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/contexts/ToastContext';

export default function ContactPage() {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSent(true);
    showToast('Thank you! Our concierge will respond shortly.', 'success');
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-12 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-[#A68249]">Concierge Desk</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-[#14261E] sm:text-5xl">
          Contact Us
        </h1>
        <p className="mt-3 text-sm text-[#666B66]">
          Reach out for suite reservations, private events, weddings, or Pushpak Pavilion dining inquiries.
        </p>
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="rounded-3xl bg-[#14261E] p-8 sm:p-10 text-[#FDFBF7] space-y-6">
          <h2 className="font-serif text-3xl font-semibold text-[#DFC496]">{BRAND.name}</h2>
          <div className="space-y-5 text-sm text-[#EBE6DC]">
            <div className="flex items-start gap-3.5">
              <MapPin className="mt-1 h-5 w-5 text-[#C8A46B] shrink-0" />
              <div>
                <p className="font-semibold text-white">Address</p>
                <p className="text-[#D7D2C8]">{BRAND.address}</p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <Phone className="mt-1 h-5 w-5 text-[#C8A46B] shrink-0" />
              <div>
                <p className="font-semibold text-white">Telephone</p>
                <a href={`tel:${BRAND.phone}`} className="text-[#D7D2C8] hover:text-[#DFC496]">{BRAND.phone}</a>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <Mail className="mt-1 h-5 w-5 text-[#C8A46B] shrink-0" />
              <div>
                <p className="font-semibold text-white">Email</p>
                <a href={`mailto:${BRAND.email}`} className="text-[#D7D2C8] hover:text-[#DFC496]">{BRAND.email}</a>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <Clock className="mt-1 h-5 w-5 text-[#C8A46B] shrink-0" />
              <div>
                <p className="font-semibold text-white">Hours</p>
                <p className="text-[#D7D2C8]">Check-in {BRAND.hours.checkIn} · Check-out {BRAND.hours.checkOut}</p>
                <p className="text-[#D7D2C8]">Restaurant: {BRAND.hours.restaurant}</p>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={onSubmit} className="rounded-3xl border border-[#E8DFD1] bg-white p-8 shadow-sm space-y-5">
          <h2 className="font-serif text-2xl font-semibold text-[#14261E]">Send an Inquiry</h2>
          {sent && (
            <p className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-800">
              Your inquiry has been noted. (Demo form — configure Resend API in `.env.local` for live email delivery.)
            </p>
          )}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">Your Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#666B66]">Message</label>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-[#E8DFD1] bg-[#FDFBF7] px-3.5 py-2.5 text-sm outline-none focus:border-[#C8A46B]"
            />
          </div>
          <Button type="submit" size="lg" className="w-full">
            <Send className="h-4 w-4" /> Send Message
          </Button>
        </form>
      </div>
    </div>
  );
}
