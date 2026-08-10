import React, { useState } from 'react';
import { ExternalLink, CheckCircle, Send, RotateCcw } from 'lucide-react';
import { siteData } from '../../config/siteData';

export const KontaktPage: React.FC = () => {
  const [formData, setFormData] = useState({
    navn: '',
    telefon: '',
    epost: '',
    melding: ''
  });
  const [submitted, setSubmitted] = useState(false);
  const [useGoogleFormEmbed, setUseGoogleFormEmbed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.navn || !formData.telefon || !formData.melding) {
      alert('Vennligst fyll ut alle obligatoriske felt (*)');
      return;
    }
    setSubmitted(true);
  };

  const handleReset = () => {
    setFormData({ navn: '', telefon: '', epost: '', melding: '' });
    setSubmitted(false);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-8 py-10 space-y-8 animate-in fade-in duration-300">
      
      {/* Top Toggle for Native vs Google Form Embed */}
      <div className="flex justify-end mb-2">
        <button
          onClick={() => setUseGoogleFormEmbed(!useGoogleFormEmbed)}
          className="text-xs text-neutral-400 hover:text-emerald-400 underline underline-offset-4 flex items-center gap-1 focus:outline-none"
        >
          {useGoogleFormEmbed ? "Vis integrert skjema" : "Åpne i Google Forms / Innebygd iframe"}
        </button>
      </div>

      {useGoogleFormEmbed ? (
        <div className="w-full h-[850px] bg-white rounded-2xl overflow-hidden shadow-2xl border border-neutral-800">
          <iframe
            src={siteData.kontakt.googleFormEmbedUrl}
            title="Google Kontaktskjema"
            className="w-full h-full border-0"
            loading="lazy"
          >
            Laster kontaktskjema...
          </iframe>
        </div>
      ) : (
        /* Native Form matching screenshot #2 */
        <div className="bg-black text-black font-sans space-y-6 max-w-2xl mx-auto">
          
          {/* Main Card Header matching screenshot #2 */}
          <div className="bg-white rounded-2xl p-6 md:p-8 shadow-xl border-t-8 border-cyan-500 space-y-3">
            <h1 className="text-3xl md:text-4xl font-normal text-neutral-900 tracking-tight">
              Kontaktskjema
            </h1>
            <p className="text-neutral-700 text-base">
              Fyll ut kontaktskjema, så hører du fra meg om kort tid
            </p>
            <div className="pt-2 border-t border-neutral-200 text-xs text-neutral-500">
              <p className="text-neutral-800 font-medium">{siteData.kontakt.email}</p>
              <p className="text-red-600 font-medium mt-2">* Indikerer at spørsmålet er obligatorisk</p>
            </div>
          </div>

          {submitted ? (
            <div className="bg-white rounded-2xl p-8 text-center space-y-4 shadow-xl border border-neutral-200">
              <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto" />
              <h2 className="text-2xl font-medium text-neutral-900">Takk for din henvendelse!</h2>
              <p className="text-neutral-600 max-w-md mx-auto">
                Meldingen din er sendt til Svein Sæterbø. Du vil få svar på e-post eller telefon ({formData.telefon}) så snart som mulig.
              </p>
              <div className="pt-4">
                <button
                  onClick={handleReset}
                  className="px-6 py-2.5 bg-neutral-900 text-white rounded-xl text-sm font-medium hover:bg-neutral-800 transition-colors"
                >
                  Send ny melding
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              
              {/* Field 1: Ditt navn */}
              <div className="bg-white rounded-2xl p-6 shadow-md border border-neutral-200 space-y-3">
                <label className="block text-base font-medium text-neutral-900">
                  Ditt navn <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.navn}
                  onChange={(e) => setFormData({ ...formData, navn: e.target.value })}
                  placeholder="Svaret ditt"
                  className="w-full bg-transparent border-b border-neutral-300 focus:border-cyan-600 py-2 text-neutral-900 placeholder-neutral-400 focus:outline-none text-base"
                />
              </div>

              {/* Field 2: Ditt telefonnummer */}
              <div className="bg-white rounded-2xl p-6 shadow-md border border-neutral-200 space-y-3">
                <label className="block text-base font-medium text-neutral-900">
                  Ditt telefonnummer <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={formData.telefon}
                  onChange={(e) => setFormData({ ...formData, telefon: e.target.value })}
                  placeholder="Svaret ditt"
                  className="w-full bg-transparent border-b border-neutral-300 focus:border-cyan-600 py-2 text-neutral-900 placeholder-neutral-400 focus:outline-none text-base"
                />
              </div>

              {/* Field 3: Epost-adresse */}
              <div className="bg-white rounded-2xl p-6 shadow-md border border-neutral-200 space-y-3">
                <label className="block text-base font-medium text-neutral-900">
                  Epost-adresse
                </label>
                <input
                  type="email"
                  value={formData.epost}
                  onChange={(e) => setFormData({ ...formData, epost: e.target.value })}
                  placeholder="Svaret ditt"
                  className="w-full bg-transparent border-b border-neutral-300 focus:border-cyan-600 py-2 text-neutral-900 placeholder-neutral-400 focus:outline-none text-base"
                />
              </div>

              {/* Field 4: Hva kan jeg hjelpe deg med? */}
              <div className="bg-white rounded-2xl p-6 shadow-md border border-neutral-200 space-y-3">
                <label className="block text-base font-medium text-neutral-900">
                  Hva kan jeg hjelpe deg med? <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  value={formData.melding}
                  onChange={(e) => setFormData({ ...formData, melding: e.target.value })}
                  placeholder="Svaret ditt"
                  className="w-full bg-transparent border-b border-neutral-300 focus:border-cyan-600 py-2 text-neutral-900 placeholder-neutral-400 focus:outline-none text-base resize-none"
                />
              </div>

              {/* Bottom Submit Controls matching screenshot #2 */}
              <div className="flex items-center justify-between pt-4">
                <button
                  type="submit"
                  className="px-8 py-3 bg-[#00838f] hover:bg-[#006064] text-white font-medium rounded-lg shadow-md transition-colors flex items-center gap-2 focus:outline-none"
                >
                  <Send className="w-4 h-4" />
                  <span>Send</span>
                </button>

                <div className="flex items-center gap-4">
                  <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-400">
                    <div className="w-32 h-2 bg-emerald-500/80 rounded-full" />
                    <span>Side 1 av 1</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-cyan-400 hover:text-cyan-300 text-sm font-medium flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Tøm skjema</span>
                  </button>
                </div>
              </div>

            </form>
          )}

          {/* Quick Contact Direct Options */}
          <div className="text-center pt-8 border-t border-neutral-900 text-neutral-400 space-y-1">
            <p className="text-sm">Du kan også kontakte Svein direkte på telefon:</p>
            <p className="text-lg font-medium text-white">
              <a href={`tel:+47${siteData.kontakt.phone.replace(/\s/g, '')}`} className="hover:text-emerald-400">
                tlf: {siteData.kontakt.phone}
              </a>
            </p>
          </div>

        </div>
      )}

    </div>
  );
};
