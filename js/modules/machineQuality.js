import { sendRequest } from '../api.js';

let machineAssignments = [];

export function setupMachineQualityHandlers() {
    document.getElementById('machineQualityConstructionFilter')?.addEventListener('change', renderMachineQualityTable);
    document.getElementById('machineQualitySearch')?.addEventListener('input', renderMachineQualityTable);
}

export async function renderMachineQualityPage() {
    const tableBody = document.getElementById('machineQualityTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '<div class="machine-quality-empty">Loading machine assignments...</div>';
    try {
        const records = await sendRequest('inward');
        machineAssignments = records.filter(record =>
            record.type === 'beam' && String(record.wbLoom || '').trim()
        );
        updateConstructionFilter();
        renderMachineQualityTable();
    } catch (error) {
        machineAssignments = [];
        tableBody.innerHTML = `<div class="machine-quality-empty error">${escapeHtml(error.message || 'Unable to load machine assignments.')}</div>`;
        const count = document.getElementById('machineQualityCount');
        if (count) count.textContent = 'Unavailable';
    }
}

function updateConstructionFilter() {
    const filter = document.getElementById('machineQualityConstructionFilter');
    if (!filter) return;

    const selectedConstruction = filter.value;
    const constructions = [...new Set(machineAssignments
        .map(record => String(record.construction || '').trim())
        .filter(Boolean))]
        .sort((a, b) => a.localeCompare(b));

    filter.innerHTML = '<option value="">All constructions</option>' + constructions.map(construction =>
        `<option value="${escapeHtml(construction)}">${escapeHtml(construction)}</option>`
    ).join('');
    if (constructions.includes(selectedConstruction)) filter.value = selectedConstruction;
}

function renderMachineQualityTable() {
    const tableBody = document.getElementById('machineQualityTableBody');
    const count = document.getElementById('machineQualityCount');
    const filter = document.getElementById('machineQualityConstructionFilter')?.value || '';
    const search = document.getElementById('machineQualitySearch')?.value.trim().toLowerCase() || '';
    if (!tableBody || !count) return;

    const filtered = machineAssignments.filter(record => {
        const construction = String(record.construction || '');
        const matchesConstruction = !filter || construction === filter;
        const searchable = [construction, record.wbLoom, record.id].map(value => String(value || '').toLowerCase());
        return matchesConstruction && (!search || searchable.some(value => value.includes(search)));
    }).sort((a, b) =>
        String(a.construction || '').localeCompare(String(b.construction || ''))
        || String(a.wbLoom || '').localeCompare(String(b.wbLoom || ''), undefined, { numeric: true })
    );

    count.textContent = `${filtered.length} ${filtered.length === 1 ? 'machine' : 'machines'}`;
    const groups = new Map();
    filtered.forEach(record => {
        const construction = String(record.construction || '').trim() || 'Not specified';
        const totalMeters = Number(record.wbLength) || 0;
        const usedMeters = Number(record.usedMeters) || 0;
        const remainingMeters = Number(record.remainingMeters ?? Math.max(0, totalMeters - usedMeters)) || 0;
        if (!groups.has(construction)) groups.set(construction, { remainingMeters: 0, machines: [] });
        const group = groups.get(construction);
        group.remainingMeters += remainingMeters;
        group.machines.push({ record, totalMeters, usedMeters, remainingMeters });
    });

    tableBody.innerHTML = [...groups.entries()].map(([construction, group]) => `
        <section class="construction-group">
            <div class="construction-group-header">
                <h3>${escapeHtml(construction)}</h3>
                <div class="construction-total">
                    <strong>${formatMeters(group.remainingMeters)} m</strong>
                    <span>total remaining</span>
                </div>
            </div>
            <div class="construction-machines">
                <div class="construction-running-label">Running on</div>
                ${group.machines.map(({ record, totalMeters, usedMeters, remainingMeters }) => `
                    <div class="construction-machine">
                        <div class="construction-machine-name">Loom ${escapeHtml(record.wbLoom)}</div>
                        <div class="construction-machine-beam">Beam ${escapeHtml(record.id)}</div>
                        <div class="construction-machine-quantity">
                            <strong>${formatMeters(remainingMeters)} m</strong>
                            <span>remaining</span>
                        </div>
                        <div class="construction-machine-detail">Total ${formatMeters(totalMeters)} m · Used ${formatMeters(usedMeters)} m</div>
                    </div>
                `).join('')}
            </div>
        </section>
    `).join('') || '<div class="machine-quality-empty">No assigned looms match this construction.</div>';
}

function formatMeters(value) {
    return (Number(value) || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}
