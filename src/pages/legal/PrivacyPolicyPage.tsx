import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Trash2, Lock, Mail } from 'lucide-react';
import { SiteSettings } from '../../types/studio';

interface PrivacyPolicyPageProps {
  settings: SiteSettings;
}

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ settings }) => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-10">
      <div className="space-y-3 border-b border-zinc-800/80 pb-8">
        <p className="text-xs font-medium text-[#D4AF37]">Studio Trust & Data Protection</p>
        <h1 className="text-3xl sm:text-5xl font-display font-semibold text-white">
          Privacy & Data Retention Policy
        </h1>
        <p className="text-sm text-zinc-400">
          How SRI EDITING STUDIO collects, protects, retains, and deletes customer account information and uploaded creative media.
        </p>
      </div>

      <div className="space-y-6 text-sm text-zinc-300 leading-relaxed">
        <section className="rounded-2xl bg-[#101014] border border-zinc-800 p-6 space-y-3">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Lock className="w-4 h-4 text-[#D4AF37]" />
            <h2>1. Minimal Data Collection</h2>
          </div>
          <p>
            We collect only the information required to fulfill your editing projects: your verified name and email address, optional phone/WhatsApp contact details, project instructions, and any photos, video clips, or reference links you explicitly submit.
          </p>
          <p className="text-xs text-zinc-400">
            Personal contact fields (email and phone) are isolated in a private Firestore subcollection accessible strictly to you and authorized studio administrators.
          </p>
        </section>

        <section className="rounded-2xl bg-[#101014] border border-zinc-800 p-6 space-y-3">
          <div className="flex items-center gap-2 text-white font-semibold">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
            <h2>2. Private Media Access & Retention</h2>
          </div>
          <p>
            Uploaded raw photographs, video footage, and PDF briefs are stored in private server directories outside public static routes. Media is served only to the authenticated project owner or studio administrator through short-lived signed access checks with non-cacheable headers.
          </p>
          <ul className="list-disc list-inside text-xs text-zinc-400 space-y-1">
            <li>Active project assets are retained while your editing request and revision cycle are underway.</li>
            <li>Completed project source files are scheduled for archive cleanup within 30 days after final delivery unless you request an earlier purge.</li>
            <li>Public portfolio showcases display only studio-approved works and never expose private customer project submissions.</li>
          </ul>
        </section>

        <section className="rounded-2xl bg-[#101014] border border-zinc-800 p-6 space-y-3">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Trash2 className="w-4 h-4 text-[#D4AF37]" />
            <h2>3. Secure File & Account Deletion</h2>
          </div>
          <p>
            You can remove uploaded files directly from unsubmitted or pending project drafts at any time, which permanently unlinks the file from studio storage. To request full deletion of completed project records, historical messages, or your account profile, contact the studio directly with your registered email address.
          </p>
        </section>

        <section className="rounded-2xl bg-[#101014] border border-zinc-800 p-6 space-y-3">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Mail className="w-4 h-4 text-[#D4AF37]" />
            <h2>4. Privacy Contact</h2>
          </div>
          <p>
            For privacy inquiries, data export requests, or deletion confirmation, email{' '}
            <a
              href={`mailto:${settings.contactEmail || 'g03608160@gmail.com'}`}
              className="text-[#D4AF37] hover:underline"
            >
              {settings.contactEmail || 'g03608160@gmail.com'}
            </a>{' '}
            or visit our{' '}
            <Link to="/contact" className="text-[#D4AF37] hover:underline">
              Contact page
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
};
