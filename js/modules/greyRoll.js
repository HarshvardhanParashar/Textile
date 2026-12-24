// import { sendRequest, showToast } from '../api.js';
// import { isSuperAdmin } from '../auth.js';

// let cachedGreyRolls = [];
// let editingRollNo = null; // Tracks whether we are adding (null) or editing (roll number string)

// export function setupGreyHandlers() {
//     // Visibility toggles for "Other" dropdown options
//     ['gr-weave', 'gr-quality', 'gr-defect'].forEach(id => {
//         const selectEl = document.getElementById(id);
//         const customEl = document.getElementById(`${id}-custom`);
//         selectEl?.addEventListener('change', (e) => {
//             if (customEl) {
//                 customEl.style.display = e.target.value === 'Other' ? 'block' : 'none';
//             }
//         });
//     });

//     // Unified Add / Update Grey Roll Handler
//     window.addGreyRoll = async () => {
//         const rollNo = document.getElementById('gr-no').value.trim();
//         const mtrs = parseFloat(document.getElementById('gr-meters').value) || 0;

//         if (!rollNo || !mtrs) {
//             showToast('⚠️ Roll Number and Meters are required.');
//             return;
//         }

//         const weaveSelect = document.getElementById('gr-weave').value;
//         const finalWeave = weaveSelect === 'Other' ? document.getElementById('gr-weave-custom').value.trim() : weaveSelect;

//         const qualitySelect = document.getElementById('gr-quality').value;
//         const finalQuality = qualitySelect === 'Other' ? document.getElementById('gr-quality-custom').value.trim() : qualitySelect;

//         const defectSelect = document.getElementById('gr-defect').value;
//         const finalDefect = defectSelect === 'Other' ? document.getElementById('gr-defect-custom').value.trim() : (defectSelect || 'None');

//         const payload = {
//             no: rollNo,
//             date: document.getElementById('gr-date').value || new Date().toISOString().split('T')[0],
//             beam: document.getElementById('gr-beam').value.trim(),
//             loom: document.getElementById('gr-loom').value.trim(),
//             weaver: document.getElementById('gr-weaver').value.trim(),
//             construction: document.getElementById('gr-construction').value.trim(),
//             weave: finalWeave,
//             width: parseFloat(document.getElementById('gr-width').value) || 0,
//             meters: mtrs,
//             weight: parseFloat(document.getElementById('gr-weight').value) || 0,
//             epi: parseInt(document.getElementById('gr-epi').value) || 0,
//             ppi: parseInt(document.getElementById('gr-ppi').value) || 0,
//             warpCount: document.getElementById('gr-warp-count').value.trim(),
//             weftCount: document.getElementById('gr-weft-count').value.trim(),
//             warpYarn: document.getElementById('gr-warp-yarn').value.trim(),
//             weftYarn: document.getElementById('gr-weft-yarn').value.trim(),
//             rate: parseFloat(document.getElementById('gr-rate').value) || 0,
//             quality: finalQuality || 'Pending',
//             defect: finalDefect,
//             shrink: parseFloat(document.getElementById('gr-shrink').value) || 0,
//             crimp: parseFloat(document.getElementById('gr-crimp').value) || 0,
//             remarks: document.getElementById('gr-remarks').value.trim(),
//             status: finalQuality === 'Standard' ? 'Ready' : 'In Stock'
//         };

//         try {
//             if (editingRollNo) {
//                 // EDIT MODE -> PUT request
//                 await sendRequest(`greyrolls/${editingRollNo}`, 'PUT', payload);
//                 showToast(`💾 Grey Roll ${rollNo} updated successfully!`);
//             } else {
//                 // ADD MODE -> POST request
//                 await sendRequest('greyrolls', 'POST', payload);
//                 showToast(`🩶 Grey Roll ${rollNo} added successfully!`);
//             }

//             resetSingleForm();
//             await renderGreyTable();
//         } catch (err) {
//             showToast(`❌ Failed to ${editingRollNo ? 'update' : 'add'} Grey Roll.`);
//         }
//     };

//     window.filterGrey = () => renderGreyTableUI(cachedGreyRolls);
// }

// export async function renderGreyTable() {
//     try {
//         cachedGreyRolls = await sendRequest('greyrolls') || [];
//         renderGreyTableUI(cachedGreyRolls);
//     } catch (err) {
//         const tbody = document.getElementById('grey-body');
//         if (tbody) tbody.innerHTML = '<tr><td colspan="15" style="color:red;text-align:center;">Failed to sync stock list.</td></tr>';
//     }
// }

// function renderGreyTableUI(rolls) {
//     const tbody = document.getElementById('grey-body');
//     if (!tbody) return;

//     const canManage = isSuperAdmin();
//     const filterGrade = document.getElementById('grey-filter-grade')?.value || '';
//     const filterStatus = document.getElementById('grey-filter-status')?.value || '';
//     const searchVal = document.getElementById('grey-search')?.value.toLowerCase() || '';

//     let filtered = rolls.filter(r => {
//         const matchGrade = !filterGrade || r.quality === filterGrade;
//         const matchStatus = !filterStatus || r.status === filterStatus;
//         const matchSearch = !searchVal || r.no.toLowerCase().includes(searchVal) || (r.weave && r.weave.toLowerCase().includes(searchVal));
//         return matchGrade && matchStatus && matchSearch;
//     });

//     tbody.innerHTML = filtered.map(r => {
//         const actions = canManage ? `
//             <div style="display:flex;gap:4px">
//                 <button class="btn btn-outline btn-sm edit-grey-btn" data-no="${r.no}">✏️</button>
//                 <button class="btn btn-danger btn-sm purge-grey-btn" data-no="${r.no}">🗑</button>
//             </div>
//         ` : '<span style="color: var(--muted); font-size:12px;">Read only</span>';

//         return `
//             <tr>
//                 <td><strong style="font-family:var(--mono)">${r.no}</strong></td>
//                 <td>${r.date || '—'}</td>
//                 <td>${r.beam || '—'}</td>
//                 <td>${r.loom || '—'}</td>
//                 <td>${r.weave || '—'}</td>
//                 <td>${r.construction || '—'}</td>
//                 <td>${r.width ? r.width + '"' : '—'}</td>
//                 <td><strong>${r.meters}</strong> m</td>
//                 <td>${r.weight ? r.weight + ' kg' : '—'}</td>
//                 <td>${r.epi || '0'}/${r.ppi || '0'}</td>
//                 <td><span class="q-badge q-${r.quality || 'Pending'}">${r.quality || 'Pending'}</span></td>
//                 <td>${r.defect || 'None'}</td>
//                 <td>${r.rate ? '₹' + r.rate : '—'}</td>
//                 <td><span class="status-badge ${r.status === 'Ready' ? 's-ready' : r.status === 'Sold' ? 's-sold' : 's-in'}">${r.status}</span></td>
//                 <td>${actions}</td>
//             </tr>
//         `;
//     }).join('') || '<tr><td colspan="15" style="text-align:center;color:var(--muted);padding:22px">No matching grey rolls found.</td></tr>';

//     if (!canManage) return;

//     // Edit Button Handlers
//     tbody.querySelectorAll('.edit-grey-btn').forEach(b => {
//         b.addEventListener('click', (e) => {
//             const rollNo = e.currentTarget.dataset.no;
//             editGreyRoll(rollNo);
//         });
//     });

//     // Delete Button Handlers
//     tbody.querySelectorAll('.purge-grey-btn').forEach(b => {
//         b.addEventListener('click', async (e) => {
//             const rollNo = e.currentTarget.dataset.no;
//             if (confirm(`Scrub Grey Roll ${rollNo} permanently from database?`)) {
//                 await sendRequest(`greyrolls/${rollNo}`, 'DELETE');
//                 if (editingRollNo === rollNo) resetSingleForm();
//                 await renderGreyTable();
//             }
//         });
//     });

//     // Update Bottom Summary Cards
//     const totalRolls = filtered.length;
//     const totalMeters = filtered.reduce((acc, r) => acc + (parseFloat(r.meters) || 0), 0);
//     const readyRolls = filtered.filter(r => r.status === 'Ready').length;
//     const soldRolls = filtered.filter(r => r.status === 'Sold').length;

//     if (document.getElementById('gs-total')) document.getElementById('gs-total').textContent = totalRolls;
//     if (document.getElementById('gs-meters')) document.getElementById('gs-meters').textContent = totalMeters.toFixed(1) + 'm';
//     if (document.getElementById('gs-ready')) document.getElementById('gs-ready').textContent = readyRolls;
//     if (document.getElementById('gs-sold')) document.getElementById('gs-sold').textContent = soldRolls;
// }

// // Populate form fields for Edit Mode
// function editGreyRoll(rollNo) {
//     const roll = cachedGreyRolls.find(r => r.no === rollNo);
//     if (!roll) return;

//     editingRollNo = rollNo;

//     // Fill Form Inputs
//     const rollNoInput = document.getElementById('gr-no');
//     if (rollNoInput) {
//         rollNoInput.value = roll.no;
//         rollNoInput.disabled = true; // Primary Key disabled during edit
//     }

//     if (document.getElementById('gr-date')) document.getElementById('gr-date').value = roll.date || '';
//     if (document.getElementById('gr-beam')) document.getElementById('gr-beam').value = roll.beam || '';
//     if (document.getElementById('gr-loom')) document.getElementById('gr-loom').value = roll.loom || '';
//     if (document.getElementById('gr-weaver')) document.getElementById('gr-weaver').value = roll.weaver || '';
//     if (document.getElementById('gr-construction')) document.getElementById('gr-construction').value = roll.construction || '';
//     if (document.getElementById('gr-width')) document.getElementById('gr-width').value = roll.width || '';
//     if (document.getElementById('gr-meters')) document.getElementById('gr-meters').value = roll.meters || '';
//     if (document.getElementById('gr-weight')) document.getElementById('gr-weight').value = roll.weight || '';
//     if (document.getElementById('gr-epi')) document.getElementById('gr-epi').value = roll.epi || '';
//     if (document.getElementById('gr-ppi')) document.getElementById('gr-ppi').value = roll.ppi || '';
//     if (document.getElementById('gr-warp-count')) document.getElementById('gr-warp-count').value = roll.warpCount || '';
//     if (document.getElementById('gr-weft-count')) document.getElementById('gr-weft-count').value = roll.weftCount || '';
//     if (document.getElementById('gr-warp-yarn')) document.getElementById('gr-warp-yarn').value = roll.warpYarn || '';
//     if (document.getElementById('gr-weft-yarn')) document.getElementById('gr-weft-yarn').value = roll.weftYarn || '';
//     if (document.getElementById('gr-rate')) document.getElementById('gr-rate').value = roll.rate || '';
//     if (document.getElementById('gr-shrink')) document.getElementById('gr-shrink').value = roll.shrink || '';
//     if (document.getElementById('gr-crimp')) document.getElementById('gr-crimp').value = roll.crimp || '';
//     if (document.getElementById('gr-remarks')) document.getElementById('gr-remarks').value = roll.remarks || '';

//     // Handle Dropdowns & Custom Select Inputs
//     setSelectOrCustom('gr-weave', roll.weave);
//     setSelectOrCustom('gr-quality', roll.quality);
//     setSelectOrCustom('gr-defect', roll.defect);

//     // Dynamic UI State Updates
//     const submitBtn = document.querySelector('.btn-grey');
//     if (submitBtn) {
//         submitBtn.innerHTML = '💾 Save Changes';
//     }

//     // Append Cancel Edit Button dynamically if missing
//     let cancelBtn = document.getElementById('btn-cancel-edit');
//     if (!cancelBtn && submitBtn) {
//         cancelBtn = document.createElement('button');
//         cancelBtn.id = 'btn-cancel-edit';
//         cancelBtn.type = 'button';
//         cancelBtn.className = 'btn btn-outline';
//         cancelBtn.style.marginLeft = '8px';
//         cancelBtn.innerHTML = 'Cancel';
//         cancelBtn.onclick = resetSingleForm;
//         submitBtn.parentNode.insertBefore(cancelBtn, submitBtn.nextSibling);
//     }

//     // Smooth scroll to top of form
//     document.getElementById('page-grey')?.scrollIntoView({ behavior: 'smooth' });
// }

// // Helper to handle Select vs Custom Input
// function setSelectOrCustom(id, value) {
//     const select = document.getElementById(id);
//     const custom = document.getElementById(`${id}-custom`);
//     if (!select) return;

//     const options = Array.from(select.options).map(o => o.value);
//     if (options.includes(value)) {
//         select.value = value;
//         if (custom) {
//             custom.style.display = 'none';
//             custom.value = '';
//         }
//     } else if (value) {
//         select.value = 'Other';
//         if (custom) {
//             custom.style.display = 'block';
//             custom.value = value;
//         }
//     } else {
//         select.value = '';
//         if (custom) {
//             custom.style.display = 'none';
//             custom.value = '';
//         }
//     }
// }

// // Reset form and return to Add Mode
// function resetSingleForm() {
//     editingRollNo = null;

//     ['gr-no', 'gr-beam', 'gr-loom', 'gr-weaver', 'gr-construction', 'gr-width', 'gr-meters', 'gr-weight', 'gr-epi', 'gr-ppi', 'gr-warp-count', 'gr-weft-count', 'gr-warp-yarn', 'gr-weft-yarn', 'gr-rate', 'gr-shrink', 'gr-crimp', 'gr-remarks', 'gr-weave-custom', 'gr-quality-custom', 'gr-defect-custom'].forEach(id => {
//         const el = document.getElementById(id);
//         if (el) el.value = '';
//     });

//     const rollNoInput = document.getElementById('gr-no');
//     if (rollNoInput) rollNoInput.disabled = false;

//     if (document.getElementById('gr-weave')) document.getElementById('gr-weave').value = '';
//     if (document.getElementById('gr-quality')) document.getElementById('gr-quality').value = '';
//     if (document.getElementById('gr-defect')) document.getElementById('gr-defect').value = '';

//     ['gr-weave-custom', 'gr-quality-custom', 'gr-defect-custom'].forEach(id => {
//         const el = document.getElementById(id);
//         if (el) el.style.display = 'none';
//     });

//     const submitBtn = document.querySelector('.btn-grey');
//     if (submitBtn) {
//         submitBtn.innerHTML = '🩶 Add Grey Roll to Stock';
//     }

//     const cancelBtn = document.getElementById('btn-cancel-edit');
//     if (cancelBtn) cancelBtn.remove();
// }

import { sendRequest, showToast } from '../api.js';

let cachedGreyRolls = [];
let cachedLoomWastage = [];
let editingRollNo = null; // Tracks whether we are adding (null) or editing (roll number string)
let greyDatePage = 0;
let wastageDatePage = 0;
const WEIGHT_TOLERANCE_PER_METER = 0.015;
let activeBeamId = '';
let activeBeamWeightPerMeter = null;

export function setupGreyHandlers() {
    // Visibility toggles for "Other" dropdown options
    ['gr-quality'].forEach(id => {
        const selectEl = document.getElementById(id);
        const customEl = document.getElementById(`${id}-custom`);
        selectEl?.addEventListener('change', (e) => {
            if (customEl) {
                customEl.style.display = e.target.value === 'Other' ? 'block' : 'none';
            }
        });
    });

    // 🔴 AUTOFILL DETAILS FROM INWARD STOCK WHEN BEAM OR LOOM IS FILLED
    const applyInwardAutoFill = async (beamNo = '', loomNo = '', lookupBy = '') => {
        const normalizedBeam = (beamNo || '').trim();
        const normalizedLoom = (loomNo || '').trim();

        if (!normalizedBeam && !normalizedLoom) return;

        try {
            let record = null;
            if (lookupBy === 'loom' && normalizedLoom) {
                record = await sendRequest(`inward/loom/${encodeURIComponent(normalizedLoom)}`);
            } else if (normalizedBeam) {
                record = await sendRequest(`inward/beam/${encodeURIComponent(normalizedBeam)}`);
            }
            if (!record && normalizedLoom) {
                record = await sendRequest(`inward/loom/${encodeURIComponent(normalizedLoom)}`);
            }

            if (!record) return;

            const beamField = document.getElementById('gr-beam');
            const loomField = document.getElementById('gr-loom');
            if (beamField && (lookupBy === 'loom' || !beamField.value.trim())) {
                beamField.value = record.id || normalizedBeam;
            }
            if (loomField && (lookupBy === 'beam' || !loomField.value.trim())) {
                loomField.value = record.wbLoom || normalizedLoom;
            }
            activeBeamId = normalizeWeightBeamId(record.id || normalizedBeam);
            activeBeamWeightPerMeter = Number(record.wbWeight) || 0;
            updateGreyRollWeightCheck();
            const constructionField = document.getElementById('gr-construction');
            if (constructionField && !constructionField.value.trim() && (record.construction || record.fabricConstruction)) {
                constructionField.value = record.construction || record.fabricConstruction;
            }

            const remainingMeters = Number(record.remainingMeters ?? (Number(record.wbLength || 0) - Number(record.usedMeters || 0))) || 0;
            if (remainingMeters <= 0) {
                showToast(`⚠️ Beam ${normalizedBeam || normalizedLoom} is fully consumed. No more allocation allowed.`, 'error');
                return;
            }

            const usedBeam = beamField?.value || normalizedBeam || 'Beam';
            const usedLoom = loomField?.value || normalizedLoom || 'Loom';
            showToast(`✨ Inward details loaded for ${usedBeam} / ${usedLoom}! Remaining: ${remainingMeters} m`);
        } catch (err) {
            activeBeamId = '';
            activeBeamWeightPerMeter = null;
            updateGreyRollWeightCheck();
            if (normalizedBeam) {
                showToast(`⚠️ Beam #${normalizedBeam} not found in Inward Stock.`, 'error');
            } else if (normalizedLoom) {
                showToast(`⚠️ Loom #${normalizedLoom} not found in Inward Stock.`, 'error');
            }
        }
    };

    const beamInput = document.getElementById('gr-beam');
    beamInput?.addEventListener('input', () => {
        if (normalizeWeightBeamId(beamInput.value) !== activeBeamId) {
            activeBeamId = '';
            activeBeamWeightPerMeter = null;
        }
        updateGreyRollWeightCheck();
    });
    beamInput?.addEventListener('change', async (e) => {
        const beamNo = e.target.value.trim();
        await applyInwardAutoFill(beamNo, document.getElementById('gr-loom')?.value || '', 'beam');
    });

    const loomInput = document.getElementById('gr-loom');
    loomInput?.addEventListener('input', () => {
        activeBeamId = '';
        activeBeamWeightPerMeter = null;
        updateGreyRollWeightCheck();
    });
    loomInput?.addEventListener('change', async (e) => {
        const loomNo = e.target.value.trim();
        await applyInwardAutoFill(document.getElementById('gr-beam')?.value || '', loomNo, 'loom');
    });
    ['gr-meters', 'gr-weight'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', updateGreyRollWeightCheck);
    });

    // Unified Add / Update Grey Roll Handler
    window.addGreyRoll = async () => {
        const rollNo = document.getElementById('gr-no').value.trim();
        const mtrs = parseFloat(document.getElementById('gr-meters').value) || 0;

        if (!rollNo || !mtrs) {
            showToast('⚠️ Roll Number and Meters are required.');
            return;
        }

        const qualitySelect = document.getElementById('gr-quality').value;
        const finalQuality = qualitySelect === 'Defective' ? 'Defective' : 'Sell';

        const beamValue = document.getElementById('gr-beam').value.trim();
        if (beamValue) {
            try {
                const beamRecord = await sendRequest(`inward/beam/${encodeURIComponent(beamValue)}`);
                activeBeamId = normalizeWeightBeamId(beamRecord.id || beamValue);
                activeBeamWeightPerMeter = Number(beamRecord.wbWeight) || 0;
                const remainingMeters = Number(beamRecord.remainingMeters ?? (Number(beamRecord.wbLength || 0) - Number(beamRecord.usedMeters || 0))) || 0;
                if (remainingMeters <= 0) {
                    showToast(`⚠️ Beam ${beamValue} has no remaining meters left.`, 'error');
                    return;
                }
                if (mtrs > remainingMeters) {
                    showToast(`⚠️ Beam ${beamValue} has only ${remainingMeters} m left. You cannot add ${mtrs} m.`, 'error');
                    return;
                }
                updateGreyRollWeightCheck();
            } catch (err) {
                showToast(`⚠️ Beam ${beamValue} not found in inward stock.`, 'error');
                return;
            }
        }

        const payload = {
            no: rollNo,
            date: document.getElementById('gr-date').value || new Date().toISOString().split('T')[0],
            beam: beamValue,
            loom: document.getElementById('gr-loom').value.trim(),
            construction: document.getElementById('gr-construction').value.trim(),
            width: parseFloat(document.getElementById('gr-width').value) || 0,
            meters: mtrs,
            weight: parseFloat(document.getElementById('gr-weight').value) || 0,
            quality: finalQuality,
            remarks: document.getElementById('gr-remarks').value.trim(),
            status: finalQuality === 'Sell' ? 'Ready' : 'In Stock'
        };

        try {
            if (editingRollNo) {
                // EDIT MODE -> PUT request
                await sendRequest(`greyrolls/${editingRollNo}`, 'PUT', payload);
                showToast(`💾 Grey Roll ${rollNo} updated successfully!`);
            } else {
                // ADD MODE -> POST request
                await sendRequest('greyrolls', 'POST', payload);
                showToast(`🩶 Grey Roll ${rollNo} added successfully!`);
            }

            resetSingleForm();
            await renderGreyTable();
        } catch (err) {
            showToast(`❌ Failed to ${editingRollNo ? 'update' : 'add'} Grey Roll.`);
        }
    };

    window.filterGrey = () => {
        greyDatePage = 0;
        renderGreyTableUI(cachedGreyRolls);
    };

    window.filterWastage = () => {
        wastageDatePage = 0;
        renderWastageTableUI();
    };
}

export async function renderGreyTable() {
    try {
        [cachedGreyRolls, cachedLoomWastage] = await Promise.all([
            sendRequest('greyrolls'),
            sendRequest('inward/wastage').catch(() => null)
        ]);
        renderGreyTableUI(cachedGreyRolls);
        renderWastageTableUI();
    } catch (err) {
        const tbody = document.getElementById('grey-body');
        if (tbody) tbody.innerHTML = '<tr><td colspan="11" style="color:red;text-align:center;">Failed to sync stock list.</td></tr>';
    }
}

function renderWastageTableUI() {
    const tbody = document.getElementById('wastage-body');
    if (!tbody) return;
    if (!Array.isArray(cachedLoomWastage)) {
        cachedLoomWastage = [];
    }

    const defectiveRolls = cachedGreyRolls
        .filter(roll => roll.quality === 'Defective')
        .map(roll => ({ ...roll, wastageType: 'defective', status: 'Wastage' }));
    const loomWastage = cachedLoomWastage.map(record => ({
        no: `WST-${record.id}`,
        date: record.date,
        beam: record.beam,
        loom: record.loom,
        construction: record.construction || '',
        width: 0,
        meters: Number(record.wastageMeters || 0),
        weight: 0,
        quality: 'Wastage',
        status: 'Wastage',
        wastageType: 'loom'
    }));
    const records = [...defectiveRolls, ...loomWastage];
    const filterGrade = document.getElementById('wastage-filter-grade')?.value || '';
    const filterStatus = document.getElementById('wastage-filter-status')?.value || '';
    const searchValue = document.getElementById('wastage-search')?.value.trim().toLowerCase() || '';
    const selectedDate = document.getElementById('wastage-filter-date')?.value || '';
    const showAllDates = document.getElementById('wastage-show-all-dates')?.checked || false;
    const dates = [...new Set(records.map(getRollDate).filter(Boolean))].sort((a, b) => b.localeCompare(a));
    wastageDatePage = Math.min(wastageDatePage, Math.max(dates.length - 1, 0));
    const activeDate = showAllDates ? '' : selectedDate || dates[wastageDatePage];
    const filtered = records.filter(record => {
        const matchesGrade = !filterGrade || record.quality === filterGrade;
        const matchesStatus = !filterStatus || record.status === filterStatus;
        const searchable = [record.no, record.beam, record.loom, record.construction]
            .some(value => String(value || '').toLowerCase().includes(searchValue));
        return matchesGrade && matchesStatus && (!searchValue || searchable) && (!activeDate || getRollDate(record) === activeDate);
    });

    if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:22px">No matching wastage records.</td></tr>';
    } else {
        tbody.replaceChildren(...filtered.map(record => {
        const row = document.createElement('tr');
        const recordDate = getRollDate(record);
        const dateValue = recordDate ? new Date(`${recordDate}T00:00:00`) : null;
        const date = dateValue && !Number.isNaN(dateValue.getTime()) ? dateValue.toLocaleDateString('en-IN') : '—';
        const values = [record.no, date, record.beam, record.loom, record.construction,
            record.width ? `${record.width}"` : '—', `${Number(record.meters || 0)} m`];
        values.forEach((value, index) => {
            const cell = document.createElement('td');
            if (index === 0) {
                const strong = document.createElement('strong');
                strong.style.fontFamily = 'var(--mono)';
                strong.textContent = value || '—';
                cell.appendChild(strong);
            } else {
                cell.textContent = value || '—';
            }
            row.appendChild(cell);
        });
        const qualityCell = document.createElement('td');
        const qualityBadge = document.createElement('span');
        qualityBadge.className = `q-badge q-${record.quality}`;
        qualityBadge.textContent = record.quality;
        qualityCell.appendChild(qualityBadge);
        row.appendChild(qualityCell);
        const statusCell = document.createElement('td');
        const statusBadge = document.createElement('span');
        statusBadge.className = 'status-badge s-in';
        statusBadge.textContent = 'Wastage';
        statusCell.appendChild(statusBadge);
        row.appendChild(statusCell);
        return row;
        }));
    }

    const dateLabel = activeDate ? new Date(`${activeDate}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No dates';
    const pagination = document.getElementById('wastage-pagination');
    if (pagination) {
        pagination.innerHTML = `
            <button class="btn btn-outline btn-sm" id="wastage-prev" ${showAllDates || selectedDate || wastageDatePage === 0 ? 'disabled' : ''}>Previous</button>
            <span>${showAllDates ? 'All dates' : selectedDate ? `Date filter &middot; ${dateLabel}` : `Page ${dates.length ? wastageDatePage + 1 : 0} of ${dates.length} &middot; ${dateLabel}`}</span>
            <button class="btn btn-outline btn-sm" id="wastage-next" ${showAllDates || selectedDate || wastageDatePage >= dates.length - 1 ? 'disabled' : ''}>Next</button>
        `;
        pagination.querySelector('#wastage-prev')?.addEventListener('click', () => {
            wastageDatePage -= 1;
            renderWastageTableUI();
        });
        pagination.querySelector('#wastage-next')?.addEventListener('click', () => {
            wastageDatePage += 1;
            renderWastageTableUI();
        });
    }
}

function renderGreyTableUI(rolls) {
    const tbody = document.getElementById('grey-body');
    if (!tbody) return;

    const canManage = true;
    const filterGrade = document.getElementById('grey-filter-grade')?.value || '';
    const filterStatus = document.getElementById('grey-filter-status')?.value || '';
    const searchVal = document.getElementById('grey-search')?.value.toLowerCase() || '';
    const selectedDate = document.getElementById('grey-filter-date')?.value || '';
    const showAllDates = document.getElementById('grey-show-all-dates')?.checked || false;
    const stockRolls = rolls.filter(roll => roll.quality !== 'Defective');
    const dates = [...new Set(stockRolls.map(getRollDate).filter(Boolean))].sort((a, b) => b.localeCompare(a));
    greyDatePage = Math.min(greyDatePage, Math.max(dates.length - 1, 0));
    const activeDate = showAllDates ? '' : selectedDate || dates[greyDatePage];

    let filtered = stockRolls.filter(r => {
        const matchGrade = !filterGrade || r.quality === filterGrade;
        const matchStatus = !filterStatus || r.status === filterStatus;
        const matchSearch = !searchVal || [r.no, r.beam, r.loom, r.construction]
            .some(value => String(value || '').toLowerCase().includes(searchVal));
        const matchDate = !activeDate || getRollDate(r) === activeDate;
        return matchGrade && matchStatus && matchSearch && matchDate;
    });

    tbody.innerHTML = filtered.map(r => {
        const weightRange = getExpectedWeightRange(Number(r.meters), Number(r.beamWeightPerMeter));
        const weightCheck = weightRange ? getWeightCheck(Number(r.weight) || 0, weightRange) : null;
        const weightTitle = weightRange
            ? `Expected ${formatWeight(weightRange.min)}-${formatWeight(weightRange.max)} kg`
            : '';
        const weightCell = weightCheck?.outOfRange
            ? `<strong class="weight-out-of-range" title="${weightTitle}">${formatWeight(Number(r.weight) || 0)} kg</strong> <span class="weight-alert">${weightCheck.direction === 'below' ? 'Too low' : 'Too high'}</span>`
            : weightRange
                ? `<strong title="${weightTitle}">${formatWeight(Number(r.weight) || 0)} kg</strong>`
                : (r.weight ? `${r.weight} kg` : '—');
        const rowClass = weightCheck?.outOfRange ? ' class="weight-row-out-of-range"' : '';
        const actions = canManage ? `
            <div style="display:flex;gap:4px">
                <button class="btn btn-outline btn-sm edit-grey-btn" data-no="${r.no}">✏️</button>
                <button class="btn btn-danger btn-sm purge-grey-btn" data-no="${r.no}">🗑</button>
            </div>
        ` : '<span style="color: var(--muted); font-size:12px;">Read only</span>';

        return `
            <tr${rowClass}>
                <td><strong style="font-family:var(--mono)">${r.no}</strong></td>
                <td>${r.date || '—'}</td>
                <td>${r.beam || '—'}</td>
                <td>${r.loom || '—'}</td>
                <td>${r.construction || '—'}</td>
                <td>${r.width ? r.width + '"' : '—'}</td>
                <td><strong>${r.meters}</strong> m</td>
                <td>${weightCell}</td>
                <td><span class="q-badge q-${r.quality || 'Sell'}">${r.quality || 'Sell'}</span></td>
                <td><span class="status-badge ${r.status === 'Ready' ? 's-ready' : r.status === 'Sold' ? 's-sold' : 's-in'}">${r.status}</span></td>
                <td>${actions}</td>
            </tr>
        `;
    }).join('') || '<tr><td colspan="11" style="text-align:center;color:var(--muted);padding:22px">No matching grey rolls found.</td></tr>';

    const dateLabel = activeDate ? new Date(`${activeDate}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No dates';
    const pagination = document.getElementById('grey-pagination');
    if (pagination) {
        pagination.innerHTML = `
            <button class="btn btn-outline btn-sm" id="grey-prev" ${showAllDates || selectedDate || greyDatePage === 0 ? 'disabled' : ''}>Previous</button>
            <span>${showAllDates ? 'All dates' : selectedDate ? `Date filter &middot; ${dateLabel}` : `Page ${dates.length ? greyDatePage + 1 : 0} of ${dates.length} &middot; ${dateLabel}`}</span>
            <button class="btn btn-outline btn-sm" id="grey-next" ${showAllDates || selectedDate || greyDatePage >= dates.length - 1 ? 'disabled' : ''}>Next</button>
        `;
        pagination.querySelector('#grey-prev')?.addEventListener('click', () => {
            greyDatePage -= 1;
            renderGreyTableUI(cachedGreyRolls);
        });
        pagination.querySelector('#grey-next')?.addEventListener('click', () => {
            greyDatePage += 1;
            renderGreyTableUI(cachedGreyRolls);
        });
    }

    if (!canManage) return;

    // Edit Button Handlers
    tbody.querySelectorAll('.edit-grey-btn').forEach(b => {
        b.addEventListener('click', (e) => {
            const rollNo = e.currentTarget.dataset.no;
            editGreyRoll(rollNo);
        });
    });

    // Delete Button Handlers
    tbody.querySelectorAll('.purge-grey-btn').forEach(b => {
        b.addEventListener('click', async (e) => {
            const rollNo = e.currentTarget.dataset.no;
            if (confirm(`Scrub Grey Roll ${rollNo} permanently from database?`)) {
                await sendRequest(`greyrolls/${rollNo}`, 'DELETE');
                if (editingRollNo === rollNo) resetSingleForm();
                await renderGreyTable();
            }
        });
    });

    // Update Bottom Summary Cards
    const totalRolls = filtered.length;
    const totalMeters = filtered.reduce((acc, r) => acc + (parseFloat(r.meters) || 0), 0);
    const readyRolls = filtered.filter(r => r.status === 'Ready').length;
    const soldRolls = filtered.filter(r => r.status === 'Sold').length;

    if (document.getElementById('gs-total')) document.getElementById('gs-total').textContent = totalRolls;
    if (document.getElementById('gs-meters')) document.getElementById('gs-meters').textContent = totalMeters.toFixed(1) + 'm';
    if (document.getElementById('gs-ready')) document.getElementById('gs-ready').textContent = readyRolls;
    if (document.getElementById('gs-sold')) document.getElementById('gs-sold').textContent = soldRolls;
}

function getRollDate(roll) {
    const date = roll.date || roll.createdAt;
    return date ? String(date).slice(0, 10) : '';
}
// Populate form fields for Edit Mode
function editGreyRoll(rollNo) {
    const roll = cachedGreyRolls.find(r => r.no === rollNo);
    if (!roll) return;

    editingRollNo = rollNo;
    activeBeamId = normalizeWeightBeamId(roll.beam);
    activeBeamWeightPerMeter = Number(roll.beamWeightPerMeter) || 0;

    // Fill Form Inputs
    const rollNoInput = document.getElementById('gr-no');
    if (rollNoInput) {
        rollNoInput.value = roll.no;
        rollNoInput.disabled = true; // Primary Key disabled during edit
    }

    if (document.getElementById('gr-date')) document.getElementById('gr-date').value = roll.date || '';
    if (document.getElementById('gr-beam')) document.getElementById('gr-beam').value = roll.beam || '';
    if (document.getElementById('gr-loom')) document.getElementById('gr-loom').value = roll.loom || '';
    if (document.getElementById('gr-construction')) document.getElementById('gr-construction').value = roll.construction || '';
    if (document.getElementById('gr-width')) document.getElementById('gr-width').value = roll.width || '';
    if (document.getElementById('gr-meters')) document.getElementById('gr-meters').value = roll.meters || '';
    if (document.getElementById('gr-weight')) document.getElementById('gr-weight').value = roll.weight || '';
    if (document.getElementById('gr-remarks')) document.getElementById('gr-remarks').value = roll.remarks || '';
    updateGreyRollWeightCheck();

    setSelectOrCustom('gr-quality', roll.quality);

    // Dynamic UI State Updates
    const submitBtn = document.querySelector('.btn-grey');
    if (submitBtn) {
        submitBtn.innerHTML = '💾 Save Changes';
    }

    // Append Cancel Edit Button dynamically if missing
    let cancelBtn = document.getElementById('btn-cancel-edit');
    if (!cancelBtn && submitBtn) {
        cancelBtn = document.createElement('button');
        cancelBtn.id = 'btn-cancel-edit';
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn btn-outline';
        cancelBtn.style.marginLeft = '8px';
        cancelBtn.innerHTML = 'Cancel';
        cancelBtn.onclick = resetSingleForm;
        submitBtn.parentNode.insertBefore(cancelBtn, submitBtn.nextSibling);
    }

    // Smooth scroll to top of form
    document.getElementById('page-grey')?.scrollIntoView({ behavior: 'smooth' });
}

// Helper to handle Select vs Custom Input
function setSelectOrCustom(id, value) {
    const select = document.getElementById(id);
    const custom = document.getElementById(`${id}-custom`);
    if (!select) return;

    const options = Array.from(select.options).map(o => o.value);
    if (options.includes(value)) {
        select.value = value;
        if (custom) {
            custom.style.display = 'none';
            custom.value = '';
        }
    } else {
        select.value = 'Sell';
        if (custom) {
            custom.style.display = 'none';
            custom.value = '';
        }
    }
}

// Reset form and return to Add Mode
function resetSingleForm() {
    editingRollNo = null;
    activeBeamId = '';
    activeBeamWeightPerMeter = null;

    ['gr-no', 'gr-beam', 'gr-loom', 'gr-construction', 'gr-width', 'gr-meters', 'gr-weight', 'gr-remarks'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    const weightInput = document.getElementById('gr-weight');
    weightInput?.classList.remove('weight-out-of-range');
    weightInput?.removeAttribute('aria-invalid');
    const weightCheck = document.getElementById('gr-weight-check');
    if (weightCheck) {
        weightCheck.textContent = '';
        weightCheck.className = 'weight-check';
    }

    const rollNoInput = document.getElementById('gr-no');
    if (rollNoInput) rollNoInput.disabled = false;

    if (document.getElementById('gr-quality')) document.getElementById('gr-quality').value = 'Sell';

    const submitBtn = document.querySelector('.btn-grey');
    if (submitBtn) {
        submitBtn.innerHTML = '🩶 Add Grey Roll to Stock';
    }

    const cancelBtn = document.getElementById('btn-cancel-edit');
    if (cancelBtn) cancelBtn.remove();
}

function normalizeWeightBeamId(value) {
    return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function getExpectedWeightRange(meters, perMeterWeight) {
    if (!Number.isFinite(meters) || meters <= 0 || !Number.isFinite(perMeterWeight) || perMeterWeight <= 0) {
        return null;
    }
    return {
        min: Math.max(0, perMeterWeight - WEIGHT_TOLERANCE_PER_METER) * meters,
        max: (perMeterWeight + WEIGHT_TOLERANCE_PER_METER) * meters
    };
}

function getWeightCheck(weight, range) {
    if (!Number.isFinite(weight)) return null;
    if (weight < range.min) return { outOfRange: true, direction: 'below' };
    if (weight > range.max) return { outOfRange: true, direction: 'above' };
    return { outOfRange: false, direction: '' };
}

function formatWeight(weight) {
    return weight.toFixed(2);
}

function updateGreyRollWeightCheck() {
    const indicator = document.getElementById('gr-weight-check');
    const weightInput = document.getElementById('gr-weight');
    if (!indicator || !weightInput) return;

    indicator.className = 'weight-check';
    indicator.textContent = '';
    weightInput.classList.remove('weight-out-of-range');
    weightInput.removeAttribute('aria-invalid');

    const beamId = normalizeWeightBeamId(document.getElementById('gr-beam')?.value);
    if (!beamId) return;
    if (beamId !== activeBeamId || activeBeamWeightPerMeter === null) {
        indicator.textContent = 'Select a valid beam to check expected weight.';
        return;
    }
    if (activeBeamWeightPerMeter <= 0) {
        indicator.textContent = 'Set per m weight on the inward beam to enable checking.';
        return;
    }

    const meters = Number(document.getElementById('gr-meters')?.value);
    const range = getExpectedWeightRange(meters, activeBeamWeightPerMeter);
    if (!range) {
        indicator.textContent = 'Enter roll meters to calculate the expected weight.';
        return;
    }

    const expected = `${formatWeight(range.min)}-${formatWeight(range.max)} kg`;
    if (weightInput.value.trim() === '') {
        indicator.textContent = `Expected weight: ${expected}`;
        return;
    }

    const check = getWeightCheck(Number(weightInput.value), range);
    if (check?.outOfRange) {
        const direction = check.direction === 'below' ? 'below' : 'above';
        indicator.classList.add('out-of-range');
        indicator.textContent = `Weight is ${direction} range. Expected ${expected}.`;
        weightInput.classList.add('weight-out-of-range');
        weightInput.setAttribute('aria-invalid', 'true');
        return;
    }

    indicator.classList.add('in-range');
    indicator.textContent = `Within expected range: ${expected}`;
}
