import { sendRequest, showToast, getActiveOutletId } from '../api.js';
import { isSuperAdmin } from '../auth.js';

let cachedSpares = [];
let spareDatePage = 0;
let issueHistoryPage = 0;
let cachedLoomRange = null;
let editingSpareId = null;
let cachedMachineMatrix = { orderedMachines: [], rows: [] };

export function setupSpareHandlers() {
  // Set default dates
  const today = new Date().toISOString().split('T')[0];
  const dateAdd = document.getElementById('sp-date');
  const dateIssue = document.getElementById('is-date');
  if (dateAdd) dateAdd.value = today;
  if (dateIssue) dateIssue.value = today;
  document.getElementById('btn-cancel-edit-spare')?.addEventListener('click', () => clearForm('add'));

  const addPartNameInput = document.getElementById('sp-name');
  const addPartNameDropdown = document.getElementById('sp-name-dropdown');
  let activeNameSuggestionIndex = -1;
  const hideAddPartNameSuggestions = () => {
    addPartNameDropdown?.classList.remove('is-visible');
    addPartNameInput?.setAttribute('aria-expanded', 'false');
    addPartNameInput?.removeAttribute('aria-activedescendant');
    activeNameSuggestionIndex = -1;
  };
  const activateNameSuggestion = (index) => {
    const options = [...addPartNameDropdown.querySelectorAll('.spare-name-suggestion')];
    if (!options.length) return;

    activeNameSuggestionIndex = (index + options.length) % options.length;
    options.forEach((option, optionIndex) => {
      const isActive = optionIndex === activeNameSuggestionIndex;
      option.classList.toggle('is-active', isActive);
      option.setAttribute('aria-selected', String(isActive));
    });
    const activeOption = options[activeNameSuggestionIndex];
    addPartNameInput.setAttribute('aria-activedescendant', activeOption.id);
    activeOption.scrollIntoView({ block: 'nearest' });
  };
  const renderAddPartNameSuggestions = (query = '') => {
    if (!addPartNameDropdown) return;

    const normalizedQuery = String(query).trim().toLowerCase();
    const matches = getSpareNameSuggestions(cachedSpares, normalizedQuery).slice(0, 8);

    activeNameSuggestionIndex = -1;
    addPartNameInput?.removeAttribute('aria-activedescendant');
    addPartNameDropdown.replaceChildren();
    if (!matches.length) {
      hideAddPartNameSuggestions();
      return;
    }

    const heading = document.createElement('div');
    heading.className = 'spare-suggestion-heading';
    heading.textContent = normalizedQuery ? 'Matching spare parts' : 'Frequently used';
    addPartNameDropdown.appendChild(heading);

    matches.forEach((spare, index) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'spare-name-suggestion';
      option.id = `spare-name-option-${index}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');

      const name = document.createElement('span');
      name.className = 'spare-name-suggestion-name';
      name.textContent = spare.name;

      const usage = document.createElement('span');
      usage.className = 'spare-name-suggestion-meta';
      usage.textContent = spare.issueCount
        ? `Used ${spare.issueCount}×`
        : `Stock ${spare.quantity} ${spare.unit}`;

      option.append(name, usage);
      option.addEventListener('click', () => {
        addPartNameInput.value = spare.name;
        addPartNameInput.focus();
        hideAddPartNameSuggestions();
      });
      addPartNameDropdown.appendChild(option);
    });

    addPartNameDropdown.classList.add('is-visible');
    addPartNameInput.setAttribute('aria-expanded', 'true');
  };
  document.getElementById('btn-print-spare-matrix')?.addEventListener('click', printSpareMatrix);

  addPartNameInput?.addEventListener('input', () => {
    renderAddPartNameSuggestions(addPartNameInput.value);
  });
  addPartNameInput?.addEventListener('focus', () => {
    renderAddPartNameSuggestions(addPartNameInput.value);
  });
  addPartNameInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      hideAddPartNameSuggestions();
    } else if (
      (event.key === 'ArrowDown' || event.key === 'ArrowUp')
      && addPartNameDropdown?.classList.contains('is-visible')
    ) {
      event.preventDefault();
      const suggestionCount = addPartNameDropdown.querySelectorAll('.spare-name-suggestion').length;
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = activeNameSuggestionIndex === -1
        ? direction === 1 ? 0 : suggestionCount - 1
        : activeNameSuggestionIndex + direction;
      activateNameSuggestion(nextIndex);
    } else if (event.key === 'Enter' && activeNameSuggestionIndex >= 0) {
      event.preventDefault();
      addPartNameDropdown.querySelectorAll('.spare-name-suggestion')[activeNameSuggestionIndex]?.click();
    }
  });
  // Add Spare Part Handler
  document.getElementById('btn-add-spare')?.addEventListener('click', async () => {
    const name = document.getElementById('sp-name').value.trim();
    const qty = parseFloat(document.getElementById('sp-qty').value);

    if (!name || (!editingSpareId && isNaN(qty))) {
      return showToast('Please enter Part Name and Quantity', 'error');
    }

    const payload = {
      name,
      unit: document.getElementById('sp-unit').value,
      supplier: document.getElementById('sp-supplier').value.trim(),
      cost: document.getElementById('sp-cost').value.trim() === ''
        ? null
        : parseFloat(document.getElementById('sp-cost').value),
      dateAdded: document.getElementById('sp-date').value || new Date().toISOString(),
      remarks: document.getElementById('sp-remarks').value.trim()
    };

    try {
      if (editingSpareId) {
        await sendRequest(`spares/${editingSpareId}`, 'PUT', payload);
        showToast('Spare Part Updated Successfully!');
      } else {
        await sendRequest('spares', 'POST', { ...payload, quantity: qty });
        showToast('Spare Part Added Successfully!');
      }
      clearForm('add');
      await renderSparesTable();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Issue Part Handler
  document.getElementById('btn-issue-spare')?.addEventListener('click', async () => {
    const partId = document.getElementById('is-part').value;
    const machineNo = document.getElementById('is-machineno').value.trim();
    const qty = parseFloat(document.getElementById('is-qty').value);

    if (!partId || !machineNo || isNaN(qty) || qty <= 0) {
      return showToast('Please select a Part, Machine No, and valid Quantity', 'error');
    }

    const payload = {
      machineNo,
      qtyIssued: qty,
      dateIssued: document.getElementById('is-date').value || new Date().toISOString(),
      issuedTo: document.getElementById('is-person').value.trim(),
      remarks: document.getElementById('is-remarks').value.trim()
    };

    try {
      await sendRequest(`spares/${partId}/issue`, 'POST', payload);
      showToast('Issued to Machine Successfully!');
      clearForm('issue');
      await renderSparesTable();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  const partSearchInput = document.getElementById('is-part-search');
  const partSelect = document.getElementById('is-part');
  const partDropdown = document.getElementById('is-part-dropdown');

  const updateSelectedPart = (partId) => {
    const selected = cachedSpares.find(s => s._id === partId);
    const availInput = document.getElementById('is-available');

    if (partSelect) partSelect.value = partId || '';
    if (selected) {
      if (partSearchInput) partSearchInput.value = selected.name;
      if (availInput) availInput.value = `${selected.quantity} ${selected.unit}`;
    } else {
      if (partSearchInput) partSearchInput.value = '';
      if (availInput) availInput.value = '—';
    }
  };

  const renderPartSuggestions = (query = '') => {
    if (!partDropdown || !cachedSpares.length) {
      partDropdown.style.display = 'none';
      return;
    }

    const normalizedQuery = String(query || '').trim().toLowerCase();
    const matches = cachedSpares.filter(item => {
      const haystack = `${item.name || ''} ${item.unit || ''}`.toLowerCase();
      return !normalizedQuery || haystack.includes(normalizedQuery);
    }).slice(0, 10);

    if (!matches.length) {
      partDropdown.innerHTML = '<div style="padding:10px 12px; font-size:12px; color:#64748b;">No matching part found</div>';
      partDropdown.style.display = 'block';
      return;
    }

    partDropdown.innerHTML = matches.map(item => `
      <div class="part-search-option" data-part-id="${item._id}" style="padding:10px 12px; border-bottom:1px solid #f1f5f9; cursor:pointer; font-size:13px; color:#0f172a; display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <span style="font-weight:600;">${item.name}</span>
        <span style="color:#64748b; font-size:11px;">${item.quantity} ${item.unit}</span>
      </div>
    `).join('');

    partDropdown.querySelectorAll('.part-search-option').forEach(option => {
      option.addEventListener('click', () => {
        updateSelectedPart(option.dataset.partId);
        partDropdown.style.display = 'none';
      });
    });

    partDropdown.style.display = 'block';
  };

  partSearchInput?.addEventListener('input', (e) => {
    const value = e.target.value || '';
    const searchableValue = value.trim();

    if (!searchableValue) {
      if (partDropdown) {
        renderPartSuggestions('');
      }
      updateSelectedPart('');
      return;
    }

    renderPartSuggestions(searchableValue);

    const directMatch = cachedSpares.find(item => {
      const label = String(item.name || '').toLowerCase();
      return label.includes(searchableValue.toLowerCase());
    });

    if (!directMatch) {
      if (partSelect) partSelect.value = '';
      document.getElementById('is-available').value = '—';
    }
  });

  partSearchInput?.addEventListener('focus', () => {
    renderPartSuggestions(partSearchInput.value || '');
  });

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!target) return;
    const clickedInsideAddPartName = addPartNameInput?.contains(target) || addPartNameDropdown?.contains(target);
    if (!clickedInsideAddPartName && addPartNameDropdown) {
      closeSpareNameSuggestions();
    }
    const clickedInside = partSearchInput?.contains(target) || partDropdown?.contains(target);
    if (!clickedInside && partDropdown) {
      partDropdown.style.display = 'none';
    }
  });

  // Dropdown Change Listener to Display Available Stock
  partSelect?.addEventListener('change', (e) => {
    const partId = e.target.value;
    const selected = cachedSpares.find(s => s._id === partId);
    if (selected) {
      if (partSearchInput) partSearchInput.value = selected.name;
      const availInput = document.getElementById('is-available');
      if (availInput) availInput.value = `${selected.quantity} ${selected.unit}`;
    } else {
      document.getElementById('is-available').value = '—';
    }
  });

  // Filter Event Listeners
  document.getElementById('issue-search')?.addEventListener('input', () => renderIssuanceAndSummary(cachedSpares));
  document.getElementById('issue-month-filter')?.addEventListener('change', () => {
    issueHistoryPage = 0;
    renderIssuanceAndSummary(cachedSpares);
  });
  document.getElementById('issue-year-filter')?.addEventListener('change', () => {
    issueHistoryPage = 0;
    renderIssuanceAndSummary(cachedSpares);
  });
  window.filterSpares = () => {
    spareDatePage = 0;
    renderInventoryTable(cachedSpares);
    renderIssuanceAndSummary(cachedSpares);
  };

  // Global Scope Attachments for Table Action Buttons
  window.deleteSpareItem = async (id) => {
    if (!confirm('Are you sure you want to delete this spare part?')) return;
    try {
      await sendRequest(`spares/${id}`, 'DELETE');
      showToast('Spare Part Deleted');
      await renderSparesTable();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  window.editSpareItem = (id) => {
    if (!isSuperAdmin()) return;
    const spare = cachedSpares.find(item => item._id === id);
    if (!spare) {
      showToast('Spare part not found. Refresh the list and try again.', 'error');
      return;
    }

    editingSpareId = id;
    document.getElementById('sp-name').value = spare.name || '';
    document.getElementById('sp-qty').value = spare.quantity ?? '';
    document.getElementById('sp-qty').disabled = true;
    document.getElementById('sp-qty-label').textContent = 'STOCK QUANTITY (UNCHANGED)';
    document.getElementById('sp-unit').value = spare.unit || 'Pcs';
    document.getElementById('sp-supplier').value = spare.supplier || '';
    document.getElementById('sp-cost').value = spare.cost ?? '';
    document.getElementById('sp-date').value = spare.dateAdded ? getDateKey(spare.dateAdded) : '';
    document.getElementById('sp-remarks').value = spare.remarks || '';
    document.getElementById('spare-form-title').textContent = 'Edit Spare Part';
    document.getElementById('btn-add-spare').textContent = 'Save Changes';
    document.getElementById('btn-cancel-edit-spare').style.display = 'inline-block';
    closeSpareNameSuggestions();
    document.getElementById('spare-form-title').scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  window.deleteIssuanceItem = async (partId, issueId) => {
    if (!confirm('Cancel this issuance and return stock back to inventory?')) return;
    try {
      await sendRequest(`spares/${partId}/issue/${issueId}`, 'DELETE');
      showToast('Issuance cancelled and stock restored');
      await renderSparesTable();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
}

export async function renderSparesTable() {
  try {
    cachedSpares = await sendRequest('spares');
    cachedLoomRange = null;
    if (getActiveOutletId()) {
      try {
        cachedLoomRange = await sendRequest('inward/loom-range');
      } catch (err) {
        console.error('Failed to load the factory loom range:', err.message);
        showToast(`Failed to load loom range: ${err.message}`, 'error');
      }
    }
    populatePartSelect(cachedSpares);
    refreshIssueYearFilter();
    renderInventoryTable(cachedSpares);
    renderIssuanceAndSummary(cachedSpares);
  } catch (err) {
    showToast('Failed to load Spare Parts data', 'error');
  }
}

function getSpareNameSuggestions(spares, query) {
  const suggestions = new Map();
  spares.forEach(spare => {
    const name = String(spare.name || '').trim();
    const key = name.toLowerCase();
    if (!key || !key.includes(query)) return;
    const existing = suggestions.get(key);
    const issueCount = (spare.issuances || []).length;
    if (existing) {
      existing.issueCount += issueCount;
      existing.quantity += Number(spare.quantity) || 0;
      return;
    }
    suggestions.set(key, {
      name,
      issueCount,
      quantity: Number(spare.quantity) || 0,
      unit: spare.unit || 'Pcs'
    });
  });
  return [...suggestions.values()].sort((left, right) =>
    right.issueCount - left.issueCount || left.name.localeCompare(right.name)
  );
}

function closeSpareNameSuggestions() {
  document.getElementById('sp-name-dropdown')?.classList.remove('is-visible');
  const input = document.getElementById('sp-name');
  input?.setAttribute('aria-expanded', 'false');
  input?.removeAttribute('aria-activedescendant');
}

function refreshIssueYearFilter() {
  const select = document.getElementById('issue-year-filter');
  if (!select) return;

  const years = [...new Set(
    cachedSpares.flatMap(s => (s.issuances || []).map(i => new Date(i.dateIssued).getFullYear()))
      .filter(year => Number.isFinite(year))
  )].sort((a, b) => b - a);

  const currentValue = select.value;
  select.innerHTML = '<option value="">All Years</option>' + years.map(year => `<option value="${year}">${year}</option>`).join('');
  if (currentValue && years.includes(Number(currentValue))) {
    select.value = String(currentValue);
  } else {
    select.value = '';
  }
}

function populatePartSelect(spares) {
  const select = document.getElementById('is-part');
  const searchInput = document.getElementById('is-part-search');
  const dropdown = document.getElementById('is-part-dropdown');
  if (!select) return;

  const originalValue = select.value;
  select.innerHTML = '<option value="">-- Select Part --</option>' +
    spares.map(s => `<option value="${s._id}">${s.name} - Stock: ${s.quantity}</option>`).join('');

  if (searchInput) {
    searchInput.value = '';
  }

  if (dropdown) {
    dropdown.innerHTML = '';
    dropdown.style.display = 'none';
  }

  if (originalValue && spares.some(s => s._id === originalValue)) {
    select.value = originalValue;
    const selected = spares.find(s => s._id === originalValue);
    if (selected && searchInput) {
      searchInput.value = selected.name;
    }
  } else {
    select.value = '';
    const availInput = document.getElementById('is-available');
    if (availInput) availInput.value = '—';
  }
}

function renderInventoryTable(spares) {
  const tbody = document.getElementById('spare-body');
  const isAdmin = isSuperAdmin();
  const inventoryCard = document.getElementById('all-spare-parts-card');
  inventoryCard?.classList.toggle('hidden', !isAdmin);
  document.querySelectorAll('#all-spare-parts-card .super-admin-only').forEach(element => {
    element.classList.toggle('hidden', !isAdmin);
  });

  const query = document.getElementById('spare-search')?.value.toLowerCase() || '';
  const selectedDate = document.getElementById('spare-filter-date')?.value || '';
  const showAllDates = document.getElementById('spare-show-all-dates')?.checked || false;
  const dates = [...new Set(spares.map(s => getDateKey(s.dateAdded)).filter(Boolean))].sort((a, b) => b.localeCompare(a));
  spareDatePage = Math.min(spareDatePage, Math.max(dates.length - 1, 0));
  const activeDate = showAllDates ? '' : selectedDate || dates[spareDatePage];
  const now = new Date();

  const filtered = spares.filter(s =>
    (!activeDate || getDateKey(s.dateAdded) === activeDate) &&
    (s.name.toLowerCase().includes(query) ||
      (s.supplier && s.supplier.toLowerCase().includes(query)))
  );

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${isAdmin ? 9 : 8}" style="text-align:center; color:#94a3b8; padding:22px;">No matching spare parts found</td></tr>`;
  } else {
    tbody.innerHTML = filtered.map(s => {
    const totalIssued = s.issuances ? s.issuances.reduce((acc, i) => acc + i.qtyIssued, 0) : 0;
    const addedThisMonth = (s.stockAdditions || []).reduce((total, addition) => {
      const addedDate = new Date(addition.dateAdded);
      return addedDate.getMonth() === now.getMonth() && addedDate.getFullYear() === now.getFullYear()
        ? total + Number(addition.quantity || 0)
        : total;
    }, 0);
    const deleteCell = `<td style="padding:10px; white-space:nowrap;">
      ${isAdmin ? `<button onclick="editSpareItem('${s._id}')" title="Edit spare part" style="border:none; background:none; cursor:pointer; color:#2563eb; font-size:14px; margin-right:8px;">✏️</button>` : ''}
      <button onclick="deleteSpareItem('${s._id}')" title="Delete spare part" style="border:none; background:none; cursor:pointer; color:#ef4444; font-size:14px;">🗑️</button>
    </td>`;

    return `
      <tr style="border-bottom:1px solid #f1f5f9;">
        <td style="padding:10px;"><strong>${s.name}</strong></td>
        <td style="padding:10px;">${s.dateAdded ? new Date(s.dateAdded).toLocaleDateString('en-IN') : '—'}</td>
        <td style="padding:10px;"><strong>${s.quantity}</strong></td>
        <td class="super-admin-only${isAdmin ? '' : ' hidden'}" style="padding:10px;"><strong>${addedThisMonth} ${s.unit}</strong></td>
        <td style="padding:10px;">${totalIssued}</td>
        <td style="padding:10px;">${s.unit}</td>
        <td style="padding:10px;">${formatUnitCost(s.cost)}</td>
        <td style="padding:10px;">${s.supplier || '—'}</td>
        ${deleteCell}
      </tr>
    `;
    }).join('');
  }

  const dateLabel = activeDate ? new Date(`${activeDate}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No dates';
  const pagination = document.getElementById('spare-pagination');
  if (pagination) {
    pagination.innerHTML = `
      <button class="btn btn-outline btn-sm" id="spare-prev" ${showAllDates || selectedDate || spareDatePage === 0 ? 'disabled' : ''}>Previous</button>
      <span>${showAllDates ? 'All dates' : selectedDate ? `Date filter &middot; ${dateLabel}` : `Page ${dates.length ? spareDatePage + 1 : 0} of ${dates.length} &middot; ${dateLabel}`}</span>
      <button class="btn btn-outline btn-sm" id="spare-next" ${showAllDates || selectedDate || spareDatePage >= dates.length - 1 ? 'disabled' : ''}>Next</button>
    `;
    pagination.querySelector('#spare-prev')?.addEventListener('click', () => {
      spareDatePage -= 1;
      renderInventoryTable(cachedSpares);
    });
    pagination.querySelector('#spare-next')?.addEventListener('click', () => {
      spareDatePage += 1;
      renderInventoryTable(cachedSpares);
    });
  }
}

function renderIssuanceAndSummary(spares) {
  const issueBody = document.getElementById('issue-body');
  const query = document.getElementById('issue-search')?.value.trim().toLowerCase() || '';
  const selectedMonth = Number(document.getElementById('issue-month-filter')?.value || 0);
  const selectedYear = Number(document.getElementById('issue-year-filter')?.value || 0);
  const pageSize = 8;

  let allIssues = [];

  spares.forEach(s => {
    if (s.issuances) {
      s.issuances.forEach(i => {
        const issueDate = new Date(i.dateIssued);
        const issueMonth = issueDate.getMonth() + 1;
        const issueYear = issueDate.getFullYear();

        const matchesMonth = !selectedMonth || issueMonth === selectedMonth;
        const matchesYear = !selectedYear || issueYear === selectedYear;
        const matchesQuery = issueMatchesQuery(i, s, query);

        if (!matchesMonth || !matchesYear || !matchesQuery) return;

        allIssues.push({
          ...i,
          partName: s.name,
          unit: s.unit,
          averageUnitCost: s.cost ?? i.unitCost,
          partId: s._id,
          issueId: i._id,
          dateObj: issueDate
        });
      });
    }
  });

  allIssues.sort((a, b) => new Date(b.dateIssued) - new Date(a.dateIssued));
  const totalIssuePages = Math.max(1, Math.ceil(allIssues.length / pageSize));
  issueHistoryPage = Math.min(issueHistoryPage, totalIssuePages - 1);
  const issueSlice = allIssues.slice(issueHistoryPage * pageSize, issueHistoryPage * pageSize + pageSize);

  const issuePagination = document.getElementById('issue-pagination');
  if (issuePagination) {
    issuePagination.innerHTML = `
      <button class="btn btn-outline btn-sm" id="issue-prev" ${issueHistoryPage === 0 ? 'disabled' : ''}>Previous</button>
      <span>Page ${issueHistoryPage + 1} of ${totalIssuePages}</span>
      <button class="btn btn-outline btn-sm" id="issue-next" ${issueHistoryPage >= totalIssuePages - 1 ? 'disabled' : ''}>Next</button>
    `;
    issuePagination.querySelector('#issue-prev')?.addEventListener('click', () => {
      issueHistoryPage = Math.max(0, issueHistoryPage - 1);
      renderIssuanceAndSummary(cachedSpares);
    });
    issuePagination.querySelector('#issue-next')?.addEventListener('click', () => {
      issueHistoryPage = Math.min(totalIssuePages - 1, issueHistoryPage + 1);
      renderIssuanceAndSummary(cachedSpares);
    });
  }

  if (issueSlice.length === 0) {
    issueBody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:#94a3b8; padding:22px;">No spare parts issued for the selected month/year</td></tr>`;
  } else {
    issueBody.innerHTML = issueSlice.map(i => `
      <tr style="border-bottom:1px solid #f1f5f9;">
        <td style="padding:10px;">${new Date(i.dateIssued).toLocaleDateString('en-IN')}</td>
        <td style="padding:10px;"><strong>${i.partName}</strong></td>
        <td style="padding:10px;"><span style="background:#f1f5f9; padding:2px 6px; border-radius:4px; font-weight:600;">${i.machineNo}</span></td>
        <td style="padding:10px;"><strong>${i.qtyIssued}</strong></td>
        <td style="padding:10px;">${i.unit}</td>
        <td style="padding:10px;">${formatUnitCost(i.averageUnitCost)}</td>
        <td style="padding:10px;">${i.issuedTo || '—'}</td>
        <td style="padding:10px;">${i.remarks || '—'}</td>
        <td style="padding:10px;">
          <button onclick="deleteIssuanceItem('${i.partId}', '${i.issueId}')" style="border:none; background:none; cursor:pointer; color:#ef4444; font-size:14px;">❌</button>
        </td>
      </tr>
    `).join('');
  }

  renderMachineIssueMatrix(spares, selectedMonth, selectedYear, query);
}

function renderMachineIssueMatrix(spares, selectedMonth, selectedYear, query) {
  const summaryHead = document.getElementById('machine-summary-head');
  const summaryBody = document.getElementById('machine-summary-body');
  if (!summaryHead || !summaryBody) return;

  const loomStart = Number(cachedLoomRange?.start);
  const loomEnd = Number(cachedLoomRange?.end);
  const hasLoomRange = cachedLoomRange?.start !== null &&
    cachedLoomRange?.start !== undefined &&
    cachedLoomRange?.end !== null &&
    cachedLoomRange?.end !== undefined &&
    Number.isInteger(loomStart) &&
    Number.isInteger(loomEnd) &&
    loomStart >= 0 &&
    loomEnd >= loomStart;
  const machineColumns = ['Loom 0'];
  if (hasLoomRange) {
    for (let loom = loomStart; loom <= loomEnd; loom += 1) {
      const label = `Loom ${loom}`;
      if (!machineColumns.includes(label)) machineColumns.push(label);
    }
  }
  machineColumns.sort((left, right) => Number(left.slice(5)) - Number(right.slice(5)));
  const machineTotals = new Map(machineColumns.map(machine => [machine, createIssueCostTotal()]));
  const rows = spares.map(spare => ({
    spare,
    cells: new Map(),
    total: createIssueCostTotal(),
    matchesSearch: false
  }));

  rows.forEach(row => {
    const { spare } = row;
    (spare.issuances || []).forEach(issue => {
      const issueDate = new Date(issue.dateIssued);
      if (
        (selectedMonth && issueDate.getMonth() + 1 !== selectedMonth) ||
        (selectedYear && issueDate.getFullYear() !== selectedYear) ||
        !issueMatchesQuery(issue, spare, query)
      ) return;

      const machine = normalizeMachineLabel(issue.machineNo);
      if (!machineColumns.includes(machine)) return;

      row.matchesSearch = true;
      const cell = row.cells.get(machine) || createIssueCostTotal();
      const quantity = Number(issue.qtyIssued) || 0;
      const unitCost = spare.cost ?? issue.unitCost;
      addIssueCost(cell, quantity, unitCost);
      addIssueCost(row.total, quantity, unitCost);
      addIssueCost(machineTotals.get(machine), quantity, unitCost);
      row.cells.set(machine, cell);
    });
  });

  const normalizedQuery = query.trim().toLowerCase();
  const visibleRows = rows
    .filter(row =>
      !normalizedQuery ||
      String(row.spare.name || '').toLowerCase().includes(normalizedQuery) ||
      row.matchesSearch
    )
    .sort((left, right) =>
      String(left.spare.name || '').localeCompare(String(right.spare.name || ''), undefined, {
        numeric: true,
        sensitivity: 'base'
      })
    );

  const orderedMachines = machineColumns;
  cachedMachineMatrix = { orderedMachines, rows: visibleRows };

  summaryHead.innerHTML = `
    <tr style="background:#254477; color:#fff; text-align:center; border-bottom:2px solid #1e3a66;">
      <th style="padding:9px 10px; text-align:left; min-width:220px; border-right:1px solid #1e3a66;">Spare Part</th>
      ${orderedMachines.map(machine => `<th style="padding:9px 10px; min-width:95px; border-right:1px solid #1e3a66;">${escapeHtml(machine)}</th>`).join('')}
      <th style="padding:9px 10px; min-width:125px; background:#1e3a66;">Group Total</th>
    </tr>
  `;

  if (!visibleRows.length) {
    summaryBody.innerHTML = `<tr><td colspan="${orderedMachines.length + 2}" style="text-align:center; color:#94a3b8; padding:22px;">No matching spare parts found</td></tr>`;
    return;
  }

  summaryBody.innerHTML = visibleRows.map((row, index) => `
    <tr style="border-bottom:1px solid #cbd5e1; background:${index % 2 ? '#fff' : '#f8fafc'};">
      <td style="padding:8px 10px; text-align:left; font-weight:700; color:#273449; background:#eef3f8; white-space:nowrap; border-right:1px solid #cbd5e1; border-bottom:1px solid #cbd5e1;">${escapeHtml(row.spare.name || '')}</td>
      ${orderedMachines.map(machine => {
        const cell = row.cells.get(machine);
        return `<td style="padding:8px 10px; text-align:center; white-space:nowrap; color:${cell?.quantity ? '#17243a' : '#94a3b8'}; font-weight:${cell?.quantity ? '700' : '400'}; background:${cell?.quantity ? '#eaf2fb' : (index % 2 ? '#fff' : '#f8fafc')}; border-right:1px solid #cbd5e1; border-bottom:1px solid #cbd5e1;">${formatIssueCostTotal(cell || createIssueCostTotal())}</td>`;
      }).join('')}
      <td style="padding:8px 10px; text-align:center; background:#dce9f8; color:#1e3a66; font-weight:700; white-space:nowrap; border-bottom:1px solid #cbd5e1;">${formatIssueCostTotal(row.total)}</td>
    </tr>
  `).join('') + `
    <tr style="background:#cbd5e1; color:#17243a; font-weight:800; border-top:2px solid #94a3b8;">
      <td style="padding:9px 10px; text-align:left; white-space:nowrap; border-right:1px solid #94a3b8;">LOOM TOTAL</td>
      ${orderedMachines.map(machine => `<td style="padding:9px 10px; text-align:center; white-space:nowrap; border-right:1px solid #94a3b8;">${formatIssueCostTotal(machineTotals.get(machine))}</td>`).join('')}
      <td style="padding:9px 10px; text-align:center; background:#1e3a66; color:#fff; white-space:nowrap;">${formatIssueCostTotal(groupTotal)}</td>
    </tr>
  `;
}

function createIssueCostTotal() {
  return { quantity: 0, totalCost: 0, pricedQuantity: 0 };
}

function addIssueCost(total, quantity, unitCost) {
  total.quantity += quantity;
  if (unitCost !== null && unitCost !== undefined && Number.isFinite(Number(unitCost))) {
    total.totalCost += quantity * Number(unitCost);
    total.pricedQuantity += quantity;
  }
}

function addIssueCostTotal(total, addition) {
  total.quantity += addition.quantity;
  total.totalCost += addition.totalCost;
  total.pricedQuantity += addition.pricedQuantity;
}

function formatIssueCostTotal(total) {
  if (!total?.quantity) return '—';
  const amount = total.pricedQuantity === total.quantity
    ? `₹${Number(total.totalCost).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
    : '—';
  return `${Number(total.quantity).toLocaleString('en-IN', { maximumFractionDigits: 2 })} × ${amount}`;
}

function normalizeMachineLabel(value) {
  const label = String(value || '').trim().replace(/[\s_-]+/g, ' ');
  const loomMatch = label.match(/^(?:loom\s*)?(\d+)$/i);
  return loomMatch ? `Loom ${Number(loomMatch[1])}` : label || 'Unknown';
}

function issueMatchesQuery(issue, spare, query) {
  if (!query) return true;
  const normalizedMachine = normalizeMachineLabel(issue.machineNo).toLowerCase();
  const rawMachine = String(issue.machineNo || '').toLowerCase();
  const normalizedQuery = normalizeMachineLabel(query).toLowerCase();
  return rawMachine.includes(query) ||
    normalizedMachine.includes(normalizedQuery) ||
    String(spare.name || '').toLowerCase().includes(query) ||
    String(issue.issuedTo || '').toLowerCase().includes(query);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getDateKey(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatUnitCost(cost) {
  if (cost === null || cost === undefined || !Number.isFinite(Number(cost))) return '—';
  return `₹${Number(cost).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

async function printSpareMatrix() {
  const printWindow = window.open('', '_blank', 'width=1200,height=800');
  if (!printWindow) {
    showToast('Allow pop-ups to print the spare-parts summary.', 'error');
    return;
  }

  const table = document.getElementById('machine-summary-head')?.closest('table');
  if (!table) {
    printWindow.close();
    showToast('Spare-parts summary is not available to print.', 'error');
    return;
  }

  let factoryName = 'All Factories';
  const outletId = getActiveOutletId();
  if (outletId) {
    try {
      const outlets = await sendRequest('outlets');
      const outlet = outlets.find(item => item._id === outletId);
      if (!outlet) throw new Error('The selected factory could not be found.');
      factoryName = outlet.name;
    } catch (err) {
      printWindow.close();
      showToast(`Unable to load factory name: ${err.message}`, 'error');
      return;
    }
  }

  const printableTables = buildPrintableMachineTables(cachedMachineMatrix);
  const printContent = printableTables.length
    ? printableTables.join('')
    : '<p class="empty">No spare parts have been issued for the selected filters.</p>';

  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>${escapeHtml(factoryName)} - Total Spares Issued</title>
        <style>
          @page { size: A4 landscape; margin: 4mm; }
          * { box-sizing: border-box; }
          body { font-family: Arial, sans-serif; color: #17243a; margin: 0; width: 289mm; }
          h1 { font-size: 12pt; line-height: 1.2; text-align: center; margin: 0 0 3mm; }
          h2 { font-size: 8pt; margin: 2mm 0 1mm; }
          table { width: 289mm; max-width: 289mm; table-layout: fixed; border-collapse: collapse; font-size: 7pt; margin-bottom: 3mm; break-inside: avoid; page-break-inside: avoid; }
          th, td { padding: 2px 3px; border: 1px solid #94a3b8; white-space: normal; overflow-wrap: anywhere; word-break: break-word; line-height: 1.1; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .empty { font-size: 10pt; text-align: center; margin-top: 15mm; }
          thead { display: table-header-group; }
          tr { break-inside: avoid; page-break-inside: avoid; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(factoryName)}<br>Total Spares Issued — Machine Wise Summary</h1>
        ${printContent}
      </body>
    </html>`);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => printWindow.print(), 250);
}

function buildPrintableMachineTables(matrix) {
  const chunks = [];
  for (let start = 0; start < matrix.orderedMachines.length; start += 10) {
    const machines = matrix.orderedMachines.slice(start, start + 10);
    const usedRows = matrix.rows.filter(row =>
      machines.some(machine => Number(row.cells.get(machine)?.quantity) > 0)
    );
    if (!usedRows.length) continue;

    const machineTotals = new Map(machines.map(machine => [machine, createIssueCostTotal()]));
    const groupTotal = createIssueCostTotal();
    usedRows.forEach(row => {
      machines.forEach(machine => {
        const cell = row.cells.get(machine);
        if (cell) {
          addIssueCostTotal(machineTotals.get(machine), cell);
          addIssueCostTotal(groupTotal, cell);
        }
      });
    });

    chunks.push(`
      <table>
        <colgroup>
          <col style="width:55mm">
          ${machines.map(() => '<col style="width:21mm">').join('')}
          <col style="width:24mm">
        </colgroup>
        <thead>
          <tr style="background:#254477; color:#fff; text-align:center;">
            <th style="text-align:left; background:#254477;">Spare Part</th>
            ${machines.map(machine => `<th style="background:#254477;">${escapeHtml(machine)}</th>`).join('')}
            <th style="background:#1e3a66;">Group Total</th>
          </tr>
        </thead>
        <tbody>
          ${usedRows.map(row => {
            const rowTotal = createIssueCostTotal();
            machines.forEach(machine => {
              const cell = row.cells.get(machine);
              if (cell) addIssueCostTotal(rowTotal, cell);
            });
            return `
              <tr>
                <td style="text-align:left; font-weight:700; background:#eef3f8;">${escapeHtml(row.spare.name || '')}</td>
                ${machines.map(machine => {
                  const cell = row.cells.get(machine);
                  return `<td style="text-align:center; background:${cell?.quantity ? '#eaf2fb' : '#fff'}; color:${cell?.quantity ? '#17243a' : '#94a3b8'};">${formatIssueCostTotal(cell || createIssueCostTotal())}</td>`;
                }).join('')}
                <td style="text-align:center; font-weight:700; background:#dce9f8; color:#1e3a66;">${formatIssueCostTotal(rowTotal)}</td>
              </tr>
            `;
          }).join('')}
          <tr style="background:#cbd5e1; color:#17243a; font-weight:800;">
            <td style="text-align:left;">LOOM TOTAL</td>
            ${machines.map(machine => `<td style="text-align:center;">${formatIssueCostTotal(machineTotals.get(machine))}</td>`).join('')}
            <td style="text-align:center; background:#1e3a66; color:#fff;">${formatIssueCostTotal(groupTotal)}</td>
          </tr>
        </tbody>
      </table>
    `);
  }
  return chunks;
}

function clearForm(type) {
  if (type === 'add') {
    editingSpareId = null;
    document.getElementById('sp-name').value = '';
    closeSpareNameSuggestions();
    document.getElementById('sp-qty').value = '';
    document.getElementById('sp-qty').disabled = false;
    document.getElementById('sp-qty-label').textContent = 'QUANTITY *';
    document.getElementById('sp-unit').value = 'Pcs';
    document.getElementById('sp-supplier').value = '';
    document.getElementById('sp-cost').value = '';
    document.getElementById('sp-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('sp-remarks').value = '';
    document.getElementById('spare-form-title').textContent = 'Add Spare Part';
    document.getElementById('btn-add-spare').textContent = '🔧 Add Spare Part';
    document.getElementById('btn-cancel-edit-spare').style.display = 'none';
  } else if (type === 'issue') {
    document.getElementById('is-part').value = '';
    document.getElementById('is-machineno').value = '';
    document.getElementById('is-qty').value = '';
    document.getElementById('is-available').value = '—';
    document.getElementById('is-person').value = '';
    document.getElementById('is-remarks').value = '';
  }
}