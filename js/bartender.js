// Bartender services - testimonials, nav, contact
(function(){
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scrollMode = () => reduceMotion.matches ? 'auto' : 'smooth';

  function setupAutoCarousel(track, options){
    const { interval, getIndex, goTo, count, threshold = 0.25 } = options;
    if(!track || count < 2) return () => {};
    const controller = new AbortController();
    let timer = null;
    let visible = false;
    let paused = false;
    let observer = null;

    const canRun = () => !reduceMotion.matches && visible && !paused && !document.hidden;
    const stop = () => {
      if(timer){
        window.clearInterval(timer);
        timer = null;
      }
    };
    const start = () => {
      if(timer || !canRun()) return;
      timer = window.setInterval(() => {
        if(!canRun()) return;
        goTo((getIndex() + 1) % count);
      }, interval);
    };
    const pause = () => {
      paused = true;
      stop();
    };
    const resume = () => {
      paused = false;
      start();
    };
    const onVisibilityChange = () => {
      if(document.hidden) stop();
      else start();
    };
    const onReduceMotionChange = () => {
      if(reduceMotion.matches) stop();
      else start();
    };

    track.addEventListener('pointerenter', (event) => {
      if(event.pointerType === 'mouse') pause();
    }, { signal: controller.signal });
    track.addEventListener('pointerleave', (event) => {
      if(event.pointerType === 'mouse') resume();
    }, { signal: controller.signal });
    track.addEventListener('pointerdown', pause, { signal: controller.signal });
    track.addEventListener('pointerup', resume, { signal: controller.signal });
    track.addEventListener('pointercancel', resume, { signal: controller.signal });
    track.addEventListener('touchstart', pause, { signal: controller.signal, passive: true });
    track.addEventListener('touchend', resume, { signal: controller.signal, passive: true });
    track.addEventListener('touchcancel', resume, { signal: controller.signal, passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange, { signal: controller.signal });
    if(reduceMotion.addEventListener) reduceMotion.addEventListener('change', onReduceMotionChange, { signal: controller.signal });
    else if(reduceMotion.addListener) reduceMotion.addListener(onReduceMotionChange);

    if('IntersectionObserver' in window){
      observer = new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if(visible) start();
        else stop();
      }, { threshold });
      observer.observe(track);
    } else {
      visible = true;
      start();
    }

    return () => {
      controller.abort();
      stop();
      if(observer) observer.disconnect();
      if(reduceMotion.removeListener) reduceMotion.removeListener(onReduceMotionChange);
    };
  }

  // NAV burger
  const burger = document.getElementById('navBurger');
  const links = document.getElementById('navLinks');
  if(burger && links){
    burger.addEventListener('click', ()=> links.classList.toggle('open'));
    links.querySelectorAll('a').forEach(a=> a.addEventListener('click', ()=> links.classList.remove('open')));
  }
  // Nav scroll bg
  const nav = document.getElementById('nav');
  window.addEventListener('scroll', ()=>{
    if(window.scrollY > 40) nav.style.boxShadow = '0 4px 20px var(--shadow)';
    else nav.style.boxShadow = 'none';
  });

  // Smooth scroll
  document.querySelectorAll('a[href^="#"]').forEach(a=>{
    a.addEventListener('click', e=>{
      const id = a.getAttribute('href');
      if(id.length>1){
        const el = document.querySelector(id);
        if(el){ e.preventDefault(); el.scrollIntoView({behavior: scrollMode(), block:'start'}); }
      }
    });
  });

  // Hero background slideshow
  const heroSlides = [...document.querySelectorAll('.hero__slide')];
  const heroSection = document.getElementById('hero');
  if (heroSlides.length > 1) {
    const HERO_INTERVAL = 6500;
    let heroIndex = 0;
    let heroTimer = null;
    let heroVisible = true;

    const showHeroSlide = (index) => {
      heroSlides.forEach((slide, i) => slide.classList.toggle('is-active', i === index));
    };
    const preloadHeroSlide = (index) => {
      const slide = heroSlides[index];
      if (!slide) return;
      const img = new Image();
      img.src = slide.currentSrc || slide.src;
    };
    const nextHeroSlide = () => {
      heroIndex = (heroIndex + 1) % heroSlides.length;
      showHeroSlide(heroIndex);
      preloadHeroSlide((heroIndex + 1) % heroSlides.length);
    };
    const startHero = () => {
      if (heroTimer || reduceMotion.matches || !heroVisible || document.hidden) return;
      heroTimer = window.setInterval(() => {
        if (document.hidden || !heroVisible) return;
        nextHeroSlide();
      }, HERO_INTERVAL);
    };
    const stopHero = () => {
      if (heroTimer) {
        window.clearInterval(heroTimer);
        heroTimer = null;
      }
    };
    const preloadHero = () => {
      preloadHeroSlide(1);
    };

    if ('IntersectionObserver' in window && heroSection) {
      new IntersectionObserver((entries) => {
        heroVisible = entries[0].isIntersecting;
        if (heroVisible) startHero();
        else stopHero();
      }, { threshold: 0.05 }).observe(heroSection);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopHero();
      else startHero();
    });

    const onReduceMotionChange = () => {
      if (reduceMotion.matches) {
        stopHero();
        heroIndex = 0;
        showHeroSlide(0);
      } else {
        startHero();
      }
    };
    if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', onReduceMotionChange);
    else if (reduceMotion.addListener) reduceMotion.addListener(onReduceMotionChange);

    if (reduceMotion.matches) {
      showHeroSlide(0);
    } else {
      if (window.requestIdleCallback) window.requestIdleCallback(preloadHero);
      else window.setTimeout(preloadHero, 1200);
      startHero();
    }
  }

  // Hero rotating phrases
  const heroTitle = document.getElementById('heroTitle');
  const heroTitleInner = document.getElementById('heroTitleInner');
  const heroTitleLine1 = document.getElementById('heroTitleLine1');
  const heroTitleLine2 = document.getElementById('heroTitleLine2');
  const heroTypedText = document.getElementById('heroTypedText');
  if(heroTitle && heroTitleInner && heroTitleLine1 && heroTitleLine2 && heroTypedText){
    const heroPhrases = [
      { title: ['Tu evento,', 'nuestra barra'], description: 'Bartenders uniformados, insumos premium y 29 cócteles y mocktails.' },
      { title: ['Tu fiesta,', 'nuestro arte'], description: 'Cócteles de autor y mocktails para cada momento.' },
      { title: ['Tu momento,', 'nuestra magia'], description: 'Tú pones el motivo, nosotros la experiencia.' },
      { title: ['Tu historia,', 'nuestro brindis'], description: 'Barra profesional en Juliaca, Puno y todo el sur.' },
      { title: ['Tu celebración,', 'nuestra barra'], description: 'Montaje, cristalería y atención de principio a fin.' },
      { title: ['Brindemos', 'juntos'], description: 'Del primer cóctel al último invitado, nos encargamos de todo.' },
      { title: ['Cócteles que', 'cuentan historias'], description: 'Recetas de autor, presentación impecable y sabores para recordar.' },
      { title: ['El brindis que', 'tu evento merece'], description: 'Cócteles y mocktails para una noche inolvidable.' }
    ];
    const TYPE_DELAY = 34;
    const ERASE_DELAY = 18;
    const HOLD_DELAY = 2200;
    const TITLE_DELAY = 450;
    let phraseIndex = 0;
    let phraseToken = 0;
    let phraseVisible = false;
    let typeTimer = null;
    let eraseTimer = null;
    let holdTimer = null;
    let titleTimer = null;

    const clearPhraseTimers = () => {
      [typeTimer, eraseTimer, holdTimer, titleTimer].forEach((timer) => {
        if(timer) window.clearTimeout(timer);
      });
      typeTimer = eraseTimer = holdTimer = titleTimer = null;
    };
    const setHeroTitle = (lines) => {
      heroTitleLine1.textContent = lines[0];
      heroTitleLine2.textContent = lines[1];
      heroTitle.setAttribute('aria-label', lines.join(' '));
    };
    const typeHeroDescription = (text, token, onDone) => {
      let i = 0;
      heroTypedText.textContent = '';
      const tick = () => {
        if(token !== phraseToken) return;
        i++;
        heroTypedText.textContent = text.slice(0, i);
        if(i < text.length) typeTimer = window.setTimeout(tick, TYPE_DELAY);
        else onDone();
      };
      typeTimer = window.setTimeout(tick, TYPE_DELAY);
    };
    const eraseHeroDescription = (text, token, onDone) => {
      let i = text.length;
      const tick = () => {
        if(token !== phraseToken) return;
        i--;
        heroTypedText.textContent = text.slice(0, Math.max(0, i));
        if(i > 0) eraseTimer = window.setTimeout(tick, ERASE_DELAY);
        else onDone();
      };
      eraseTimer = window.setTimeout(tick, ERASE_DELAY);
    };
    const showNextPhrase = (token) => {
      if(token !== phraseToken) return;
      phraseIndex = (phraseIndex + 1) % heroPhrases.length;
      const phrase = heroPhrases[phraseIndex];
      heroTitleInner.classList.remove('is-entering');
      heroTitleInner.classList.add('is-leaving');
      titleTimer = window.setTimeout(() => {
        if(token !== phraseToken) return;
        setHeroTitle(phrase.title);
        heroTitleInner.classList.remove('is-leaving');
        heroTitleInner.classList.add('is-entering');
        void heroTitleInner.offsetWidth;
        heroTitleInner.classList.remove('is-entering');
        typeHeroDescription(phrase.description, token, () => {
          holdTimer = window.setTimeout(() => {
            if(token !== phraseToken) return;
            eraseHeroDescription(phrase.description, token, () => {
              if(token !== phraseToken) return;
              showNextPhrase(token);
            });
          }, HOLD_DELAY);
        });
      }, TITLE_DELAY);
    };
    const startPhrases = () => {
      if(!phraseVisible || document.hidden) return;
      phraseToken++;
      const token = phraseToken;
      clearPhraseTimers();
      phraseIndex = 0;
      setHeroTitle(heroPhrases[0].title);
      heroTitleInner.classList.remove('is-leaving', 'is-entering');
      heroTypedText.textContent = '';
      if(reduceMotion.matches){
        heroTypedText.textContent = heroPhrases[0].description;
        return;
      }
      typeTimer = window.setTimeout(() => {
        if(token !== phraseToken) return;
        typeHeroDescription(heroPhrases[0].description, token, () => {
          holdTimer = window.setTimeout(() => {
            if(token !== phraseToken) return;
            eraseHeroDescription(heroPhrases[0].description, token, () => {
              if(token !== phraseToken) return;
              showNextPhrase(token);
            });
          }, HOLD_DELAY);
        });
      }, 900);
    };
    const stopPhrases = () => {
      phraseToken++;
      clearPhraseTimers();
      heroTitleInner.classList.remove('is-leaving', 'is-entering');
    };
    const onPhraseVisibilityChange = () => {
      if(document.hidden) stopPhrases();
      else if(phraseVisible) startPhrases();
    };
    const onPhraseReduceMotionChange = () => {
      if(reduceMotion.matches){
        stopPhrases();
        startPhrases();
      } else if(phraseVisible){
        startPhrases();
      }
    };

    document.addEventListener('visibilitychange', onPhraseVisibilityChange);
    if(reduceMotion.addEventListener) reduceMotion.addEventListener('change', onPhraseReduceMotionChange);
    else if(reduceMotion.addListener) reduceMotion.addListener(onPhraseReduceMotionChange);

    if('IntersectionObserver' in window && heroSection){
      new IntersectionObserver((entries) => {
        const wasVisible = phraseVisible;
        phraseVisible = entries[0].isIntersecting;
        if(phraseVisible && !wasVisible) startPhrases();
        else if(!phraseVisible && wasVisible) stopPhrases();
      }, { threshold: 0.05 }).observe(heroSection);
    } else {
      phraseVisible = true;
      startPhrases();
    }
  }

  // Testimonials
  const testimonials = [
    {name:"María & Jorge", role:"Boda · Puno", stars:5, text:"La barra fue el alma de la fiesta. Puntuales, elegantes y los chilcanos volaron. ¡Todos preguntaron por el bartender!"},
    {name:"Gerencia HR", role:"Corporativo · Juliaca", stars:5, text:"Servicio impecable para 120 personas. Contrato al día y barra branding con nuestro logo. Repetiremos en diciembre."},
    {name:"Camila R.", role:"Cumpleaños · Juliaca", stars:5, text:"Pedimos Barra Premium y superó expectativas. El show de flair y los cócteles sin alcohol para los niños fueron un detalleazo."},
    {name:"Local Andino", role:"Festival · Desaguadero", stars:4, text:"Alto flujo y nunca colapsaron. Stock perfecto y control de caja transparente."},
    {name:"Andrea & Luis", role:"Boda · Cusco", stars:5, text:"Desde la degustación hasta el brindis, todo impecable. Los invitados no dejaban la barra y el equipo se encargó de todo."},
    {name:"Familia Quispe", role:"Cumpleaños · Juliaca", stars:5, text:"Barra Clásica para 80 personas. Puntuales, limpios y los cócteles sin alcohol fueron el éxito con los niños."},
    {name:"Marisol T.", role:"Quinceañero · Puno", stars:5, text:"Montaron la barra tal como la imaginamos. El show de flair emocionó a todos y la atención fue rapidísima."},
    {name:"Carlos M.", role:"Aniversario · Arequipa", stars:5, text:"Excelente coordinación antes del evento. Llegaron temprano, dejaron todo impecable y los pisco sours quedaron en la memoria."},
    {name:"Eventos del Sur", role:"Festival · Puno", stars:5, text:"Trabajamos con alto flujo y nunca se hizo una cola eterna. Buen control de stock y reposición constante."},
    {name:"Rosa & Miguel", role:"Matrimonio · Cusco", stars:5, text:"La barra fue uno de los puntos más comentados de la boda. Profesionales, elegantes y muy atentos con los invitados."},
    {name:"Promoción 2026", role:"Graduación · Juliaca", stars:4, text:"Muy buena atención y variedad de cócteles. Nos ayudaron a ajustar el menú al presupuesto del salón."},
    {name:"Jorge A.", role:"Privado · Tacna", stars:5, text:"Contratamos la barra para una reunión familiar. Todo llegó completo, la presentación fue impecable y sobró bebida."},
    {name:"Valeria P.", role:"Cumpleaños · Moquegua", stars:5, text:"Me encantó la paciencia para explicar cada cóctel. Los mocktails de fresa y maracuyá fueron los favoritos."},
    {name:"Lucía & Diego", role:"Boda · Arequipa", stars:5, text:"El equipo se adaptó a nuestro cronograma y mantuvo la barra llena hasta el final. Muy recomendados."},
    {name:"Gerencia de Marketing", role:"Corporativo · Puno", stars:5, text:"Presentación de marca impecable y cócteles bien preparados. La barra branding se robó las fotos del evento."},
    {name:"Sofía R.", role:"Baby shower · Juliaca", stars:5, text:"Pensamos que una barra no encajaba en un baby shower y nos sorprendió. Todo fresco, bonito y sin alcohol para las mamás."},
    {name:"Gustavo y familia", role:"Aniversario · Juliaca", stars:5, text:"Segunda vez que los contratamos. Mantienen el nivel: puntualidad, limpieza y cócteles bien equilibrados."},
    {name:"Feria Emprende", role:"Festival · Juliaca", stars:4, text:"Muy buena coordinación para dos días de feria. El equipo aguantó el ritmo y mantuvo la calidad."},
    {name:"Patricia & Renzo", role:"Matrimonio · Arequipa", stars:5, text:"Los bartenders fueron parte de la fiesta sin invadir. Amables con todos y las recetas perfectas."},
    {name:"Claudia M.", role:"Cumpleaños · Cusco", stars:5, text:"La barra se vio moderna y limpia. Nos ayudaron a elegir los cócteles según la edad de los invitados."},
    {name:"Institución Educativa", role:"Evento institucional · Puno", stars:5, text:"Cumplieron con el horario y el protocolo del colegio. Los estudiantes disfrutaron las versiones sin alcohol."},
    {name:"Kevin & Andrea", role:"Boda · Juliaca", stars:5, text:"Desde el primer mensaje respondieron rápido. El día del evento no tuvimos que preocuparnos por nada."},
    {name:"Renato C.", role:"Corporativo · Cusco", stars:4, text:"Buen servicio y sabores parejos. Sugiero ampliar la carta de mocktails; igual triunfaron con los invitados."},
    {name:"Milagros & César", role:"Matrimonio · Puno", stars:5, text:"El brindis final con los cócteles de la casa fue un detallazo. Gracias por cuidar cada detalle."},
  ];
  function starsSVG(n){
    let s='';
    for(let i=0;i<5;i++){
      if(i<n) s+='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l1.8 3.6l3.9 .6l-2.8 2.7l.7 3.9l-3.6 -1.9l-3.6 1.9l.7 -3.9l-2.8 -2.7l3.9 -.6z"/></svg>';
      else s+='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 3l1.8 3.6l3.9 .6l-2.8 2.7l.7 3.9l-3.6 -1.9l-3.6 1.9l.7 -3.9l-2.8 -2.7l3.9 -.6z"/></svg>';
    }
    return s;
  }
  const tTrack = document.getElementById('testimonialsTrack');
  if(tTrack){
    tTrack.innerHTML = testimonials.map(t=>`
      <article class="testimonial-card">
        <div class="testimonial-card__head">
          <div class="testimonial-card__avatar">${t.name.charAt(0)}</div>
          <div><div class="testimonial-card__name">${t.name}</div><div class="testimonial-card__role">${t.role}</div></div>
        </div>
        <div class="testimonial-card__stars">${starsSVG(t.stars)}</div>
        <p>"${t.text}"</p>
      </article>
    `).join('');
  }

  // Donde estuvimos - 10 fotos reales imagenessss
  const eventos = [
    {img:"images/eventos/evento-01.jpg", titulo:"Boda — Salón Los Andes", lugar:"Juliaca", fecha:"18 May 2026", plan:"Premium · 140 invit.", alt:"Boda Juliaca barra Premium"},
    {img:"images/eventos/evento-02.jpg", titulo:"Corporativo — Hotel Hacienda", lugar:"Puno", fecha:"02 Jun 2026", plan:"Clásica · 90 invit.", alt:"Corporativo Puno barra Clásica"},
    {img:"images/eventos/evento-03.jpg", titulo:"Quinceañero — Local Villa Sur", lugar:"Juliaca", fecha:"20 Jun 2026", plan:"Premium · 110 invit.", alt:"Quinceañero Juliaca"},
    {img:"images/eventos/evento-04.jpg", titulo:"Festival — Plaza de Armas", lugar:"Puno", fecha:"05 Jul 2026", plan:"Élite · 300 invit.", alt:"Festival Puno Élite"},
    {img:"images/eventos/evento-05.jpg", titulo:"Privado — Terraza Arequipa", lugar:"Arequipa", fecha:"12 Jul 2026", plan:"Clásica · 60 invit.", alt:"Terraza Arequipa"},
    {img:"images/eventos/evento-06.jpg", titulo:"Aniversario — Centro Convenciones", lugar:"Cusco", fecha:"28 Jul 2026", plan:"Élite · 200 invit.", alt:"Aniversario Cusco"},
    {img:"images/eventos/evento-07.jpg", titulo:"Inauguración — Local Tacna", lugar:"Tacna", fecha:"08 Ago 2026", plan:"Premium · 80 invit.", alt:"Tacna Premium"},
    {img:"images/eventos/evento-08.jpg", titulo:"Matrimonio — Salón Imperial", lugar:"Juliaca", fecha:"15 Ago 2026", plan:"Premium · 130 invit.", alt:"Matrimonio Juliaca Premium"},
    {img:"images/eventos/evento-09.jpg", titulo:"Corporativo — Moquegua Centro", lugar:"Moquegua", fecha:"22 Ago 2026", plan:"Clásica · 70 invit.", alt:"Corporativo Moquegua Clásica"},
    {img:"images/eventos/evento-10.jpg", titulo:"Matrimonio — Casona Los Apus", lugar:"Cusco", fecha:"03 Dic 2026", plan:"Premium · 160 invit.", alt:"Matrimonio Cusco barra Premium"}
  ];
  const eTrack = document.getElementById('eventsTrack');
  const eDots = document.getElementById('eventsDots');
  const ePrev = document.getElementById('eventsPrev');
  const eNext = document.getElementById('eventsNext');
  if(eTrack){
    eTrack.innerHTML = eventos.map(ev=>`
      <article class="event-card">
        <img src="${ev.img}" alt="${ev.alt}" loading="lazy" onerror="this.src='images/mojito.jpg'">
        <div class="event-card__overlay">
          <h3>${ev.titulo}</h3>
          <div class="event-card__meta">
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s7 -5 7 -11a7 7 0 1 0 -14 0c0 6 7 11 7 11z"/><circle cx="12" cy="10" r="3"/></svg> ${ev.lugar}</span>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="18" rx="1"/><path d="M16 2v4M8 2v4M3 10h18"/></svg> ${ev.fecha}</span>
            <span>${ev.plan}</span>
          </div>
        </div>
      </article>
    `).join('');
    function eventIndex(){
      const max = eTrack.scrollWidth - eTrack.clientWidth;
      if(eTrack.scrollLeft <= 2) return 0;
      if(max > 0 && eTrack.scrollLeft >= max - 2) return eTrack.children.length - 1;
      const pad = parseFloat(getComputedStyle(eTrack).scrollPaddingLeft) || 0;
      const left = eTrack.getBoundingClientRect().left + pad;
      let idx = 0, min = Infinity;
      [...eTrack.children].forEach((c,i)=>{
        const d = Math.abs(c.getBoundingClientRect().left - left);
        if(d < min){ min = d; idx = i; }
      });
      return idx;
    }
    function eventGoTo(index){
      const card = eTrack.children[index];
      if(!card) return;
      const pad = parseFloat(getComputedStyle(eTrack).scrollPaddingLeft) || 0;
      const left = card.getBoundingClientRect().left - eTrack.getBoundingClientRect().left + eTrack.scrollLeft - pad;
      eTrack.scrollTo({left, behavior: scrollMode()});
    }
    if(eDots){
      eventos.forEach((_,i)=>{
        const d=document.createElement('span');
        if(i===0) d.classList.add('active');
        d.addEventListener('click', ()=> eventGoTo(i));
        eDots.appendChild(d);
      });
      eTrack.addEventListener('scroll', ()=>{
        const idx = eventIndex();
        [...eDots.children].forEach((d,i)=> d.classList.toggle('active', i===idx));
      }, {passive:true});
    }
    function eventStep(dir){
      const cards = [...eTrack.children];
      if(!cards.length) return;
      const idx = eventIndex();
      const next = (idx + dir + cards.length) % cards.length;
      eventGoTo(next);
    }
    function scrollNext(){ eventStep(1); }
    function scrollPrev(){ eventStep(-1); }
    ePrev?.addEventListener('click', scrollPrev);
    eNext?.addEventListener('click', scrollNext);
    setupAutoCarousel(eTrack, {
      interval: 5000,
      getIndex: eventIndex,
      goTo: eventGoTo,
      count: eventos.length
    });
  }

  // Rails horizontales genéricos (móvil)
  const railLabels = { servicios:'Servicios', planes:'Planes', beneficios:'Beneficios', resenas:'Reseñas', carta:'Carta de cócteles', categorias:'Categorías de la carta' };
  const railMobile = window.matchMedia('(max-width: 768px)');

  function initRail(track, dotsContainer){
    if(track.__railCleanup){
      track.__railCleanup();
      track.__railCleanup = null;
    }
    if(dotsContainer) dotsContainer.innerHTML = '';
    const cards = [...track.children];
    if(!cards.length){
      track.removeAttribute('tabindex');
      return;
    }
    const key = track.dataset.rail;
    track.setAttribute('role', 'region');
    track.setAttribute('aria-label', railLabels[key] || 'Carrusel');
    const progressBar = document.querySelector(`[data-rail-progress="${key}"] span`);
    const dots = [];

    function goTo(index){
      const card = cards[index];
      if(!card) return;
      const pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
      const left = card.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft - pad;
      track.scrollTo({ left, behavior: scrollMode() });
    }

    function activeIndex(){
      const max = track.scrollWidth - track.clientWidth;
      if(track.scrollLeft <= 2) return 0;
      if(max > 0 && track.scrollLeft >= max - 2) return cards.length - 1;
      const pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
      const left = track.getBoundingClientRect().left + pad;
      let active = 0, min = Infinity;
      cards.forEach((c,i)=>{
        const d = Math.abs(c.getBoundingClientRect().left - left);
        if(d < min){ min = d; active = i; }
      });
      return active;
    }

    function update(){
      const active = activeIndex();
      dots.forEach((d,i)=>{
        d.classList.toggle('active', i === active);
        if(i === active) d.setAttribute('aria-current', 'true');
        else d.removeAttribute('aria-current');
      });
      if(progressBar){
        const max = track.scrollWidth - track.clientWidth;
        const pct = max > 0 ? (track.scrollLeft / max) : 0;
        progressBar.style.width = `${Math.max(12, pct * 100)}%`;
      }
    }

    if(dotsContainer){
      dotsContainer.innerHTML = '';
      cards.forEach((card,i)=>{
        const b = document.createElement('button');
        b.type = 'button';
        const label = card.querySelector('h3, .testimonial-card__name')?.textContent?.trim() || `elemento ${i+1}`;
        b.setAttribute('aria-label', `Ir a ${label}`);
        b.addEventListener('click', ()=> goTo(i));
        dotsContainer.appendChild(b);
        dots.push(b);
      });
    }

    let autoCleanup = null;
    if(key === 'resenas'){
      autoCleanup = setupAutoCarousel(track, {
        interval: 6000,
        getIndex: activeIndex,
        goTo,
        count: cards.length
      });
    }

    const controller = new AbortController();
    track.__railCleanup = () => {
      controller.abort();
      if(autoCleanup) autoCleanup();
    };
    let raf = null;
    track.addEventListener('scroll', ()=>{
      if(raf) return;
      raf = requestAnimationFrame(()=>{ raf = null; update(); });
    }, {passive:true, signal: controller.signal});

    track.addEventListener('keydown', (e)=>{
      if(e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const next = Math.min(cards.length - 1, Math.max(0, activeIndex() + (e.key === 'ArrowRight' ? 1 : -1)));
      goTo(next);
    }, {signal: controller.signal});

    update();
  }

  function syncRailTabindex(){
    document.querySelectorAll('[data-rail]').forEach(track=>{
      if(railMobile.matches && track.children.length) track.setAttribute('tabindex', '0');
      else track.removeAttribute('tabindex');
    });
  }

  function initAllRails(){
    document.querySelectorAll('[data-rail]').forEach(track=>{
      initRail(track, document.querySelector(`[data-rail-dots="${track.dataset.rail}"]`));
    });
    syncRailTabindex();
  }
  window.__initRails = initAllRails;
  window.addEventListener('carta:render', initAllRails);
  initAllRails();
  if(railMobile.addEventListener) railMobile.addEventListener('change', syncRailTabindex);
  else if(railMobile.addListener) railMobile.addListener(syncRailTabindex);

  // Contact form -> WhatsApp
  const form = document.getElementById('contactForm');
  if(form){
    form.addEventListener('submit', e=>{
      e.preventDefault();
      const fd = new FormData(form);
      const nombre = fd.get('nombre')||'';
      const tel = fd.get('telefono')||'';
      const tipo = fd.get('tipo')||'';
      const fecha = fd.get('fecha')||'';
      const invitados = fd.get('invitados')||'';
      const plan = fd.get('plan')||'';
      const msg = fd.get('mensaje')||'';
      const text = `Hola Luis Angel, quiero cotizar barra:%0A- Nombre: ${nombre}%0A- Tel: ${tel}%0A- Evento: ${tipo}%0A- Fecha: ${fecha}%0A- Invitados: ${invitados}%0A- Plan: ${plan}%0A- Detalle: ${msg}`;
      window.open(`https://wa.me/51969434750?text=${text}`, '_blank');
    });
  }
})();
