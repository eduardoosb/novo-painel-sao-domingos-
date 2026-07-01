(() => {
  "use strict";

  const data = window.FAROL_DATA;
  const config = window.FAROL_CONFIG || {};

  if (!data || !data.facts || !data.dimensions) {
    document.body.innerHTML = '<main style="padding:32px;font-family:system-ui"><h1>Dados não encontrados</h1><p>Execute ATUALIZAR_DADOS.bat para gerar o arquivo consolidado.</p></main>';
    return;
  }

  const DEMO = {
    healthScore: 78,
    cash: 128450,
    stockKg: 18400,
    margin: 18.4,
    cashSeries: [128450, 141300, 133900, 149200, 166100, 160800, 160800, 157900, 165900, 165900, 160900, 160900, 168100, 168100],
    cashLabels: ["04/05", "05/05", "06/05", "07/05", "08/05", "09/05", "10/05", "11/05", "12/05", "13/05", "14/05", "15/05", "16/05", "18/05"],
    market: [
      { label: "Cacau futuro NY", value: "US$ 4.120/t", change: "−1,8% no dia", direction: "down" },
      { label: "Dólar comercial", value: "R$ 5,42", change: "+0,4% no dia", direction: "up" },
      { label: "Preço regional", value: "R$ 38,60/kg", change: "referência ilustrativa", direction: "neutral" },
      { label: "Volatilidade 30d", value: "Elevada", change: "monitoramento recomendado", direction: "down" }
    ],
    marketSeries: [5080, 5010, 4935, 4870, 4805, 4720, 4680, 4590, 4475, 4510, 4390, 4310, 4240, 4120],
    marketLabels: ["D-30", "D-28", "D-26", "D-24", "D-22", "D-20", "D-18", "D-16", "D-14", "D-12", "D-10", "D-8", "D-4", "Hoje"],
    news: [
      { tag: "Oferta global", title: "Exemplo de manchete sobre projeções de safra e disponibilidade internacional de cacau", source: "Fonte futura: agência de notícias ou provedor de commodities" },
      { tag: "Bahia", title: "Exemplo de notícia sobre produção, produtividade e políticas para a cadeia cacaueira baiana", source: "Fonte futura: órgãos oficiais e imprensa especializada" },
      { tag: "Demanda", title: "Exemplo de análise sobre consumo de chocolate, estoques industriais e repasse de preços", source: "Fonte futura: relatórios setoriais" },
      { tag: "Câmbio", title: "Exemplo de alerta sobre os efeitos do dólar na formação do preço recebido pelo produtor", source: "Fonte futura: mercado financeiro" }
    ],
    stockExamples: [
      { date: "03/06/2026", movement: "Entrada", lot: "LCX-0101", quantity: "18,0", unit: "caixas", destination: "Fermentação", balance: "18,0 caixas" },
      { date: "10/06/2026", movement: "Baixa", lot: "LCX-0101", quantity: "156,0", unit: "kg", destination: "Estoque seco", balance: "156,0 kg" },
      { date: "14/06/2026", movement: "Saída", lot: "LCX-0101", quantity: "80,0", unit: "kg", destination: "Comprador regional", balance: "76,0 kg" }
    ]
  };

  const state = {
    period: "all",
    roca: "all",
    partner: "all",
    section: "business"
  };

  const asOf = parseDate(data.meta.as_of) || new Date();
  const operationalSectionIds = new Set(["farm-overview", "production", "services", "visits", "efficiency", "stock", "lots", "quality", "report"]);

  const ids = [
    "companyName", "panelVersion", "filterShell", "periodControl", "periodTrigger", "periodTriggerLabel", "periodPopover", "periodOptions", "closePeriodPopover",
    "rocaFilter", "partnerFilter", "clearFilters", "dataPeriodLabel", "overviewStatus", "overviewMetrics", "monthlyChart", "priorityList", "integratedTable",
    "productionMetrics", "productionByRoca", "yieldByRoca", "dryLotsTable", "dryCaption", "serviceMetrics", "costByService", "costByRoca", "servicesTable",
    "visitMetrics", "lastVisitTable", "actionsTable", "visitsTable", "efficiencyMetrics", "efficiencyTable", "stockMetrics", "stockChart", "stockExampleTable",
    "lotMetrics", "lotsStatus", "pendingLotsTable", "pendingCaption", "marketTickerPreview", "marketTickers", "newsList", "swotGrid", "qualityMetrics", "qualityIssues", "sourceList",
    "assistantMessages", "assistantForm", "assistantInput", "reportDate", "reportBody", "methodologyModal", "updateModal", "methodologyBtn", "updateBtn", "printBtn",
    "reportPrintBtn", "menuToggle", "sidebar", "sidebarClose", "mobileBackdrop", "assistantPanel", "assistantClose", "mobileDock", "businessMetrics", "businessPriorityList", "businessCashChart", "businessHealthMarker", "marketChart"
  ];
  const els = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));

  init();

  function init() {
    els.companyName.textContent = data.meta.company || config.company || "Fazenda São Domingos";
    els.panelVersion.textContent = `v${data.meta.panel_version || "5.0"}`;
    populateFilters();
    bindEvents();
    setupVisualViewport();
    renderAll();
    seedAssistant();
    switchSection("business", false);
  }

  function populateFilters() {
    const rocas = data.dimensions.rocas.filter(item => norm(item.status) !== "inativa");
    els.rocaFilter.innerHTML = `<option value="all">Todas as roças</option>${rocas.map(item => `<option value="${escapeHtml(item.roca_id)}">${escapeHtml(item.roca)}</option>`).join("")}`;
    els.partnerFilter.innerHTML = `<option value="all">Todos os parceiros</option>${data.dimensions.partners.map(item => `<option value="${escapeHtml(item.partner)}">${escapeHtml(item.partner)}</option>`).join("")}`;
    renderPeriodOptions();
  }

  function renderPeriodOptions() {
    const months = collectMonths();
    const years = [...new Set(months.map(item => item.slice(0, 4)))].sort().reverse();
    const quarters = [...new Set(months.map(month => `${month.slice(0, 4)}-Q${Math.floor((Number(month.slice(5, 7)) - 1) / 3) + 1}`))].sort().reverse();
    const groups = [
      { label: "Histórico", options: [{ value: "all", label: "Todo o histórico" }] },
      { label: "Anos", options: years.map(year => ({ value: `year:${year}`, label: year })) },
      { label: "Trimestres", options: quarters.map(quarter => ({ value: `quarter:${quarter}`, label: quarterLabel(quarter) })) },
      { label: "Meses", options: months.slice().reverse().map(month => ({ value: `month:${month}`, label: capitalize(monthLabel(month)) })) }
    ].filter(group => group.options.length);

    els.periodOptions.innerHTML = groups.map(group => `
      <div class="period-group">
        <span class="period-group-label">${escapeHtml(group.label)}</span>
        <div class="period-button-grid">
          ${group.options.map(option => `<button class="period-option ${option.value === state.period ? "active" : ""}" data-period="${escapeHtml(option.value)}" type="button">${escapeHtml(option.label)}</button>`).join("")}
        </div>
      </div>`).join("");
  }

  function bindEvents() {
    document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click", () => switchSection(button.dataset.section)));
    document.querySelectorAll("[data-goto]").forEach(button => button.addEventListener("click", () => switchSection(button.dataset.goto)));

    els.periodTrigger.addEventListener("click", event => {
      event.stopPropagation();
      const willOpen = els.periodPopover.hidden;
      els.periodPopover.hidden = !willOpen;
      els.periodTrigger.setAttribute("aria-expanded", String(willOpen));
      document.body.classList.toggle("period-sheet-open", willOpen);
      updateMobileBackdrop();
    });
    els.closePeriodPopover.addEventListener("click", closePeriodPopover);
    els.periodOptions.addEventListener("click", event => {
      const button = event.target.closest("[data-period]");
      if (!button) return;
      state.period = button.dataset.period;
      renderPeriodOptions();
      closePeriodPopover();
      renderAll();
    });
    document.addEventListener("click", event => {
      if (!els.periodControl.contains(event.target)) closePeriodPopover();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeMobileOverlays();
    });

    els.rocaFilter.addEventListener("change", () => {
      state.roca = els.rocaFilter.value;
      syncPartnerFromRoca();
      renderAll();
    });
    els.partnerFilter.addEventListener("change", () => {
      state.partner = els.partnerFilter.value;
      if (state.roca !== "all") {
        const selected = data.dimensions.rocas.find(item => item.roca_id === state.roca);
        if (!selected || (state.partner !== "all" && selected.partner !== state.partner)) {
          state.roca = "all";
          els.rocaFilter.value = "all";
        }
      }
      renderAll();
    });
    els.clearFilters.addEventListener("click", resetFilters);

    els.methodologyBtn.addEventListener("click", () => els.methodologyModal.showModal());
    els.updateBtn.addEventListener("click", () => els.updateModal.showModal());
    document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => document.getElementById(button.dataset.close).close()));
    [els.methodologyModal, els.updateModal].forEach(modal => modal.addEventListener("click", event => { if (event.target === modal) modal.close(); }));

    els.printBtn.addEventListener("click", () => { switchSection("report"); setTimeout(() => window.print(), 100); });
    els.reportPrintBtn.addEventListener("click", () => window.print());
    els.menuToggle.addEventListener("click", openSidebar);
    els.sidebarClose.addEventListener("click", closeSidebar);
    els.assistantClose.addEventListener("click", closeAssistant);
    els.mobileBackdrop.addEventListener("click", closeMobileOverlays);
    els.mobileDock.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.dataset.mobileSection) {
        switchSection(button.dataset.mobileSection);
        return;
      }
      if (button.dataset.mobileAction === "menu") openSidebar();
      if (button.dataset.mobileAction === "assistant") openAssistant();
      if (button.dataset.mobileAction === "filters") openMobileFilters();
    });
    window.addEventListener("resize", () => {
      setupVisualViewport();
      if (window.innerWidth > 960) closeMobileOverlays();
      renderResponsiveCharts();
    }, { passive: true });

    document.querySelectorAll(".quick-action").forEach(button => button.addEventListener("click", () => askClara(button.dataset.question, button.textContent)));
    els.assistantForm.addEventListener("submit", event => {
      event.preventDefault();
      const question = els.assistantInput.value.trim();
      if (!question) return;
      askClara(question, question);
      els.assistantInput.value = "";
    });
  }

  function closePeriodPopover() {
    els.periodPopover.hidden = true;
    els.periodTrigger.setAttribute("aria-expanded", "false");
    document.body.classList.remove("period-sheet-open");
    updateMobileBackdrop();
  }

  function openSidebar() {
    closeAssistant();
    closePeriodPopover();
    els.sidebar.classList.add("open");
    document.body.classList.add("sidebar-open");
    updateMobileBackdrop();
  }

  function closeSidebar() {
    els.sidebar.classList.remove("open");
    document.body.classList.remove("sidebar-open");
    updateMobileBackdrop();
  }

  function openAssistant() {
    closeSidebar();
    closePeriodPopover();
    els.assistantPanel.classList.add("open");
    document.body.classList.add("assistant-open");
    updateMobileBackdrop();
  }

  function closeAssistant() {
    els.assistantPanel.classList.remove("open");
    document.body.classList.remove("assistant-open");
    updateMobileBackdrop();
  }

  function closeMobileOverlays() {
    els.sidebar.classList.remove("open");
    els.assistantPanel.classList.remove("open");
    els.periodPopover.hidden = true;
    els.periodTrigger.setAttribute("aria-expanded", "false");
    document.body.classList.remove("sidebar-open", "assistant-open", "period-sheet-open");
    updateMobileBackdrop();
  }

  function updateMobileBackdrop() {
    const active = window.innerWidth <= 960 && (els.sidebar.classList.contains("open") || els.assistantPanel.classList.contains("open") || !els.periodPopover.hidden);
    els.mobileBackdrop.hidden = !active;
    document.body.classList.toggle("mobile-overlay-open", active);
  }

  function openMobileFilters() {
    if (!operationalSectionIds.has(state.section)) switchSection("farm-overview", false);
    closeMobileOverlays();
    requestAnimationFrame(() => {
      els.filterShell.scrollIntoView({ behavior: "smooth", block: "start" });
      els.filterShell.classList.add("filter-highlight");
      setTimeout(() => els.filterShell.classList.remove("filter-highlight"), 900);
    });
  }

  function setupVisualViewport() {
    const viewport = window.visualViewport;
    const height = viewport ? viewport.height : window.innerHeight;
    document.documentElement.style.setProperty("--visual-viewport-height", `${height}px`);
    if (viewport && !viewport.__farolBound) {
      viewport.addEventListener("resize", setupVisualViewport, { passive: true });
      viewport.__farolBound = true;
    }
  }

  function resetFilters() {
    state.period = "all";
    state.roca = "all";
    state.partner = "all";
    els.rocaFilter.value = "all";
    els.partnerFilter.value = "all";
    renderPeriodOptions();
    renderAll();
  }

  function syncPartnerFromRoca() {
    if (state.roca === "all") return;
    const roca = data.dimensions.rocas.find(item => item.roca_id === state.roca);
    if (roca) {
      state.partner = roca.partner;
      els.partnerFilter.value = roca.partner;
    }
  }

  function switchSection(sectionId, scroll = true) {
    if (!document.getElementById(sectionId)) return;
    state.section = sectionId;
    document.querySelectorAll(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.section === sectionId));
    document.querySelectorAll(".content-section").forEach(section => section.classList.toggle("active", section.id === sectionId));
    els.filterShell.hidden = !operationalSectionIds.has(sectionId);
    closeMobileOverlays();
    document.querySelectorAll("[data-mobile-section]").forEach(button => button.classList.toggle("active", button.dataset.mobileSection === sectionId));
    if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderAll() {
    const view = getView();
    const globalView = getGlobalView();
    renderPeriodLabel();
    renderBusiness(globalView);
    renderOverview(view);
    renderProduction(view);
    renderServices(view);
    renderVisits(view);
    renderEfficiency(view);
    renderStock(view);
    renderLots(view);
    renderMarket();
    renderSwot(globalView);
    renderQuality();
    renderReport(view);
    annotateTablesForMobile();
    renderResponsiveCharts();
  }

  function getView() {
    const mole = data.facts.production_mole.filter(item => factMatches(item, "entry_date"));
    const dry = data.facts.production_dry.filter(item => factMatches(item, "drying_date"));
    const services = data.facts.services.filter(item => factMatches(item, "date"));
    const visits = data.facts.visits.filter(item => factMatches(item, "date"));
    const actions = data.facts.actions.filter(item => factMatches(item, "visit_date"));
    const coverageVisits = data.facts.visits.filter(item => dimensionMatches(item));
    const relevantRocas = filteredRocas();
    const integrated = aggregateByRoca({ mole, dry, services, visits, actions }, relevantRocas);
    return { mole, dry, services, visits, actions, coverageVisits, integrated, relevantRocas };
  }

  function getGlobalView() {
    const mole = data.facts.production_mole.slice();
    const dry = data.facts.production_dry.slice();
    const services = data.facts.services.slice();
    const visits = data.facts.visits.slice();
    const actions = data.facts.actions.slice();
    const coverageVisits = visits.slice();
    const relevantRocas = data.dimensions.rocas.filter(roca => norm(roca.status) !== "inativa");
    const integrated = aggregateByRoca({ mole, dry, services, visits, actions }, relevantRocas);
    return { mole, dry, services, visits, actions, coverageVisits, integrated, relevantRocas };
  }

  function factMatches(item, dateField) {
    return dimensionMatches(item) && periodMatches(item[dateField]);
  }

  function dimensionMatches(item) {
    if (state.roca !== "all" && item.roca_id !== state.roca) return false;
    if (state.partner !== "all" && item.partner !== state.partner) return false;
    return true;
  }

  function periodMatches(value) {
    if (state.period === "all") return true;
    const date = parseDate(value);
    if (!date) return false;
    const year = String(date.getFullYear());
    const month = `${year}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const quarter = `${year}-Q${Math.floor(date.getMonth() / 3) + 1}`;
    if (state.period.startsWith("year:")) return year === state.period.slice(5);
    if (state.period.startsWith("month:")) return month === state.period.slice(6);
    if (state.period.startsWith("quarter:")) return quarter === state.period.slice(8);
    return true;
  }

  function renderPeriodLabel() {
    const dimensions = [];
    if (state.roca !== "all") dimensions.push(els.rocaFilter.options[els.rocaFilter.selectedIndex]?.textContent || "Roça selecionada");
    else if (state.partner !== "all") dimensions.push(state.partner);
    const label = periodHumanLabel(state.period);
    els.periodTriggerLabel.textContent = label;
    els.dataPeriodLabel.textContent = `${label}${dimensions.length ? ` · ${dimensions.join(" · ")}` : ""}`;
  }

  function renderBusiness(view) {
    const metrics = calculateMetrics(view);
    els.businessHealthMarker.style.left = `${DEMO.healthScore}%`;
    els.businessMetrics.innerHTML = [
      metricCard("Saldo em caixa", money(DEMO.cash), "Cobertura financeira ilustrativa", "demo"),
      metricCard("Produção seca", `${formatNumber(metrics.dryKg, 1)} kg`, "Dado das bases consolidadas", "positive"),
      metricCard("Custos registrados", money(metrics.serviceCost), "Serviços e diárias", ""),
      metricCard("Estoque de cacau", `${formatNumber(DEMO.stockKg)} kg`, "Exemplo visual, sem base de saídas", "demo"),
      metricCard("Lotes pendentes", formatNumber(metrics.pendingLots), `${formatNumber(metrics.pendingBoxes, 1)} caixas sem baixa`, metrics.pendingLots ? "warning" : "positive"),
      metricCard("Margem estimada", `${formatNumber(DEMO.margin, 1)}%`, "Componente demonstrativo", "demo")
    ].join("");

    renderSvgLine(els.businessCashChart, DEMO.cashSeries, DEMO.cashLabels, compactMoney, { area: true, finalDot: true });
    const priorities = buildPriorities(view, metrics).slice(0, 3);
    priorities.push({ title: "Acompanhar mercado do cacau", description: "A área de inteligência está preparada para cotações e notícias quando a fonte externa for definida." });
    els.businessPriorityList.innerHTML = priorities.slice(0, 4).map(item => `<li><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.description)}</span></li>`).join("");
    els.marketTickerPreview.innerHTML = DEMO.market.slice(0, 3).map(tickerCard).join("");
  }

  function calculateMetrics(view) {
    const boxes = sum(view.mole.map(item => item.boxes));
    const dryKg = sum(view.dry.map(item => item.dry_kg));
    const pending = view.mole.filter(item => norm(item.status).includes("pend"));
    const serviceCost = sum(view.services.map(item => item.value));
    const openActions = view.actions.filter(item => !["concluido", "cancelado"].includes(norm(item.status))).length;
    const overdueActions = view.actions.filter(item => norm(item.deadline_status).includes("atras")).length;
    const lastVisits = lastVisitsByRoca(view.coverageVisits);
    const relevantRocas = view.relevantRocas || filteredRocas();
    const staleRocas = relevantRocas.filter(roca => {
      const visit = lastVisits.get(roca.roca_id);
      if (!visit) return true;
      const days = daysBetween(parseDate(visit.date), asOf);
      return days > Number(config.staleVisitDays || 45);
    }).length;
    const sourceBoxes = sum(view.dry.map(item => item.source_boxes));
    const dryingDays = view.dry.map(item => Number(item.drying_days)).filter(Number.isFinite);
    const paidRecords = view.services.filter(item => item.value != null).length;
    const openDays = pending.map(item => daysBetween(parseDate(item.entry_date), asOf)).filter(days => Number.isFinite(days) && days >= 0);
    return {
      boxes,
      dryKg,
      pendingLots: pending.length,
      pendingBoxes: sum(pending.map(item => item.boxes)),
      serviceCost,
      openActions,
      overdueActions,
      staleRocas,
      weightedYield: sourceBoxes ? dryKg / sourceBoxes : null,
      avgDryingDays: dryingDays.length ? sum(dryingDays) / dryingDays.length : null,
      serviceNoValue: view.services.filter(item => item.value == null).length,
      workers: new Set(view.services.map(item => item.worker).filter(Boolean)).size,
      costPerKg: dryKg ? serviceCost / dryKg : null,
      boxesPerPaidRecord: paidRecords ? boxes / paidRecords : null,
      avgOpenDays: openDays.length ? sum(openDays) / openDays.length : null,
      oldestOpenDays: openDays.length ? Math.max(...openDays) : null
    };
  }

  function renderOverview(view) {
    const metrics = calculateMetrics(view);
    const priorities = buildPriorities(view, metrics);
    const hasAttention = metrics.pendingLots || metrics.staleRocas || metrics.serviceNoValue || metrics.overdueActions;
    els.overviewStatus.textContent = hasAttention ? "Pontos de atenção" : "Sem alerta crítico";
    els.overviewStatus.className = `status-pill ${hasAttention ? "" : "positive"}`;
    els.overviewMetrics.innerHTML = [
      metricCard("Caixas de cacau mole", formatNumber(metrics.boxes, 1), `${formatNumber(view.mole.length)} lotes no recorte`, "positive"),
      metricCard("Cacau seco", `${formatNumber(metrics.dryKg, 1)} kg`, `${formatNumber(view.dry.length)} lotes baixados`, "positive"),
      metricCard("Lotes pendentes", formatNumber(metrics.pendingLots), `${formatNumber(metrics.pendingBoxes, 1)} caixas aguardando baixa`, metrics.pendingLots ? "warning" : "positive"),
      metricCard("Serviços e diárias", money(metrics.serviceCost), `${formatNumber(view.services.length)} lançamentos`, ""),
      metricCard("Visitas realizadas", formatNumber(view.visits.length), `${formatNumber(metrics.staleRocas)} roças sem visita recente`, metrics.staleRocas ? "warning" : "positive"),
      metricCard("Ações em aberto", formatNumber(metrics.openActions), view.actions.length ? `${formatNumber(metrics.overdueActions)} atrasadas` : "Base de ações sem registros", view.actions.length && metrics.overdueActions ? "danger" : "")
    ].join("");
    renderMonthlyChart(view, els.monthlyChart, true);
    els.priorityList.innerHTML = priorities.map(item => `<li><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.description)}</span></li>`).join("");
    renderIntegratedTable(view.integrated);
  }

  function renderMonthlyChart(view, target, includeCost) {
    const grouped = new Map();
    const ensure = month => {
      if (!grouped.has(month)) grouped.set(month, { month, boxes: 0, kg: 0, cost: 0 });
      return grouped.get(month);
    };
    view.mole.forEach(item => { const month = monthKey(item.entry_date); if (month) ensure(month).boxes += Number(item.boxes || 0); });
    view.dry.forEach(item => { const month = monthKey(item.drying_date); if (month) ensure(month).kg += Number(item.dry_kg || 0); });
    if (includeCost) view.services.forEach(item => { const month = monthKey(item.date); if (month) ensure(month).cost += Number(item.value || 0); });
    const rows = [...grouped.values()].sort((a, b) => a.month.localeCompare(b.month));
    if (!rows.length) {
      target.innerHTML = emptyState("Não há dados para construir a série mensal no recorte selecionado.");
      return;
    }
    const maxBoxes = Math.max(...rows.map(item => item.boxes), 1);
    const maxKg = Math.max(...rows.map(item => item.kg), 1);
    const maxCost = Math.max(...rows.map(item => item.cost), 1);
    target.innerHTML = `
      <div class="chart-legend">
        <span><i class="legend-dot boxes"></i>Caixas mole</span>
        <span><i class="legend-dot kg"></i>Kg seco</span>
        ${includeCost ? '<span><i class="legend-dot cost"></i>Custo registrado</span>' : ""}
      </div>
      <div class="chart-grid" style="--months:${rows.length}">
        ${rows.map(item => `<div class="chart-month"><div class="chart-bars">
          <div class="chart-bar boxes" style="height:${Math.max(2, item.boxes / maxBoxes * 100)}%" data-tip="${formatNumber(item.boxes, 1)} caixas"></div>
          <div class="chart-bar kg" style="height:${Math.max(2, item.kg / maxKg * 100)}%" data-tip="${formatNumber(item.kg, 1)} kg"></div>
          ${includeCost ? `<div class="chart-bar cost" style="height:${Math.max(2, item.cost / maxCost * 100)}%" data-tip="${money(item.cost)}"></div>` : ""}
        </div><div class="chart-label">${escapeHtml(shortMonthLabel(item.month))}</div></div>`).join("")}
      </div>`;
  }

  function aggregateByRoca(view, rocas = filteredRocas()) {
    const rows = rocas.map(roca => ({
      roca_id: roca.roca_id,
      roca: roca.roca,
      partner: roca.partner,
      boxes: 0,
      dryKg: 0,
      pending: 0,
      cost: 0,
      visits: 0,
      paidRecords: 0,
      serviceRecords: 0,
      actions: 0
    }));
    const map = new Map(rows.map(item => [item.roca_id, item]));
    view.mole.forEach(item => {
      const row = map.get(item.roca_id);
      if (!row) return;
      row.boxes += Number(item.boxes || 0);
      if (norm(item.status).includes("pend")) row.pending += 1;
    });
    view.dry.forEach(item => { const row = map.get(item.roca_id); if (row) row.dryKg += Number(item.dry_kg || 0); });
    view.services.forEach(item => {
      const row = map.get(item.roca_id);
      if (!row) return;
      row.serviceRecords += 1;
      if (item.value != null) {
        row.cost += Number(item.value);
        row.paidRecords += 1;
      }
    });
    view.visits.forEach(item => { const row = map.get(item.roca_id); if (row) row.visits += 1; });
    view.actions.forEach(item => { const row = map.get(item.roca_id); if (row) row.actions += 1; });
    return rows;
  }

  function renderIntegratedTable(rows) {
    const sorted = rows.filter(item => item.boxes || item.dryKg || item.cost || item.visits || item.pending).sort((a, b) => b.boxes - a.boxes || b.cost - a.cost);
    if (!sorted.length) {
      els.integratedTable.innerHTML = emptyTable(7, "Nenhum registro encontrado para os filtros selecionados.");
      return;
    }
    els.integratedTable.innerHTML = sorted.map(item => `<tr>
      <td><strong>${escapeHtml(item.roca)}</strong></td>
      <td>${escapeHtml(item.partner)}</td>
      <td class="numeric">${formatNumber(item.boxes, 1)}</td>
      <td class="numeric">${formatNumber(item.dryKg, 1)}</td>
      <td class="numeric">${money(item.cost)}</td>
      <td class="numeric">${formatNumber(item.visits)}</td>
      <td class="numeric">${formatNumber(item.pending)}</td>
    </tr>`).join("");
  }

  function renderProduction(view) {
    const metrics = calculateMetrics(view);
    els.productionMetrics.innerHTML = [
      metricCard("Caixas mole", formatNumber(metrics.boxes, 1), `${view.mole.length} lotes`, "positive"),
      metricCard("Kg seco", formatNumber(metrics.dryKg, 1), `${view.dry.length} baixas`, "positive"),
      metricCard("Rendimento médio", metrics.weightedYield == null ? "—" : `${formatNumber(metrics.weightedYield, 2)} kg/caixa`, "Média ponderada pelas caixas de origem", ""),
      metricCard("Tempo médio de secagem", metrics.avgDryingDays == null ? "—" : `${formatNumber(metrics.avgDryingDays, 1)} dias`, "Somente lotes com baixa", "")
    ].join("");

    renderRank(els.productionByRoca, view.integrated.filter(item => item.boxes > 0).sort((a, b) => b.boxes - a.boxes).map(item => ({ name: item.roca, subtitle: item.partner, value: item.boxes, formatted: `${formatNumber(item.boxes, 1)} caixas` })));

    const yieldRows = view.integrated.map(row => {
      const dryLots = view.dry.filter(item => item.roca_id === row.roca_id);
      const boxes = sum(dryLots.map(item => item.source_boxes));
      const kg = sum(dryLots.map(item => item.dry_kg));
      return { name: row.roca, subtitle: row.partner, value: boxes ? kg / boxes : 0, formatted: boxes ? `${formatNumber(kg / boxes, 2)} kg/caixa` : "—" };
    }).filter(item => item.value > 0).sort((a, b) => b.value - a.value);
    renderRank(els.yieldByRoca, yieldRows);

    const dryRows = view.dry.slice().sort((a, b) => String(b.drying_date).localeCompare(String(a.drying_date)));
    els.dryCaption.textContent = `${dryRows.length} baixas no recorte`;
    els.dryLotsTable.innerHTML = dryRows.length ? dryRows.map(item => `<tr>
      <td><strong>${escapeHtml(item.lot_id)}</strong></td>
      <td>${formatDate(item.drying_date)}</td>
      <td>${escapeHtml(item.roca)}</td>
      <td>${escapeHtml(item.partner)}</td>
      <td class="numeric">${formatNumber(item.source_boxes, 1)}</td>
      <td class="numeric">${formatNumber(item.dry_kg, 1)}</td>
      <td class="numeric">${formatNumber(item.yield_kg_box, 2)}</td>
      <td class="numeric">${Number.isFinite(Number(item.drying_days)) ? formatNumber(item.drying_days, 1) : "—"}</td>
    </tr>`).join("") : emptyTable(8, "Não há baixas de cacau seco no recorte selecionado.");
  }

  function renderServices(view) {
    const metrics = calculateMetrics(view);
    els.serviceMetrics.innerHTML = [
      metricCard("Custo registrado", money(metrics.serviceCost), "Somente lançamentos com valor", ""),
      metricCard("Lançamentos", formatNumber(view.services.length), "Serviços e diárias", "positive"),
      metricCard("Trabalhadores", formatNumber(metrics.workers), "Pessoas distintas no recorte", "positive"),
      metricCard("Sem valor informado", formatNumber(metrics.serviceNoValue), "Registros N/A", metrics.serviceNoValue ? "warning" : "positive")
    ].join("");
    renderRank(els.costByService, groupedRank(view.services, "service", "value", money));
    renderRank(els.costByRoca, groupedRank(view.services, "roca", "value", money));

    const rows = view.services.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 150);
    els.servicesTable.innerHTML = rows.length ? rows.map(item => `<tr>
      <td>${formatDate(item.date)}</td>
      <td><strong>${escapeHtml(item.service || "—")}</strong></td>
      <td>${escapeHtml(item.type || "—")}</td>
      <td>${escapeHtml(item.roca || "—")}</td>
      <td>${escapeHtml(item.worker || "—")}</td>
      <td class="numeric">${item.value == null ? "N/A" : money(item.value)}</td>
      <td>${escapeHtml(item.note || "—")}</td>
    </tr>`).join("") : emptyTable(7, "Não há serviços no recorte selecionado.");
  }

  function renderVisits(view) {
    const metrics = calculateMetrics(view);
    els.visitMetrics.innerHTML = [
      metricCard("Visitas realizadas", formatNumber(view.visits.length), "No período selecionado", "positive"),
      metricCard("Roças sem visita recente", formatNumber(metrics.staleRocas), `Limite de ${config.staleVisitDays || 45} dias`, metrics.staleRocas ? "warning" : "positive"),
      metricCard("Ações registradas", formatNumber(view.actions.length), "Acordos e encaminhamentos", ""),
      metricCard("Ações atrasadas", formatNumber(metrics.overdueActions), view.actions.length ? "Prazo vencido" : "Base ainda vazia", metrics.overdueActions ? "danger" : "")
    ].join("");

    const lastVisits = lastVisitsByRoca(view.coverageVisits);
    const coverageRows = filteredRocas().map(roca => {
      const visit = lastVisits.get(roca.roca_id);
      const days = visit ? daysBetween(parseDate(visit.date), asOf) : null;
      return { roca, visit, days };
    }).sort((a, b) => (b.days ?? 99999) - (a.days ?? 99999));
    els.lastVisitTable.innerHTML = coverageRows.length ? coverageRows.map(({ roca, visit, days }) => `<tr>
      <td><strong>${escapeHtml(roca.roca)}</strong></td>
      <td>${escapeHtml(roca.partner)}</td>
      <td>${visit ? formatDate(visit.date) : "Sem registro"}</td>
      <td class="numeric">${days == null ? "—" : days < 0 ? "Programada" : formatNumber(days)}</td>
      <td>${visit ? evaluationBadge(visit.evaluation) : '<span class="badge warn">Sem visita</span>'}</td>
    </tr>`).join("") : emptyTable(5, "Não há roças no filtro selecionado.");

    els.actionsTable.innerHTML = view.actions.length ? view.actions.slice().sort((a, b) => String(a.deadline).localeCompare(String(b.deadline))).map(item => `<tr>
      <td><strong>${escapeHtml(item.action || item.description || "—")}</strong></td>
      <td>${escapeHtml(item.roca || "—")}</td>
      <td>${escapeHtml(item.responsible || "—")}</td>
      <td>${formatDate(item.deadline)}</td>
      <td>${statusBadge(item.status, item.deadline_status)}</td>
    </tr>`).join("") : emptyTable(5, "A base de ações ainda não possui registros.");

    const visitRows = view.visits.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    els.visitsTable.innerHTML = visitRows.length ? visitRows.map(item => `<tr>
      <td>${formatDate(item.date)}</td>
      <td><strong>${escapeHtml(item.roca)}</strong></td>
      <td>${escapeHtml(item.partner)}</td>
      <td>${escapeHtml(item.visitor || "—")}</td>
      <td>${evaluationBadge(item.evaluation)}</td>
      <td>${formatDate(item.recommended_return)}</td>
      <td>${escapeHtml(item.note || item.situation || "—")}</td>
    </tr>`).join("") : emptyTable(7, "Não há visitas no recorte selecionado.");
  }

  function renderEfficiency(view) {
    const metrics = calculateMetrics(view);
    const comparable = view.integrated.filter(item => item.dryKg > 0 && item.cost > 0);
    const totalComparableKg = sum(comparable.map(item => item.dryKg));
    const totalComparableCost = sum(comparable.map(item => item.cost));
    els.efficiencyMetrics.innerHTML = [
      metricCard("Custo por kg seco", metrics.costPerKg == null ? "—" : money(metrics.costPerKg), "Serviços e diárias ÷ kg seco", ""),
      metricCard("Roças comparáveis", formatNumber(comparable.length), "Com custo e produção seca", comparable.length ? "positive" : "warning"),
      metricCard("Custo comparável", money(totalComparableCost), "Somente roças com kg seco", ""),
      metricCard("Produção comparável", `${formatNumber(totalComparableKg, 1)} kg`, "Base do indicador", "positive")
    ].join("");

    const rows = view.integrated.filter(item => item.dryKg || item.cost).sort((a, b) => (b.cost / (b.dryKg || Infinity)) - (a.cost / (a.dryKg || Infinity)));
    els.efficiencyTable.innerHTML = rows.length ? rows.map(item => {
      const costPerKg = item.dryKg && item.cost ? item.cost / item.dryKg : null;
      const boxesPerPaid = item.paidRecords ? item.boxes / item.paidRecords : null;
      let reading = "Comparação incompleta";
      if (costPerKg != null) reading = costPerKg > 20 ? "Custo relativo elevado no recorte" : "Relação observada disponível";
      return `<tr>
        <td><strong>${escapeHtml(item.roca)}</strong></td>
        <td>${escapeHtml(item.partner)}</td>
        <td class="numeric">${formatNumber(item.dryKg, 1)}</td>
        <td class="numeric">${money(item.cost)}</td>
        <td class="numeric">${costPerKg == null ? "—" : money(costPerKg)}</td>
        <td class="numeric">${boxesPerPaid == null ? "—" : formatNumber(boxesPerPaid, 2)}</td>
        <td>${escapeHtml(reading)}</td>
      </tr>`;
    }).join("") : emptyTable(7, "Não há dados para comparação no recorte selecionado.");
  }

  function renderStock(view) {
    const metrics = calculateMetrics(view);
    const processedLots = view.dry.length;
    els.stockMetrics.innerHTML = [
      metricCard("Entradas de cacau mole", `${formatNumber(metrics.boxes, 1)} caixas`, `${view.mole.length} lotes registrados`, "positive"),
      metricCard("Cacau seco baixado", `${formatNumber(metrics.dryKg, 1)} kg`, `${processedLots} lotes concluídos`, "positive"),
      metricCard("Caixas em lotes pendentes", formatNumber(metrics.pendingBoxes, 1), `${metrics.pendingLots} lotes sem baixa`, metrics.pendingLots ? "warning" : "positive"),
      metricCard("Saldo vendável", "Indisponível", "Falta base de saídas e vendas", "warning")
    ].join("");
    renderMonthlyChart(view, els.stockChart, false);
    els.stockExampleTable.innerHTML = DEMO.stockExamples.map(item => `<tr>
      <td>${escapeHtml(item.date)}</td><td><span class="badge ${item.movement === "Entrada" ? "ok" : item.movement === "Saída" ? "danger" : "warn"}">${escapeHtml(item.movement)}</span></td>
      <td><strong>${escapeHtml(item.lot)}</strong></td><td class="numeric">${escapeHtml(item.quantity)}</td><td>${escapeHtml(item.unit)}</td><td>${escapeHtml(item.destination)}</td><td>${escapeHtml(item.balance)}</td>
    </tr>`).join("");
  }

  function renderLots(view) {
    const metrics = calculateMetrics(view);
    const pending = view.mole.filter(item => norm(item.status).includes("pend")).sort((a, b) => String(a.entry_date).localeCompare(String(b.entry_date)));
    els.lotsStatus.textContent = pending.length ? "Em acompanhamento" : "Sem pendências";
    els.lotsStatus.className = `status-pill ${pending.length ? "" : "positive"}`;
    els.lotMetrics.innerHTML = [
      metricCard("Lotes pendentes", formatNumber(metrics.pendingLots), "Sem baixa de cacau seco", metrics.pendingLots ? "warning" : "positive"),
      metricCard("Caixas pendentes", formatNumber(metrics.pendingBoxes, 1), "Volume ainda em processamento", metrics.pendingBoxes ? "warning" : "positive"),
      metricCard("Tempo médio em aberto", metrics.avgOpenDays == null ? "—" : `${formatNumber(metrics.avgOpenDays, 1)} dias`, "Exclui entradas programadas", ""),
      metricCard("Lote mais antigo", metrics.oldestOpenDays == null ? "—" : `${formatNumber(metrics.oldestOpenDays)} dias`, "Entre os registros já iniciados", metrics.oldestOpenDays > 14 ? "danger" : "")
    ].join("");
    els.pendingCaption.textContent = `${pending.length} lotes no recorte`;
    els.pendingLotsTable.innerHTML = pending.length ? pending.map(item => {
      const days = daysBetween(parseDate(item.entry_date), asOf);
      return `<tr>
        <td><strong>${escapeHtml(item.lot_id)}</strong></td>
        <td>${formatDate(item.entry_date)}</td>
        <td>${escapeHtml(item.roca)}</td>
        <td>${escapeHtml(item.partner)}</td>
        <td class="numeric">${formatNumber(item.boxes, 1)}</td>
        <td class="numeric">${days == null ? "—" : days < 0 ? "Programado" : formatNumber(days)}</td>
        <td>${escapeHtml(item.note || "—")}</td>
      </tr>`;
    }).join("") : emptyTable(7, "Não há lotes pendentes no recorte selecionado.");
  }

  function renderMarket() {
    els.marketTickers.innerHTML = DEMO.market.map(tickerCard).join("");
    els.newsList.innerHTML = DEMO.news.map(item => `<article class="news-item"><small>${escapeHtml(item.tag)}</small><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.source)}</span></article>`).join("");
    renderSvgLine(els.marketChart, DEMO.marketSeries, DEMO.marketLabels, value => `US$ ${formatNumber(value)}`, { area: true, finalDot: true });
  }

  function renderSwot(view) {
    const metrics = calculateMetrics(view);
    const swot = [
      {
        cls: "strength",
        icon: "F",
        title: "Forças",
        items: [
          [`${data.dimensions.rocas.length} roças cadastradas em dimensão única`, "Estrutura favorável à comparação e à rastreabilidade por unidade produtiva."],
          [`${formatNumber(metrics.boxes, 1)} caixas registradas no recorte atual`, "A base de produção já permite leitura temporal e ranking por roça."],
          ["Identidade visual e módulos operacionais consolidados", "O protótipo preserva uma experiência gerencial unificada." ]
        ]
      },
      {
        cls: "weakness",
        icon: "W",
        title: "Fraquezas",
        items: [
          ["Base de ações ainda sem registros", "Não é possível medir taxa de cumprimento, atrasos ou tempo médio de conclusão."],
          [`${data.data_quality.service_without_value || 0} serviços sem valor monetário`, "Parte da execução operacional não compõe os indicadores de custo."],
          ["Ausência de vendas, receitas e saídas de estoque", "Margem, caixa e estoque vendável permanecem apenas como conceito visual."]
        ]
      },
      {
        cls: "opportunity",
        icon: "O",
        title: "Oportunidades",
        items: [
          ["Entrada de dados pelo celular", "Pode reduzir atraso de lançamento e ampliar a cobertura das visitas."],
          ["Integração futura com cotações e notícias", "Permite contextualizar decisões de venda e programação da safra."],
          ["Replicação do produto para outras fazendas", "Configurações separadas da lógica facilitam adaptação a novos clientes."]
        ]
      },
      {
        cls: "threat",
        icon: "A",
        title: "Ameaças",
        items: [
          ["Volatilidade do preço do cacau e do câmbio", "Oscilações externas podem alterar rapidamente a atratividade das vendas."],
          ["Decisões baseadas em dados incompletos", "Indicadores financeiros não devem avançar sem bases de receitas, estoque e custos totais."],
          ["Dependência de cadastros textuais divergentes", "Diferenças de nomenclatura podem comprometer cruzamentos entre módulos."]
        ]
      }
    ];
    els.swotGrid.innerHTML = swot.map(block => `<article class="card swot-card ${block.cls}"><div class="swot-card-header"><span class="swot-icon">${block.icon}</span><h3>${escapeHtml(block.title)}</h3></div><ol class="headline-list">${block.items.map(([title, note]) => `<li><strong>${escapeHtml(title)}</strong><span>${escapeHtml(note)}</span></li>`).join("")}</ol></article>`).join("");
  }

  function renderQuality() {
    const q = data.data_quality || {};
    els.qualityMetrics.innerHTML = [
      metricCard("Registros de produção", formatNumber(q.production_records || 0), `${formatNumber(q.production_simulated || 0)} marcados como simulados`, "positive"),
      metricCard("Datas futuras", formatNumber((q.production_future || 0) + (q.dry_future || 0)), "Incluídas no ambiente de testes", "warning"),
      metricCard("Correções de chave", formatNumber(q.service_roca_corrections || 0), "Correspondências aplicadas na consolidação", q.service_roca_corrections ? "warning" : "positive"),
      metricCard("Ações registradas", formatNumber(q.action_records || 0), q.action_records ? "Base disponível" : "Base ainda vazia", q.action_records ? "positive" : "warning")
    ].join("");
    const issues = Array.isArray(q.issues) ? q.issues : [];
    els.qualityIssues.innerHTML = [
      "Os dados simulados e as datas futuras estão incluídos deliberadamente nesta versão de demonstração.",
      ...issues
    ].map(issue => `<li>${escapeHtml(issue)}</li>`).join("");
    els.sourceList.innerHTML = `
      <dt>Atualizado em</dt><dd>${formatDateTime(data.meta.generated_at)}</dd>
      <dt>Data de referência</dt><dd>${formatDate(data.meta.as_of)}</dd>
      <dt>Produção</dt><dd>${escapeHtml(data.meta.sources.production)}</dd>
      <dt>Serviços</dt><dd>${escapeHtml(data.meta.sources.services)}</dd>
      <dt>Observações</dt><dd>${escapeHtml(data.meta.sources.observations)}</dd>`;
  }

  function renderReport(view) {
    const metrics = calculateMetrics(view);
    const priorities = buildPriorities(view, metrics);
    const topProduction = view.integrated.slice().sort((a, b) => b.boxes - a.boxes).find(item => item.boxes > 0);
    const topCost = view.integrated.slice().sort((a, b) => b.cost - a.cost).find(item => item.cost > 0);
    els.reportDate.textContent = `${periodHumanLabel(state.period)} · gerado em ${formatDate(new Date())}`;
    els.reportBody.innerHTML = `
      <section class="report-block"><h4>Resumo executivo</h4><p>No período selecionado, foram registrados ${formatNumber(metrics.boxes, 1)} caixas de cacau mole, ${formatNumber(metrics.dryKg, 1)} kg de cacau seco e ${money(metrics.serviceCost)} em serviços e diárias. Permanecem ${formatNumber(metrics.pendingLots)} lotes pendentes, correspondentes a ${formatNumber(metrics.pendingBoxes, 1)} caixas.</p></section>
      <section class="report-block"><h4>Distribuição operacional</h4><p>${topProduction ? `A maior produção de cacau mole está associada à roça ${escapeHtml(topProduction.roca)}, com ${formatNumber(topProduction.boxes, 1)} caixas.` : "Não há produção de cacau mole no recorte."} ${topCost ? `O maior custo registrado concentra-se na roça ${escapeHtml(topCost.roca)}, com ${money(topCost.cost)}.` : "Não há custo monetário registrado no recorte."}</p></section>
      <section class="report-block"><h4>Acompanhamento</h4><p>Foram registradas ${formatNumber(view.visits.length)} visitas no período. Considerando o histórico disponível e o limite de ${config.staleVisitDays || 45} dias, ${formatNumber(metrics.staleRocas)} roças requerem acompanhamento. A base contém ${formatNumber(view.actions.length)} ações, das quais ${formatNumber(metrics.openActions)} permanecem abertas.</p></section>
      <section class="report-block"><h4>Prioridades recomendadas</h4><ol>${priorities.map(item => `<li><strong>${escapeHtml(item.title)}.</strong> ${escapeHtml(item.description)}</li>`).join("")}</ol></section>
      <section class="report-block"><h4>Limitações</h4><p>Registros simulados e datas futuras estão incluídos para demonstração. O custo apresentado cobre apenas serviços e diárias. Caixa, margem, cotações, notícias e estoque vendável permanecem como componentes conceituais, sem base operacional completa.</p></section>`;
  }

  function buildPriorities(view, metrics) {
    const list = [];
    if (metrics.pendingLots) list.push({ title: "Conferir lotes pendentes", description: `${metrics.pendingLots} lotes, equivalentes a ${formatNumber(metrics.pendingBoxes, 1)} caixas, ainda aguardam baixa de cacau seco.` });
    if (metrics.staleRocas) list.push({ title: "Programar visitas", description: `${metrics.staleRocas} roças estão sem visita registrada ou ultrapassaram ${config.staleVisitDays || 45} dias desde o último acompanhamento.` });
    if (metrics.serviceNoValue) list.push({ title: "Revisar lançamentos sem valor", description: `${metrics.serviceNoValue} serviços foram registrados como N/A e não compõem o custo monetário.` });
    if (!view.actions.length) list.push({ title: "Iniciar o registro de ações", description: "A base de ações está vazia; ainda não é possível acompanhar prazos, cumprimento e recorrência de problemas." });
    const trend = costProductionTrend(view);
    if (trend) list.push(trend);
    if (!list.length) list.push({ title: "Manter a rotina de atualização", description: "Não foram identificados alertas objetivos nas regras disponíveis para o recorte selecionado." });
    return list.slice(0, 5);
  }

  function costProductionTrend(view) {
    const grouped = new Map();
    const ensure = key => {
      if (!grouped.has(key)) grouped.set(key, { boxes: 0, cost: 0 });
      return grouped.get(key);
    };
    view.mole.forEach(item => { const key = monthKey(item.entry_date); if (key) ensure(key).boxes += Number(item.boxes || 0); });
    view.services.forEach(item => { const key = monthKey(item.date); if (key) ensure(key).cost += Number(item.value || 0); });
    const rows = [...grouped.entries()].filter(([, value]) => value.boxes > 0 || value.cost > 0).sort((a, b) => a[0].localeCompare(b[0]));
    if (rows.length < 2) return null;
    const [prevKey, prev] = rows[rows.length - 2];
    const [lastKey, last] = rows[rows.length - 1];
    if (!prev.cost || !prev.boxes) return null;
    const costChange = (last.cost - prev.cost) / prev.cost;
    const boxChange = (last.boxes - prev.boxes) / prev.boxes;
    if (costChange > .10 && boxChange < costChange / 2) {
      return { title: "Verificar custo frente à produção", description: `De ${shortMonthLabel(prevKey)} para ${shortMonthLabel(lastKey)}, o custo cresceu ${percent(costChange)}, enquanto as caixas variaram ${percent(boxChange)}.` };
    }
    return null;
  }

  function seedAssistant() {
    els.assistantMessages.innerHTML = "";
    addMessage("clara", "Os dados simulados e as datas futuras estão incluídos nesta versão de testes.");
    addMessage("clara", "Posso resumir produção, custos, visitas, lotes e prioridades com base nos filtros selecionados.");
  }

  function askClara(question, displayText) {
    addMessage("user", displayText);
    const answer = answerQuestion(question);
    setTimeout(() => addMessage("clara", answer), 100);
  }

  function answerQuestion(rawQuestion) {
    const view = getView();
    const metrics = calculateMetrics(view);
    const question = norm(rawQuestion);
    const topProduction = view.integrated.slice().sort((a, b) => b.boxes - a.boxes).find(item => item.boxes > 0);
    const topCost = view.integrated.slice().sort((a, b) => b.cost - a.cost).find(item => item.cost > 0);

    if (question === "summary" || question.includes("resumo") || question.includes("situacao") || question.includes("periodo") || question.includes("fazenda")) {
      return `Em ${periodHumanLabel(state.period).toLowerCase()}, foram registrados ${formatNumber(metrics.boxes, 1)} caixas de cacau mole, ${formatNumber(metrics.dryKg, 1)} kg de cacau seco e ${money(metrics.serviceCost)} em serviços e diárias. Há ${metrics.pendingLots} lotes pendentes e ${metrics.staleRocas} roças sem visita recente.`;
    }
    if (question === "production" || question.includes("produ") || question.includes("cacau") || question.includes("lote")) {
      return `${topProduction ? `A roça com maior volume de cacau mole é ${topProduction.roca}, com ${formatNumber(topProduction.boxes, 1)} caixas.` : "Não há produção de cacau mole no recorte."} O total de cacau seco é ${formatNumber(metrics.dryKg, 1)} kg e permanecem ${metrics.pendingLots} lotes pendentes.`;
    }
    if (question === "costs" || question.includes("custo") || question.includes("diaria") || question.includes("servico") || question.includes("gasto")) {
      return `${topCost ? `O maior custo registrado está na roça ${topCost.roca}, com ${money(topCost.cost)}.` : "Não há custo monetário no recorte."} O total é ${money(metrics.serviceCost)}. Esse valor cobre somente serviços e diárias.`;
    }
    if (question === "visits" || question.includes("visita") || question.includes("acao") || question.includes("pendencia")) {
      return `Foram registradas ${view.visits.length} visitas no período. Considerando todo o histórico disponível, ${metrics.staleRocas} roças estão sem visita recente. A base possui ${view.actions.length} ações registradas.`;
    }
    if (question === "priorities" || question.includes("prior") || question.includes("atencao") || question.includes("fazer")) {
      const priorities = buildPriorities(view, metrics).slice(0, 3).map(item => item.title.toLowerCase()).join("; ");
      return `As prioridades objetivas são: ${priorities}. A recomendação decorre dos lotes, visitas, ações e lançamentos disponíveis.`;
    }
    if (question.includes("mercado") || question.includes("preco") || question.includes("futuro")) {
      return "A área de mercado ainda é demonstrativa. As cotações e notícias exibidas servem apenas para validar a experiência visual e não representam dados ao vivo.";
    }
    if (question.includes("roca") && question.includes("maior")) {
      return `${topProduction ? `Em produção, ${topProduction.roca} apresenta o maior volume, com ${formatNumber(topProduction.boxes, 1)} caixas.` : "Não há produção comparável."} ${topCost ? `Em custo registrado, a maior concentração está em ${topCost.roca}, com ${money(topCost.cost)}.` : "Não há custo comparável."}`;
    }
    return "Não identifiquei uma regra estruturada para essa pergunta. Consulte produção, custos, visitas, lotes pendentes, mercado demonstrativo ou prioridades.";
  }

  function addMessage(type, text) {
    const div = document.createElement("div");
    div.className = `message ${type}`;
    div.textContent = text;
    els.assistantMessages.appendChild(div);
    els.assistantMessages.scrollTop = els.assistantMessages.scrollHeight;
  }

  function annotateTablesForMobile() {
    document.querySelectorAll("table").forEach(table => {
      const labels = [...table.querySelectorAll("thead th")].map(cell => cell.textContent.trim());
      table.querySelectorAll("tbody tr").forEach(row => {
        const cells = [...row.children];
        if (cells.length === 1 && cells[0].hasAttribute("colspan")) return;
        cells.forEach((cell, index) => {
          cell.dataset.label = labels[index] || "Detalhe";
        });
      });
    });
  }

  function renderResponsiveCharts() {
    renderSvgLine(els.businessCashChart, DEMO.cashSeries, DEMO.cashLabels, compactMoney, { area: true, finalDot: true });
    renderSvgLine(els.marketChart, DEMO.marketSeries, DEMO.marketLabels, value => `US$ ${formatNumber(value)}`, { area: true, finalDot: true });
  }

  function renderSvgLine(svg, values, labels, formatter, options = {}) {
    if (!svg || !values.length) return;
    const mobile = window.innerWidth <= 640;
    const width = mobile ? 420 : 760;
    const height = mobile ? 250 : 270;
    const pad = mobile ? { top: 22, right: 18, bottom: 40, left: 58 } : { top: 25, right: 28, bottom: 43, left: 70 };
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);
    const spread = Math.max(maxValue - minValue, 1);
    const low = minValue - spread * .15;
    const high = maxValue + spread * .12;
    const x = index => pad.left + (index / Math.max(values.length - 1, 1)) * (width - pad.left - pad.right);
    const y = value => pad.top + ((high - value) / (high - low)) * (height - pad.top - pad.bottom);
    const points = values.map((value, index) => `${x(index)},${y(value)}`).join(" ");
    const area = `${pad.left},${height - pad.bottom} ${points} ${width - pad.right},${height - pad.bottom}`;
    let grid = "";
    for (let i = 0; i <= 4; i += 1) {
      const yy = pad.top + i * ((height - pad.top - pad.bottom) / 4);
      const labelValue = high - i * ((high - low) / 4);
      grid += `<line x1="${pad.left}" y1="${yy}" x2="${width - pad.right}" y2="${yy}" stroke="rgba(13,27,42,.08)" />`;
      grid += `<text x="${pad.left - 8}" y="${yy + 4}" text-anchor="end" font-size="${mobile ? 12 : 11}" fill="#667085">${escapeHtml(formatter(labelValue))}</text>`;
    }
    const labelStep = Math.max(Math.ceil(labels.length / (mobile ? 3 : 6)), 1);
    const xLabels = labels.map((label, index) => (index === 0 || index === labels.length - 1 || index % labelStep === 0) ? `<text x="${x(index)}" y="${height - 14}" text-anchor="middle" font-size="${mobile ? 12 : 11}" fill="#667085">${escapeHtml(label)}</text>` : "").join("");
    const lastIndex = values.length - 1;
    svg.innerHTML = `
      <defs>
        <linearGradient id="line-${svg.id}" x1="0" x2="1"><stop stop-color="#0ea5b7"/><stop offset="1" stop-color="#109670"/></linearGradient>
        <linearGradient id="area-${svg.id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#0ea5b7" stop-opacity=".24"/><stop offset="1" stop-color="#109670" stop-opacity="0"/></linearGradient>
      </defs>
      ${grid}
      ${options.area ? `<polyline points="${area}" fill="url(#area-${svg.id})"></polyline>` : ""}
      <polyline points="${points}" fill="none" stroke="url(#line-${svg.id})" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"></polyline>
      ${options.finalDot ? `<circle cx="${x(lastIndex)}" cy="${y(values[lastIndex])}" r="7" fill="#0d1b2a" stroke="#fff" stroke-width="4"></circle>` : ""}
      ${xLabels}`;
  }

  function tickerCard(item) {
    return `<article class="ticker-card"><small>${escapeHtml(item.label)}</small><strong>${escapeHtml(item.value)}</strong><span class="${escapeHtml(item.direction)}">${escapeHtml(item.change)}</span></article>`;
  }

  function filteredRocas() {
    return data.dimensions.rocas.filter(roca => {
      if (norm(roca.status) === "inativa") return false;
      if (state.roca !== "all" && roca.roca_id !== state.roca) return false;
      if (state.partner !== "all" && roca.partner !== state.partner) return false;
      return true;
    });
  }

  function lastVisitsByRoca(visits) {
    const map = new Map();
    visits.forEach(visit => {
      const current = map.get(visit.roca_id);
      if (!current || String(visit.date) > String(current.date)) map.set(visit.roca_id, visit);
    });
    return map;
  }

  function groupedRank(rows, key, valueKey, formatter) {
    const map = new Map();
    rows.forEach(item => {
      const label = item[key] || "Não informado";
      const value = Number(item[valueKey] || 0);
      map.set(label, (map.get(label) || 0) + value);
    });
    return [...map.entries()].map(([name, value]) => ({ name, subtitle: "", value, formatted: formatter(value) })).filter(item => item.value > 0).sort((a, b) => b.value - a.value);
  }

  function renderRank(element, rows) {
    if (!rows.length) {
      element.innerHTML = emptyState("Não há dados suficientes para esta comparação.");
      return;
    }
    const max = Math.max(...rows.map(item => item.value), 1);
    element.innerHTML = rows.slice(0, 14).map(item => `<div class="rank-row"><div class="rank-name"><strong>${escapeHtml(item.name)}</strong>${item.subtitle ? `<span>${escapeHtml(item.subtitle)}</span>` : ""}</div><div class="rank-track"><div class="rank-fill" style="width:${Math.max(2, item.value / max * 100)}%"></div></div><div class="rank-value">${escapeHtml(item.formatted)}</div></div>`).join("");
  }

  function metricCard(label, value, note, cls) {
    return `<article class="metric-card card ${cls || ""}"><div><span class="metric-label">${escapeHtml(label)}</span><strong>${escapeHtml(String(value))}</strong></div><small>${escapeHtml(note)}</small></article>`;
  }

  function statusBadge(status, deadlineStatus) {
    const normalized = norm(status);
    const overdue = norm(deadlineStatus).includes("atras");
    const cls = overdue ? "danger" : normalized.includes("conclu") ? "ok" : "warn";
    return `<span class="badge ${cls}">${escapeHtml(status || "Pendente")}</span>`;
  }

  function evaluationBadge(value) {
    const normalized = norm(value);
    const cls = normalized.includes("crit") ? "danger" : normalized.includes("atenc") ? "warn" : normalized.includes("boa") || normalized.includes("normal") || normalized.includes("otim") ? "ok" : "";
    return `<span class="badge ${cls}">${escapeHtml(value || "Não avaliada")}</span>`;
  }

  function collectMonths() {
    const values = [];
    const fields = [
      [data.facts.production_mole, "entry_date"],
      [data.facts.production_dry, "drying_date"],
      [data.facts.services, "date"],
      [data.facts.visits, "date"],
      [data.facts.actions, "visit_date"]
    ];
    fields.forEach(([rows, field]) => rows.forEach(item => {
      const key = monthKey(item[field]);
      if (key) values.push(key);
    }));
    return [...new Set(values)].sort();
  }

  function periodHumanLabel(value) {
    if (value === "all") return "Todo o histórico";
    if (value.startsWith("year:")) return `Ano ${value.slice(5)}`;
    if (value.startsWith("quarter:")) return quarterLabel(value.slice(8));
    if (value.startsWith("month:")) return capitalize(monthLabel(value.slice(6)));
    return "Todo o histórico";
  }

  function monthKey(value) {
    const date = parseDate(value);
    return date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}` : "";
  }

  function parseDate(value) {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const result = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(result.getTime()) ? null : result;
  }

  function daysBetween(start, end) {
    if (!start || !end) return null;
    const ms = new Date(end.getFullYear(), end.getMonth(), end.getDate()) - new Date(start.getFullYear(), start.getMonth(), start.getDate());
    return Math.floor(ms / 86400000);
  }

  function monthLabel(key) {
    const [year, month] = key.split("-").map(Number);
    return new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1));
  }

  function shortMonthLabel(key) {
    const [year, month] = key.split("-").map(Number);
    return new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit" }).format(new Date(year, month - 1, 1)).replace(" de ", "/");
  }

  function quarterLabel(key) {
    const [year, quarter] = key.split("-Q");
    return `${quarter}º trimestre de ${year}`;
  }

  function formatDate(value) {
    const date = parseDate(value) || (value instanceof Date ? value : null);
    if (!date) return "—";
    return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
  }

  function formatDateTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value || "—");
    return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
  }

  function money(value) {
    return new Intl.NumberFormat(config.locale || "pt-BR", { style: "currency", currency: config.currency || "BRL" }).format(Number(value || 0));
  }

  function compactMoney(value) {
    return `R$ ${new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 0 }).format(Number(value || 0))}`;
  }

  function formatNumber(value, digits = 0) {
    return new Intl.NumberFormat(config.locale || "pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(value || 0));
  }

  function percent(value) {
    return new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
  }

  function sum(values) { return values.reduce((total, value) => total + Number(value || 0), 0); }
  function norm(value) { return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase(); }
  function capitalize(value) { return value ? value.charAt(0).toUpperCase() + value.slice(1) : value; }
  function emptyState(message) { return `<div class="empty-state">${escapeHtml(message)}</div>`; }
  function emptyTable(columns, message) { return `<tr><td colspan="${columns}" class="empty-state">${escapeHtml(message)}</td></tr>`; }
  function escapeHtml(value) { return String(value ?? "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char])); }
})();
