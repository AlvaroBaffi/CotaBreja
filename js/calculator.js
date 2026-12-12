(function (root) {
  'use strict';

  var PACKAGING_PRESETS = [
    { id: 'lata-269', label: 'Lata Mini (Piriguete) — 269 ml', model: 'Lata Mini 269ml', volumeMl: 269 },
    { id: 'litrinho-300', label: 'Litrinho (Garrafa) — 300 ml', model: 'Litrinho 300ml', volumeMl: 300 },
    { id: 'longneck-330', label: 'Long Neck — 330 ml', model: 'Long Neck 330ml', volumeMl: 330 },
    { id: 'lata-350', label: 'Lata — 350 ml', model: 'Lata 350ml', volumeMl: 350 },
    { id: 'longneck-355', label: 'Long Neck — 355 ml', model: 'Long Neck 355ml', volumeMl: 355 },
    { id: 'latao-473', label: 'Latão — 473 ml', model: 'Latão 473ml', volumeMl: 473 },
    { id: 'megalata-550', label: 'Mega Lata — 550 ml', model: 'Mega Lata 550ml', volumeMl: 550 },
    { id: 'garrafa-600', label: 'Garrafa — 600 ml', model: 'Garrafa 600ml', volumeMl: 600 },
    { id: 'litrao-1000', label: 'Litrão — 1 L (1000 ml)', model: 'Litrão 1L', volumeMl: 1000 },
    { id: 'barril-5000', label: 'Barril / Chopp — 5 L (5000 ml)', model: 'Barril 5L', volumeMl: 5000 },
    { id: 'custom', label: 'Personalizado (informar ml)', model: 'Personalizado', volumeMl: null }
  ];

  var brlFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  var brlMlFormatter = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4
  });

  var decimalFormatter = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });

  var percentFormatter = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });

  function parseNumberInput(raw) {
    if (raw === null || raw === undefined) return null;
    if (typeof raw === 'number') {
      return Number.isFinite(raw) ? raw : NaN;
    }
    var cleaned = String(raw).trim().replace(/R\$/gi, '').replace(/\s+/g, '');
    if (!cleaned) return null;

    var hasComma = cleaned.indexOf(',') !== -1;
    var hasDot = cleaned.indexOf('.') !== -1;

    if (hasComma && hasDot) {
      // Assume pt-BR thousands dot + decimal comma when comma comes after dot
      if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
        cleaned = cleaned.replace(/\./g, '').replace(',', '.');
      } else {
        cleaned = cleaned.replace(/,/g, '');
      }
    } else if (hasComma) {
      cleaned = cleaned.replace(',', '.');
    }

    if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
      return NaN;
    }

    var num = Number(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  function formatCurrency(value) {
    if (!Number.isFinite(value)) return 'R$ 0,00';
    return brlFormatter.format(value);
  }

  function formatPricePerMl(value) {
    if (!Number.isFinite(value)) return 'R$ 0,0000';
    return brlMlFormatter.format(value);
  }

  function formatVolume(ml) {
    if (!Number.isFinite(ml) || ml <= 0) return '0 ml';
    if (ml >= 1000) {
      return decimalFormatter.format(ml / 1000) + ' L';
    }
    return Math.round(ml) + ' ml';
  }

  function formatDecimal(value) {
    if (!Number.isFinite(value)) return '0';
    return decimalFormatter.format(value);
  }

  function formatPercentDiff(diffPct) {
    if (!Number.isFinite(diffPct) || diffPct <= 0.05) return '0,0%';
    return '+' + percentFormatter.format(diffPct) + '%';
  }

  function getPresetById(id) {
    for (var i = 0; i < PACKAGING_PRESETS.length; i++) {
      if (PACKAGING_PRESETS[i].id === id) return PACKAGING_PRESETS[i];
    }
    return null;
  }

  function findPresetByModelAndVolume(model, volumeMl) {
    for (var i = 0; i < PACKAGING_PRESETS.length; i++) {
      var preset = PACKAGING_PRESETS[i];
      if (preset.id === 'custom') continue;
      if (preset.model === model && preset.volumeMl === volumeMl) {
        return preset;
      }
    }
    return getPresetById('custom');
  }

  function normalizeSimulatorConfig(config) {
    var mode = config && (config.mode === 'liters' || config.mode === 'units' || config.mode === 'single')
      ? config.mode
      : 'liters';

    var rawTarget = config ? Number(config.targetValue) : 5;
    var targetValue = Number.isFinite(rawTarget) && rawTarget > 0 ? rawTarget : (mode === 'units' ? 12 : 5);

    var rawFee = config ? Number(config.defaultDeliveryFee) : 9.9;
    var defaultDeliveryFee = Number.isFinite(rawFee) && rawFee >= 0 ? rawFee : 0;

    return {
      mode: mode,
      targetValue: targetValue,
      defaultDeliveryFee: defaultDeliveryFee
    };
  }

  function calculateQuoteMetrics(quote, simulatorConfig) {
    var sim = normalizeSimulatorConfig(simulatorConfig);
    var volumeMl = Number(quote.volumeMl);
    var packQuantity = Math.max(1, Math.round(Number(quote.packQuantity) || 1));
    var unitPrice = Number(quote.price);

    var volumePackMl = volumeMl * packQuantity;
    var packTotalPrice = unitPrice * packQuantity;
    var basePricePerMl = unitPrice / volumeMl;
    var basePricePerLiter = basePricePerMl * 1000;

    var appliedDeliveryFee = 0;
    var feeSource = 'none';
    if (quote.isDelivery) {
      if (quote.deliveryFee !== null && quote.deliveryFee !== undefined && Number.isFinite(Number(quote.deliveryFee))) {
        appliedDeliveryFee = Math.max(0, Number(quote.deliveryFee));
        feeSource = 'item';
      } else {
        appliedDeliveryFee = sim.defaultDeliveryFee;
        feeSource = 'global';
      }
    }

    var packsNeeded = 1;
    if (sim.mode === 'liters') {
      var targetMl = sim.targetValue * 1000;
      packsNeeded = Math.max(1, Math.ceil(targetMl / volumePackMl));
    } else if (sim.mode === 'units') {
      packsNeeded = Math.max(1, Math.ceil(sim.targetValue / packQuantity));
    }

    var totalUnits = packsNeeded * packQuantity;
    var totalVolumeMl = packsNeeded * volumePackMl;
    var subtotalBeer = totalUnits * unitPrice;
    var totalCost = subtotalBeer + appliedDeliveryFee;

    var effectivePricePerMl = totalCost / totalVolumeMl;
    var effectivePricePerLiter = effectivePricePerMl * 1000;
    var equivalentCan350 = effectivePricePerMl * 350;
    var deliveryImpactPerLiter = appliedDeliveryFee > 0 ? (appliedDeliveryFee / totalVolumeMl) * 1000 : 0;

    return {
      unitPrice: unitPrice,
      packTotalPrice: packTotalPrice,
      volumePackMl: volumePackMl,
      basePricePerMl: basePricePerMl,
      basePricePerLiter: basePricePerLiter,
      appliedDeliveryFee: appliedDeliveryFee,
      feeSource: feeSource,
      packsNeeded: packsNeeded,
      totalUnits: totalUnits,
      totalVolumeMl: totalVolumeMl,
      subtotalBeer: subtotalBeer,
      totalCost: totalCost,
      effectivePricePerMl: effectivePricePerMl,
      effectivePricePerLiter: effectivePricePerLiter,
      equivalentCan350: equivalentCan350,
      deliveryImpactPerLiter: deliveryImpactPerLiter
    };
  }

  function compareCanonical(a, b) {
    var diffMl = a.metrics.effectivePricePerMl - b.metrics.effectivePricePerMl;
    if (Math.abs(diffMl) > 1e-12) return diffMl;

    var diffTotal = a.metrics.totalCost - b.metrics.totalCost;
    if (Math.abs(diffTotal) > 1e-9) return diffTotal;

    var timeA = Date.parse(a.quote.updatedAt || a.quote.createdAt || '') || 0;
    var timeB = Date.parse(b.quote.updatedAt || b.quote.createdAt || '') || 0;
    return timeB - timeA;
  }

  function rankQuotes(quotes, simulatorConfig, sortBy) {
    var sim = normalizeSimulatorConfig(simulatorConfig);
    var items = (quotes || []).map(function (quote) {
      return {
        quote: quote,
        metrics: calculateQuoteMetrics(quote, sim),
        rank: 0,
        isBest: false,
        diffPercentVsBest: 0,
        savingsPerLiterVsWorst: 0
      };
    });

    if (items.length === 0) return [];

    // Canonical ranking by effective R$/ml
    var canonical = items.slice().sort(compareCanonical);
    var bestPricePerMl = canonical[0].metrics.effectivePricePerMl;
    var worstPricePerLiter = canonical[canonical.length - 1].metrics.effectivePricePerLiter;

    for (var i = 0; i < canonical.length; i++) {
      var entry = canonical[i];
      entry.rank = i + 1;
      entry.isBest = i === 0;
      entry.diffPercentVsBest = bestPricePerMl > 0
        ? ((entry.metrics.effectivePricePerMl / bestPricePerMl) - 1) * 100
        : 0;
      entry.savingsPerLiterVsWorst = Math.max(0, worstPricePerLiter - entry.metrics.effectivePricePerLiter);
    }

    var mode = sortBy || 'best_ml';
    if (mode === 'lowest_total') {
      return canonical.slice().sort(function (a, b) {
        var diff = a.metrics.totalCost - b.metrics.totalCost;
        if (Math.abs(diff) > 1e-9) return diff;
        return compareCanonical(a, b);
      });
    }

    if (mode === 'newest') {
      return canonical.slice().sort(function (a, b) {
        var timeA = Date.parse(a.quote.updatedAt || a.quote.createdAt || '') || 0;
        var timeB = Date.parse(b.quote.updatedAt || b.quote.createdAt || '') || 0;
        if (timeB !== timeA) return timeB - timeA;
        return compareCanonical(a, b);
      });
    }

    return canonical;
  }

  var api = {
    PACKAGING_PRESETS: PACKAGING_PRESETS,
    parseNumberInput: parseNumberInput,
    formatCurrency: formatCurrency,
    formatPricePerMl: formatPricePerMl,
    formatVolume: formatVolume,
    formatDecimal: formatDecimal,
    formatPercentDiff: formatPercentDiff,
    getPresetById: getPresetById,
    findPresetByModelAndVolume: findPresetByModelAndVolume,
    normalizeSimulatorConfig: normalizeSimulatorConfig,
    calculateQuoteMetrics: calculateQuoteMetrics,
    rankQuotes: rankQuotes
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.CotarCerveja = root.CotarCerveja || {};
  root.CotarCerveja.Calculator = api;
})(typeof window !== 'undefined' ? window : globalThis);
