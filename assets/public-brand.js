/* ============================================================
   Multi-Marca Pública (Dra. Ana Maria Jacob & Dra. Rayane Morais)
   Adapta dinamicamente /anamnese/, /fichas/, /impressao/ e /agendar/
   conforme ?prof=rayane ou ?prof=ana, sem quebrar CSP nem hashes.
   ============================================================ */
(() => {
  'use strict';

  const BRANDS = Object.freeze({
    ana: Object.freeze({
      slug: 'ana',
      id: 'amj-principal',
      shortTitle: 'Dra. Ana',
      name: 'Dra. Ana Maria Jacob',
      legalName: 'Ana Maria Costa Jacob',
      subtitle: 'ESTÉTICA AVANÇADA',
      council: 'CRF/MG 40880',
      roleCouncil: 'Farmacêutica · CRF/MG 40880',
      whatsapp: '5531995844803',
      whatsappDisplay: '(31) 99584-4803',
      instagramHandle: '@anamariajacob',
      instagramUrl: 'https://www.instagram.com/anamariajacob/',
      hours: 'Segunda a sexta, das 8h às 18h',
      logoRel: '../assets/marca-amj-transparente-1672.png',
      logoAbs: '/assets/marca-amj-transparente-1672.png',
      headerMarkAbs: '/assets/amj-marca-secundaria-20261104.png',
      logoW: 1672,
      logoH: 941,
      accent: '#B08A3E',
      line: '#E7D8BE',
      senderLabel: 'da clínica Dra. Ana Maria Jacob',
    }),
    rayane: Object.freeze({
      slug: 'rayane',
      id: 'prof-rayane-morais',
      shortTitle: 'Dra. Rayane',
      name: 'Dra. Rayane Morais',
      legalName: 'Rayane Kamila Morais',
      subtitle: 'ESTÉTICA REGENERATIVA',
      council: 'COREN/MG 503.414',
      roleCouncil: 'Enfermeira Esteta · COREN/MG 503.414',
      whatsapp: '5531995179545',
      whatsappDisplay: '(31) 99517-9545',
      instagramHandle: '@rayanemoraisestetica',
      instagramUrl: 'https://www.instagram.com/rayanemoraisestetica/',
      hours: 'Segunda a sexta, das 8h às 13h e das 17h às 21h',
      logoRel: '../assets/marca-rayane-morais-transparente-v1.png',
      logoAbs: '/assets/marca-rayane-morais-transparente-v1.png',
      headerMarkAbs: '/assets/marca-rayane-morais-transparente-v1.png',
      logoW: 1519,
      logoH: 735,
      accent: '#8C6245',
      line: '#E4D2BC',
      senderLabel: 'do atendimento da Dra. Rayane Morais',
    }),
  });

  function detectBrandSlug(rawUrl) {
    try {
      const u = new URL(rawUrl || document.URL || 'https://anamariajacob.com.br/');
      const p = (u.searchParams.get('prof') || u.searchParams.get('profissional') || '').trim().toLowerCase();
      if (p === 'rayane' || p === 'prof-rayane-morais' || p.includes('rayane')) return 'rayane';
      const h = (u.hash || '').replace(/^#/, '');
      if (h) {
        const hp = new URLSearchParams(h);
        const hv = (hp.get('prof') || hp.get('profissional') || '').trim().toLowerCase();
        if (hv === 'rayane' || hv === 'prof-rayane-morais' || hv.includes('rayane')) return 'rayane';
      }
    } catch (_) {
      /* fallback padrão */
    }
    return 'ana';
  }

  function withProfParam(href, slug) {
    if (!href || slug !== 'rayane') return href;
    try {
      const u = new URL(href, 'https://anamariajacob.com.br');
      if (u.origin !== 'https://anamariajacob.com.br') return href;
      u.searchParams.set('prof', 'rayane');
      return href.startsWith('http') ? u.href : (u.pathname + u.search + u.hash);
    } catch (_) {
      return href;
    }
  }

  let activeSlug = detectBrandSlug(document.URL);
  let fetchWrapped = false;

  function installAnamneseFetchInterceptor() {
    if (fetchWrapped || typeof window === 'undefined' || typeof window.fetch !== 'function') return;
    fetchWrapped = true;
    const origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      try {
        const urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
        if (urlStr.includes('/functions/v1/anamnese-submit') && init && typeof init.body === 'string') {
          const parsed = JSON.parse(init.body);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            parsed.profissional = BRANDS[activeSlug].id;
            init = Object.assign({}, init, { body: JSON.stringify(parsed) });
          }
        }
      } catch (_) {
        /* preserva envio original */
      }
      return origFetch(input, init);
    };
  }

  function applyAnamnesePage(brand) {
    const marcaWrap = document.getElementById('marca');
    const telaFim = document.getElementById('tela-fim');
    if (!marcaWrap || !telaFim) return false;

    document.documentElement.style.setProperty('--dourado', brand.accent);
    document.documentElement.style.setProperty('--linha', brand.line);
    document.title = 'Ficha de Anamnese — ' + brand.name;

    try {
      if (typeof CONFIG === 'object' && CONFIG) {
        CONFIG.WHATSAPP = brand.whatsapp;
        CONFIG.LOGO_URL = brand.logoRel;
      }
    } catch (_) {
      /* CONFIG isolado */
    }

    const img = marcaWrap.querySelector('img');
    if (img) {
      img.src = brand.logoRel;
      img.alt = brand.name + ' — ' + brand.subtitle;
      img.setAttribute('width', String(brand.logoW));
      img.setAttribute('height', String(brand.logoH));
      img.style.maxWidth = brand.slug === 'rayane' ? '220px' : '190px';
    }

    const peleLegenda = document.querySelector('.passo[data-nome="Pele"] .legenda');
    if (peleLegenda) {
      peleLegenda.textContent = 'Isso ajuda a ' + brand.shortTitle + ' a preparar o atendimento antes de você chegar.';
    }

    const notas = document.querySelectorAll('.passo[data-nome="Assinatura"] .nota');
    notas.forEach((nota) => {
      if (nota.textContent && nota.textContent.includes('13.709/2018')) {
        nota.innerHTML =
          '<strong>Uso dos meus dados.</strong> Autorizo o tratamento dos meus dados pessoais e de saúde por ' +
          brand.legalName + ', ' + brand.council +
          ', conforme a Lei nº 13.709/2018, para prestação segura do atendimento, cumprimento de obrigações legais e defesa de direitos. Guarda por 20 anos. Os dados não são vendidos nem cedidos para fins comerciais. Posso pedir acesso, correção ou eliminação pelo WhatsApp ' +
          brand.whatsappDisplay + '. <strong>Esta ficha não autoriza uso de imagem</strong>, que tem documento próprio.';
      }
    });

    const footer = document.querySelector('footer');
    if (footer) {
      footer.textContent = brand.name + ' · ' + brand.legalName + ' · ' + brand.roleCouncil;
    }

    installAnamneseFetchInterceptor();
    return true;
  }

  function applyEditorialHeaderAndFooter(brand) {
    const headerBrand = document.querySelector('header.header a.brand');
    if (headerBrand) {
      headerBrand.setAttribute('aria-label', brand.name + ' — página inicial');
      const hImg = headerBrand.querySelector('img');
      if (hImg && brand.slug === 'rayane') {
        hImg.src = brand.headerMarkAbs;
        hImg.alt = brand.name;
        hImg.style.objectFit = 'contain';
      }
      const hSpan = headerBrand.querySelector('span');
      if (hSpan) {
        hSpan.innerHTML = brand.name + '<small>' + brand.subtitle + '</small>';
      }
    }

    const footer = document.querySelector('footer.footer');
    if (footer) {
      const cols = footer.querySelectorAll(':scope > div');
      if (cols[0]) {
        const fn = cols[0].querySelector('.footer-name');
        if (fn) fn.textContent = brand.name;
        const ps = cols[0].querySelectorAll('p');
        if (ps[0]) ps[0].textContent = brand.roleCouncil;
        if (ps[2]) ps[2].innerHTML = brand.hours + '<br>Atendimento com hora marcada.';
      }
      if (cols[1]) {
        const links = cols[1].querySelectorAll('a');
        links.forEach((a) => {
          const href = a.getAttribute('href') || '';
          if (href.includes('wa.me/')) {
            a.href = 'https://wa.me/' + brand.whatsapp;
            a.textContent = 'WhatsApp · ' + brand.whatsappDisplay + ' ↗';
          } else if (href.includes('instagram.com/')) {
            a.href = brand.instagramUrl;
            a.textContent = 'Instagram · ' + brand.instagramHandle + ' ↗';
          }
        });
      }
      const bottom = footer.querySelector('.footer-bottom');
      if (bottom && brand.slug === 'rayane') {
        bottom.innerHTML = '© 2026 ' + brand.name + ' · ' + brand.legalName + ' · ' + brand.council + '.<br><span id="privacidade">Informações de saúde devem ser enviadas pelos formulários da clínica. WhatsApp para dúvidas gerais e horários.</span>';
      }
    }

    document.querySelectorAll('a[href="/anamnese/"], a[href^="/anamnese/?"], a[href="/fichas/"], a[href^="/fichas/?"], a[href="/impressao/"], a[href^="/impressao/?"], a[href="/agendar/"], a[href^="/agendar/?"]').forEach((a) => {
      const baseHref = (a.getAttribute('href') || '').split('?')[0];
      a.setAttribute('href', brand.slug === 'rayane' ? withProfParam(baseHref, 'rayane') : baseHref);
    });
  }

  function injectBrandPillBar(container, onSwitch) {
    if (!container || document.querySelector('[data-public-brand-bar]')) return;
    const bar = document.createElement('div');
    bar.setAttribute('data-public-brand-bar', 'true');
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Selecionar profissional responsável');
    bar.style.cssText = 'display:inline-flex;flex-wrap:wrap;gap:8px;margin:14px 0 4px;padding:5px;border:1px solid rgba(176,138,62,.32);border-radius:999px;background:#fffdf9';
    ['ana', 'rayane'].forEach((slug) => {
      const b = BRANDS[slug];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.brandChoice = slug;
      btn.textContent = b.name;
      const active = slug === activeSlug;
      btn.setAttribute('aria-pressed', String(active));
      btn.style.cssText = 'border:0;border-radius:999px;padding:8px 16px;font:500 13px/1.3 Poppins,system-ui,sans-serif;cursor:pointer;transition:all .15s;' +
        (active ? ('background:' + b.accent + ';color:#fff') : 'background:transparent;color:#5c5149');
      btn.addEventListener('click', () => onSwitch(slug));
      bar.appendChild(btn);
    });
    container.appendChild(bar);
  }

  function updatePillBarStyles() {
    document.querySelectorAll('[data-public-brand-bar] [data-brand-choice]').forEach((btn) => {
      const slug = btn.dataset.brandChoice;
      const b = BRANDS[slug];
      const active = slug === activeSlug;
      btn.setAttribute('aria-pressed', String(active));
      btn.style.background = active ? b.accent : 'transparent';
      btn.style.color = active ? '#fff' : '#5c5149';
    });
  }

  function applyFichasAndImpressao(brand) {
    const hero = document.querySelector('.fichas-hero');
    if (!hero) return false;

    applyEditorialHeaderAndFooter(brand);
    const isImpressao = Boolean(document.querySelector('.impressao-grid'));
    document.title = (isImpressao ? 'Fichas para imprimir | ' : 'Minhas fichas | ') + brand.name;

    const passos = document.querySelectorAll('.fichas-passos li small');
    if (passos[1]) {
      passos[1].textContent = 'A ' + brand.shortTitle + ' envia pelo WhatsApp, só o indicado para você.';
    }
    const whatsP = document.querySelector('.ficha-whats p');
    if (whatsP) {
      whatsP.textContent = 'Depois da avaliação, a ' + brand.shortTitle + ' envia o termo do procedimento indicado para você, com um link pessoal. É só abrir, ler com calma, responder poucas perguntas e assinar pelo celular. Você não precisa repetir o que já respondeu na anamnese.';
    }
    const whatsLink = document.querySelector('.ficha-whats a.text-link');
    if (whatsLink) {
      whatsLink.href = 'https://wa.me/' + brand.whatsapp + '?text=' + encodeURIComponent('Olá! Já preenchi minha ficha de anamnese com a ' + brand.name + '. Pode me enviar o termo do meu procedimento?');
    }
    const notas = document.querySelectorAll('.fichas-notas > div');
    if (notas[0]) {
      const paperWa = notas[0].querySelector('a[href*="wa.me/"]');
      if (paperWa) {
        paperWa.href = 'https://wa.me/' + brand.whatsapp + '?text=' + encodeURIComponent('Olá! Prefiro preencher minhas fichas de atendimento com a ' + brand.name + ' em papel.');
      }
    }
    if (notas[1]) {
      const p = notas[1].querySelector('p');
      if (p) {
        p.textContent = 'As fichas vão direto para a área privada da clínica. Só a ' + brand.shortTitle + ' e a equipe autorizada têm acesso. Não envie informações de saúde pelo WhatsApp: use sempre estes formulários.';
      }
    }

    document.querySelectorAll('.impressao-card').forEach((card) => {
      const title = (card.querySelector('h2')?.textContent || 'Documento').trim();
      const pdfHref = card.querySelector('a.button')?.getAttribute('href') || '';
      const wa = card.querySelector('a.text-link[href*="wa.me/"]');
      if (wa && pdfHref) {
        const fichasUrl = brand.slug === 'rayane'
          ? 'https://anamariajacob.com.br/fichas/?prof=rayane'
          : 'https://anamariajacob.com.br/fichas/';
        const msg = 'Olá! Aqui é ' + brand.senderLabel + '. Segue a versão para imprimir do documento "' + title + '":\nhttps://anamariajacob.com.br' + pdfHref + '\n\nSe preferir, preencha pelo celular: ' + fichasUrl;
        wa.href = 'https://wa.me/?text=' + encodeURIComponent(msg);
      }
    });

    injectBrandPillBar(hero, (nextSlug) => {
      activeSlug = nextSlug;
      try {
        const u = new URL(document.URL);
        if (nextSlug === 'rayane') u.searchParams.set('prof', 'rayane');
        else u.searchParams.delete('prof');
        window.history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch (_) {
        /* ambiente sem history */
      }
      applyFichasAndImpressao(BRANDS[activeSlug]);
      updatePillBarStyles();
    });

    return true;
  }

  function applyAgendarPage(brand) {
    const bookingBrand = document.querySelector('.booking-brand img');
    if (!bookingBrand) return false;
    applyEditorialHeaderAndFooter(brand);
    if (brand.slug === 'rayane') {
      document.title = 'Solicitar avaliação | ' + brand.name;
      bookingBrand.src = brand.logoRel;
      bookingBrand.alt = brand.name + ' — ' + brand.subtitle;
      bookingBrand.setAttribute('width', String(brand.logoW));
      bookingBrand.setAttribute('height', String(brand.logoH));
      const wrap = bookingBrand.closest('.booking-brand');
      if (wrap) wrap.setAttribute('aria-label', brand.name);
    }
    return true;
  }

  function init() {
    const brand = BRANDS[activeSlug] || BRANDS.ana;
    if (applyAnamnesePage(brand)) return;
    if (applyFichasAndImpressao(brand)) return;
    applyAgendarPage(brand);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
