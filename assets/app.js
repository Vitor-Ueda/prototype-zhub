const pageType = document.body.dataset.page;

const dataSources = {
  home: [
    "./assets/data/list-report-object-page.json",
    "./assets/data/analytical-list-page.json",
    "./assets/data/overview-page.json"
  ],
  "list-report": "../assets/data/list-report-object-page.json",
  analytical: "../assets/data/analytical-list-page.json",
  overview: "../assets/data/overview-page.json"
};

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Falha ao carregar JSON: ${path}`);
  }
  return response.json();
}

async function loadData() {
  const source = dataSources[pageType];
  if (Array.isArray(source)) {
    return Promise.all(source.map(fetchJson));
  }
  return fetchJson(source);
}

function setCopyBehavior(buttonId, text) {
  const button = document.getElementById(buttonId);
  if (!button) return;

  button.addEventListener("click", async () => {
    const original = button.textContent;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Estrutura copiada";
      setTimeout(() => {
        button.textContent = original;
      }, 1400);
    } catch (error) {
      button.textContent = "Falha ao copiar";
      setTimeout(() => {
        button.textContent = original;
      }, 1400);
    }
  });
}

function renderHome(files) {
  const container = document.getElementById("prototypeCards");
  const cards = files.map((file) => file.prototypeMeta).map((prototype) => `
    <article class="prototype-card">
      <div class="eyebrow">${prototype.category}</div>
      <h3 style="margin-top:16px;">${prototype.title}</h3>
      <p class="muted" style="margin-top:10px;">${prototype.description}</p>
      <ul>
        ${prototype.examples.map((example) => `<li>${example}</li>`).join("")}
      </ul>
      <div class="card-footer">
        <span class="card-tag">${prototype.whenToUseShort}</span>
        <a class="button button-primary" href="${prototype.page}">Abrir tela</a>
      </div>
    </article>
  `).join("");

  container.innerHTML = cards;
}

function renderListReport(data) {
  const page = data.listReportPage;
  document.getElementById("shellAppTitle").textContent = page.shellTitle;
  document.getElementById("patternTitle").textContent = page.patternTitle;
  document.getElementById("listSectionTitle").textContent = page.listSectionTitle;
  document.getElementById("itemsSectionTitle").textContent = page.detail.itemsTitle;
  document.getElementById("detailSubtitle").textContent = page.detail.subtitle;
  document.getElementById("startButton").textContent = page.actions.primary;
  document.getElementById("adjustButton").textContent = page.actions.secondary;

  document.getElementById("filtersRow").innerHTML = page.filters.map((filter) => `
    <div class="filter-box">
      <span>${filter.label}</span>
      <div class="filter-control">
        <input class="filter-input" data-filter-key="${filter.key}" type="text" value="${filter.value || ""}" placeholder="${filter.placeholder || ""}">
        <span class="filter-icon">⧉</span>
      </div>
    </div>
  `).join("");

  document.getElementById("listTableHead").innerHTML = `
    <tr>${page.columns.map((column) => `<th>${column}</th>`).join("")}<th></th></tr>
  `;

  const body = document.getElementById("listTableBody");
  const overlay = document.getElementById("detailOverlay");
  const overlayBackdrop = document.getElementById("overlayBackdrop");
  const closeOverlayButton = document.getElementById("closeOverlayButton");
  const detailGrid = document.getElementById("detailGrid");
  const itemsHead = document.getElementById("detailItemsHead");
  const itemsBody = document.getElementById("detailItemsBody");
  const detailTitle = document.getElementById("detailTitle");
  const startButton = document.getElementById("startButton");
  const adjustButton = document.getElementById("adjustButton");
  const filterInputs = Array.from(document.querySelectorAll(".filter-input"));

  function openOverlay() {
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeOverlay() {
    overlay.hidden = true;
    document.body.style.overflow = "";
    body.querySelectorAll("tr").forEach((item) => item.classList.remove("is-selected"));
  }

  function renderRowDetails(recordId) {
    const row = page.rows.find((item) => item.id === recordId) || page.rows[0];
    detailTitle.textContent = row.detailTitle;
    detailGrid.innerHTML = row.detailGroups.map((group) => `
      <div class="detail-column">
        ${group.map((item) => `
          <div class="detail-pair">
            <span>${item.label}</span>
            <strong>${item.value}</strong>
          </div>
        `).join("")}
      </div>
    `).join("");

    itemsHead.innerHTML = `<tr>${row.items.columns.map((column) => `<th>${column}</th>`).join("")}</tr>`;
    itemsBody.innerHTML = row.items.rows.map((itemRow) => `
      <tr>${itemRow.map((cell) => `<td>${cell}</td>`).join("")}</tr>
    `).join("");
  }

  function bindRowClicks() {
    body.querySelectorAll("tr").forEach((row) => {
      row.addEventListener("click", () => {
        body.querySelectorAll("tr").forEach((item) => item.classList.remove("is-selected"));
        row.classList.add("is-selected");
        renderRowDetails(row.dataset.recordId);
        openOverlay();
      });
    });
  }

  function getFilterState() {
    return Object.fromEntries(
      filterInputs.map((input) => [input.dataset.filterKey, input.value.trim().toLowerCase()])
    );
  }

  function applyFilters() {
    const activeFilters = getFilterState();
    const filteredRows = page.rows.filter((row) =>
      Object.entries(activeFilters).every(([key, value]) => {
        if (!value) return true;
        return String(row.filterMap[key] || "").toLowerCase().includes(value);
      })
    );

    body.innerHTML = filteredRows.map((row) => `
      <tr data-record-id="${row.id}">
        ${row.cells.map((cell) => `<td>${cell}</td>`).join("")}
        <td class="row-chevron">›</td>
      </tr>
    `).join("");

    if (filteredRows.length === 0) {
      body.innerHTML = `<tr><td colspan="${page.columns.length + 1}">Nenhum registro encontrado para os filtros informados.</td></tr>`;
      return;
    }

    bindRowClicks();
  }

  startButton.addEventListener("click", applyFilters);
  adjustButton.addEventListener("click", () => {
    filterInputs.forEach((input) => {
      input.value = "";
    });
    applyFilters();
  });

  filterInputs.forEach((input) => {
    input.addEventListener("input", applyFilters);
  });

  applyFilters();

  closeOverlayButton.addEventListener("click", closeOverlay);
  overlayBackdrop.addEventListener("click", closeOverlay);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.hidden) {
      closeOverlay();
    }
  });

  setCopyBehavior("copyStructureButton", page.copyText);
}

function renderAnalytical(data) {
  const page = data.analyticalPage;
  document.getElementById("analyticalShellTitle").textContent = page.shellTitle;
  document.getElementById("analyticalPatternTitle").textContent = page.patternTitle;
  document.getElementById("analyticalComparisonText").innerHTML = page.comparisonText.join("<br>");
  document.getElementById("analyticalSidebarTitle").textContent = page.sidebarTitle;
  document.getElementById("adaptFiltersButton").textContent = page.actions.adaptFilters;
  document.getElementById("analyticalGoButton").textContent = page.actions.go;
  document.getElementById("applyScopeButton").textContent = page.actions.applyScope;

  const filtersEl = document.getElementById("analyticalFilters");
  const categoryListEl = document.getElementById("analyticalCategoryList");
  const chartView = document.getElementById("chartView");
  const tableView = document.getElementById("tableView");
  const chartViewButton = document.getElementById("chartViewButton");
  const tableViewButton = document.getElementById("tableViewButton");
  const barStyleButton = document.getElementById("barStyleButton");
  const pieStyleButton = document.getElementById("pieStyleButton");
  const chartTitleEl = document.getElementById("analyticalChartTitle");
  const legendEl = document.getElementById("chartLegend");
  const barChartView = document.getElementById("barChartView");
  const pieChartView = document.getElementById("pieChartView");
  const tableTitleEl = document.getElementById("analyticalTableTitle");
  const tableHeadEl = document.getElementById("analyticalTableHead");
  const tableBodyEl = document.getElementById("analyticalTableBody");
  const tableFootEl = document.getElementById("analyticalTableFoot");
  const goButton = document.getElementById("analyticalGoButton");
  const adaptFiltersButton = document.getElementById("adaptFiltersButton");

  let selectedCategoryId = page.categories[0].id;
  let activeView = "chart";
  let chartStyle = "bar";

  filtersEl.innerHTML = page.filters.map((filter) => {
    if (filter.type === "select") {
      return `
        <div class="analytical-filter">
          <label>${filter.label}</label>
          <div class="analytical-filter-control">
            <select class="analytical-filter-select" data-filter-key="${filter.key}">
              ${filter.options.map((option) => `<option value="${option}" ${option === filter.value ? "selected" : ""}>${option}</option>`).join("")}
            </select>
            <span class="analytical-filter-icon">⌄</span>
          </div>
        </div>
      `;
    }

    return `
      <div class="analytical-filter">
        <label>${filter.label}</label>
        <div class="analytical-filter-control">
          <input class="analytical-filter-input" data-filter-key="${filter.key}" type="text" value="${filter.value}">
          <span class="analytical-filter-icon">▦</span>
        </div>
      </div>
    `;
  }).join("");

  const filterElements = Array.from(filtersEl.querySelectorAll("[data-filter-key]"));

  function getFilterState() {
    return Object.fromEntries(
      filterElements.map((element) => [element.dataset.filterKey, element.value])
    );
  }

  function replaceCurrency(value, currency) {
    return String(value).replace(/\b(EUR|USD|BRL)\b/g, currency);
  }

  function getSelectedCategory() {
    return page.categories.find((item) => item.id === selectedCategoryId) || page.categories[0];
  }

  function renderCategoryList() {
    categoryListEl.innerHTML = page.categories.map((category) => `
      <button class="category-item ${category.id === selectedCategoryId ? "is-active" : ""}" type="button" data-category-id="${category.id}">
        <span class="category-arrow">›</span>
        <span>${category.label}</span>
      </button>
    `).join("");

    categoryListEl.querySelectorAll("[data-category-id]").forEach((button) => {
      button.addEventListener("click", () => {
        selectedCategoryId = button.dataset.categoryId;
        renderCategoryList();
        renderAnalyticalContent();
      });
    });
  }

  function renderLegend(legendItems) {
    legendEl.innerHTML = legendItems.map((item) => `
      <div class="legend-line">
        <span class="legend-swatch" style="background:${item.color};"></span>
        <span>${item.label}</span>
      </div>
    `).join("");
  }

  function renderBarChart(category, filterState) {
    const maxValue = Math.max(...category.chartBars.flatMap((item) => [item.previous, item.reference]));
    const gridLevels = [400, 300, 200, 100, 0];

    barChartView.innerHTML = `
      <div class="chart-grid-lines">
        ${gridLevels.map((level) => `<span>${level === 0 ? "0" : `${level}B`}</span>`).join("")}
      </div>
      <div class="bar-series">
        ${category.chartBars.map((item) => `
          <div class="bar-group">
            <div class="bar-pair">
              <div class="bar-column previous" style="height:${(item.previous / maxValue) * 100}%;"></div>
              <div class="bar-column reference" style="height:${(item.reference / maxValue) * 100}%;"></div>
            </div>
            <div class="bar-label">${item.label}</div>
          </div>
        `).join("")}
      </div>
      <div class="bar-axis-title">${filterState.comparison}</div>
    `;
  }

  function renderPieChart(category) {
    const total = category.pieSegments.reduce((sum, item) => sum + item.value, 0);
    let cursor = 0;
    const conic = category.pieSegments.map((item) => {
      const start = (cursor / total) * 100;
      cursor += item.value;
      const end = (cursor / total) * 100;
      return `${item.color} ${start}% ${end}%`;
    }).join(", ");

    pieChartView.innerHTML = `
      <div class="pie-chart" style="background: conic-gradient(${conic});"></div>
      <div class="pie-legend-list">
        ${category.pieSegments.map((item) => `
          <div class="legend-item">
            <span class="legend-key">
              <span class="legend-dot" style="background:${item.color};"></span>
              ${item.label}
            </span>
            <strong>${item.value}</strong>
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderTable(category, filterState) {
    tableTitleEl.textContent = category.table.title;
    tableHeadEl.innerHTML = `<tr>${category.table.columns.map((column) => `<th>${column}</th>`).join("")}</tr>`;
    tableBodyEl.innerHTML = category.table.rows.map((row) => `
      <tr>${row.map((cell) => `<td>${replaceCurrency(cell, filterState.currency)}</td>`).join("")}</tr>
    `).join("");
    tableFootEl.innerHTML = `<tr class="analytical-total-row">${category.table.totals.map((cell) => `<td>${replaceCurrency(cell, filterState.currency)}</td>`).join("")}</tr>`;
  }

  function renderAnalyticalContent() {
    const category = getSelectedCategory();
    const filterState = getFilterState();
    document.getElementById("analyticalComparisonText").innerHTML = [
      `Comparison Timeframe: 01.11.2019 - ${filterState.referenceDate} (Reference Period)`,
      `Currency: ${filterState.currency} | Mode: ${filterState.comparison}`
    ].join("<br>");

    chartTitleEl.textContent = !chartStyle
      ? "Selecione Barra ou Pizza"
      : chartStyle === "bar"
        ? filterState.comparison
        : category.pieTitle;
    renderTable(category, filterState);

    if (chartStyle === "bar") {
      legendEl.hidden = false;
      renderLegend(category.legend);
      barChartView.hidden = false;
      pieChartView.hidden = true;
      renderBarChart(category, filterState);
    } else if (chartStyle === "pie") {
      legendEl.hidden = false;
      renderLegend(category.legend);
      barChartView.hidden = true;
      pieChartView.hidden = false;
      renderPieChart(category);
    } else {
      legendEl.hidden = true;
      barChartView.hidden = true;
      pieChartView.hidden = true;
      barChartView.innerHTML = "";
      pieChartView.innerHTML = "";
    }
  }

  function syncView() {
    const chartMode = activeView === "chart";
    chartView.hidden = !chartMode;
    tableView.hidden = chartMode;
    chartViewButton.classList.toggle("is-active", chartMode);
    tableViewButton.classList.toggle("is-active", !chartMode);
    barStyleButton.classList.toggle("is-active", chartStyle === "bar");
    pieStyleButton.classList.toggle("is-active", chartStyle === "pie");
  }

  chartViewButton.addEventListener("click", () => {
    activeView = "chart";
    syncView();
  });

  tableViewButton.addEventListener("click", () => {
    activeView = "table";
    syncView();
  });

  barStyleButton.addEventListener("click", () => {
    chartStyle = chartStyle === "bar" ? null : "bar";
    renderAnalyticalContent();
    syncView();
  });

  pieStyleButton.addEventListener("click", () => {
    chartStyle = chartStyle === "pie" ? null : "pie";
    renderAnalyticalContent();
    syncView();
  });

  goButton.addEventListener("click", renderAnalyticalContent);

  adaptFiltersButton.addEventListener("click", () => {
    page.filters.forEach((filter) => {
      const element = filtersEl.querySelector(`[data-filter-key="${filter.key}"]`);
      if (element) {
        element.value = filter.value;
      }
    });
    renderAnalyticalContent();
  });

  renderCategoryList();
  renderAnalyticalContent();
  syncView();
  setCopyBehavior("copyStructureButton", page.copyText);
}

function renderOverview(data) {
  const page = data.overviewPage;
  document.getElementById("pageTitle").textContent = page.title;
  document.getElementById("pageSubtitle").textContent = page.description;
  document.getElementById("overviewTitle").textContent = page.header.title;
  document.getElementById("overviewSubtitle").textContent = page.header.subtitle;

  document.getElementById("overviewCards").innerHTML = page.cards.map((card) => `
    <article class="overview-item">
      <div>
        <div class="overview-bar" style="background:${card.bar};"></div>
        <h3 style="margin-top:16px;">${card.title}</h3>
        <p class="muted" style="margin-top:8px;">${card.description}</p>
      </div>
      <div class="overview-value">${card.value}</div>
    </article>
  `).join("");

  setCopyBehavior("copyStructureButton", page.copyText);
}

loadData()
  .then((data) => {
    if (pageType === "home") renderHome(data);
    if (pageType === "list-report") renderListReport(data);
    if (pageType === "analytical") renderAnalytical(data);
    if (pageType === "overview") renderOverview(data);
  })
  .catch((error) => {
    const source = Array.isArray(dataSources[pageType])
      ? dataSources[pageType].join(", ")
      : dataSources[pageType];
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div style="padding:16px;color:#b42318;font-family:Arial,sans-serif;">Nao foi possivel carregar o JSON em <strong>${source}</strong>. Abra as paginas por um servidor local para habilitar o fetch do arquivo.</div>`
    );
    console.error(error);
  });
