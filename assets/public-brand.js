/* ============================================================
   Multi-Marca Pública (Dra. Ana Maria Jacob & Dra. Rayane Morais)
   Adapta dinamicamente /, /tratamentos/, /anamnese/, /fichas/, /impressao/ e /agendar/
   conforme ?prof=rayane ou ?prof=ana, mantendo 100% da jornada dentro da marca certa.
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
      email: 'contato@anamariajacob.com.br',
      instagramHandle: '@anamariajacob',
      instagramUrl: 'https://www.instagram.com/anamariajacob/',
      homePath: '/',
      aboutHref: '/#ana',
      aboutLabel: 'A Ana',
      hours: 'Segunda a sexta, das 8h às 18h',
      logoRel: '../assets/marca-amj-transparente-1672.png',
      logoAbs: '/assets/marca-amj-transparente-1672.png',
      headerMarkAbs: '/assets/amj-marca-secundaria-20261104.png',
      logoW: 1672,
      logoH: 941,
      accent: '#8B6420',
      formAccent: '#B08A3E',
      line: '#E5D8C7',
      formLine: '#E7D8BE',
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
      email: 'rayanekamila@gmail.com',
      instagramHandle: '@rayanemoraisestetica',
      instagramUrl: 'https://www.instagram.com/rayanemoraisestetica/',
      homePath: '/rayane/',
      aboutHref: '/rayane/#rayane',
      aboutLabel: 'A Dra. Rayane',
      hours: 'Segunda a sexta, das 8h às 13h e das 17h às 21h',
      logoRel: '../assets/marca-rayane-morais-transparente-v1.png',
      logoAbs: '/assets/marca-rayane-morais-transparente-v1.png',
      headerMarkAbs: '/assets/marca-rayane-morais-transparente-v1.png',
      logoW: 1519,
      logoH: 735,
      accent: '#8C6245',
      formAccent: '#8C6245',
      line: '#E4D2BC',
      formLine: '#E4D2BC',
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
    if (!href) return href;
    try {
      const u = new URL(href, 'https://anamariajacob.com.br');
      if (u.origin !== 'https://anamariajacob.com.br') return href;
      if (slug === 'rayane') u.searchParams.set('prof', 'rayane');
      else u.searchParams.delete('prof');
      return href.startsWith('http') ? u.href : (u.pathname + u.search + u.hash);
    } catch (_) {
      return href;
    }
  }

  let activeSlug = detectBrandSlug(document.URL);
  let fetchWrapped = false;

  // Se alguém abrir https://anamariajacob.com.br/?prof=rayane, leva direto ao site oficial /rayane/
  try {
    const cur = new URL(document.URL);
    if (activeSlug === 'rayane' && (cur.pathname === '/' || cur.pathname === '/index.html')) {
      cur.searchParams.delete('prof');
      cur.searchParams.delete('profissional');
      const qs = cur.searchParams.toString();
      window.location.replace('/rayane/' + (qs ? ('?' + qs) : '') + (cur.hash || ''));
      return;
    }
  } catch (_) {
    /* ignora em ambiente de teste */
  }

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

    if (document.body) document.body.dataset.publicBrand = brand.slug;
    document.documentElement.style.setProperty('--dourado', brand.formAccent);
    document.documentElement.style.setProperty('--linha', brand.formLine);
    document.title = 'Ficha de Anamnese — ' + brand.name;

    try {
      if (typeof CONFIG === 'object' && CONFIG) {
        CONFIG.WHATSAPP = brand.whatsapp;
        CONFIG.LOGO_URL = brand.logoRel;
      }
    } catch (_) {
      /* CONFIG isolado */
    }

    if (marcaWrap.style) {
      marcaWrap.style.cssText = brand.slug === 'rayane'
        ? 'position:static;display:block;width:268px;max-width:84vw;aspect-ratio:auto;overflow:visible;margin:0 auto;background:none'
        : '';
    }

    const img = marcaWrap.querySelector('img');
    if (img) {
      img.src = brand.logoRel;
      img.alt = brand.name + ' — ' + brand.subtitle;
      img.setAttribute('width', String(brand.logoW));
      img.setAttribute('height', String(brand.logoH));
      if (img.style) {
        if (brand.slug === 'rayane') {
          img.style.cssText = 'position:static;display:block;width:100%;max-width:268px;height:auto;left:auto;top:auto;margin:0 auto;object-fit:contain;filter:none';
          img.style.maxWidth = '268px';
        } else {
          img.style.cssText = '';
          img.style.maxWidth = '190px';
        }
      }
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
    if (document.body) document.body.dataset.publicBrand = brand.slug;
    document.documentElement.style.setProperty('--gold', brand.accent);
    document.documentElement.style.setProperty('--line', brand.line);

    const headerBrand = document.querySelector('header.header a.brand');
    if (headerBrand) {
      headerBrand.setAttribute('href', brand.homePath);
      headerBrand.setAttribute('aria-label', brand.name + ' — página inicial');
      const hImg = headerBrand.querySelector('img');
      if (hImg) {
        hImg.src = brand.headerMarkAbs;
        hImg.alt = brand.name;
        hImg.style.objectFit = 'contain';
        if (brand.slug === 'rayane') {
          hImg.style.width = 'auto';
          hImg.style.height = '64px';
          hImg.style.maxWidth = '168px';
        } else {
          hImg.style.width = '';
          hImg.style.height = '';
          hImg.style.maxWidth = '';
        }
      }
      const hSpan = headerBrand.querySelector('span');
      if (hSpan) {
        hSpan.innerHTML = brand.name + '<small>' + brand.subtitle + '</small>';
        hSpan.classList.toggle('sr-only', brand.slug === 'rayane');
      }
    }

    const navAbout = document.querySelector('header.header nav a[href="/#ana"], header.header nav a[href="/rayane/#rayane"]');
    if (navAbout) {
      navAbout.setAttribute('href', brand.aboutHref);
      navAbout.textContent = brand.aboutLabel;
    }

    const footer = document.querySelector('footer.footer');
    if (footer) {
      const cols = footer.querySelectorAll(':scope > div');
      if (cols[0]) {
        const fn = cols[0].querySelector('.footer-name');
        if (fn) {
          fn.textContent = brand.name;
          fn.setAttribute('href', brand.homePath);
        }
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
          } else if (href.startsWith('mailto:')) {
            a.href = 'mailto:' + brand.email;
            a.textContent = brand.email;
          }
        });
      }
      const bottom = footer.querySelector('.footer-bottom');
      if (bottom) {
        bottom.innerHTML = brand.slug === 'rayane'
          ? ('© 2026 ' + brand.name + ' · ' + brand.legalName + ' · ' + brand.council + '.<br><span id="privacidade">Informações de saúde devem ser enviadas pelos formulários da clínica. WhatsApp para dúvidas gerais e horários.</span>')
          : '© 2026 Ana Maria Jacob Estética. Ana Maria Costa Jacob Neri.<br><span id="privacidade">Informações de saúde devem ser enviadas pelos formulários da clínica. WhatsApp para dúvidas gerais e horários.</span>';
      }
    }

    document.querySelectorAll('a[href^="/anamnese/"], a[href^="/fichas/"], a[href^="/impressao/"], a[href^="/agendar/"], a[href^="/tratamentos/"]').forEach((a) => {
      const raw = a.getAttribute('href') || '';
      a.setAttribute('href', withProfParam(raw, brand.slug));
    });

    const mobileCta = document.querySelector('a.mobile-contact');
    if (mobileCta) {
      mobileCta.setAttribute('href', withProfParam('/agendar/', brand.slug));
    }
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

    const heroBreadcrumbHome = hero.querySelector('.eyebrow a[href="/"], .eyebrow a[href="/rayane/"]');
    if (heroBreadcrumbHome) heroBreadcrumbHome.setAttribute('href', brand.homePath);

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

  function applyTratamentosPage(brand) {
    const guideHero = document.querySelector('.guide-hero');
    if (!guideHero || activeSlug !== 'rayane') return false;

    applyEditorialHeaderAndFooter(brand);
    document.title = 'Tratamentos | ' + brand.name;

    const homeCrumb = guideHero.querySelector('.eyebrow a[href="/"]');
    if (homeCrumb) homeCrumb.setAttribute('href', brand.homePath);

    const panelImg = guideHero.querySelector('.brand-panel img');
    if (panelImg) {
      panelImg.src = brand.logoAbs;
      panelImg.alt = brand.name + ' — ' + brand.subtitle;
      panelImg.setAttribute('width', String(brand.logoW));
      panelImg.setAttribute('height', String(brand.logoH));
      panelImg.style.width = 'min(240px, 46vw)';
      panelImg.style.height = 'auto';
    }

    const contactWa = document.querySelector('#contato a[href*="wa.me/"]');
    if (contactWa) {
      contactWa.href = 'https://wa.me/' + brand.whatsapp;
    }

    return true;
  }

  function applyAgendarPage(brand) {
    const bookingBrand = document.querySelector('.booking-brand img');
    if (!bookingBrand) return false;
    if (brand.slug !== 'rayane') return true;

    applyEditorialHeaderAndFooter(brand);
    document.title = 'Solicitar avaliação | ' + brand.name;
    bookingBrand.src = brand.logoRel;
    bookingBrand.alt = brand.name + ' — ' + brand.subtitle;
    bookingBrand.setAttribute('width', String(brand.logoW));
    bookingBrand.setAttribute('height', String(brand.logoH));
    bookingBrand.style.width = 'min(100%, 268px)';
    bookingBrand.style.aspectRatio = 'auto';
    bookingBrand.style.height = 'auto';
    const wrap = bookingBrand.closest('.booking-brand');
    if (wrap) wrap.setAttribute('aria-label', brand.name);
    const formShell = document.querySelector('.booking-form-shell');
    if (formShell) formShell.style.borderTopColor = brand.accent;

    const waBtn = document.getElementById('agendamento-whatsapp');
    if (waBtn) waBtn.href = 'https://wa.me/' + brand.whatsapp;

    const socialCard = document.querySelector('.booking-social-card');
    if (socialCard) {
      const eyebrow = socialCard.querySelector('.eyebrow');
      if (eyebrow) eyebrow.textContent = 'ACOMPANHE A DRA. RAYANE';
      const p = socialCard.querySelector('p:not(.eyebrow)');
      if (p) {
        p.innerHTML = 'Siga <strong>' + brand.instagramHandle + '</strong> para conhecer o atendimento e acompanhar orientações sobre harmonização facial e estética regenerativa.';
      }
      const igLink = socialCard.querySelector('a[href*="instagram.com"]');
      if (igLink) igLink.href = brand.instagramUrl;
    }
    return true;
  }

  function init() {
    const brand = BRANDS[activeSlug] || BRANDS.ana;
    if (applyAnamnesePage(brand)) return;
    if (applyFichasAndImpressao(brand)) return;
    if (applyTratamentosPage(brand)) return;
    applyAgendarPage(brand);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
