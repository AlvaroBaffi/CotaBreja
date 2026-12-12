(function (root) {
  'use strict';

  var Calc = root.CotarCerveja.Calculator;
  var Storage = root.CotarCerveja.Storage;

  var QUICK_PACKAGINGS = [
    { id: 'lata-269', label: '269ml', model: 'Lata 269ml', volumeMl: 269 },
    { id: 'longneck-330', label: '330ml', model: 'Long Neck 330ml', volumeMl: 330 },
    { id: 'lata-350', label: '350ml', model: 'Lata 350ml', volumeMl: 350 },
    { id: 'latao-473', label: '473ml', model: 'Latão 473ml', volumeMl: 473 },
    { id: 'garrafa-600', label: '600ml', model: 'Garrafa 600ml', volumeMl: 600 },
    { id: 'litrao-1000', label: '1L', model: 'Litrão 1L', volumeMl: 1000 },
    { id: 'custom', label: 'Outro', model: 'Personalizado', volumeMl: null }
  ];

  var state = Storage.loadState();
  var filters = {
    search: '',
    channel: 'all'
  };

  var selectedPkgId = 'lata-350';
  var expandedQuoteId = null;
  var lastDeleted = null;
  var toastTimer = null;
  var dom = {};

  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var val = attrs[key];
        if (val === null || val === undefined || val === false) return;
        if (key === 'className') {
          node.className = val;
        } else if (key === 'text') {
          node.textContent = val;
        } else if (key.indexOf('on') === 0 && typeof val === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else {
          node.setAttribute(key, String(val));
        }
      });
    }
    if (children !== undefined && children !== null) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (child) {
        if (child === null || child === undefined || child === false) return;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function createSvgIcon(paths, size) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size || 16));
    svg.setAttribute('height', String(size || 16));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    paths.forEach(function (d) {
      var p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    });
    return svg;
  }

  function iconTrash() {
    return createSvgIcon([
      'M3 6h18',
      'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6',
      'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2',
      'M10 11v6',
      'M14 11v6'
    ], 15);
  }

  function iconEdit() {
    return createSvgIcon([
      'M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z',
      'm15 5 4 4'
    ], 15);
  }

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function formatInputMoney(num) {
    if (!Number.isFinite(num)) return '';
    return num.toFixed(2).replace('.', ',');
  }

  function getPkgById(id) {
    for (var i = 0; i < QUICK_PACKAGINGS.length; i++) {
      if (QUICK_PACKAGINGS[i].id === id) return QUICK_PACKAGINGS[i];
    }
    return QUICK_PACKAGINGS[QUICK_PACKAGINGS.length - 1];
  }

  function findPkgByVolume(volumeMl) {
    for (var i = 0; i < QUICK_PACKAGINGS.length; i++) {
      if (QUICK_PACKAGINGS[i].volumeMl === volumeMl) return QUICK_PACKAGINGS[i];
    }
    return getPkgById('custom');
  }

  // Toast
  function showToast(message, actionLabel, onAction) {
    clearTimeout(toastTimer);
    dom.toastMessage.textContent = message;

    if (actionLabel && typeof onAction === 'function') {
      dom.toastAction.textContent = actionLabel;
      dom.toastAction.classList.remove('hidden');
      dom.toastAction.onclick = function () {
        hideToast();
        onAction();
      };
    } else {
      dom.toastAction.classList.add('hidden');
      dom.toastAction.onclick = null;
    }

    dom.toast.classList.remove('hidden');
    toastTimer = setTimeout(hideToast, actionLabel ? 5500 : 2800);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    dom.toast.classList.add('hidden');
  }

  // Confirm modal
  function openConfirm(title, description, confirmLabel, onConfirm) {
    dom.modalTitle.textContent = title;
    dom.modalDescription.textContent = description;
    dom.modalActions.textContent = '';

    dom.modalActions.appendChild(
      el('button', {
        type: 'button',
        className: 'btn btn-secondary',
        text: 'Cancelar',
        onClick: closeConfirm
      })
    );
    dom.modalActions.appendChild(
      el('button', {
        type: 'button',
        className: 'btn btn-danger',
        text: confirmLabel,
        onClick: function () {
          closeConfirm();
          onConfirm();
        }
      })
    );

    if (typeof dom.confirmDialog.showModal === 'function') {
      dom.confirmDialog.showModal();
    } else {
      dom.confirmDialog.setAttribute('open', 'open');
    }
  }

  function closeConfirm() {
    if (typeof dom.confirmDialog.close === 'function' && dom.confirmDialog.open) {
      dom.confirmDialog.close();
    } else {
      dom.confirmDialog.removeAttribute('open');
    }
  }

  // Dropdown menu
  function closeMenu() {
    dom.moreMenu.classList.add('hidden');
    dom.menuBtn.setAttribute('aria-expanded', 'false');
  }

  function toggleMenu() {
    var willOpen = dom.moreMenu.classList.contains('hidden');
    dom.moreMenu.classList.toggle('hidden', !willOpen);
    dom.menuBtn.setAttribute('aria-expanded', String(willOpen));
  }

  // Bottom sheet
  function renderPackagingChips() {
    dom.packagingChips.textContent = '';
    QUICK_PACKAGINGS.forEach(function (pkg) {
      var active = pkg.id === selectedPkgId;
      var chip = el('button', {
        type: 'button',
        className: 'pkg-chip' + (active ? ' active' : ''),
        'aria-pressed': String(active),
        text: pkg.label,
        onClick: function () {
          selectedPkgId = pkg.id;
          renderPackagingChips();
          syncCustomVolumeVisibility();
          updateFormPreview();
          if (pkg.id === 'custom') {
            dom.inputCustomVolume.focus();
          }
        }
      });
      dom.packagingChips.appendChild(chip);
    });
  }

  function syncCustomVolumeVisibility() {
    dom.customVolumeRow.classList.toggle('hidden', selectedPkgId !== 'custom');
  }

  function syncDeliveryFeeVisibility() {
    dom.itemDeliveryFeeGroup.classList.toggle('hidden', !dom.inputIsDelivery.checked);
    updateFormPreview();
  }

  function getSelectedPackaging() {
    var pkg = getPkgById(selectedPkgId);
    if (pkg.id === 'custom') {
      var vol = Calc.parseNumberInput(dom.inputCustomVolume.value);
      return {
        model: Number.isFinite(vol) && vol > 0 ? (Math.round(vol) + ' ml') : 'Personalizado',
        volumeMl: vol
      };
    }
    return { model: pkg.model, volumeMl: pkg.volumeMl };
  }

  function updateFormPreview() {
    var pkg = getSelectedPackaging();
    var unitPrice = Calc.parseNumberInput(dom.inputPrice.value);
    var packQty = Calc.parseNumberInput(dom.inputPack.value);

    dom.formLivePreview.textContent = '';

    if (!Number.isFinite(pkg.volumeMl) || pkg.volumeMl <= 0 || !Number.isFinite(unitPrice) || unitPrice <= 0 || !Number.isFinite(packQty) || packQty < 1) {
      dom.formLivePreview.textContent = 'Informe volume e preço unitário para ver o valor por ml.';
      return;
    }

    var qty = Math.round(packQty);
    var totalMl = pkg.volumeMl * qty;
    var fee = 0;
    if (dom.inputIsDelivery.checked) {
      var parsedFee = Calc.parseNumberInput(dom.inputDeliveryFee.value);
      if (Number.isFinite(parsedFee) && parsedFee > 0) fee = parsedFee;
    }

    var totalCost = (unitPrice * qty) + fee;
    var perMl = totalCost / totalMl;
    var perLiter = perMl * 1000;

    dom.formLivePreview.appendChild(el('strong', { text: Calc.formatCurrency(perLiter) + '/L' }));
    if (qty > 1 || fee > 0) {
      dom.formLivePreview.appendChild(
        document.createTextNode(
          ' · ' + Calc.formatPricePerMl(perMl) + '/ml · Total (' + qty + ' un. / ' + Calc.formatVolume(totalMl) + '): ' + Calc.formatCurrency(totalCost)
        )
      );
    } else {
      dom.formLivePreview.appendChild(
        document.createTextNode(' · ' + Calc.formatPricePerMl(perMl) + '/ml')
      );
    }
  }

  function showFormError(errors) {
    if (!errors || errors.length === 0) {
      dom.formError.classList.add('hidden');
      dom.formError.textContent = '';
      return;
    }
    dom.formError.textContent = errors[0];
    dom.formError.classList.remove('hidden');
  }

  function openSheet(quoteToEdit) {
    closeMenu();
    showFormError([]);

    if (quoteToEdit) {
      dom.editingId.value = quoteToEdit.id;
      dom.sheetTitle.textContent = 'Editar cerveja';
      dom.submitQuoteBtn.textContent = 'Salvar alterações';
      dom.inputBrand.value = quoteToEdit.brand;
      dom.inputEstablishment.value = quoteToEdit.establishment;

      var matchedPkg = findPkgByVolume(quoteToEdit.volumeMl);
      selectedPkgId = matchedPkg.id;
      dom.inputCustomVolume.value = matchedPkg.id === 'custom' ? String(quoteToEdit.volumeMl).replace('.', ',') : '';
      dom.inputPrice.value = formatInputMoney(quoteToEdit.price);
      dom.inputPack.value = String(quoteToEdit.packQuantity);
      dom.inputIsDelivery.checked = Boolean(quoteToEdit.isDelivery);
      dom.inputDeliveryFee.value = quoteToEdit.isDelivery && quoteToEdit.deliveryFee !== null
        ? formatInputMoney(quoteToEdit.deliveryFee)
        : '';
    } else {
      dom.quoteForm.reset();
      dom.editingId.value = '';
      dom.sheetTitle.textContent = 'Adicionar cerveja';
      dom.submitQuoteBtn.textContent = 'Salvar cerveja';
      selectedPkgId = 'lata-350';
      dom.inputPack.value = '1';
      dom.inputIsDelivery.checked = false;
      dom.inputDeliveryFee.value = '';
    }

    renderPackagingChips();
    syncCustomVolumeVisibility();
    syncDeliveryFeeVisibility();
    updateFormPreview();

    dom.sheetBackdrop.classList.remove('hidden');
    dom.quoteSheet.classList.remove('hidden');
    document.body.classList.add('sheet-open');

    setTimeout(function () {
      if (quoteToEdit) {
        dom.inputPrice.focus();
      } else {
        dom.inputBrand.focus();
      }
    }, 40);
  }

  function closeSheet() {
    dom.sheetBackdrop.classList.add('hidden');
    dom.quoteSheet.classList.add('hidden');
    document.body.classList.remove('sheet-open');
  }

  function handleFormSubmit(evt) {
    evt.preventDefault();
    var pkg = getSelectedPackaging();
    var editingId = dom.editingId.value.trim();

    var existing = null;
    if (editingId) {
      for (var i = 0; i < state.quotes.length; i++) {
        if (state.quotes[i].id === editingId) {
          existing = state.quotes[i];
          break;
        }
      }
    }

    var validation = Storage.validateAndNormalizeQuote(
      {
        brand: dom.inputBrand.value,
        establishment: dom.inputEstablishment.value,
        model: pkg.model,
        volumeMl: pkg.volumeMl,
        packQuantity: dom.inputPack.value,
        price: dom.inputPrice.value,
        isDelivery: dom.inputIsDelivery.checked,
        deliveryFee: dom.inputIsDelivery.checked ? dom.inputDeliveryFee.value : null,
        notes: existing ? existing.notes : ''
      },
      existing ? existing.id : null,
      existing ? existing.createdAt : null
    );

    if (!validation.ok) {
      showFormError(validation.errors);
      return;
    }

    if (existing) {
      validation.quote.updatedAt = new Date().toISOString();
      state.quotes = state.quotes.map(function (q) {
        return q.id === existing.id ? validation.quote : q;
      });
      closeSheet();
      persistAndRender();
      showToast('Preço atualizado.');
    } else {
      state.quotes.unshift(validation.quote);
      closeSheet();
      persistAndRender();
      showToast('Preço adicionado ao ranking!');
    }
  }

  function handleDeleteQuote(quoteId) {
    var idx = -1;
    for (var i = 0; i < state.quotes.length; i++) {
      if (state.quotes[i].id === quoteId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return;

    var removed = state.quotes[idx];
    lastDeleted = { quote: removed, index: idx };
    state.quotes.splice(idx, 1);
    if (expandedQuoteId === quoteId) expandedQuoteId = null;

    persistAndRender();

    showToast('"' + removed.brand + '" removido.', 'Desfazer', function () {
      if (!lastDeleted) return;
      var restoreIdx = Math.min(lastDeleted.index, state.quotes.length);
      state.quotes.splice(restoreIdx, 0, lastDeleted.quote);
      lastDeleted = null;
      persistAndRender();
      showToast('Restaurado.');
    });
  }

  var CALC_CONFIG = { mode: 'single', targetValue: 1, defaultDeliveryFee: 0 };

  // Datalists
  function populateDatalists() {
    var brands = {};
    var places = {};
    state.quotes.forEach(function (q) {
      brands[q.brand] = true;
      places[q.establishment] = true;
    });

    dom.brandsDatalist.textContent = '';
    Object.keys(brands).sort().forEach(function (b) {
      dom.brandsDatalist.appendChild(el('option', { value: b }));
    });

    dom.establishmentsDatalist.textContent = '';
    Object.keys(places).sort().forEach(function (p) {
      dom.establishmentsDatalist.appendChild(el('option', { value: p }));
    });
  }

  function getFilteredQuotes() {
    var needle = normalizeText(filters.search.trim());
    return state.quotes.filter(function (q) {
      if (filters.channel === 'delivery' && !q.isDelivery) return false;
      if (filters.channel === 'in_store' && q.isDelivery) return false;
      if (needle) {
        var hay = normalizeText(q.brand + ' ' + q.establishment + ' ' + q.model);
        if (hay.indexOf(needle) === -1) return false;
      }
      return true;
    });
  }

  // Render Quote Card
  function createQuoteCard(entry, savingsPctVsWorst) {
    var q = entry.quote;
    var m = entry.metrics;
    var isExpanded = expandedQuoteId === q.id;

    var rankClass = entry.rank === 1 ? 'rank-1' : (entry.rank === 2 ? 'rank-2' : '');
    var packLabel = q.packQuantity > 1
      ? (q.packQuantity + '× ' + q.model + ' · ' + Calc.formatCurrency(q.price) + '/un. (' + Calc.formatCurrency(m.packTotalPrice) + ')')
      : (q.model + ' · ' + Calc.formatCurrency(q.price) + '/un.');

    var sublineText = '';
    if (q.isDelivery && m.appliedDeliveryFee > 0) {
      sublineText = 'Frete +' + Calc.formatCurrency(m.appliedDeliveryFee) +
        ' · Total (' + Calc.formatVolume(m.totalVolumeMl) + '): ' + Calc.formatCurrency(m.totalCost);
    }

    var children = [];

    // Winner banner on top of #1 card
    if (entry.isBest) {
      var bannerChildren = [
        el('span', { className: 'winner-banner-left', text: '🏆 Vale mais a pena' })
      ];
      if (savingsPctVsWorst >= 0.5) {
        bannerChildren.push(
          el('span', {
            className: 'winner-savings-pill tabular-nums',
            text: 'Até ' + Calc.formatDecimal(Math.round(savingsPctVsWorst)) + '% mais barata'
          })
        );
      }
      children.push(el('div', { className: 'winner-banner' }, bannerChildren));
    }

    var diffBadge = entry.isBest
      ? null
      : el('span', {
          className: 'price-diff tabular-nums',
          text: Calc.formatPercentDiff(entry.diffPercentVsBest) + ' mais cara'
        });

    var summaryBtn = el('button', {
      type: 'button',
      className: 'quote-summary-btn',
      'aria-expanded': String(isExpanded),
      onClick: function () {
        expandedQuoteId = isExpanded ? null : q.id;
        renderRanking();
      }
    }, [
      el('span', { className: 'rank-num tabular-nums ' + rankClass, text: '#' + entry.rank }),
      el('div', { className: 'quote-center' }, [
        el('div', { className: 'quote-brand-line' }, [
          el('span', { className: 'quote-brand', text: q.brand }),
          q.isDelivery ? el('span', { className: 'tag-delivery', text: 'Delivery' }) : null
        ]),
        el('div', { className: 'quote-meta tabular-nums', text: q.establishment + ' · ' + packLabel }),
        sublineText ? el('div', { className: 'quote-subline tabular-nums', text: sublineText }) : null
      ]),
      el('div', { className: 'quote-right tabular-nums' }, [
        el('div', { className: 'price-liter', text: Calc.formatCurrency(m.effectivePricePerLiter) + '/L' }),
        el('div', { className: 'price-ml', text: Calc.formatPricePerMl(m.effectivePricePerMl) + '/ml' }),
        diffBadge
      ])
    ]);

    children.push(summaryBtn);

    if (isExpanded) {
      var detailLines = [
        el('div', { className: 'tabular-nums' }, [
          'Equivale a ',
          el('strong', { text: Calc.formatCurrency(m.equivalentCan350) }),
          ' por lata 350ml'
        ])
      ];

      if (q.isDelivery && m.appliedDeliveryFee > 0) {
        detailLines.push(
          el('div', { className: 'tabular-nums' }, [
            'Sem frete: ',
            el('strong', { text: Calc.formatCurrency(m.basePricePerLiter) + '/L' }),
            ' · Frete: ',
            el('strong', { text: Calc.formatCurrency(m.appliedDeliveryFee) })
          ])
        );
      }

      detailLines.push(
        el('div', { className: 'tabular-nums' }, [
          'Total: ',
          el('strong', { text: m.totalUnits + ' un. (' + Calc.formatVolume(m.totalVolumeMl) + ')' }),
          ' por ',
          el('strong', { text: Calc.formatCurrency(m.totalCost) })
        ])
      );

      var drawer = el('div', { className: 'quote-drawer' }, [
        el('div', { className: 'drawer-stats' }, detailLines),
        el('div', { className: 'drawer-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-secondary',
            onClick: function () { openSheet(q); }
          }, [iconEdit(), 'Editar']),
          el('button', {
            type: 'button',
            className: 'btn btn-danger-outline',
            onClick: function () { handleDeleteQuote(q.id); }
          }, [iconTrash(), 'Excluir'])
        ])
      ]);
      children.push(drawer);
    }

    return el('article', {
      className: 'quote-card' + (entry.isBest ? ' is-best' : '')
    }, children);
  }

  function renderRanking() {
    var total = state.quotes.length;
    var filtered = getFilteredQuotes();
    var ranked = Calc.rankQuotes(filtered, CALC_CONFIG, 'best_ml');

    dom.filterBar.classList.toggle('hidden', total === 0);
    dom.menuCopyBtn.disabled = ranked.length === 0;
    dom.menuClearBtn.disabled = total === 0;

    dom.quotesList.textContent = '';

    if (ranked.length === 0) {
      dom.emptyState.classList.remove('hidden');
      if (total === 0) {
        dom.rankingCount.textContent = '';
        dom.emptyTitle.textContent = 'Bora comparar?';
        dom.emptyDesc.textContent = 'Coloque duas opções aí para ver qual é furada e qual é negócio.';
        dom.clearFiltersBtn.classList.add('hidden');
      } else {
        dom.rankingCount.textContent = '0 de ' + total;
        dom.emptyTitle.textContent = 'Nada encontrado';
        dom.emptyDesc.textContent = 'Nenhuma cerveja combina com esse filtro.';
        dom.clearFiltersBtn.classList.remove('hidden');
      }
      return;
    }

    dom.emptyState.classList.add('hidden');
    dom.rankingCount.textContent = ranked.length === total
      ? (total + (total === 1 ? ' opção' : ' opções'))
      : (ranked.length + ' de ' + total);

    var savingsPctVsWorst = 0;
    if (ranked.length > 1) {
      var bestMl = ranked[0].metrics.effectivePricePerMl;
      var worstMl = ranked[ranked.length - 1].metrics.effectivePricePerMl;
      if (worstMl > 0) {
        savingsPctVsWorst = Math.max(0, (1 - (bestMl / worstMl)) * 100);
      }
    }

    var frag = document.createDocumentFragment();
    ranked.forEach(function (entry) {
      frag.appendChild(createQuoteCard(entry, savingsPctVsWorst));
    });
    dom.quotesList.appendChild(frag);
  }

  function persistAndRender() {
    Storage.saveState(state);
    populateDatalists();
    renderRanking();
  }

  // Copy summary
  function handleCopySummary() {
    closeMenu();
    var ranked = Calc.rankQuotes(getFilteredQuotes(), CALC_CONFIG, 'best_ml');
    if (ranked.length === 0) return;

    var text = Storage.buildShareSummary(ranked);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text)
        .then(function () { showToast('Ranking copiado!'); })
        .catch(function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Ranking copiado!');
    } catch (_err) {
      showToast('Não foi possível copiar.');
    }
  }

  function clearAll() {
    closeMenu();
    if (state.quotes.length === 0) return;
    openConfirm(
      'Limpar todos os preços?',
      'Isso apagará as ' + state.quotes.length + ' cotações salvas neste navegador.',
      'Limpar tudo',
      function () {
        state.quotes = [];
        expandedQuoteId = null;
        persistAndRender();
        showToast('Lista limpa.');
      }
    );
  }

  function clearFilters() {
    filters.search = '';
    filters.channel = 'all';
    dom.filterSearch.value = '';
    document.querySelectorAll('[data-channel]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-channel') === 'all');
    });
    renderRanking();
  }

  function bindEvents() {
    // Menu
    dom.menuBtn.addEventListener('click', function (evt) {
      evt.stopPropagation();
      toggleMenu();
    });
    document.addEventListener('click', function (evt) {
      if (!dom.moreMenu.classList.contains('hidden') && !dom.moreMenu.contains(evt.target) && evt.target !== dom.menuBtn) {
        closeMenu();
      }
    });
    dom.menuCopyBtn.addEventListener('click', handleCopySummary);
    dom.menuClearBtn.addEventListener('click', clearAll);

    // Filters
    dom.filterSearch.addEventListener('input', function () {
      filters.search = dom.filterSearch.value;
      renderRanking();
    });
    document.querySelectorAll('[data-channel]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filters.channel = btn.getAttribute('data-channel');
        document.querySelectorAll('[data-channel]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderRanking();
      });
    });

    // Empty state
    dom.clearFiltersBtn.addEventListener('click', clearFilters);

    // Bottom sheet
    dom.openSheetBtn.addEventListener('click', function () { openSheet(null); });
    dom.closeSheetBtn.addEventListener('click', closeSheet);
    dom.sheetBackdrop.addEventListener('click', closeSheet);
    dom.inputIsDelivery.addEventListener('change', syncDeliveryFeeVisibility);
    ['input-custom-volume', 'input-price', 'input-pack', 'input-delivery-fee'].forEach(function (id) {
      $(id).addEventListener('input', updateFormPreview);
    });
    dom.quoteForm.addEventListener('submit', handleFormSubmit);

    // Escape key closes sheet or menu
    document.addEventListener('keydown', function (evt) {
      if (evt.key === 'Escape') {
        if (!dom.quoteSheet.classList.contains('hidden')) closeSheet();
        closeMenu();
      }
    });

    dom.confirmDialog.addEventListener('click', function (evt) {
      if (evt.target === dom.confirmDialog) closeConfirm();
    });
  }

  function cacheDom() {
    dom.menuBtn = $('menu-btn');
    dom.moreMenu = $('more-menu');
    dom.menuCopyBtn = $('menu-copy-btn');
    dom.menuClearBtn = $('menu-clear-btn');

    dom.filterBar = $('filter-bar');
    dom.filterSearch = $('filter-search');
    dom.rankingCount = $('ranking-count');
    dom.quotesList = $('quotes-list');
    dom.emptyState = $('empty-state');
    dom.emptyTitle = $('empty-title');
    dom.emptyDesc = $('empty-desc');
    dom.clearFiltersBtn = $('clear-filters-btn');

    dom.openSheetBtn = $('open-sheet-btn');
    dom.sheetBackdrop = $('sheet-backdrop');
    dom.quoteSheet = $('quote-sheet');
    dom.closeSheetBtn = $('close-sheet-btn');
    dom.sheetTitle = $('sheet-title');
    dom.quoteForm = $('quote-form');
    dom.editingId = $('editing-id');
    dom.inputBrand = $('input-brand');
    dom.inputEstablishment = $('input-establishment');
    dom.brandsDatalist = $('brands-datalist');
    dom.establishmentsDatalist = $('establishments-datalist');
    dom.packagingChips = $('packaging-chips');
    dom.customVolumeRow = $('custom-volume-row');
    dom.inputCustomVolume = $('input-custom-volume');
    dom.inputPrice = $('input-price');
    dom.inputPack = $('input-pack');
    dom.inputIsDelivery = $('input-is-delivery');
    dom.itemDeliveryFeeGroup = $('item-delivery-fee-group');
    dom.inputDeliveryFee = $('input-delivery-fee');
    dom.formError = $('form-error');
    dom.formLivePreview = $('form-live-preview');
    dom.submitQuoteBtn = $('submit-quote-btn');

    dom.toast = $('toast');
    dom.toastMessage = $('toast-message');
    dom.toastAction = $('toast-action');

    dom.confirmDialog = $('confirm-dialog');
    dom.modalTitle = $('modal-title');
    dom.modalDescription = $('modal-description');
    dom.modalActions = $('modal-actions');
  }

  function init() {
    cacheDom();
    state.simulator = { mode: 'single', targetValue: 1, defaultDeliveryFee: 0 };
    renderPackagingChips();
    bindEvents();
    populateDatalists();
    renderRanking();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
