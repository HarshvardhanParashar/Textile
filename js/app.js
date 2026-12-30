import { showToast, sendRequest, getActiveOutletId, setActiveOutletId } from './api.js';
import { renderReadyToSellPage, setupReadyHandlers } from './modules/readytosell.js';
import { renderDashboard } from './modules/dashboard.js';
import { setupInwardHandlers, renderInwardTable } from './modules/inward.js';
import { setupGreyHandlers, renderGreyTable } from './modules/greyRoll.js';
import { setupChallanHandlers, renderChallanInterface } from './modules/challan.js';
import { setupSpareHandlers, renderSparesTable } from './modules/spares.js';
import { renderMachineQualityPage, setupMachineQualityHandlers } from './modules/machineQuality.js';
import {
    ensureUsersSeeded,
    loginUser,
    getCurrentUser,
    logoutUser,
    isSuperAdmin,
    addUser,
    getUsers,
    refreshUsersCache,
} from './auth.js';

const appShell = () => document.getElementById('appShell');
const loginScreen = () => document.getElementById('loginScreen');
let currentPage = 'dashboard';

async function loadOutlets(throwOnError = false) {
    const outletSelect = document.getElementById('activeOutletSelect');
    const outletRows = document.getElementById('outletTableBody');
    if (!outletSelect && !outletRows) return true;

    try {
        const outlets = await sendRequest('outlets');
        if (outletSelect) {
            let activeOutletId = getActiveOutletId();
            if (!outlets.some(outlet => outlet._id === activeOutletId)) {
                activeOutletId = outlets[0]?._id || '';
                setActiveOutletId(activeOutletId);
            }
            outletSelect.innerHTML = outlets.length ? outlets.map((outlet) => `
                <option value="${outlet._id}" ${outlet._id === activeOutletId ? 'selected' : ''}>${outlet.name}${outlet.location ? ` — ${outlet.location}` : ''}</option>
            `).join('') : '<option value="" disabled selected>No outlets available</option>';
            outletSelect.disabled = outlets.length === 0;
            if (activeOutletId) outletSelect.value = activeOutletId;
        }

        if (outletRows) {
            outletRows.innerHTML = outlets.length
                ? outlets.map(outlet => `
                    <tr>
                        <td>${outlet.name}</td>
                        <td>${outlet.location || '-'}</td>
                        <td>${outlet.code || '-'}</td>
                    </tr>
                `).join('')
                : '<tr><td colspan="3" style="text-align:center;color:var(--muted);padding:12px">No outlets created yet.</td></tr>';
        }
        return true;
    } catch (error) {
        console.error('Unable to load outlets:', error);
        if (outletSelect) {
            outletSelect.innerHTML = '<option value="" disabled selected>Unable to load outlets</option>';
            outletSelect.disabled = true;
        }
        if (throwOnError) throw error;
        return false;
    }
}

window.showPage = async function showPage(page) {
    currentPage = page;
    const navButtons = document.querySelectorAll('#mainNav .nav-btn');
    navButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.page === page));

    document.querySelectorAll('main .page').forEach(panel => {
        panel.classList.toggle('active', panel.id === `page-${page}`);
    });

    if (page === 'dashboard') await renderDashboard();
    if (page === 'machine-quality') await renderMachineQualityPage();
    if (page === 'inward') await renderInwardTable();
    if (page === 'grey') await renderGreyTable();
    if (page === 'ready') await renderReadyToSellPage();
    if (page === 'challan') await renderChallanInterface();
    if (page === 'spares') await renderSparesTable();
};

document.addEventListener('DOMContentLoaded', async () => {
    ensureUsersSeeded();

    setupRouter();
    setupLogin();
    setupUserManagement();

    setupInwardHandlers();
    setupGreyHandlers();
    setupReadyHandlers();
    setupChallanHandlers();
    setupSpareHandlers();
    setupMachineQualityHandlers();

    document.getElementById('activeOutletSelect')?.addEventListener('change', async (event) => {
        const selectedValue = event.target.value;
        setActiveOutletId(selectedValue);
        await loadOutlets();
        await window.showPage(currentPage || 'dashboard');
    });

    document.getElementById('outletForm')?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const nameInput = document.getElementById('newOutletName');
        const locationInput = document.getElementById('newOutletLocation');
        const codeInput = document.getElementById('newOutletCode');
        const submitButton = document.getElementById('createOutletBtn');

        const name = nameInput?.value.trim();
        if (!name) {
            showToast('Outlet name is required.');
            return;
        }

        submitButton.disabled = true;
        let firmCreated = false;
        try {
            const outlet = await sendRequest('outlets', 'POST', {
                name,
                location: locationInput?.value.trim() || '',
                code: codeInput?.value.trim() || ''
            });
            firmCreated = true;

            setActiveOutletId(outlet._id);
            if (nameInput) nameInput.value = '';
            if (locationInput) locationInput.value = '';
            if (codeInput) codeInput.value = '';

            await loadOutlets(true);
            await window.showPage(currentPage || 'dashboard');
            showToast(`Firm ${outlet.name} added and selected.`);
        } catch (error) {
            console.error('Unable to add firm:', error);
            showToast(firmCreated
                ? `Firm added, but the page could not refresh: ${error.message || 'Please reload.'}`
                : error.message || 'Unable to add firm.');
        } finally {
            submitButton.disabled = false;
        }
    });

    await loadOutlets();
    await renderDashboard();
    renderAuthUI();
});

function setupLogin() {
    const loginForm = document.getElementById('loginForm');
    const loginUsername = document.getElementById('loginUsername');
    const loginPassword = document.getElementById('loginPassword');

    loginForm?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const loginError = document.getElementById('loginError');

        const user = await loginUser(loginUsername.value, loginPassword.value);

        if (!user) {
            loginError.textContent = 'Invalid username or password.';
            return;
        }

        loginError.textContent = '';
        await renderAuthUI();
        await window.showPage('dashboard');
    });
}

function setupUserManagement() {
    document.getElementById('createUserBtn')?.addEventListener('click', async () => {
        const name = document.getElementById('adminName').value.trim();
        const username = document.getElementById('adminUsername').value.trim();
        const password = document.getElementById('adminPassword').value.trim();
        const role = document.getElementById('adminRole').value;

        try {
            await addUser({ name, username, password, role });
            showToast('User added successfully.');
            document.getElementById('adminName').value = '';
            document.getElementById('adminUsername').value = '';
            document.getElementById('adminPassword').value = '';
            await renderUserList();
        } catch (error) {
            showToast(error.message || 'Unable to add user.', 'error');
        }
    });

    document.getElementById('logoutBtn')?.addEventListener('click', () => {
        logoutUser();
        renderAuthUI();
    });
}

async function renderUserList() {
    const tableBody = document.getElementById('userTableBody');
    if (!tableBody) return;

    try {
        const users = await refreshUsersCache();
        const currentUsers = users.length ? users : getUsers();
        tableBody.innerHTML = currentUsers.map(user => `
            <tr>
                <td>${user.name}</td>
                <td>${user.username}</td>
                <td>${user.role === 'super_admin' ? 'Super Admin' : 'User'}</td>
            </tr>
        `).join('') || '<tr><td colspan="3" style="text-align:center; color:var(--muted);">No users found.</td></tr>';
    } catch (error) {
        tableBody.innerHTML = '<tr><td colspan="3" style="text-align:center; color:var(--muted);">Unable to load users.</td></tr>';
    }
}

async function renderAuthUI() {
    const currentUser = getCurrentUser();
    const adminCard = document.getElementById('adminUserCard');
    const loginScreenEl = loginScreen();
    const appShellEl = appShell();

    if (!currentUser) {
        loginScreenEl?.classList.remove('hidden');
        appShellEl?.classList.add('hidden');
        if (loginScreenEl) loginScreenEl.style.display = 'flex';
        return;
    }

    loginScreenEl?.classList.add('hidden');
    appShellEl?.classList.remove('hidden');

    const isAdmin = isSuperAdmin(currentUser);
    adminCard?.classList.toggle('hidden', !isAdmin);
    document.getElementById('all-spare-parts-card')?.classList.toggle('hidden', !isAdmin);
    const outletCard = document.querySelector('.outlet-card');
    outletCard?.classList.toggle('hidden', !isAdmin);
    const outletAddBtn = document.getElementById('createOutletBtn');
    outletAddBtn?.classList.toggle('hidden', !isAdmin);
    if (isAdmin) await renderUserList();

}

function setupRouter() {
    document.querySelectorAll('#mainNav .nav-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const navButton = e.target.closest('[data-page]');
            if (!navButton) return;

            const page = navButton.dataset.page;
            await window.showPage(page);
        });
    });

    document.getElementById('closeModalBtn')?.addEventListener('click', () => {
        document.getElementById('challanModal')?.classList.remove('open');
    });
}
