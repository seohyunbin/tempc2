const monthLabel = document.getElementById('monthLabel');
const calendarGrid = document.getElementById('calendarGrid');
const itemsDateLabel = document.getElementById('itemsDateLabel');
const itemsList = document.getElementById('itemsList');
const addItemBtn = document.getElementById('addItemBtn');
const editItemBtn = document.getElementById('editItemBtn');
const deleteItemBtn = document.getElementById('deleteItemBtn');
const imageItemBtn = document.getElementById('imageItemBtn');
const imageItemPreview = document.getElementById('imageItemPreview');
const itemSheetBackdrop = document.getElementById('itemSheetBackdrop');
const closeSheetBtn = document.getElementById('closeSheetBtn');
const cancelSheetBtn = document.getElementById('cancelSheetBtn');
const sheetTitle = document.getElementById('sheetTitle');
const sheetListView = document.getElementById('sheetListView');
const sheetList = document.getElementById('sheetList');
const itemForm = document.getElementById('itemForm');
const itemIdInput = document.getElementById('itemId');
const brandInput = document.getElementById('brandInput');
const nameInput = document.getElementById('nameInput');
const startInput = document.getElementById('startInput');
const endInput = document.getElementById('endInput');
const weekdayBar = document.getElementById('weekdayBar');

const weekdayShort = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const today = new Date();
const itemStorageKey = 'iphone-manager-items-v2';
const legacyItemStorageKey = 'iphone-manager-items-v1';
const imageStorageKey = 'iphone-manager-image-v1';

let selectedDate = atMidnight(today);
let deleteMode = false;
let selectedDeleteIds = new Set();
let editingItemId = null;
let sheetReturnMode = 'closed';
let data = loadItems();
let imageDataUrl = loadImageData();

function atMidnight(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfWeek(date) {
  const result = atMidnight(date);
  result.setDate(result.getDate() - result.getDay());
  return result;
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseDateKey(key) {
  const parts = String(key).split('-').map(Number);
  if (parts.length !== 3 || parts.some((value) => Number.isNaN(value))) {
    return null;
  }
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function formatMonth(date) {
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long'
  }).format(date);
}

function formatSelectedDate(date) {
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  }).format(date);
}

function formatRange(startDate, endDate) {
  const start = new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric' }).format(startDate);
  const end = new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric' }).format(endDate);
  return `${start} ~ ${end}`;
}

function formatWeekdays(days) {
  const value = Array.isArray(days) ? days.slice().sort((a, b) => a - b) : [];
  if (!value.length) return '';
  return value.map((day) => weekdayShort[day] || '').join(' ');
}

function normalizeItem(raw, fallbackDate, index, sourceKey) {
  const baseDate = fallbackDate || atMidnight(today);
  const fallbackDay = baseDate.getDay();
  const startDate = raw.startDate ? parseDateKey(raw.startDate) : baseDate;
  const endDate = raw.endDate ? parseDateKey(raw.endDate) : baseDate;
  const weekdays = Array.isArray(raw.weekdays) && raw.weekdays.length ? raw.weekdays : [fallbackDay];

  return {
    id: raw.id || `${sourceKey || 'item'}-${index}-${Date.now()}`,
    brand: String(raw.brand || '').trim(),
    name: String(raw.name || raw.title || '').trim(),
    startDate: dateKey(startDate || baseDate),
    endDate: dateKey(endDate || baseDate),
    weekdays: Array.from(new Set(weekdays.map((value) => Number(value)).filter((value) => Number.isInteger(value) && value >= 0 && value <= 6)))
  };
}

function loadItems() {
  try {
    const raw = localStorage.getItem(itemStorageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item, index) => normalizeItem(item, today, index, 'saved'));
      }
    }
  } catch {
    // Ignore and fall back.
  }

  try {
    const legacyRaw = localStorage.getItem(legacyItemStorageKey);
    if (!legacyRaw) return [];
    const parsed = JSON.parse(legacyRaw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];

    const migrated = [];
    Object.entries(parsed).forEach(([key, items]) => {
      const fallbackDate = parseDateKey(key) || today;
      if (!Array.isArray(items)) return;
      items.forEach((item, index) => {
        migrated.push(normalizeItem(item, fallbackDate, index, key));
      });
    });
    return migrated;
  } catch {
    return [];
  }
}

function saveItems() {
  localStorage.setItem(itemStorageKey, JSON.stringify(data));
}

function loadImageData() {
  try {
    return localStorage.getItem(imageStorageKey) || '';
  } catch {
    return '';
  }
}

function saveImageData(value) {
  imageDataUrl = value;
  localStorage.setItem(imageStorageKey, value);
  renderImageButton();
}

function itemMatchesDate(item, date) {
  const currentKey = dateKey(date);
  const start = item.startDate || currentKey;
  const end = item.endDate || currentKey;
  const weekday = date.getDay();
  return currentKey >= start && currentKey <= end && Array.isArray(item.weekdays) && item.weekdays.includes(weekday);
}

function getVisibleItems(date) {
  return data
    .filter((item) => itemMatchesDate(item, date))
    .slice()
    .sort((a, b) => {
      const brandA = (a.brand || '').toLowerCase();
      const brandB = (b.brand || '').toLowerCase();
      if (brandA !== brandB) return brandA.localeCompare(brandB);
      return (a.name || '').localeCompare(b.name || '', 'ko-KR');
    });
}

function buildDays() {
  const start = startOfWeek(today);
  return Array.from({ length: 28 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

function escapeHTML(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildWeekdayBar() {
  weekdayBar.innerHTML = '';
  weekdayShort.forEach((label, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'weekday-toggle';
    button.dataset.day = String(index);
    button.textContent = label;
    button.addEventListener('click', () => {
      button.classList.toggle('selected');
    });
    weekdayBar.appendChild(button);
  });
}

function getSelectedWeekdays() {
  return Array.from(weekdayBar.querySelectorAll('.weekday-toggle.selected'))
    .map((button) => Number(button.dataset.day))
    .filter((value) => Number.isInteger(value));
}

function setSelectedWeekdays(days) {
  const selected = new Set(Array.isArray(days) ? days.map((day) => Number(day)) : []);
  weekdayBar.querySelectorAll('.weekday-toggle').forEach((button) => {
    button.classList.toggle('selected', selected.has(Number(button.dataset.day)));
  });
}

function openSheet(mode) {
  itemSheetBackdrop.classList.remove('hidden');
  itemSheetBackdrop.setAttribute('aria-hidden', 'false');
  if (mode === 'list') {
    sheetTitle.textContent = '리스트';
    sheetListView.classList.remove('hidden');
    itemForm.classList.add('hidden');
    sheetReturnMode = 'closed';
    renderSheetList();
  } else {
    sheetTitle.textContent = editingItemId ? '수정' : '추가';
    sheetListView.classList.add('hidden');
    itemForm.classList.remove('hidden');
    sheetReturnMode = mode === 'edit-from-list' ? 'list' : 'closed';
  }
}

function closeSheet() {
  itemSheetBackdrop.classList.add('hidden');
  itemSheetBackdrop.setAttribute('aria-hidden', 'true');
  itemForm.reset();
  itemIdInput.value = '';
  editingItemId = null;
  sheetReturnMode = 'closed';
}

function goBackFromForm() {
  if (sheetReturnMode === 'list') {
    openSheet('list');
    return;
  }
  closeSheet();
}

function fillForm(item) {
  itemIdInput.value = item ? item.id : '';
  brandInput.value = item ? item.brand : '';
  nameInput.value = item ? item.name : '';
  startInput.value = item ? item.startDate : dateKey(selectedDate);
  endInput.value = item ? item.endDate : dateKey(selectedDate);
  setSelectedWeekdays(item ? item.weekdays : [selectedDate.getDay()]);
}

function renderCalendar() {
  monthLabel.textContent = formatMonth(today);
  calendarGrid.innerHTML = '';
  const days = buildDays();

  for (let weekIndex = 0; weekIndex < 4; weekIndex += 1) {
    const weekRow = document.createElement('div');
    weekRow.className = 'week-row';

    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const date = days[weekIndex * 7 + dayIndex];
      const cell = document.createElement('button');
      const isToday =
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate();
      const isSelected =
        date.getFullYear() === selectedDate.getFullYear() &&
        date.getMonth() === selectedDate.getMonth() &&
        date.getDate() === selectedDate.getDate();

      cell.type = 'button';
      cell.className = `day-cell ${date.getDay() === 0 ? 'sunday' : ''} ${date.getDay() === 6 ? 'saturday' : ''} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`;
      if (date.getMonth() !== today.getMonth()) {
        cell.classList.add('other-month');
      }

      cell.innerHTML = `<div class="day-top"><span class="day-number">${date.getDate()}</span></div>`;
      cell.addEventListener('click', () => {
        selectedDate = atMidnight(date);
        deleteMode = false;
        selectedDeleteIds = new Set();
        renderAll();
      });

      weekRow.appendChild(cell);
    }

    calendarGrid.appendChild(weekRow);
  }
}

function renderItems() {
  const items = getVisibleItems(selectedDate);
  itemsDateLabel.textContent = formatSelectedDate(selectedDate);
  itemsList.innerHTML = '';
  deleteItemBtn.classList.toggle('active', deleteMode);

  if (!items.length) {
    return;
  }

  items.forEach((item, index) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'item-row';
    if (deleteMode && selectedDeleteIds.has(item.id)) {
      row.classList.add('delete-selected');
    }

    row.innerHTML = `
      <span class="item-no">${index + 1}</span>
      <span class="item-name">${escapeHTML(item.brand ? `${item.brand} / ${item.name}` : item.name)}</span>
    `;

    row.addEventListener('click', () => {
      if (deleteMode) {
        if (selectedDeleteIds.has(item.id)) {
          selectedDeleteIds.delete(item.id);
        } else {
          selectedDeleteIds.add(item.id);
        }
        renderItems();
      }
    });

    itemsList.appendChild(row);
  });
}

function renderImageButton() {
  if (imageDataUrl) {
    imageItemPreview.src = imageDataUrl;
    imageItemPreview.style.display = 'block';
    return;
  }

  imageItemPreview.removeAttribute('src');
  imageItemPreview.style.display = 'none';
}

function renderSheetList() {
  const items = getVisibleItems(selectedDate);
  sheetList.innerHTML = '';

  if (!items.length) {
    return;
  }

  items.forEach((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sheet-item';
    button.innerHTML = `
      <div>
        <strong>${escapeHTML(item.brand ? `${item.brand} / ${item.name}` : item.name)}</strong>
        <span>${escapeHTML(formatRange(parseDateKey(item.startDate) || today, parseDateKey(item.endDate) || today))}${formatWeekdays(item.weekdays) ? ` · ${escapeHTML(formatWeekdays(item.weekdays))}` : ''}</span>
      </div>
      <span>편집</span>
    `;
    button.addEventListener('click', () => {
      editingItemId = item.id;
      fillForm(item);
      openSheet('edit-from-list');
    });
    sheetList.appendChild(button);
  });
}

function renderAll() {
  renderCalendar();
  renderItems();
  renderImageButton();
}

function readFormItem() {
  const brand = brandInput.value.trim();
  const name = nameInput.value.trim();
  const startDate = startInput.value;
  const endDate = endInput.value;
  const weekdays = getSelectedWeekdays();

  if (!brand || !name || !startDate || !endDate || !weekdays.length) {
    return null;
  }

  if (startDate > endDate) {
    return null;
  }

  return {
    id: itemIdInput.value || `item-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    brand,
    name,
    startDate,
    endDate,
    weekdays
  };
}

function saveFormItem() {
  const nextItem = readFormItem();
  if (!nextItem) return;

  const index = data.findIndex((item) => item.id === nextItem.id);
  if (index >= 0) {
    data[index] = nextItem;
  } else {
    data.push(nextItem);
  }

  saveItems();
  selectedDeleteIds = new Set();
  deleteMode = false;
  editingItemId = null;
  closeSheet();
  renderAll();
}

function openAddFlow() {
  deleteMode = false;
  selectedDeleteIds = new Set();
  renderItems();
  editingItemId = null;
  fillForm(null);
  openSheet('form');
}

function openEditListFlow() {
  deleteMode = false;
  selectedDeleteIds = new Set();
  renderItems();
  openSheet('list');
}

function deleteSelectedItems() {
  if (!selectedDeleteIds.size) return;

  data = data.filter((item) => !selectedDeleteIds.has(item.id));
  selectedDeleteIds = new Set();
  deleteMode = false;
  saveItems();
  renderAll();
}

function openImagePicker() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      saveImageData(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  });
  input.click();
}

buildWeekdayBar();
renderAll();

addItemBtn.addEventListener('click', openAddFlow);
editItemBtn.addEventListener('click', openEditListFlow);
deleteItemBtn.addEventListener('click', () => {
  if (!deleteMode) {
    deleteMode = true;
    selectedDeleteIds = new Set();
    renderItems();
    return;
  }

  if (!selectedDeleteIds.size) {
    deleteMode = false;
    renderItems();
    return;
  }

  deleteSelectedItems();
});
imageItemBtn.addEventListener('click', openImagePicker);
closeSheetBtn.addEventListener('click', closeSheet);
cancelSheetBtn.addEventListener('click', goBackFromForm);
itemSheetBackdrop.addEventListener('click', (event) => {
  if (event.target === itemSheetBackdrop) {
    closeSheet();
  }
});
itemForm.addEventListener('submit', (event) => {
  event.preventDefault();
  saveFormItem();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Offline caching is optional in the first version.
    });
  });
}
