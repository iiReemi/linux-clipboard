// State
let historyData = [];
let currentView = 'history'; // 'history' or 'settings'
let isRecordingShortcut = false;
let currentShortcut = 'Control+CapsLock';
let currentMaxHistory = 50;

// DOM Elements
let contentArea;
let clearAllBtn;
let settingsBtn;
let backBtn;
let pageTitle;
let settingsArea;
let shortcutRecorder;
let shortcutDisplay;
let shortcutHint;
let autoStartCheckbox;
let maxHistoryInput;
let saveMaxHistoryBtn;

// Initialize
function init() {
  // Initialize DOM references
  contentArea = document.getElementById('contentArea');
  clearAllBtn = document.getElementById('clearAllBtn');
  settingsBtn = document.getElementById('settingsBtn');
  backBtn = document.getElementById('backBtn');
  pageTitle = document.getElementById('pageTitle');
  settingsArea = document.getElementById('settingsArea');
  shortcutRecorder = document.getElementById('shortcutRecorder');
  shortcutDisplay = document.getElementById('shortcutDisplay');
  shortcutHint = document.getElementById('shortcutHint');
  autoStartCheckbox = document.getElementById('autoStartCheckbox');
  maxHistoryInput = document.getElementById('maxHistoryInput');
  saveMaxHistoryBtn = document.getElementById('saveMaxHistoryBtn');
  
  // Setup event listeners
  setupEventListeners();
  
  // Listen for clipboard updates
  window.linuxclipboard.onClipboardUpdate(handleClipboardUpdate);
  
  // Load settings
  loadSettings();
}

// Event Listeners
function setupEventListeners() {
  clearAllBtn.addEventListener('click', handleClearAll);
  settingsBtn.addEventListener('click', showSettings);
  backBtn.addEventListener('click', showHistory);
  shortcutRecorder.addEventListener('click', startShortcutRecording);
  autoStartCheckbox.addEventListener('change', handleAutoStartChange);
  saveMaxHistoryBtn.addEventListener('click', handleSaveMaxHistory);
  
  // Global keydown for shortcut recording
  document.addEventListener('keydown', handleKeyDown);
}

// Handlers
function handleClipboardUpdate(data) {
  historyData = data;
  renderHistory();
  updateClearButton();
}

function handleClearAll() {
  window.linuxclipboard.clearHistory();
}

// Navigation
function showSettings() {
  currentView = 'settings';
  contentArea.style.display = 'none';
  settingsArea.style.display = 'flex';
  clearAllBtn.style.display = 'none';
  settingsBtn.style.display = 'none';
  backBtn.style.display = 'flex';
  pageTitle.textContent = 'Configurações';
}

function showHistory() {
  currentView = 'history';
  contentArea.style.display = 'flex';
  settingsArea.style.display = 'none';
  clearAllBtn.style.display = 'block';
  settingsBtn.style.display = 'flex';
  backBtn.style.display = 'none';
  pageTitle.textContent = 'Área de Transferência';
  stopShortcutRecording();
}

// Settings
async function loadSettings() {
  const settings = await window.linuxclipboard.getSettings();
  if (settings) {
    currentShortcut = settings.shortcuts?.toggle || 'Control+CapsLock';
    shortcutDisplay.textContent = currentShortcut;
    autoStartCheckbox.checked = settings.autoStart || false;
    currentMaxHistory = settings.maxHistorySize || 50;
    maxHistoryInput.value = currentMaxHistory;
  }
}

// Shortcut Recording
function startShortcutRecording() {
  isRecordingShortcut = true;
  shortcutRecorder.classList.add('recording');
  shortcutHint.textContent = 'Pressione as teclas...';
}

function stopShortcutRecording() {
  isRecordingShortcut = false;
  shortcutRecorder.classList.remove('recording');
  shortcutHint.textContent = 'Clique para alterar';
}

function handleKeyDown(e) {
  if (!isRecordingShortcut) return;
  
  e.preventDefault();
  e.stopPropagation();
  
  // Build accelerator string
  const parts = [];
  if (e.ctrlKey) parts.push('Control');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Meta');
  
  // Get the key (ignore modifier-only presses)
  const key = e.key;
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(key)) {
    return; // Wait for a non-modifier key
  }
  
  // Format key name
  let keyName = key;
  if (key === ' ') keyName = 'Space';
  else if (key === 'CapsLock') keyName = 'CapsLock';
  else if (key.length === 1) keyName = key.toUpperCase();
  else keyName = key;
  
  parts.push(keyName);
  
  const newShortcut = parts.join('+');
  currentShortcut = newShortcut;
  shortcutDisplay.textContent = newShortcut;
  
  // Save the new shortcut
  window.linuxclipboard.saveShortcut(newShortcut);
  stopShortcutRecording();
}

function handleAutoStartChange() {
  window.linuxclipboard.setAutoStart(autoStartCheckbox.checked);
}

function handleSaveMaxHistory() {
  const value = parseInt(maxHistoryInput.value, 10);
  if (isNaN(value) || value < 5 || value > 500) {
    maxHistoryInput.value = currentMaxHistory;
    return;
  }
  currentMaxHistory = value;
  window.linuxclipboard.saveMaxHistory(value);
  
  // Visual feedback
  saveMaxHistoryBtn.textContent = 'Salvo!';
  setTimeout(() => {
    saveMaxHistoryBtn.textContent = 'Salvar';
  }, 1500);
}

async function handleCardClick(item) {
  if (item.type === 'image') {
    window.linuxclipboard.copyImage(item.content);
  } else {
    window.linuxclipboard.copyText(item.content);
  }
  showCopyFeedback(item.id);
}

function handlePinClick(item) {
  window.linuxclipboard.togglePin(item.id);
}

function handleRemoveClick(item) {
  window.linuxclipboard.removeItem(item.id);
}

// Rendering
function renderHistory() {
  if (historyData.length === 0) {
    renderEmptyState();
    return;
  }
  
  contentArea.innerHTML = '';
  
  // Separate pinned and unpinned items
  const pinnedItems = historyData.filter(item => item.pinned);
  const unpinnedItems = historyData.filter(item => !item.pinned);
  
  // Render pinned items first (in reverse order)
  pinnedItems.slice().reverse().forEach(item => {
    const card = createCard(item);
    contentArea.appendChild(card);
  });
  
  // Then render unpinned items (in reverse order)
  unpinnedItems.slice().reverse().forEach(item => {
    const card = createCard(item);
    contentArea.appendChild(card);
  });
}

function createCard(item) {
  const card = document.createElement('div');
  card.className = 'clipboard-card';
  card.dataset.id = item.id;
  
  const content = document.createElement('div');
  content.className = 'card-content';
  
  if (item.type === 'image') {
    const img = document.createElement('img');
    img.className = 'card-image';
    img.src = item.content;
    img.alt = 'Imagem copiada';
    content.appendChild(img);
  } else {
    const text = document.createElement('pre');
    text.className = 'card-text';
    text.textContent = item.content;
    content.appendChild(text);
  }
  
  const buttonsContainer = document.createElement('div');
  buttonsContainer.className = 'card-buttons';
  
  const pinBtn = document.createElement('button');
  pinBtn.className = 'btn-pin';
  if (item.pinned) {
    pinBtn.classList.add('pinned');
  }
  pinBtn.setAttribute('aria-label', 'Fixar item');
  pinBtn.innerHTML = getPinIcon(item.pinned);
  
  const removeBtn = document.createElement('button');
  removeBtn.className = 'btn-remove';
  removeBtn.setAttribute('aria-label', 'Remover item');
  removeBtn.innerHTML = getRemoveIcon();
  
  buttonsContainer.appendChild(pinBtn);
  buttonsContainer.appendChild(removeBtn);
  card.appendChild(content);
  card.appendChild(buttonsContainer);
  
  card.addEventListener('click', (e) => {
    if (!e.target.closest('.btn-pin') && !e.target.closest('.btn-remove')) {
      handleCardClick(item);
    }
  });
  
  pinBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handlePinClick(item);
  });
  
  removeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    handleRemoveClick(item);
  });
  
  return card;
}

function renderEmptyState() {
  contentArea.innerHTML = `
    <div class="empty-state">
      <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <p class="empty-message">Nenhum item copiado ainda</p>
    </div>
  `;
}

// Utilities
function showCopyFeedback(itemId) {
  const card = document.querySelector(`[data-id="${itemId}"]`);
  if (card) {
    card.classList.add('copied');
    setTimeout(() => {
      card.classList.remove('copied');
    }, 300);
  }
}

function updateClearButton() {
  clearAllBtn.disabled = historyData.length === 0;
}

function getPinIcon(pinned) {
  if (pinned) {
    return `<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M9.5 1.5L14.5 6.5L13 8L11 10L11.5 14.5L8 11L4 15L3 14L7 10L3.5 6.5L5.5 5L7 3.5L9.5 1.5Z"/>
    </svg>`;
  }
  return `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9.5 1.5L14.5 6.5L13 8L11 10L11.5 14.5L8 11L4 15L3 14L7 10L3.5 6.5L5.5 5L7 3.5L9.5 1.5Z"/>
    </svg>`;
}

function getRemoveIcon() {
  return `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 4L4 12M4 4L12 12"/>
  </svg>`;
}

// Initialize on load
init();
