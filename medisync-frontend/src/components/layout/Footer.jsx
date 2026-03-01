import { Github, Instagram, Phone, Twitter } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="mt-10 bg-gray-950">
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <h3 className="text-lg font-bold text-white">KlugMed</h3>
            <p className="mt-2 text-sm text-gray-300">
              {t('footer.tagline')}
            </p>
            <div className="mt-4 flex gap-3 text-gray-300">
              <a href="#" aria-label="Github" className="hover:text-white transition-colors">
                <Github className="h-5 w-5" />
              </a>
              <a href="#" aria-label="Twitter" className="hover:text-white transition-colors">
                <Twitter className="h-5 w-5" />
              </a>
              <a href="#" aria-label="Instagram" className="hover:text-white transition-colors">
                <Instagram className="h-5 w-5" />
              </a>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wide text-gray-100">
              {t('footer.quickLinks')}
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-gray-300">
              <li>
                <Link to="/" className="rounded px-2 py-1 hover:text-white hover:bg-white/10 transition-colors">{t('footer.home')}</Link>
              </li>
              <li>
                <Link to="/medicines" className="rounded px-2 py-1 hover:text-white hover:bg-white/10 transition-colors">{t('footer.medicines')}</Link>
              </li>
              <li>
                <Link to="/about" className="rounded px-2 py-1 hover:text-white hover:bg-white/10 transition-colors">{t('footer.about')}</Link>
              </li>
              <li>
                <Link to="/contact" className="rounded px-2 py-1 hover:text-white hover:bg-white/10 transition-colors">{t('footer.contact')}</Link>
              </li>
              <li>
                <Link to="/email-send" className="rounded px-2 py-1 hover:text-white hover:bg-white/10 transition-colors">{t('footer.emailSender')}</Link>
              </li>
              <li>
                <Link to="/endpoints" className="rounded px-2 py-1 hover:text-white hover:bg-white/10 transition-colors">{t('footer.apiEndpoints')}</Link>
              </li>
              <li>
                <Link to="/endpoints/terminal-health" className="rounded px-2 py-1 hover:text-white hover:bg-white/10 transition-colors">{t('footer.terminalHealth')}</Link>
              </li>
              <li>
                <Link to="/langfuse-langchain" className="rounded px-2 py-1 hover:text-white hover:bg-white/10 transition-colors">{t('footer.agentWorkflow')}</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wide text-gray-100">
              {t('footer.services')}
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-gray-300">
              <li className="hover:text-white cursor-default">{t('footer.orderMedicines')}</li>
              <li className="hover:text-white cursor-default">{t('footer.prescriptions')}</li>
              <li className="hover:text-white cursor-default">{t('footer.refillReminders')}</li>
              <li className="hover:text-white cursor-default">{t('footer.aiSupport')}</li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold uppercase tracking-wide text-gray-100">
              {t('footer.contactTitle')}
            </h4>
            <p className="mt-3 text-sm text-gray-300">
              123 KlugMed Street
              <br />
              Mumbai, India
            </p>
            <p className="mt-2 text-sm text-gray-300">
              Phone: +91-90000-00000
              <br />
              Email: support@klugmed.com
            </p>
            <button
              type="button"
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-green-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-green-400 transition-colors"
            >
              <Phone className="h-4 w-4" />
              {t('footer.whatsappUs')}
            </button>
          </div>
        </div>
      </div>
      <div className="border-t border-gray-700 bg-gray-950 px-4 py-3 text-center text-xs text-gray-400">
        {t('footer.copyright')} ·{' '}
        <button type="button" className="underline underline-offset-2 text-white hover:text-gray-300">
          {t('footer.privacyPolicy')}
        </button>{' '}
        ·{' '}
        <button type="button" className="underline underline-offset-2 text-white hover:text-gray-300">
          {t('footer.termsOfService')}
        </button>
      </div>
    </footer>
  );
}


