(function (root) {
  'use strict';

  var STORAGE_KEY = 'cotar_cerveja:v1';
  var THEME_KEY = 'cotar_cerveja:theme';
  var SCHEMA_VERSION = 1;

  function getCalculator() {
    if (root.CotarCerveja && root.CotarCerveja.Calculator) {
      return root.CotarCerveja.Calculator;
    }
    if (typeof require === 'function') {
      return require('./calculator.js');
    }
    throw new Error('Calculator module not loaded');
  }

  function createDefaultState() {
    return {
      version: SCHEMA_VERSION,
      simulator: {
        mode: 'single',
        targetValue: 1,
        defaultDeliveryFee: 0
      },
      quotes: []
    };
  }

  function generateId() {
    var rand = Math.random().toString(36).slice(2, 8);
    return 'q_' + Date.now() + '_' + rand;
  }

  function cleanText(val, maxLen) {
    var text = String(val === null || val === undefined ? '' : val).trim().replace(/\s+/g, ' ');
    if (maxLen && text.length > maxLen) {
      return text.slice(0, maxLen);
    }
    return text;
  }

  function validateAndNormalizeQuote(input, existingId, existingCreatedAt) {
    var calc = getCalculator();
    var errors = [];

    var establishment = cleanText(input.establishment, 60);
    if (!establishment) {
      errors.push('Informe o estabelecimento ou aplicativo.');
    }

    var brand = cleanText(input.brand, 60);
    if (!brand) {
      errors.push('Informe a marca da cerveja.');
    }

    var volumeMl = calc.parseNumberInput(input.volumeMl);
    if (!Number.isFinite(volumeMl) || volumeMl <= 0 || volumeMl > 100000) {
      errors.push('Informe um volume válido em ml (maior que 0 e até 100.000 ml).');
    }

    var rawPack = input.packQuantity === '' || input.packQuantity === null || input.packQuantity === undefined
      ? 1
      : calc.parseNumberInput(input.packQuantity);
    var packQuantity = Number.isFinite(rawPack) ? Math.round(rawPack) : NaN;
    if (!Number.isFinite(packQuantity) || packQuantity < 1 || packQuantity > 1000 || Math.abs(rawPack - packQuantity) > 1e-6) {
      errors.push('A quantidade no pacote deve ser um número inteiro entre 1 e 1.000.');
    }

    var price = calc.parseNumberInput(input.price);
    if (!Number.isFinite(price) || price <= 0 || price > 1000000) {
      errors.push('Informe um preço válido maior que zero.');
    }

    var isDelivery = Boolean(input.isDelivery);
    var deliveryFee = null;
    if (isDelivery) {
      var parsedFee = calc.parseNumberInput(input.deliveryFee);
      if (parsedFee !== null) {
        if (!Number.isFinite(parsedFee) || parsedFee < 0 || parsedFee > 10000) {
          errors.push('A taxa de entrega deve ser maior ou igual a zero.');
        } else {
          deliveryFee = Number(parsedFee.toFixed(2));
        }
      }
    }

    var model = cleanText(input.model, 50);
    if (!model) {
      model = Number.isFinite(volumeMl) ? ('Embalagem ' + Math.round(volumeMl) + 'ml') : 'Personalizado';
    }

    var notes = cleanText(input.notes, 120);

    if (errors.length > 0) {
      return { ok: false, errors: errors, quote: null };
    }

    var now = new Date().toISOString();
    var createdAt = existingCreatedAt && !Number.isNaN(Date.parse(existingCreatedAt))
      ? existingCreatedAt
      : (input.createdAt && !Number.isNaN(Date.parse(input.createdAt)) ? input.createdAt : now);
    var updatedAt = input.updatedAt && !Number.isNaN(Date.parse(input.updatedAt))
      ? input.updatedAt
      : now;

    return {
      ok: true,
      errors: [],
      quote: {
        id: cleanText(existingId || input.id, 64) || generateId(),
        establishment: establishment,
        brand: brand,
        model: model,
        volumeMl: Math.round(volumeMl * 100) / 100,
        packQuantity: packQuantity,
        price: Math.round(price * 100) / 100,
        isDelivery: isDelivery,
        deliveryFee: deliveryFee,
        notes: notes,
        createdAt: createdAt,
        updatedAt: updatedAt
      }
    };
  }

  function loadState() {
    var calc = getCalculator();
    var fallback = createDefaultState();

    try {
      var raw = root.localStorage ? root.localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return fallback;

      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;

      var sim = calc.normalizeSimulatorConfig(parsed.simulator);
      var validQuotes = [];
      if (Array.isArray(parsed.quotes)) {
        for (var i = 0; i < parsed.quotes.length; i++) {
          var res = validateAndNormalizeQuote(parsed.quotes[i], parsed.quotes[i] && parsed.quotes[i].id, parsed.quotes[i] && parsed.quotes[i].createdAt);
          if (res.ok) validQuotes.push(res.quote);
        }
      }

      return {
        version: SCHEMA_VERSION,
        simulator: sim,
        quotes: validQuotes
      };
    } catch (_err) {
      return fallback;
    }
  }

  function saveState(state) {
    try {
      if (!root.localStorage) return false;
      var payload = {
        version: SCHEMA_VERSION,
        simulator: getCalculator().normalizeSimulatorConfig(state.simulator),
        quotes: Array.isArray(state.quotes) ? state.quotes : []
      };
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function loadTheme() {
    try {
      return (root.localStorage && root.localStorage.getItem(THEME_KEY)) || 'light';
    } catch (_err) {
      return 'light';
    }
  }

  function saveTheme(theme) {
    try {
      if (root.localStorage) {
        root.localStorage.setItem(THEME_KEY, theme);
      }
    } catch (_err) {
      // Ignore storage failures
    }
  }

  function exportStateToJson(state) {
    var payload = {
      app: 'Cotar Cerveja',
      version: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      simulator: getCalculator().normalizeSimulatorConfig(state.simulator),
      quotes: state.quotes || []
    };
    return JSON.stringify(payload, null, 2);
  }

  function parseImportedJson(jsonText) {
    try {
      var parsed = JSON.parse(jsonText);
      var rawList = Array.isArray(parsed)
        ? parsed
        : (parsed && Array.isArray(parsed.quotes) ? parsed.quotes : null);

      if (!rawList) {
        return { ok: false, error: 'Arquivo inválido: lista de cotações não encontrada.' };
      }

      var validQuotes = [];
      var skippedCount = 0;
      for (var i = 0; i < rawList.length; i++) {
        var res = validateAndNormalizeQuote(rawList[i]);
        if (res.ok) {
          validQuotes.push(res.quote);
        } else {
          skippedCount++;
        }
      }

      if (validQuotes.length === 0) {
        return { ok: false, error: 'Nenhuma cotação válida encontrada no arquivo.' };
      }

      var simulator = parsed && parsed.simulator
        ? getCalculator().normalizeSimulatorConfig(parsed.simulator)
        : null;

      return {
        ok: true,
        quotes: validQuotes,
        simulator: simulator,
        skippedCount: skippedCount
      };
    } catch (_err) {
      return { ok: false, error: 'Não foi possível ler o JSON. Verifique se o arquivo está correto.' };
    }
  }

  function buildShareSummary(rankedItems) {
    var calc = getCalculator();

    var lines = [
      '🍺 *Cotação de Cerveja — Ranking (menor R$/ml)*',
      ''
    ];

    var limit = Math.min(rankedItems.length, 15);
    for (var i = 0; i < limit; i++) {
      var item = rankedItems[i];
      var q = item.quote;
      var m = item.metrics;
      var medal = item.rank === 1 ? '🥇' : (item.rank === 2 ? '🥈' : (item.rank === 3 ? '🥉' : '#' + item.rank));
      var packStr = q.packQuantity > 1 ? (q.packQuantity + '× ' + q.model) : q.model;
      var deliveryTag = q.isDelivery
        ? (' [Delivery +' + calc.formatCurrency(m.appliedDeliveryFee) + ']')
        : '';
      var diffStr = item.rank === 1 ? ' (Melhor preço)' : (' (' + calc.formatPercentDiff(item.diffPercentVsBest) + ')');

      lines.push(
        medal + ' *' + q.brand + '* — ' + q.establishment + deliveryTag +
        '\n   ' + packStr + ' (' + calc.formatCurrency(q.price) + '/un.) → *' + calc.formatCurrency(m.effectivePricePerLiter) + '/L* (' + calc.formatPricePerMl(m.effectivePricePerMl) + '/ml)' + diffStr +
        '\n   Total p/ ' + calc.formatVolume(m.totalVolumeMl) + ': ' + calc.formatCurrency(m.totalCost)
      );
    }

    if (rankedItems.length > limit) {
      lines.push('\n...e mais ' + (rankedItems.length - limit) + ' opções.');
    }

    return lines.join('\n');
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    createDefaultState: createDefaultState,
    generateId: generateId,
    validateAndNormalizeQuote: validateAndNormalizeQuote,
    loadState: loadState,
    saveState: saveState,
    loadTheme: loadTheme,
    saveTheme: saveTheme,
    exportStateToJson: exportStateToJson,
    parseImportedJson: parseImportedJson,
    buildShareSummary: buildShareSummary
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.CotarCerveja = root.CotarCerveja || {};
  root.CotarCerveja.Storage = api;
})(typeof window !== 'undefined' ? window : globalThis);
