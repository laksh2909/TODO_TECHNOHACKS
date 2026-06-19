// Zenith Productivity (TaskFocus) App Logic

// Initial Application State
let state = {
  tasks: [],
  categories: [],
  filters: {
    view: 'tasks', // 'tasks' or 'dashboard' or 'calendar'
    status: 'All', // 'All', 'Active', 'Completed'
    category: 'All', // 'All' or a specific category name
    search: '',
    sort: 'createdAt' // 'createdAt', 'dueDate', 'priority', 'text'
  },
  activeTaskId: null,
  calendar: {
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    selectedDate: new Date().toISOString().split('T')[0]
  },
  theme: 'light',
  accentColor: '#0052ff'
};

// Deleted tasks history queue for Undo functionality
let deleteHistory = [];
let toastTimeout = null;

// Default Data if Local Storage is Empty
const DEFAULT_CATEGORIES = [
  { name: 'Work', color: '#0052ff' },
  { name: 'Personal', color: '#64748b' },
  { name: 'Health', color: '#10b981' },
  { name: 'Shopping', color: '#f59e0b' }
];

const DEFAULT_TASKS = [
  { 
    id: 1, 
    text: "Define project core architecture", 
    completed: false, 
    priority: "high", 
    category: "Work", 
    dueDate: new Date().toISOString().split('T')[0], 
    notes: "Outline key tech decisions, API structure, and database schema mappings.",
    createdAt: Date.now() - 86400000 * 2
  },
  { 
    id: 2, 
    text: "Draft initial stakeholder report", 
    completed: true, 
    priority: "medium", 
    category: "Work", 
    dueDate: new Date().toISOString().split('T')[0], 
    notes: "Summarize design systems and sprint timelines for the executive board review.",
    createdAt: Date.now() - 86400000
  },
  { 
    id: 3, 
    text: "Review minimalist design principles", 
    completed: false, 
    priority: "low", 
    category: "Personal", 
    dueDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0], 
    notes: "Read up on Google Material Design guidance and soft shadow layering.",
    createdAt: Date.now()
  }
];

// Load State from LocalStorage
function loadState() {
  const localTasks = localStorage.getItem('zenith_tasks');
  const localCategories = localStorage.getItem('zenith_categories');
  const localTheme = localStorage.getItem('zenith_theme');
  const localAccent = localStorage.getItem('zenith_accent');
  
  state.tasks = localTasks ? JSON.parse(localTasks) : DEFAULT_TASKS;
  state.categories = localCategories ? JSON.parse(localCategories) : DEFAULT_CATEGORIES;
  
  // Set system default theme if not set
  if (localTheme) {
    state.theme = localTheme;
  } else {
    state.theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  
  if (localAccent) {
    state.accentColor = localAccent;
  }
}

// Save State to LocalStorage
function saveState() {
  localStorage.setItem('zenith_tasks', JSON.stringify(state.tasks));
  localStorage.setItem('zenith_categories', JSON.stringify(state.categories));
  localStorage.setItem('zenith_theme', state.theme);
  localStorage.setItem('zenith_accent', state.accentColor);
}

// Helper to convert hex color to normalized RGB array [R, G, B] (values between 0.0 and 1.0)
function hexToRGBArray(hex) {
  var shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
  hex = hex.replace(shorthandRegex, function(m, r, g, b) {
    return r + r + g + g + b + b;
  });

  var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return [0.0, 0.32, 1.0];
  
  return [
    parseInt(result[1], 16) / 255,
    parseInt(result[2], 16) / 255,
    parseInt(result[3], 16) / 255
  ];
}

// Initialise Theme and Custom Accents
function initTheme() {
  const root = document.documentElement;
  
  // Apply Dark/Light Class
  root.className = state.theme;
  
  // Update Theme Buttons UI
  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.classList.remove('active');
    if (btn.getAttribute('data-theme') === state.theme) {
      btn.classList.add('active');
    }
  });

  // Apply Primary Accent Custom Color
  root.style.setProperty('--primary-container', state.accentColor);
  root.style.setProperty('--surface-tint', state.accentColor);
  
  // Update Accent Pickers UI
  document.querySelectorAll('.accent-dot').forEach(dot => {
    dot.classList.remove('active');
    if (dot.getAttribute('data-color') === state.accentColor) {
      dot.classList.add('active');
    }
  });

  // Update dynamic HSL border glow custom properties on root
  updateBorderGlowVariables();

  // Dynamic syncing with Iridescence Background shader
  if (window.iridescenceEffect) {
    window.iridescenceEffect.updateProps({
      color: hexToRGBArray(state.accentColor)
    });
  }
}

// Theme Change Handler
function setTheme(newTheme) {
  state.theme = newTheme;
  saveState();
  initTheme();
}

function setAccentColor(color) {
  state.accentColor = color;
  saveState();
  initTheme();
}

// Toast Notifications Manager
function showToast(message, undoAction = null) {
  const container = document.getElementById('toastContainer');
  
  // Clear any active toasts
  container.innerHTML = '';
  if (toastTimeout) {
    clearTimeout(toastTimeout);
  }

  const toast = document.createElement('div');
  toast.className = 'toast';
  
  let undoHtml = '';
  if (undoAction) {
    undoHtml = `<button class="toast-undo-btn" id="toastUndoBtn">Undo</button>`;
  }
  
  toast.innerHTML = `
    <span>${message}</span>
    ${undoHtml}
  `;
  
  container.appendChild(toast);
  
  if (undoAction) {
    document.getElementById('toastUndoBtn').addEventListener('click', () => {
      undoAction();
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 250);
    });
  }
  
  toastTimeout = setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 250);
  }, 4000);
}

// Priority values helper for sorting
const PRIORITY_VALS = { 'high': 3, 'medium': 2, 'low': 1 };

// Core Render function
function render() {
  renderSidebarCategories();
  renderInputPills();
  renderTasks();
  renderStats();
  renderCalendar();
  updateViewVisibility();
  updateBadgeCounts();
}

// Updates counts next to Navigation items
function updateBadgeCounts() {
  const activeCount = state.tasks.filter(t => !t.completed).length;
  const completedCount = state.tasks.filter(t => t.completed).length;
  const allCount = state.tasks.length;
  
  const allBadge = document.querySelector('[data-view="tasks"][data-status="All"] .badge');
  const activeBadge = document.querySelector('[data-view="tasks"][data-status="Active"] .badge');
  const completedBadge = document.querySelector('[data-view="tasks"][data-status="Completed"] .badge');
  
  if (allBadge) allBadge.textContent = allCount;
  if (activeBadge) activeBadge.textContent = activeCount;
  if (completedBadge) completedBadge.textContent = completedCount;
}

// Renders the categories list in left Sidebar
function renderSidebarCategories() {
  const list = document.getElementById('sidebarCategoryList');
  if (!list) return;

  list.innerHTML = '';
  
  // "All Categories" Item
  const allItem = document.createElement('div');
  allItem.className = `category-item ${state.filters.category === 'All' ? 'active' : ''}`;
  allItem.innerHTML = `
    <div class="category-color-dot" style="background-color: var(--outline-variant)"></div>
    <span>All Categories</span>
  `;
  allItem.addEventListener('click', () => {
    state.filters.category = 'All';
    state.filters.view = 'tasks';
    render();
  });
  list.appendChild(allItem);

  // Render configured categories
  state.categories.forEach(cat => {
    const item = document.createElement('div');
    item.className = `category-item ${state.filters.category === cat.name ? 'active' : ''}`;
    item.innerHTML = `
      <div class="category-color-dot" style="background-color: ${cat.color}"></div>
      <span>${cat.name}</span>
      <button class="delete-category-btn" data-cat="${cat.name}">
        <span class="material-symbols-outlined text-[16px]">close</span>
      </button>
    `;
    
    // Select category on click
    item.addEventListener('click', (e) => {
      if (e.target.closest('.delete-category-btn')) return;
      state.filters.category = cat.name;
      state.filters.view = 'tasks';
      render();
    });

    // Delete category click
    item.querySelector('.delete-category-btn').addEventListener('click', () => {
      confirmDeleteCategory(cat.name);
    });
    
    list.appendChild(item);
  });
}

// Renders categories and fields inside Input Section Dropdowns
function renderInputPills() {
  const categorySelect = document.getElementById('taskInputCategory');
  if (!categorySelect) return;
  
  const currentVal = categorySelect.value;
  categorySelect.innerHTML = '<option value="">Category</option>';
  
  state.categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat.name;
    opt.textContent = cat.name;
    categorySelect.appendChild(opt);
  });

  if (currentVal && state.categories.find(c => c.name === currentVal)) {
    categorySelect.value = currentVal;
  }
}

// Filter and Sort Tasks before rendering
function getFilteredTasks() {
  let filtered = [...state.tasks];
  
  // Status filter (All, Active, Completed)
  if (state.filters.status === 'Active') {
    filtered = filtered.filter(t => !t.completed);
  } else if (state.filters.status === 'Completed') {
    filtered = filtered.filter(t => t.completed);
  }
  
  // Category filter
  if (state.filters.category !== 'All') {
    filtered = filtered.filter(t => t.category === state.filters.category);
  }
  
  // Search text filter
  if (state.filters.search) {
    const query = state.filters.search.toLowerCase().trim();
    filtered = filtered.filter(t => 
      t.text.toLowerCase().includes(query) || 
      (t.notes && t.notes.toLowerCase().includes(query))
    );
  }

  // Calendar selected date filter (when Calendar view is active)
  if (state.filters.view === 'calendar') {
    filtered = filtered.filter(t => t.dueDate === state.calendar.selectedDate);
  }
  
  // Sorting
  filtered.sort((a, b) => {
    if (state.filters.sort === 'dueDate') {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (state.filters.sort === 'priority') {
      return PRIORITY_VALS[b.priority] - PRIORITY_VALS[a.priority];
    }
    if (state.filters.sort === 'text') {
      return a.text.localeCompare(b.text);
    }
    // Default or 'createdAt'
    return b.createdAt - a.createdAt;
  });
  
  return filtered;
}

// Renders the main task list cards
function renderTasks() {
  const container = document.getElementById('taskList');
  const emptyState = document.getElementById('emptyState');
  if (!container) return;
  
  container.innerHTML = '';
  const filtered = getFilteredTasks();
  
  if (filtered.length === 0) {
    emptyState.style.display = 'flex';
    container.style.display = 'none';
  } else {
    emptyState.style.display = 'none';
    container.style.display = 'flex';
    
    filtered.forEach(task => {
      const card = document.createElement('div');
      card.className = `task-card border-glow-card ${task.completed ? 'completed' : ''}`;
      card.setAttribute('data-id', task.id);
      
      // Determine priority color
      const priorityClass = `priority-${task.priority}`;
      
      // Category Dot indicator
      const catObj = state.categories.find(c => c.name === task.category);
      const catColor = catObj ? catObj.color : 'transparent';
      const categoryHtml = task.category ? `
        <div class="category-chip">
          <div class="category-chip-dot" style="background-color: ${catColor}"></div>
          <span>${task.category}</span>
        </div>
      ` : '';
      
      // Due Date text
      let dateHtml = '';
      if (task.dueDate) {
        const todayStr = new Date().toISOString().split('T')[0];
        const isOverdue = !task.completed && task.dueDate < todayStr;
        const dateObj = new Date(task.dueDate);
        const formattedDate = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        
        dateHtml = `
          <div class="task-meta-item" style="${isOverdue ? 'color: var(--error); font-weight: 600;' : ''}">
            <span class="material-symbols-outlined icon">${isOverdue ? 'error' : 'event'}</span>
            <span>${formattedDate}</span>
          </div>
        `;
      }

      card.innerHTML = `
        <span class="edge-light"></span>
        <div class="border-glow-inner">
          <div style="display: flex; align-items: flex-start; gap: 16px; width: 100%;">
            <div class="checkbox-container ${task.completed ? 'checked' : ''}" onclick="event.stopPropagation(); toggleTaskCompletion(${task.id})">
              <span class="material-symbols-outlined">check</span>
            </div>
            
            <div class="task-details">
              <div class="task-title">${escapeHTML(task.text)}</div>
              <div class="task-meta">
                <span class="priority-chip ${priorityClass}">${task.priority}</span>
                ${categoryHtml}
                ${dateHtml}
              </div>
            </div>
            
            <div class="task-actions">
              <button class="task-action-btn" onclick="event.stopPropagation(); openDetailsSidebar(${task.id})">
                <span class="material-symbols-outlined">edit</span>
              </button>
              <button class="task-action-btn delete" onclick="event.stopPropagation(); removeTask(${task.id})">
                <span class="material-symbols-outlined">delete</span>
              </button>
            </div>
          </div>
        </div>
      `;
      
      // Clicking on card itself opens the edit details sidebar
      card.addEventListener('click', () => {
        openDetailsSidebar(task.id);
      });
      
      container.appendChild(card);
    });
  }
}

// Add Task Method
function handleAddTask() {
  const inputField = document.getElementById('taskInputField');
  const prioritySelect = document.getElementById('taskInputPriority');
  const categorySelect = document.getElementById('taskInputCategory');
  const dateField = document.getElementById('taskInputDate');
  
  const text = inputField.value.trim();
  if (!text) return;
  
  const newTask = {
    id: Date.now(),
    text: text,
    completed: false,
    priority: prioritySelect.value || 'medium',
    category: categorySelect.value || '',
    dueDate: dateField.value || '',
    notes: '',
    createdAt: Date.now()
  };
  
  state.tasks.unshift(newTask);
  saveState();
  
  // Clear main inputs
  inputField.value = '';
  prioritySelect.value = 'medium';
  categorySelect.value = '';
  dateField.value = '';
  
  showToast("Task added successfully");
  render();
}

// Toggle Completed State
function toggleTaskCompletion(id) {
  state.tasks = state.tasks.map(t => {
    if (t.id === id) {
      const nextState = !t.completed;
      showToast(nextState ? "Task completed!" : "Task marked active");
      return { ...t, completed: nextState };
    }
    return t;
  });
  saveState();
  render();
}

// Delete Task with Undo Support
function removeTask(id) {
  const taskIndex = state.tasks.findIndex(t => t.id === id);
  if (taskIndex === -1) return;
  
  const [removedTask] = state.tasks.splice(taskIndex, 1);
  deleteHistory.push({ index: taskIndex, task: removedTask });
  
  saveState();
  
  // If task was currently opened in sidebar, close sidebar
  if (state.activeTaskId === id) {
    closeDetailsSidebar();
  }

  showToast(`Deleted: "${removedTask.text.substring(0, 20)}..."`, () => {
    // Undo action handler
    const restored = deleteHistory.pop();
    if (restored) {
      state.tasks.splice(restored.index, 0, restored.task);
      saveState();
      render();
      showToast("Deletion undone");
    }
  });
  
  render();
}

// Edit Sidebar Actions
function openDetailsSidebar(id) {
  const task = state.tasks.find(t => t.id === id);
  if (!task) return;
  
  state.activeTaskId = id;
  
  // Bind properties to Form Inputs
  document.getElementById('detailsTitle').value = task.text;
  document.getElementById('detailsPriority').value = task.priority;
  
  // Category binding
  const catSelect = document.getElementById('detailsCategory');
  catSelect.innerHTML = '<option value="">None</option>';
  state.categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat.name;
    opt.textContent = cat.name;
    catSelect.appendChild(opt);
  });
  catSelect.value = task.category;
  
  document.getElementById('detailsDate').value = task.dueDate;
  document.getElementById('detailsNotes').value = task.notes || '';
  
  // Slide out sidebar
  const sidebar = document.getElementById('detailsSidebar');
  const overlay = document.getElementById('sidebarOverlay');
  sidebar.classList.add('open');
  overlay.classList.add('active');
}

function closeDetailsSidebar() {
  state.activeTaskId = null;
  const sidebar = document.getElementById('detailsSidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar) sidebar.classList.remove('open');
  if (overlay) overlay.classList.remove('active');
}

function handleSaveDetails() {
  if (!state.activeTaskId) return;
  
  const text = document.getElementById('detailsTitle').value.trim();
  if (!text) {
    showToast("Task title cannot be empty", null);
    return;
  }
  
  state.tasks = state.tasks.map(t => {
    if (t.id === state.activeTaskId) {
      return {
        ...t,
        text: text,
        priority: document.getElementById('detailsPriority').value,
        category: document.getElementById('detailsCategory').value,
        dueDate: document.getElementById('detailsDate').value,
        notes: document.getElementById('detailsNotes').value
      };
    }
    return t;
  });
  
  saveState();
  showToast("Task updated");
  closeDetailsSidebar();
  render();
}

function handleDeleteFromDetails() {
  if (!state.activeTaskId) return;
  removeTask(state.activeTaskId);
}

// Category modal setup
function openCategoryModal() {
  document.getElementById('categoryModalOverlay').classList.add('active');
  document.getElementById('newCategoryName').value = '';
  document.getElementById('newCategoryColor').value = '#0052ff';
}

function closeCategoryModal() {
  document.getElementById('categoryModalOverlay').classList.remove('active');
}

function handleCreateCategory() {
  const nameInput = document.getElementById('newCategoryName');
  const colorInput = document.getElementById('newCategoryColor');
  const name = nameInput.value.trim();
  const color = colorInput.value;
  
  if (!name) return;
  
  // Check duplicates
  if (state.categories.find(c => c.name.toLowerCase() === name.toLowerCase())) {
    showToast("Category name already exists");
    return;
  }
  
  state.categories.push({ name, color });
  saveState();
  closeCategoryModal();
  render();
  showToast(`Created category "${name}"`);
}

function confirmDeleteCategory(catName) {
  const confirmation = confirm(`Are you sure you want to delete the category "${catName}"? This will not delete the tasks associated with it, they will simply have no category.`);
  if (confirmation) {
    state.categories = state.categories.filter(c => c.name !== catName);
    
    // Remove references in tasks
    state.tasks = state.tasks.map(t => {
      if (t.category === catName) {
        return { ...t, category: '' };
      }
      return t;
    });
    
    if (state.filters.category === catName) {
      state.filters.category = 'All';
    }
    
    saveState();
    render();
    showToast(`Deleted category "${catName}"`);
  }
}

// Renders the stats overview dashboard
function renderStats() {
  const total = state.tasks.length;
  const completed = state.tasks.filter(t => t.completed).length;
  const active = total - completed;
  
  // Update numbers
  const totalEl = document.getElementById('statsTotalTasks');
  const completedEl = document.getElementById('statsCompletedTasks');
  const activeEl = document.getElementById('statsActiveTasks');
  
  if (totalEl) totalEl.textContent = total;
  if (completedEl) completedEl.textContent = completed;
  if (activeEl) activeEl.textContent = active;
  
  // Update progress circle offset
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  const percentText = document.getElementById('statsProgressPercent');
  if (percentText) percentText.textContent = `${percent}%`;
  
  const circle = document.getElementById('progressRingCircle');
  if (circle) {
    // Circumference = 226
    const offset = 226 - (percent / 100) * 226;
    circle.style.strokeDashoffset = offset;
  }
  
  // Render distribution tables
  renderCategoryStats();
  renderPriorityStats();
}

function renderCategoryStats() {
  const container = document.getElementById('categoryStatsList');
  if (!container) return;
  
  container.innerHTML = '';
  
  state.categories.forEach(cat => {
    const totalCat = state.tasks.filter(t => t.category === cat.name).length;
    const completedCat = state.tasks.filter(t => t.category === cat.name && t.completed).length;
    const percentage = totalCat > 0 ? Math.round((completedCat / totalCat) * 100) : 0;
    
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.justifyContent = 'space-between';
    row.style.padding = '8px 12px';
    row.style.borderRadius = 'var(--radius-md)';
    row.style.backgroundColor = 'var(--surface-container-low)';
    row.style.fontSize = '0.85rem';
    
    row.innerHTML = `
      <div style="display: flex; alignItems: center; gap: 8px;">
        <div style="width: 8px; height: 8px; border-radius: 50%; background-color: ${cat.color}"></div>
        <span style="font-weight: 500;">${cat.name}</span>
      </div>
      <div style="color: var(--on-surface-variant)">
        ${completedCat}/${totalCat} Tasks (${percentage}%)
      </div>
    `;
    container.appendChild(row);
  });
}

function renderPriorityStats() {
  const container = document.getElementById('priorityStatsList');
  if (!container) return;
  
  container.innerHTML = '';
  
  const priorities = ['high', 'medium', 'low'];
  
  priorities.forEach(prio => {
    const totalPrio = state.tasks.filter(t => t.priority === prio).length;
    const completedPrio = state.tasks.filter(t => t.priority === prio && t.completed).length;
    const percentage = totalPrio > 0 ? Math.round((completedPrio / totalPrio) * 100) : 0;
    
    const prioColor = prio === 'high' ? 'var(--error)' : prio === 'medium' ? 'var(--primary)' : 'var(--tertiary)';
    
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.justifyContent = 'space-between';
    row.style.padding = '8px 12px';
    row.style.borderRadius = 'var(--radius-md)';
    row.style.backgroundColor = 'var(--surface-container-low)';
    row.style.fontSize = '0.85rem';
    
    row.innerHTML = `
      <div style="display: flex; alignItems: center; gap: 8px;">
        <div style="width: 8px; height: 8px; border-radius: 50%; background-color: ${prioColor}"></div>
        <span style="font-weight: 500; text-transform: capitalize;">${prio} Priority</span>
      </div>
      <div style="color: var(--on-surface-variant)">
        ${completedPrio}/${totalPrio} Tasks (${percentage}%)
      </div>
    `;
    container.appendChild(row);
  });
}

// Monthly Calendar View generation
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function renderCalendar() {
  const title = document.getElementById('calendarMonthTitle');
  const grid = document.getElementById('calendarGrid');
  if (!grid || !title) return;
  
  title.textContent = `${MONTH_NAMES[state.calendar.month]} ${state.calendar.year}`;
  
  // Clear previous dates, keep weekday headers
  const headersHtml = `
    <div class="calendar-weekday">Su</div>
    <div class="calendar-weekday">Mo</div>
    <div class="calendar-weekday">Tu</div>
    <div class="calendar-weekday">We</div>
    <div class="calendar-weekday">Th</div>
    <div class="calendar-weekday">Fr</div>
    <div class="calendar-weekday">Sa</div>
  `;
  grid.innerHTML = headersHtml;
  
  const firstDayIndex = new Date(state.calendar.year, state.calendar.month, 1).getDay();
  const lastDayDate = new Date(state.calendar.year, state.calendar.month + 1, 0).getDate();
  
  // Empty slots before first day
  for (let i = 0; i < firstDayIndex; i++) {
    const emptyCell = document.createElement('div');
    emptyCell.className = 'calendar-day empty';
    grid.appendChild(emptyCell);
  }
  
  const todayStr = new Date().toISOString().split('T')[0];
  
  // Render active month days
  for (let day = 1; day <= lastDayDate; day++) {
    const cellDateStr = `${state.calendar.year}-${String(state.calendar.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    const dayCell = document.createElement('div');
    dayCell.className = 'calendar-day';
    dayCell.textContent = day;
    
    // Check if cell is the selected date
    if (cellDateStr === state.calendar.selectedDate) {
      dayCell.classList.add('active-day');
    }
    
    // Check if cell is today
    if (cellDateStr === todayStr) {
      dayCell.classList.add('today');
    }
    
    // Find active tasks on this date and create priority dots
    const dayTasks = state.tasks.filter(t => t.dueDate === cellDateStr && !t.completed);
    if (dayTasks.length > 0) {
      const dotContainer = document.createElement('div');
      dotContainer.className = 'calendar-dot-container';
      
      // Limit to 3 dots
      const sortedPriorities = dayTasks
        .map(t => t.priority)
        .sort((a,b) => PRIORITY_VALS[b] - PRIORITY_VALS[a])
        .slice(0, 3);
        
      sortedPriorities.forEach(prio => {
        const dot = document.createElement('div');
        dot.className = `calendar-dot ${prio}`;
        dotContainer.appendChild(dot);
      });
      dayCell.appendChild(dotContainer);
    }
    
    // Select date on click
    dayCell.addEventListener('click', () => {
      state.calendar.selectedDate = cellDateStr;
      state.filters.view = 'calendar';
      render();
    });
    
    grid.appendChild(dayCell);
  }
}

function handleCalendarPrev() {
  state.calendar.month--;
  if (state.calendar.month < 0) {
    state.calendar.month = 11;
    state.calendar.year--;
  }
  renderCalendar();
}

function handleCalendarNext() {
  state.calendar.month++;
  if (state.calendar.month > 11) {
    state.calendar.month = 0;
    state.calendar.year++;
  }
  renderCalendar();
}

// Navigation between views
function updateViewVisibility() {
  // Update main container display states
  const mainFeedSection = document.getElementById('mainFeedView');
  const dashboardSection = document.getElementById('dashboardStatsView');
  const calendarSection = document.getElementById('calendarView');
  
  if (mainFeedSection) mainFeedSection.classList.remove('active');
  if (dashboardSection) dashboardSection.classList.remove('active');
  if (calendarSection) calendarSection.classList.remove('active');
  
  const currentView = state.filters.view;
  
  if (currentView === 'tasks') {
    if (mainFeedSection) mainFeedSection.classList.add('active');
    // Set headers
    const filterTitle = document.getElementById('viewTitle');
    if (filterTitle) {
      if (state.filters.category !== 'All') {
        filterTitle.textContent = `${state.filters.category} Tasks`;
      } else {
        filterTitle.textContent = `${state.filters.status} Tasks`;
      }
    }
  } else if (currentView === 'dashboard') {
    if (dashboardSection) dashboardSection.classList.add('active');
  } else if (currentView === 'calendar') {
    if (calendarSection) calendarSection.classList.add('active');
    
    // Show tasks under calendar view for that specific selected date
    const selectedDateTasksContainer = document.getElementById('calendarSelectedTasks');
    if (selectedDateTasksContainer) {
      selectedDateTasksContainer.classList.add('active');
    }
    
    const formattedDate = new Date(state.calendar.selectedDate).toLocaleDateString(undefined, {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    const calendarDateHeader = document.getElementById('calendarSelectedDateHeader');
    if (calendarDateHeader) {
      calendarDateHeader.textContent = `Tasks for ${formattedDate}`;
    }
  }
  
  // Sync Nav Sidebar Links highlight
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.classList.remove('active');
    const view = btn.getAttribute('data-view');
    const status = btn.getAttribute('data-status');
    
    if (view === currentView) {
      if (view === 'tasks') {
        if (status === state.filters.status && state.filters.category === 'All') {
          btn.classList.add('active');
        }
      } else {
        btn.classList.add('active');
      }
    }
  });

  // Sync Mobile Nav highlight
  document.querySelectorAll('.bottom-nav-item').forEach(btn => {
    btn.classList.remove('active');
    if (btn.getAttribute('data-view') === currentView) {
      btn.classList.add('active');
    }
  });
}

// Navigation triggers
function handleNavClick(view, status = 'All') {
  state.filters.view = view;
  state.filters.status = status;
  if (view === 'tasks') {
    state.filters.category = 'All';
  }
  closeDetailsSidebar();
  render();
}

// Helpers
function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

// Event Listeners Registration on Window Load
window.addEventListener('DOMContentLoaded', () => {
  loadState();
  initTheme();
  
  // Render base components
  render();

  // Search input binder
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      renderTasks();
    });
  }

  // Sort dropdown binder
  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
      state.filters.sort = e.target.value;
      renderTasks();
    });
  }

  // Bind Add Task action
  const addTaskBtn = document.getElementById('addTaskBtn');
  const taskInputField = document.getElementById('taskInputField');
  
  if (addTaskBtn) {
    addTaskBtn.addEventListener('click', handleAddTask);
  }
  if (taskInputField) {
    taskInputField.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') handleAddTask();
    });
  }

  // Theme Toggler
  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setTheme(btn.getAttribute('data-theme'));
    });
  });

  // Accent Dot Pickers
  document.querySelectorAll('.accent-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      setAccentColor(dot.getAttribute('data-color'));
    });
  });

  // Sidebar detail panel bindings
  const saveDetailsBtn = document.getElementById('detailsSaveBtn');
  const deleteDetailsBtn = document.getElementById('detailsDeleteBtn');
  const closeDetailsBtn = document.getElementById('detailsCloseBtn');
  const overlay = document.getElementById('sidebarOverlay');

  if (saveDetailsBtn) saveDetailsBtn.addEventListener('click', handleSaveDetails);
  if (deleteDetailsBtn) deleteDetailsBtn.addEventListener('click', handleDeleteFromDetails);
  if (closeDetailsBtn) closeDetailsBtn.addEventListener('click', closeDetailsSidebar);
  if (overlay) overlay.addEventListener('click', closeDetailsSidebar);

  // Calendar prev/next buttons
  const calPrev = document.getElementById('calendarPrevMonthBtn');
  const calNext = document.getElementById('calendarNextMonthBtn');
  if (calPrev) calPrev.addEventListener('click', handleCalendarPrev);
  if (calNext) calNext.addEventListener('click', handleCalendarNext);

  // Category Modal bindings
  const addCategoryBtn = document.getElementById('addCategoryBtn');
  const cancelCategoryModalBtn = document.getElementById('cancelCategoryModalBtn');
  const saveCategoryModalBtn = document.getElementById('saveCategoryModalBtn');

  if (addCategoryBtn) addCategoryBtn.addEventListener('click', openCategoryModal);
  if (cancelCategoryModalBtn) cancelCategoryModalBtn.addEventListener('click', closeCategoryModal);
  if (saveCategoryModalBtn) saveCategoryModalBtn.addEventListener('click', handleCreateCategory);

  // Initialize BorderGlow pointer tracking on cards
  initBorderGlows();
  
  // Run mount sweep animation on all border glow cards
  document.querySelectorAll('.border-glow-card').forEach(card => {
    runSweepAnimation(card);
  });
});

// Helpers for BorderGlow React Bits Component Integration

function hexToHSL(hex) {
  // Expand shorthand form (e.g. "03F") to full form (e.g. "0033FF")
  var shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
  hex = hex.replace(shorthandRegex, function(m, r, g, b) {
    return r + r + g + g + b + b;
  });

  var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return { h: 40, s: 80, l: 80 };
  
  let r = parseInt(result[1], 16) / 255;
  let g = parseInt(result[2], 16) / 255;
  let b = parseInt(result[3], 16) / 255;

  let max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;

  if (max == min) {
    h = s = 0; // achromatic
  } else {
    var d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

function updateBorderGlowVariables() {
  const hsl = hexToHSL(state.accentColor);
  const base = `${hsl.h}deg ${hsl.s}% ${hsl.l}%`;
  const opacities = [100, 60, 50, 40, 30, 20, 10];
  const keys = ['', '-60', '-50', '-40', '-30', '-20', '-10'];
  const root = document.documentElement;
  
  // Set glow color HSL variables on root
  for (let i = 0; i < opacities.length; i++) {
    root.style.setProperty(`--glow-color${keys[i]}`, `hsl(${base} / ${opacities[i]}%)`);
  }
  
  // Set 7 gradient positions color variation on root (rotating HSL hue for dynamic border gradient effect)
  const c1 = `hsl(${hsl.h}deg ${hsl.s}% ${hsl.l}%)`;
  const c2 = `hsl(${(hsl.h + 40) % 360}deg ${hsl.s}% ${hsl.l}%)`;
  const c3 = `hsl(${(hsl.h - 40 + 360) % 360}deg ${hsl.s}% ${hsl.l}%)`;
  const colors = [c1, c2, c3];
  
  const GRADIENT_POSITIONS = ['80% 55%', '69% 34%', '8% 6%', '41% 38%', '86% 85%', '82% 18%', '51% 4%'];
  const GRADIENT_KEYS = ['--gradient-one', '--gradient-two', '--gradient-three', '--gradient-four', '--gradient-five', '--gradient-six', '--gradient-seven'];
  const COLOR_MAP = [0, 1, 2, 0, 1, 2, 1];

  for (let i = 0; i < 7; i++) {
    const c = colors[COLOR_MAP[i]];
    root.style.setProperty(GRADIENT_KEYS[i], `radial-gradient(at ${GRADIENT_POSITIONS[i]}, ${c} 0px, transparent 50%)`);
  }
  root.style.setProperty('--gradient-base', `linear-gradient(${c1} 0 100%)`);
}

function initBorderGlows() {
  // Use event delegation on body for all hover proximity tracking.
  // This automatically handles dynamically loaded task cards!
  document.body.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.border-glow-card');
    if (!card) return;
    
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Proximity
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = x - cx;
    const dy = y - cy;
    let kx = Infinity;
    let ky = Infinity;
    if (dx !== 0) kx = cx / Math.abs(dx);
    if (dy !== 0) ky = cy / Math.abs(dy);
    const edge = Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);
    
    // Angle
    let angle = 0;
    if (dx !== 0 || dy !== 0) {
      const radians = Math.atan2(dy, dx);
      angle = radians * (180 / Math.PI) + 90;
      if (angle < 0) angle += 360;
    }
    
    card.style.setProperty('--edge-proximity', `${(edge * 100).toFixed(3)}`);
    card.style.setProperty('--cursor-angle', `${angle.toFixed(3)}deg`);
  });
}

// Sweep Intro Animation logic for BorderGlow cards
function runSweepAnimation(card) {
  const angleStart = 110;
  const angleEnd = 465;
  card.classList.add('sweep-active');
  card.style.setProperty('--cursor-angle', `${angleStart}deg`);
  
  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function easeInCubic(x) { return x * x * x; }
  
  function animateValue({ start = 0, end = 100, duration = 1000, delay = 0, ease = easeOutCubic, onUpdate, onEnd }) {
    const t0 = performance.now() + delay;
    function tick() {
      const elapsed = performance.now() - t0;
      const t = Math.min(elapsed / duration, 1);
      onUpdate(start + (end - start) * ease(t));
      if (t < 1) requestAnimationFrame(tick);
      else if (onEnd) onEnd();
    }
    setTimeout(() => requestAnimationFrame(tick), delay);
  }
  
  animateValue({ duration: 500, onUpdate: v => card.style.setProperty('--edge-proximity', v) });
  
  animateValue({ ease: easeInCubic, duration: 1500, end: 50, onUpdate: v => {
    card.style.setProperty('--cursor-angle', `${(angleEnd - angleStart) * (v / 100) + angleStart}deg`);
  }});
  
  animateValue({ ease: easeOutCubic, delay: 1500, duration: 2250, start: 50, end: 100, onUpdate: v => {
    card.style.setProperty('--cursor-angle', `${(angleEnd - angleStart) * (v / 100) + angleStart}deg`);
  }});
  
  animateValue({ ease: easeInCubic, delay: 2500, duration: 1500, start: 100, end: 0,
    onUpdate: v => card.style.setProperty('--edge-proximity', v),
    onEnd: () => card.classList.remove('sweep-active')
  });
}

// Expose functions to window for inline HTML onclick handlers compatibility
window.handleNavClick = handleNavClick;
window.toggleTaskCompletion = toggleTaskCompletion;
window.openDetailsSidebar = openDetailsSidebar;
window.removeTask = removeTask;
