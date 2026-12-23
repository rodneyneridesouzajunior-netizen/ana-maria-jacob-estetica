/* ============================================================
   Automação de Tráfego Pago & Bio Instagram nos Cartões Digitais
   (/cartao/ da Dra. Ana Maria Jacob e /rayane/cartao/ da Dra. Rayane Morais)
   - Captura parâmetros de anúncio (utm_source, utm_medium, utm_campaign, utm_content, interesse)
   - Preenche mensagem automática inteligente no botão de WhatsApp (paciente não cai em tela vazia)
   - Propaga UTMs e interesse para o botão de Agendar (/agendar/) e Site, alimentando o CRM
   ============================================================ */
(() => {
  'use strict';

  const INTEREST_NAMES = Object.freeze({
    avaliacao_sem_procedimento: 'uma avaliação individual',
    preenchimento_facial: 'avaliação para Preenchimento facial',
    skinbooster: 'avaliação para Skinbooster',
    toxina_botulinica: 'avaliação para Toxina botulínica',
    fios_pdo: 'avaliação para Fios de PDO',
    intradermoterapia_facial: 'avaliação para Intradermoterapia facial',
    intradermoterapia_capilar: 'avaliação para Intradermoterapia capilar',
    peeling: 'avaliação para Peeling',
    microagulhamento_facial: 'avaliação para Microagulhamento facial',
    microagulhamento_capilar: 'avaliação para Microagulhamento capilar',
    harmonizacao_facial: 'avaliação para Harmonização facial',
    aplicacao_intramuscular: 'avaliação para Aplicação intramuscular',
    retorno_acompanhamento: 'retorno e acompanhamento',
  });

  const clean = (v) => String(v == null ? '' : v).trim();
  const sanitizeTag = (v) => clean(v).replace(/[^\p{L}\p{N}_.\-\s/]/gu, '').slice(0, 64);

  function buildCardAutomation(rawUrl, opts = {}) {
    const isRayane = Boolean(opts.isRayane);
    const doctorLabel = isRayane ? 'Dra. Rayane Morais' : 'Dra. Ana Maria Jacob';
    const whatsappDigits = isRayane ? '5531995179545' : '5531995844803';
    const baseAgendar = isRayane
      ? 'https://anamariajacob.com.br/agendar/?prof=rayane'
      : 'https://anamariajacob.com.br/agendar/';
    const baseSite = isRayane
      ? 'https://anamariajacob.com.br/rayane/'
      : 'https://anamariajacob.com.br/';

    let params;
    try {
      params = new URL(rawUrl || 'https://anamariajacob.com.br/cartao/').searchParams;
    } catch (_) {
      params = new URLSearchParams();
    }

    const utmSource = sanitizeTag(params.get('utm_source'));
    const utmMedium = sanitizeTag(params.get('utm_medium'));
    const utmCampaign = sanitizeTag(params.get('utm_campaign'));
    const utmContent = sanitizeTag(params.get('utm_content'));
    const rawInteresse = clean(params.get('interesse'));
    const interesse = Object.prototype.hasOwnProperty.call(INTEREST_NAMES, rawInteresse) ? rawInteresse : '';
    const isPaidAd = Boolean(utmCampaign || /cpc|paid|ads|patrocinad/i.test(utmMedium));

    const topicText = interesse ? INTEREST_NAMES[interesse] : 'uma avaliação individual';
    const originIntro = isPaidAd
      ? 'Vim pelo anúncio no Instagram'
      : (utmSource ? ('Vim pelo ' + utmSource) : 'Vim pelo cartão do Instagram');

    const waLines = [
      'Olá! ' + originIntro + ' e gostaria de conversar sobre ' + topicText + ' com a ' + doctorLabel + '.',
    ];
    if (utmCampaign) {
      waLines.push('Ref.: ' + [utmCampaign, utmContent].filter(Boolean).join(' · '));
    }

    const whatsappHref = 'https://wa.me/' + whatsappDigits + '?text=' + encodeURIComponent(waLines.join('\n'));

    const forwardTo = (targetBase, includeInterest) => {
      try {
        const dest = new URL(targetBase);
        if (utmSource) dest.searchParams.set('utm_source', utmSource);
        else dest.searchParams.set('utm_source', 'instagram_cartao');
        if (utmMedium) dest.searchParams.set('utm_medium', utmMedium);
        if (utmCampaign) dest.searchParams.set('utm_campaign', utmCampaign);
        if (utmContent) dest.searchParams.set('utm_content', utmContent);
        if (includeInterest && interesse) {
          dest.searchParams.set('interesse', interesse);
          dest.searchParams.set('primeira_visita', 'primeira_avaliacao');
        }
        return dest.href;
      } catch (_) {
        return targetBase;
      }
    };

    return {
      whatsappHref,
      agendarHref: forwardTo(baseAgendar, true),
      siteHref: (utmSource || utmCampaign) ? forwardTo(baseSite, false) : baseSite,
    };
  }

  if (typeof window !== 'undefined') {
    window.AMJCartaoAds = Object.freeze({ buildCardAutomation });
  }

  function applyDom() {
    if (typeof document === 'undefined') return;
    const path = (typeof location !== 'undefined' && location.pathname) || '';
    const isRayane = path.includes('/rayane/');
    const links = buildCardAutomation(document.URL, { isRayane });

    const waEl = document.querySelector('a.card-link-whatsapp, a[href*="wa.me/"]');
    if (waEl) waEl.setAttribute('href', links.whatsappHref);

    const agEl = document.querySelector('a.card-link-agendar, a[href*="/agendar/"]');
    if (agEl) agEl.setAttribute('href', links.agendarHref);

    const siteEl = document.querySelector('a.card-link-site, a[href$="anamariajacob.com.br/"], a[href$="/rayane/"]');
    if (siteEl) siteEl.setAttribute('href', links.siteHref);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', applyDom, { once: true });
    } else {
      applyDom();
    }
  }
})();
