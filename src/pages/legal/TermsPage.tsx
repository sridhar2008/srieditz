import React from 'react';
import { Link } from 'react-router-dom';
import { FileCheck, Scale, Sparkles } from 'lucide-react';
import { SiteSettings } from '../../types/studio';

interface TermsPageProps {
  settings: SiteSettings;
}

export const TermsPage: React.FC<TermsPageProps> = ({ settings }) => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-10">
      <div className="space-y-3 border-b border-zinc-800/80 pb-8">
        <p className="text-xs font-medium text-[#D4AF37]">Studio Service Agreement</p>
        <h1 className="text-3xl sm:text-5xl font-display font-semibold text-white">
          Terms of Service
        </h1>
        <p className="text-sm text-zinc-400">
          Clear expectations for project submissions, pricing estimates, revisions, and media ownership at SRI EDITING STUDIO.
        </p>
      </div>

      <div className="space-y-6 text-sm text-zinc-300 leading-relaxed">
        <section className="rounded-2xl bg-[#101014] border border-zinc-800 p-6 space-y-3">
          <div className="flex items-center gap-2 text-white font-semibold">
            <FileCheck className="w-4 h-4 text-[#D4AF37]" />
            <h2>1. Client Media Rights & Acceptable Content</h2>
          </div>
          <p>
            You retain full copyright ownership of all raw photographs, videos, logos, and assets you upload. By submitting a project, you confirm you hold the rights to edit those materials and agree not to upload unlawful, harmful, or malicious files.
          </p>
        </section>

        <section className="rounded-2xl bg-[#101014] border border-zinc-800 p-6 space-y-3">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Sparkles className="w-4 h-4 text-[#D4AF37]" />
            <h2>2. Project Workflow, Pricing & Revisions</h2>
          </div>
          <p>
            Listed rates reflect standard editing scopes. Complex custom projects (long-form vlogs, wedding intros, brand logos) receive a confirmed estimate during the Review stage before editing begins. Reasonable revisions can be requested directly inside your Customer Dashboard while a project is in the Ready for Review stage.
          </p>
        </section>

        <section className="rounded-2xl bg-[#101014] border border-zinc-800 p-6 space-y-3">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Scale className="w-4 h-4 text-[#D4AF37]" />
            <h2>3. Cancellations & Studio Contact</h2>
          </div>
          <p>
            Pending requests may be cancelled by the customer prior to studio acceptance. For scheduling changes or billing questions, contact{' '}
            <a
              href={`mailto:${settings.contactEmail || 'g03608160@gmail.com'}`}
              className="text-[#D4AF37] hover:underline"
            >
              {settings.contactEmail || 'g03608160@gmail.com'}
            </a>{' '}
            or read our{' '}
            <Link to="/privacy" className="text-[#D4AF37] hover:underline">
              Privacy & Retention Policy
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
};
