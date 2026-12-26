// MindMate – Student Well-being & Academic Support (v3.0)
// Fully Database-Driven SPA Client Engine

// In-Memory Token Storage (Strict Security Rule: NO localStorage for sensitive auth tokens)
let authToken = null;
let currentUser = null;
let currentView = "login";
let activeStudentProfileId = null;

let wellbeingChartInstance = null;
let studentChartInstance = null;
let studentWellbeingChartInstance = null;
let academicDonutInstance = null;
let academicPageDonutInstance = null;
let subjectBarInstance = null;
let academicPageSubjectInstance = null;
let wbSparklineInstance = null;
let wbPageTrendInstance = null;
let analyticsAcadChartInstance = null;
let analyticsWbChartInstance = null;
let analyticsSubjChartInstance = null;
let analyticsAttChartInstance = null;

// Global Teacher Filters & Cached Analytics
let teacherGlobalClass = "";
let teacherGlobalSemester = "";
let latestTeacherAnalytics = null;
let latestTeacherReport = null;

// Adaptive Check-In Session State
let activeAdaptiveSessionId = null;
let currentQuestionData = null;
let selectedAdaptiveAnswers = [];
let isClassroomDeviceSession = false;

// ─────────────────────────────────────────────
//  API Fetch Client
// ─────────────────────────────────────────────

async function apiFetch(endpoint, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers
  });

  if (response.status === 401) {
    logout();
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || "Authentication required. Please sign in.");
  }

  if (response.status === 403) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || "Access denied.");
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.detail || "An error occurred with your request.");
  }

  return response.json();
}

// ─────────────────────────────────────────────
//  App Initialization
// ─────────────────────────────────────────────

window.addEventListener("DOMContentLoaded", async () => {
  try {
    const setupStatus = await apiFetch("/api/auth/setup-status");
    if (setupStatus.needs_setup) {
      navigate("setup");
      return;
    }
  } catch (err) {
    console.warn("Setup check error:", err);
  }

  navigate("login");
});

// ─────────────────────────────────────────────
//  Navigation Engine
// ─────────────────────────────────────────────

function navigateHome() {
  if (!currentUser) {
    navigate("login");
    return;
  }
  if (currentUser.role === "admin") {
    navigate("admin-dashboard");
  } else if (currentUser.role === "student") {
    navigate("student-portal");
  } else {
    navigate("teacher-dashboard");
  }
}

function navigate(viewName) {
  currentView = viewName;

  const views = [
    "view-setup",
    "view-login",
    "view-admin-dashboard",
    "view-admin-teachers",
    "view-admin-students",
    "view-admin-assignments",
    "view-admin-settings",
    "view-admin-audit",
    "view-teacher-dashboard",
    "view-teacher-students",
    "view-teacher-academic",
    "view-teacher-wellbeing",
    "view-teacher-analytics",
    "view-teacher-reports",
    "view-teacher-settings",
    "view-student-profile",
    "view-teacher-alerts",
    "view-student-portal"
  ];
  views.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });

  document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
  document.querySelectorAll(".sidebar-link").forEach(l => l.classList.remove("active"));

  const appLayout = document.getElementById("app-layout");
  const navBar = document.getElementById("main-nav");
  const teacherSidebar = document.getElementById("teacher-sidebar");
  const teacherTopbar = document.getElementById("teacher-topbar");

  if (viewName === "setup") {
    navBar.style.display = "none";
    if (teacherSidebar) teacherSidebar.style.display = "none";
    if (teacherTopbar) teacherTopbar.style.display = "none";
    if (appLayout) appLayout.classList.remove("teacher-mode");
    document.getElementById("view-setup").style.display = "block";
    return;
  }

  if (viewName === "login") {
    navBar.style.display = "none";
    if (teacherSidebar) teacherSidebar.style.display = "none";
    if (teacherTopbar) teacherTopbar.style.display = "none";
    if (appLayout) appLayout.classList.remove("teacher-mode");
    document.getElementById("view-login").style.display = "block";
    return;
  }

  // Role Protection check
  if (!currentUser) {
    navigate("login");
    return;
  }

  if (currentUser.role === "teacher") {
    navBar.style.display = "none";
    if (teacherSidebar) teacherSidebar.style.display = "flex";
    if (teacherTopbar) teacherTopbar.style.display = "flex";
    if (appLayout) appLayout.classList.add("teacher-mode");
  } else {
    navBar.style.display = "flex";
    if (teacherSidebar) teacherSidebar.style.display = "none";
    if (teacherTopbar) teacherTopbar.style.display = "none";
    if (appLayout) appLayout.classList.remove("teacher-mode");
  }

  const targetEl = document.getElementById(`view-${viewName}`);
  if (targetEl) targetEl.style.display = "block";

  // Dispatch data loader based on view
  if (viewName === "admin-dashboard") {
    const link = document.getElementById("nav-admin-dash");
    if (link) link.classList.add("active");
    loadAdminDashboard();
  } else if (viewName === "admin-teachers") {
    const link = document.getElementById("nav-admin-teachers");
    if (link) link.classList.add("active");
    loadAdminTeachers();
  } else if (viewName === "admin-students") {
    const link = document.getElementById("nav-admin-students");
    if (link) link.classList.add("active");
    loadAdminStudents();
  } else if (viewName === "admin-assignments") {
    const link = document.getElementById("nav-admin-assignments");
    if (link) link.classList.add("active");
    loadAdminAssignmentsView();
  } else if (viewName === "admin-settings") {
    const link = document.getElementById("nav-admin-settings");
    if (link) link.classList.add("active");
    loadAdminSettingsView();
  } else if (viewName === "admin-audit") {
    const link = document.getElementById("nav-admin-audit");
    if (link) link.classList.add("active");
    loadAuditLogs();
  } else if (viewName === "teacher-dashboard") {
    const link = document.getElementById("side-teacher-dash");
    if (link) link.classList.add("active");
    loadTeacherDashboard();
  } else if (viewName === "teacher-students") {
    const link = document.getElementById("side-teacher-students");
    if (link) link.classList.add("active");
    loadTeacherStudents();
  } else if (viewName === "teacher-academic") {
    const link = document.getElementById("side-teacher-academic");
    if (link) link.classList.add("active");
    loadTeacherAcademicView();
  } else if (viewName === "teacher-wellbeing") {
    const link = document.getElementById("side-teacher-wellbeing");
    if (link) link.classList.add("active");
    loadTeacherWellbeingView();
  } else if (viewName === "teacher-analytics") {
    const link = document.getElementById("side-teacher-analytics");
    if (link) link.classList.add("active");
    loadTeacherAnalyticsView();
  } else if (viewName === "teacher-reports") {
    const link = document.getElementById("side-teacher-reports");
    if (link) link.classList.add("active");
    loadTeacherReportsView();
  } else if (viewName === "teacher-alerts") {
    const link = document.getElementById("side-teacher-alerts");
    if (link) link.classList.add("active");
    loadTeacherAlerts();
  } else if (viewName === "teacher-settings") {
    const link = document.getElementById("side-teacher-settings");
    if (link) link.classList.add("active");
    loadTeacherSettingsView();
  } else if (viewName === "student-portal") {
    const link = document.getElementById("nav-student-dash");
    if (link) link.classList.add("active");
    loadStudentPortal();
  }
}

function toggleTeacherSidebarMobile() {
  const sb = document.getElementById("teacher-sidebar");
  if (sb) sb.classList.toggle("open");
}

function closeTeacherSidebarMobile() {
  const sb = document.getElementById("teacher-sidebar");
  if (sb) sb.classList.remove("open");
}

function updateNavForUser() {
  document.getElementById("nav-links-admin").style.display = "none";
  document.getElementById("nav-links-teacher").style.display = "none";
  document.getElementById("nav-links-student").style.display = "none";

  if (!currentUser) return;

  const roleDisplay = document.getElementById("user-role-badge");
  const nameDisplay = document.getElementById("user-name-display");
  const iconDisplay = document.getElementById("user-role-icon");
  const subtitleDisplay = document.getElementById("nav-portal-subtitle");

  nameDisplay.textContent = currentUser.full_name || currentUser.username || "User";
  const topbarName = document.getElementById("teacher-topbar-name");
  if (topbarName) topbarName.textContent = currentUser.full_name || "Educator";

  if (currentUser.role === "admin") {
    document.getElementById("nav-links-admin").style.display = "flex";
    roleDisplay.textContent = "Admin";
    roleDisplay.className = "badge badge-neutral";
    iconDisplay.textContent = "⚙️";
    subtitleDisplay.textContent = "Administrator Portal";
  } else if (currentUser.role === "student") {
    document.getElementById("nav-links-student").style.display = "flex";
    roleDisplay.textContent = "Student";
    roleDisplay.className = "badge badge-green";
    iconDisplay.textContent = "🎓";
    subtitleDisplay.textContent = "Student Reflection Space";
  } else {
    document.getElementById("nav-links-teacher").style.display = "flex";
    roleDisplay.textContent = "Teacher";
    roleDisplay.className = "badge badge-primary";
    iconDisplay.textContent = "👩‍🏫";
    subtitleDisplay.textContent = "Educator Portal";
  }
}

// ─────────────────────────────────────────────
//  Authentication Handlers
// ─────────────────────────────────────────────

function selectLoginAction(action) {
  document.getElementById("tab-action-signin").classList.toggle("active", action === "signin");
  document.getElementById("tab-action-create").classList.toggle("active", action === "create");
  document.getElementById("login-signin-panel").style.display = action === "signin" ? "block" : "none";
  document.getElementById("login-create-panel").style.display = action === "create" ? "block" : "none";
}

function openForgotPasswordModal() {
  document.getElementById("forgot-identifier").value = "";
  const message = document.getElementById("forgot-password-message");
  message.style.display = "none";
  document.getElementById("modal-forgot-password").style.display = "flex";
}

function closeForgotPasswordModal() {
  document.getElementById("modal-forgot-password").style.display = "none";
}

async function handleForgotPassword(e) {
  e.preventDefault();
  const identifier = document.getElementById("forgot-identifier").value.trim();
  const message = document.getElementById("forgot-password-message");
  try {
    const res = await apiFetch("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ identifier })
    });
    message.className = "alert-box";
    message.textContent = res.message;
    message.style.display = "block";
  } catch (err) {
    message.className = "alert-box alert-urgent";
    message.textContent = err.message;
    message.style.display = "block";
  }
}

function selectLoginPortal(portal) {
  document.getElementById("tab-portal-teacher").classList.remove("active");
  document.getElementById("tab-portal-student").classList.remove("active");
  document.getElementById("tab-portal-admin").classList.remove("active");

  const tabBtn = document.getElementById(`tab-portal-${portal}`);
  if (tabBtn) tabBtn.classList.add("active");

  document.getElementById("login-portal").value = portal;
  const labelEl = document.getElementById("login-identifier-label");
  const inputEl = document.getElementById("login-identifier");
  const hintEl = document.getElementById("login-identifier-hint");
  const submitBtn = document.getElementById("login-submit-btn");
  const errorBox = document.getElementById("login-error");
  errorBox.style.display = "none";

  if (portal === "student") {
    labelEl.textContent = "Student Username";
    inputEl.placeholder = "e.g. maya9a";
    hintEl.style.display = "block";
    submitBtn.textContent = "Sign In as Student →";
  } else if (portal === "admin") {
    labelEl.textContent = "Administrator Email Address";
    inputEl.placeholder = "admin@school.edu";
    hintEl.style.display = "none";
    submitBtn.textContent = "Sign In as Administrator →";
  } else {
    labelEl.textContent = "Educator Email Address";
    inputEl.placeholder = "teacher@school.edu";
    hintEl.style.display = "none";
    submitBtn.textContent = "Sign In as Educator →";
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const errorBox = document.getElementById("login-error");
  errorBox.style.display = "none";

  const portal = document.getElementById("login-portal").value;
  const identifier = document.getElementById("login-identifier").value.trim();
  const password = document.getElementById("login-password").value;

  try {
    const res = await apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password, portal })
    });

    authToken = res.access_token;
    currentUser = res.user;

    document.getElementById("login-password").value = "";
    updateNavForUser();

    // Check if mandatory password change is required
    if (currentUser.must_change_password) {
      document.getElementById("modal-force-change-password").style.display = "flex";
      return;
    }

    navigateHome();
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.style.display = "block";
  }
}

async function handleForceChangePassword(e) {
  e.preventDefault();
  const newPwd = document.getElementById("force-new-password").value;
  const confirmPwd = document.getElementById("force-confirm-password").value;
  const errBox = document.getElementById("force-password-error");
  errBox.style.display = "none";

  if (newPwd !== confirmPwd) {
    errBox.textContent = "New passwords do not match.";
    errBox.style.display = "block";
    return;
  }

  try {
    await apiFetch("/api/auth/force-change-password", {
      method: "POST",
      body: JSON.stringify({ new_password: newPwd })
    });
    document.getElementById("modal-force-change-password").style.display = "none";
    currentUser.must_change_password = 0;
    navigateHome();
  } catch (err) {
    errBox.textContent = err.message;
    errBox.style.display = "block";
  }
}

function logout() {
  authToken = null;
  currentUser = null;
  activeAdaptiveSessionId = null;
  currentQuestionData = null;
  isClassroomDeviceSession = false;
  const overlay = document.getElementById("checkin-overlay");
  if (overlay) overlay.style.display = "none";
  const pinModal = document.getElementById("modal-pin-prompt");
  if (pinModal) pinModal.style.display = "none";
  document.getElementById("login-identifier").value = "";
  document.getElementById("login-password").value = "";
  navigate("login");
}

function openChangePasswordModal() {
  document.getElementById("change-current-password").value = "";
  document.getElementById("change-new-password").value = "";
  document.getElementById("change-password-error").style.display = "none";
  document.getElementById("modal-change-password").style.display = "flex";
}

function closeChangePasswordModal() {
  document.getElementById("modal-change-password").style.display = "none";
}

async function handleChangePassword(e) {
  e.preventDefault();
  const current_password = document.getElementById("change-current-password").value;
  const new_password = document.getElementById("change-new-password").value;
  const errorBox = document.getElementById("change-password-error");
  errorBox.style.display = "none";

  try {
    await apiFetch("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password })
    });
    closeChangePasswordModal();
    alert("Password updated successfully.");
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.style.display = "block";
  }
}

// ─────────────────────────────────────────────
//  Admin Management (Teachers, Students, Assignments, Settings)
// ─────────────────────────────────────────────

let adminTeachersList = [];
let adminStudentsList = [];

async function loadAdminDashboard() {
  try {
    const data = await apiFetch("/api/dashboard");
    document.getElementById("admin-stat-teachers").textContent = data.total_teachers;
    document.getElementById("admin-stat-students").textContent = data.total_students;
    document.getElementById("admin-stat-classes").textContent = `${data.total_classes} classes enrolled`;

    const assignedCount = data.total_students - (data.unassigned_students || 0);
    document.getElementById("admin-stat-assigned").textContent = `${assignedCount} / ${data.unassigned_students || 0}`;
    document.getElementById("admin-stat-assigned-sub").textContent = `${data.unassigned_students || 0} unassigned`;

    document.getElementById("admin-stat-checkins").textContent = data.total_checkins;
    document.getElementById("admin-stat-alerts-sub").textContent = `${data.open_alerts_count} open alerts`;

    // Aggregated Well-being distribution (Admin sees aggregated numbers only)
    const dist = data.wellbeing_distribution || {};
    document.getElementById("admin-dist-well").textContent = dist["Doing Well"] || dist["Thriving"] || 0;
    document.getElementById("admin-dist-moderate").textContent = dist["Moderate Concern"] || dist["Doing okay"] || 0;
    document.getElementById("admin-dist-attention").textContent = dist["Needs Attention"] || dist["May benefit from support"] || 0;
    document.getElementById("admin-dist-nodata").textContent = dist["No data"] || 0;
  } catch (err) {
    console.error("Error loading admin dashboard:", err);
  }
}

async function loadAdminTeachers() {
  try {
    adminTeachersList = await apiFetch("/api/admin/teachers");
    renderAdminTeachers(adminTeachersList);
  } catch (err) {
    console.error("Error loading teachers:", err);
  }
}

function renderAdminTeachers(teachers) {
  const tbody = document.getElementById("admin-teachers-table-body");
  const emptyBox = document.getElementById("admin-teachers-empty");
  const tableWrap = document.getElementById("admin-teachers-table-wrap");

  if (!teachers || teachers.length === 0) {
    emptyBox.style.display = "block";
    tableWrap.style.display = "none";
    return;
  }

  emptyBox.style.display = "none";
  tableWrap.style.display = "block";

  tbody.innerHTML = teachers.map(t => `
    <tr>
      <td>
        <div style="font-weight: 600; color: var(--text-main);">${escapeHtml(t.full_name)}</div>
        <div style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(t.email)}</div>
      </td>
      <td>
        <span class="badge badge-neutral">${escapeHtml(t.assigned_classes || "None")}</span>
      </td>
      <td>
        <span style="font-family: monospace; font-size: 0.9rem;">${escapeHtml(t.check_in_pin || "1234")}</span>
      </td>
      <td><strong>${t.student_count || 0}</strong> assigned</td>
      <td>
        <span class="badge ${t.is_active ? 'badge-green' : 'badge-neutral'}">
          ${t.is_active ? 'Active' : 'Inactive'}
        </span>
      </td>
      <td>
        <div style="display: flex; gap: 0.35rem;">
          <button class="btn btn-outline btn-sm" onclick="editTeacher(${t.id})">Edit</button>
          <button class="btn btn-outline btn-sm" onclick="openResetPasswordModal(${t.id}, 'teacher', '${escapeHtml(t.full_name)}')">Reset Pwd</button>
          <button class="btn btn-outline btn-sm" onclick="toggleTeacherActive(${t.id})">
            ${t.is_active ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      </td>
    </tr>
  `).join("");
}

function filterAdminTeachers() {
  const q = document.getElementById("admin-teacher-search").value.toLowerCase();
  const filtered = adminTeachersList.filter(t =>
    t.full_name.toLowerCase().includes(q) || t.email.toLowerCase().includes(q)
  );
  renderAdminTeachers(filtered);
}

function openAddTeacherModal() {
  document.getElementById("modal-teacher-title").textContent = "Add Teacher Account";
  document.getElementById("teacher-form-id").value = "";
  document.getElementById("teacher-form-name").value = "";
  document.getElementById("teacher-form-email").value = "";
  document.getElementById("teacher-form-password").value = "";
  document.getElementById("teacher-password-group").style.display = "block";
  document.getElementById("teacher-form-classes").value = "";
  document.getElementById("teacher-form-pin").value = "1234";
  document.getElementById("modal-teacher").style.display = "flex";
}

function editTeacher(id) {
  const t = adminTeachersList.find(x => x.id === id);
  if (!t) return;
  document.getElementById("modal-teacher-title").textContent = "Edit Teacher Account";
  document.getElementById("teacher-form-id").value = t.id;
  document.getElementById("teacher-form-name").value = t.full_name;
  document.getElementById("teacher-form-email").value = t.email;
  document.getElementById("teacher-password-group").style.display = "none";
  document.getElementById("teacher-form-classes").value = t.assigned_classes || "";
  document.getElementById("teacher-form-pin").value = t.check_in_pin || "1234";
  document.getElementById("modal-teacher").style.display = "flex";
}

function closeTeacherModal() {
  document.getElementById("modal-teacher").style.display = "none";
}

async function saveTeacher(e) {
  e.preventDefault();
  const id = document.getElementById("teacher-form-id").value;
  const full_name = document.getElementById("teacher-form-name").value.trim();
  const email = document.getElementById("teacher-form-email").value.trim();
  const assigned_classes = document.getElementById("teacher-form-classes").value.trim();
  const check_in_pin = document.getElementById("teacher-form-pin").value.trim();

  try {
    if (id) {
      await apiFetch(`/api/admin/teachers/${id}`, {
        method: "PUT",
        body: JSON.stringify({ full_name, email, assigned_classes, check_in_pin, is_active: true })
      });
    } else {
      const password = document.getElementById("teacher-form-password").value;
      await apiFetch("/api/admin/teachers", {
        method: "POST",
        body: JSON.stringify({ full_name, email, password, assigned_classes, check_in_pin })
      });
    }
    closeTeacherModal();
    loadAdminTeachers();
  } catch (err) {
    alert(err.message);
  }
}

async function toggleTeacherActive(id) {
  try {
    await apiFetch(`/api/admin/teachers/${id}/toggle-status`, { method: "POST" });
    loadAdminTeachers();
  } catch (err) {
    alert(err.message);
  }
}

async function loadAdminStudents() {
  try {
    adminStudentsList = await apiFetch("/api/admin/students");
    updateAdminClassFilterOptions();
    renderAdminStudents(adminStudentsList);
  } catch (err) {
    console.error("Error loading students:", err);
  }
}

function updateAdminClassFilterOptions() {
  const classes = Array.from(new Set(adminStudentsList.map(s => s.class_name).filter(Boolean))).sort();
  const sel = document.getElementById("admin-student-class-filter");
  if (!sel) return;
  const currentVal = sel.value;
  sel.innerHTML = `<option value="">All Classes</option>` +
    classes.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  sel.value = currentVal;
}

function renderAdminStudents(students) {
  const tbody = document.getElementById("admin-students-table-body");
  const emptyBox = document.getElementById("admin-students-empty");
  const tableWrap = document.getElementById("admin-students-table-wrap");

  if (!students || students.length === 0) {
    emptyBox.style.display = "block";
    tableWrap.style.display = "none";
    return;
  }

  emptyBox.style.display = "none";
  tableWrap.style.display = "block";

  tbody.innerHTML = students.map(s => `
    <tr>
      <td>
        <div style="font-weight: 600; color: var(--text-main);">${escapeHtml(s.name)}</div>
      </td>
      <td><strong>${escapeHtml(s.roll_number || "—")}</strong></td>
      <td><span class="badge badge-neutral">${escapeHtml(s.class_name)}</span></td>
      <td>
        ${s.teacher_name ? `<span style="color: var(--primary); font-weight: 500;">${escapeHtml(s.teacher_name)}</span>` : `<span style="color: var(--status-coral); font-size: 0.8rem;">⚠️ Unassigned</span>`}
      </td>
      <td>
        ${s.student_username ? `<code style="font-family: monospace;">${escapeHtml(s.student_username)}</code>` : `<span style="color: var(--text-dim); font-size: 0.8rem;">No login</span>`}
      </td>
      <td><span style="font-size: 0.82rem; color: var(--text-muted);">${escapeHtml(s.guardian_contact)}</span></td>
      <td>
        <span class="badge ${s.user_active ? 'badge-green' : 'badge-neutral'}">
          ${s.user_active ? 'Active' : 'Inactive'}
        </span>
      </td>
      <td>
        <div style="display: flex; gap: 0.35rem;">
          <button class="btn btn-outline btn-sm" onclick="editAdminStudent(${s.id})">Edit</button>
          ${s.user_id ? `<button class="btn btn-outline btn-sm" onclick="openResetPasswordModal(${s.id}, 'student', '${escapeHtml(s.name)}')">Reset Pwd</button>` : ''}
          ${s.user_id ? `<button class="btn btn-outline btn-sm" onclick="toggleAdminStudentActive(${s.id})">${s.user_active ? 'Deactivate' : 'Activate'}</button>` : ''}
        </div>
      </td>
    </tr>
  `).join("");
}

function filterAdminStudents() {
  const q = document.getElementById("admin-student-search").value.toLowerCase();
  const classFilter = document.getElementById("admin-student-class-filter").value;
  const filtered = adminStudentsList.filter(s => {
    const matchesQ = s.name.toLowerCase().includes(q) || (s.roll_number && s.roll_number.toLowerCase().includes(q));
    const matchesClass = !classFilter || s.class_name === classFilter;
    return matchesQ && matchesClass;
  });
  renderAdminStudents(filtered);
}

async function populateTeacherDropdown(selectElementId, selectedTeacherId = null) {
  const sel = document.getElementById(selectElementId);
  if (!sel) return;
  try {
    const teachers = await apiFetch("/api/admin/teachers");
    sel.innerHTML = `<option value="">None (Unassigned)</option>` +
      teachers.filter(t => t.is_active).map(t =>
        `<option value="${t.id}" ${t.id === selectedTeacherId ? 'selected' : ''}>${escapeHtml(t.full_name)} (${escapeHtml(t.assigned_classes || 'All')})</option>`
      ).join("");
  } catch (err) {
    console.error("Error fetching teachers for dropdown:", err);
  }
}

async function openAdminAddStudentModal() {
  document.getElementById("modal-admin-student-title").textContent = "Enroll Student";
  document.getElementById("admin-student-form-id").value = "";
  document.getElementById("admin-student-form-name").value = "";
  document.getElementById("admin-student-form-roll").value = "";
  document.getElementById("admin-student-form-usn").value = "";
  document.getElementById("admin-student-form-class").value = "";
  document.getElementById("admin-student-form-guardian").value = "";
  document.getElementById("admin-student-form-contact").value = "";
  document.getElementById("admin-student-form-consent").checked = true;
  document.getElementById("admin-student-form-username").value = "";
  document.getElementById("admin-student-form-password").value = "";
  document.getElementById("admin-student-password-group").style.display = "block";
  await populateTeacherDropdown("admin-student-form-teacher");
  document.getElementById("modal-admin-student").style.display = "flex";
}

async function editAdminStudent(id) {
  const s = adminStudentsList.find(x => x.id === id);
  if (!s) return;
  document.getElementById("modal-admin-student-title").textContent = "Edit Student";
  document.getElementById("admin-student-form-id").value = s.id;
  document.getElementById("admin-student-form-name").value = s.name;
  document.getElementById("admin-student-form-roll").value = s.roll_number || "";
  document.getElementById("admin-student-form-usn").value = s.usn || "";
  document.getElementById("admin-student-form-class").value = s.class_name;
  document.getElementById("admin-student-form-guardian").value = s.guardian_name;
  document.getElementById("admin-student-form-contact").value = s.guardian_contact;
  document.getElementById("admin-student-form-consent").checked = Boolean(s.consent_given);
  document.getElementById("admin-student-form-username").value = s.student_username || "";
  document.getElementById("admin-student-password-group").style.display = "none";
  await populateTeacherDropdown("admin-student-form-teacher", s.assigned_teacher_id);
  document.getElementById("modal-admin-student").style.display = "flex";
}

function closeAdminStudentModal() {
  document.getElementById("modal-admin-student").style.display = "none";
}

async function saveAdminStudent(e) {
  e.preventDefault();
  const id = document.getElementById("admin-student-form-id").value;
  const name = document.getElementById("admin-student-form-name").value.trim();
  const roll_number = document.getElementById("admin-student-form-roll").value.trim();
  const usn = document.getElementById("admin-student-form-usn").value.trim();
  const class_name = document.getElementById("admin-student-form-class").value.trim();
  const assigned_teacher_id = document.getElementById("admin-student-form-teacher").value || null;
  const guardian_name = document.getElementById("admin-student-form-guardian").value.trim();
  const guardian_contact = document.getElementById("admin-student-form-contact").value.trim();
  const consent_given = document.getElementById("admin-student-form-consent").checked;
  const username = document.getElementById("admin-student-form-username").value.trim();

  try {
    if (id) {
      await apiFetch(`/api/admin/students/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          name, roll_number, usn, class_name, assigned_teacher_id: assigned_teacher_id ? parseInt(assigned_teacher_id) : null,
          guardian_name, guardian_contact, consent_given, username: username || null
        })
      });
    } else {
      const password = document.getElementById("admin-student-form-password").value;
      await apiFetch("/api/admin/students", {
        method: "POST",
        body: JSON.stringify({
          name, roll_number, usn, class_name, assigned_teacher_id: assigned_teacher_id ? parseInt(assigned_teacher_id) : null,
          guardian_name, guardian_contact, consent_given, username: username || null, password: password || null
        })
      });
    }
    closeAdminStudentModal();
    loadAdminStudents();
  } catch (err) {
    alert(err.message);
  }
}

async function toggleAdminStudentActive(id) {
  try {
    await apiFetch(`/api/admin/students/${id}/toggle-status`, { method: "POST" });
    loadAdminStudents();
  } catch (err) {
    alert(err.message);
  }
}

// ─────────────────────────────────────────────
//  Assignments & Bulk Reassignment
// ─────────────────────────────────────────────

async function loadAdminAssignmentsView() {
  try {
    const unassigned = await apiFetch("/api/admin/unassigned-students");
    document.getElementById("unassigned-count-badge").textContent = unassigned.length;
    const container = document.getElementById("unassigned-students-list");
    if (unassigned.length === 0) {
      container.innerHTML = `<div class="empty-state-box" style="margin: 0;">All enrolled students have an assigned primary mentor!</div>`;
    } else {
      container.innerHTML = unassigned.map(s => `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.65rem 0; border-bottom: 1px solid var(--border-color);">
          <div>
            <div style="font-weight: 600;">${escapeHtml(s.name)} (Roll ${escapeHtml(s.roll_number || '—')})</div>
            <div style="font-size: 0.78rem; color: var(--text-muted);">${escapeHtml(s.class_name)}</div>
          </div>
          <button class="btn btn-outline btn-sm" onclick="editAdminStudent(${s.id})">Assign Mentor</button>
        </div>
      `).join("");
    }

    // Teacher workload
    const teachers = await apiFetch("/api/admin/teachers");
    const workloadContainer = document.getElementById("teacher-workload-list");
    workloadContainer.innerHTML = teachers.map(t => `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.65rem 0; border-bottom: 1px solid var(--border-color);">
        <div>
          <div style="font-weight: 600;">${escapeHtml(t.full_name)}</div>
          <div style="font-size: 0.78rem; color: var(--text-muted);">${escapeHtml(t.assigned_classes || 'All classes')}</div>
        </div>
        <span class="badge ${t.student_count > 0 ? 'badge-primary' : 'badge-neutral'}">${t.student_count || 0} mentees</span>
      </div>
    `).join("");
  } catch (err) {
    console.error("Error loading assignments view:", err);
  }
}

async function openBulkAssignModal() {
  await populateTeacherDropdown("bulk-assign-teacher-select");
  const students = await apiFetch("/api/admin/students");
  const container = document.getElementById("bulk-students-checkboxes");
  container.innerHTML = students.map(s => `
    <label class="form-checkbox" style="display: flex; justify-content: space-between; padding: 0.35rem 0; font-size: 0.85rem;">
      <span>
        <input type="checkbox" name="bulk-student-select" value="${s.id}">
        <strong>${escapeHtml(s.name)}</strong> (${escapeHtml(s.class_name)})
      </span>
      <span style="color: var(--text-dim); font-size: 0.75rem;">Current: ${escapeHtml(s.teacher_name || 'Unassigned')}</span>
    </label>
  `).join("");
  document.getElementById("bulk-assign-reason").value = "";
  document.getElementById("modal-bulk-assign").style.display = "flex";
}

function closeBulkAssignModal() {
  document.getElementById("modal-bulk-assign").style.display = "none";
}

async function handleBulkAssignSubmit(e) {
  e.preventDefault();
  const teacherId = document.getElementById("bulk-assign-teacher-select").value;
  if (!teacherId) {
    alert("Please select a target mentor teacher.");
    return;
  }
  const checked = Array.from(document.querySelectorAll("input[name='bulk-student-select']:checked"))
    .map(el => parseInt(el.value));
  if (checked.length === 0) {
    alert("Please select at least one student to assign.");
    return;
  }
  const reason = document.getElementById("bulk-assign-reason").value.trim();

  try {
    await apiFetch("/api/admin/assignments/bulk", {
      method: "POST",
      body: JSON.stringify({
        teacher_id: parseInt(teacherId),
        student_ids: checked,
        reason
      })
    });
    closeBulkAssignModal();
    alert(`Successfully assigned ${checked.length} students.`);
    loadAdminAssignmentsView();
  } catch (err) {
    alert(err.message);
  }
}

async function loadAssignmentHistoryModal() {
  try {
    const history = await apiFetch("/api/admin/assignment-history");
    const tbody = document.getElementById("assignment-history-body");
    if (history.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No assignment changes recorded yet.</td></tr>`;
    } else {
      tbody.innerHTML = history.map(h => `
        <tr>
          <td><span style="font-size: 0.82rem;">${formatDate(h.changed_at)}</span></td>
          <td><strong>${escapeHtml(h.student_name)}</strong></td>
          <td>${escapeHtml(h.old_teacher_name || '—')}</td>
          <td><span style="color: var(--primary); font-weight: 500;">${escapeHtml(h.new_teacher_name || '—')}</span></td>
          <td><span style="font-size: 0.82rem; color: var(--text-muted);">${escapeHtml(h.reason || '—')}</span></td>
        </tr>
      `).join("");
    }
    document.getElementById("modal-assignment-history").style.display = "flex";
  } catch (err) {
    alert(err.message);
  }
}

function closeAssignmentHistoryModal() {
  document.getElementById("modal-assignment-history").style.display = "none";
}

// ─────────────────────────────────────────────
//  Admin Settings
// ─────────────────────────────────────────────

async function loadAdminSettingsView() {
  try {
    const settings = await apiFetch("/api/admin/settings");
    document.getElementById("set-sg-name").value = settings.safeguarding_contact_name || "";
    document.getElementById("set-sg-phone").value = settings.safeguarding_contact_phone || "";
    document.getElementById("set-sg-email").value = settings.safeguarding_contact_email || "";
    document.getElementById("set-reporting-window").value = settings.reporting_window_days || "30";
    document.getElementById("set-checkin-frequency").value = settings.checkin_frequency_days || "7";
  } catch (err) {
    console.error("Error loading settings:", err);
  }
}

async function handleSaveSettings(e) {
  e.preventDefault();
  const alertBox = document.getElementById("settings-alert");
  alertBox.style.display = "none";

  const safeguarding_contact_name = document.getElementById("set-sg-name").value.trim();
  const safeguarding_contact_phone = document.getElementById("set-sg-phone").value.trim();
  const safeguarding_contact_email = document.getElementById("set-sg-email").value.trim();
  const reporting_window_days = parseInt(document.getElementById("set-reporting-window").value) || 30;
  const checkin_frequency_days = parseInt(document.getElementById("set-checkin-frequency").value) || 7;

  try {
    await apiFetch("/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify({
        safeguarding_contact_name,
        safeguarding_contact_phone,
        safeguarding_contact_email,
        reporting_window_days,
        checkin_frequency_days
      })
    });
    alertBox.textContent = "Settings updated successfully.";
    alertBox.style.display = "block";
  } catch (err) {
    alert(err.message);
  }
}

// ─────────────────────────────────────────────
//  Teacher Dashboard, Academic, Well-being, Analytics & Reports
// ─────────────────────────────────────────────

function buildAnalyticsQuery(extraMonth = "") {
  const params = new URLSearchParams();
  if (teacherGlobalClass) params.set("class_name", teacherGlobalClass);
  if (teacherGlobalSemester) params.set("semester", teacherGlobalSemester);
  if (extraMonth) params.set("month", extraMonth);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function populateTeacherGlobalFilters(filters) {
  if (!filters) return;
  const classSel = document.getElementById("teacher-global-class-filter");
  if (classSel) {
    const prev = teacherGlobalClass;
    classSel.innerHTML = `<option value="">All Classes</option>` +
      (filters.classes || []).map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    classSel.value = prev;
  }
  const semSel = document.getElementById("teacher-global-semester-filter");
  if (semSel) {
    const prev = teacherGlobalSemester;
    semSel.innerHTML = `<option value="">All</option>` +
      (filters.semesters || []).map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
    semSel.value = prev;
  }
}

function onTeacherGlobalFilterChange() {
  const cSel = document.getElementById("teacher-global-class-filter");
  const sSel = document.getElementById("teacher-global-semester-filter");
  teacherGlobalClass = cSel ? cSel.value : "";
  teacherGlobalSemester = sSel ? sSel.value : "";

  if (currentView === "teacher-dashboard") loadTeacherDashboard();
  else if (currentView === "teacher-academic") loadTeacherAcademicView();
  else if (currentView === "teacher-wellbeing") loadTeacherWellbeingView();
  else if (currentView === "teacher-analytics") loadTeacherAnalyticsView();
  else if (currentView === "teacher-reports") loadTeacherReportsView();
  else if (currentView === "teacher-students") loadTeacherStudents();
}

function setCircularGauge(prefix, pct, statusLabel, ringColor) {
  const circle = document.getElementById(`${prefix}-ring-circle`);
  const emojiEl = document.getElementById(`${prefix}-ring-emoji`);
  const pctEl = document.getElementById(`${prefix}-ring-pct`);
  const statusEl = document.getElementById(`${prefix}-ring-status`);

  const circumference = 2 * Math.PI * 56; // r=56 => 351.86
  if (!circle || !pctEl || !statusEl) return;

  circle.classList.remove("ring-green", "ring-blue", "ring-orange", "ring-purple", "ring-neutral");

  if (pct === null || pct === undefined) {
    circle.style.strokeDashoffset = circumference.toFixed(2);
    circle.classList.add("ring-neutral");
    if (emojiEl) emojiEl.textContent = "🌱";
    pctEl.textContent = "—";
    statusEl.textContent = "Not enough data";
    return;
  }

  const clamped = Math.max(0, Math.min(100, pct));
  const offset = circumference * (1 - clamped / 100);
  circle.style.strokeDashoffset = offset.toFixed(2);

  if (ringColor === "green") {
    circle.classList.add("ring-green");
    if (emojiEl) emojiEl.textContent = "😊";
  } else if (ringColor === "blue") {
    circle.classList.add("ring-blue");
    if (emojiEl) emojiEl.textContent = "🙂";
  } else if (ringColor === "orange") {
    circle.classList.add("ring-orange");
    if (emojiEl) emojiEl.textContent = "🧡";
  } else {
    circle.classList.add("ring-neutral");
    if (emojiEl) emojiEl.textContent = "🌱";
  }

  pctEl.textContent = `${clamped}%`;
  statusEl.textContent = statusLabel || "Moderate";
}

function updateAlertBadges(openCount) {
  const sideBadge = document.getElementById("sidebar-alert-badge");
  const navBadge = document.getElementById("nav-alert-badge");
  [sideBadge, navBadge].forEach(el => {
    if (!el) return;
    if (openCount > 0) {
      el.textContent = openCount;
      el.style.display = "inline-block";
    } else {
      el.style.display = "none";
    }
  });
}

async function loadTeacherDashboard() {
  try {
    const analytics = await apiFetch(`/api/teacher/analytics${buildAnalyticsQuery()}`);
    latestTeacherAnalytics = analytics;
    populateTeacherGlobalFilters(analytics.filters);
    updateAlertBadges(analytics.open_alerts_count || 0);

    // 1. Summary KPI Cards
    document.getElementById("dash-total-students").textContent = analytics.total_students;
    document.getElementById("dash-class-average").textContent =
      analytics.avg_academic_pct !== null ? `${analytics.avg_academic_pct}%` : "Not enough data";
    if (analytics.avg_academic_pct === null) {
      document.getElementById("dash-class-average").style.fontSize = "1.1rem";
    } else {
      document.getElementById("dash-class-average").style.fontSize = "";
    }

    const acadDeltaEl = document.getElementById("dash-academic-delta");
    if (analytics.academic_delta_pct !== null && analytics.academic_delta_pct !== undefined) {
      const sign = analytics.academic_delta_pct >= 0 ? "↑ +" : "↓ ";
      acadDeltaEl.textContent = `${sign}${analytics.academic_delta_pct}%`;
      acadDeltaEl.className = `kpi-delta ${analytics.academic_delta_pct >= 0 ? "kpi-delta-up" : "kpi-delta-down"}`;
    } else {
      acadDeltaEl.textContent = "";
    }

    document.getElementById("dash-wellbeing-avg").textContent =
      analytics.avg_wellbeing_pct !== null ? `${analytics.avg_wellbeing_pct}%` : "Not enough data";
    if (analytics.avg_wellbeing_pct === null) {
      document.getElementById("dash-wellbeing-avg").style.fontSize = "1.1rem";
    } else {
      document.getElementById("dash-wellbeing-avg").style.fontSize = "";
    }

    const wbDeltaEl = document.getElementById("dash-wellbeing-delta");
    if (analytics.wellbeing_delta_pct !== null && analytics.wellbeing_delta_pct !== undefined) {
      const sign = analytics.wellbeing_delta_pct >= 0 ? "↑ +" : "↓ ";
      wbDeltaEl.textContent = `${sign}${analytics.wellbeing_delta_pct}%`;
      wbDeltaEl.className = `kpi-delta ${analytics.wellbeing_delta_pct >= 0 ? "kpi-delta-up" : "kpi-delta-down"}`;
    } else {
      wbDeltaEl.textContent = "";
    }

    document.getElementById("dash-open-alerts").textContent = analytics.students_requiring_attention_count || 0;

    // 2. Academic Performance Doughnut Card
    const acadDist = analytics.academic_distribution || {};
    const acadEmpty = document.getElementById("dash-acad-empty");
    const acadContent = document.getElementById("dash-acad-content");
    if (!acadDist.has_data) {
      acadEmpty.style.display = "block";
      acadContent.style.display = "none";
    } else {
      acadEmpty.style.display = "none";
      acadContent.style.display = "flex";
      document.getElementById("dash-acad-donut-pct").textContent = `${analytics.avg_academic_pct}%`;
      const pcts = acadDist.percentages || {};
      document.getElementById("acad-pct-excellent").textContent = `${pcts["Excellent"] || 0}%`;
      document.getElementById("acad-pct-good").textContent = `${pcts["Good"] || 0}%`;
      document.getElementById("acad-pct-average").textContent = `${pcts["Average"] || 0}%`;
      document.getElementById("acad-pct-attention").textContent = `${pcts["Needs Attention"] || 0}%`;
      academicDonutInstance = renderAcademicDoughnut("academicDistributionChart", acadDist.counts, academicDonutInstance);
    }

    // 3. Mental Health Progress Circular Gauge + Monthly Sparkline
    setCircularGauge("dash-wb", analytics.avg_wellbeing_pct, analytics.wellbeing_status, analytics.wellbeing_ring_color);
    const bubble = document.getElementById("dash-wb-bubble");
    if (analytics.avg_wellbeing_pct === null) {
      bubble.textContent = "Not enough check-in data yet. Encourage students to complete a Mental Health Check-In.";
    } else if (analytics.wellbeing_status === "Positive") {
      bubble.textContent = `Class well-being indicator is ${analytics.avg_wellbeing_pct}% (Positive). This reflects recent student check-ins — not a medical diagnosis.`;
    } else if (analytics.wellbeing_status === "Moderate") {
      bubble.textContent = `Class well-being indicator is ${analytics.avg_wellbeing_pct}% (Moderate). A caring classroom check-in can help students feel supported.`;
    } else {
      bubble.textContent = `Class well-being indicator is ${analytics.avg_wellbeing_pct}% (Needs Support). Please review flagged students for supportive follow-ups.`;
    }

    const wbTrend = analytics.monthly_wellbeing_trend || [];
    const sparkCanvas = document.getElementById("wellbeingTrendSparkline");
    const sparkEmpty = document.getElementById("dash-wb-spark-empty");
    if (!wbTrend.length) {
      if (sparkCanvas) sparkCanvas.style.display = "none";
      if (sparkEmpty) sparkEmpty.style.display = "block";
    } else {
      if (sparkCanvas) sparkCanvas.style.display = "block";
      if (sparkEmpty) sparkEmpty.style.display = "none";
      wbSparklineInstance = renderTrendChart(
        "wellbeingTrendSparkline",
        wbTrend.map(x => x.label),
        wbTrend.map(x => x.avg_pct),
        "Well-being %",
        "#8b5cf6",
        "rgba(139, 92, 246, 0.18)",
        wbSparklineInstance,
        true
      );
    }

    // 4. Students Requiring Attention Table
    renderAttentionTable(analytics.students_requiring_attention || []);

    // 5. Subject-wise Performance Bar Chart
    document.getElementById("dash-target-legend").textContent = `-- Target (${analytics.target_pct || 70}%)`;
    const subjPerf = analytics.subject_performance || [];
    const subjEmpty = document.getElementById("dash-subject-empty");
    const subjWrap = document.getElementById("dash-subject-chart-wrap");
    if (!subjPerf.length) {
      subjEmpty.style.display = "block";
      subjWrap.style.display = "none";
    } else {
      subjEmpty.style.display = "none";
      subjWrap.style.display = "block";
      subjectBarInstance = renderSubjectBarChart(
        "subjectPerformanceChart",
        subjPerf,
        analytics.target_pct || 70,
        subjectBarInstance
      );
    }
  } catch (err) {
    console.error("Error loading teacher dashboard:", err);
  }
}

function renderAcademicDoughnut(canvasId, counts, existingInstance) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return existingInstance;
  if (existingInstance) existingInstance.destroy();

  const dataVals = [
    counts["Excellent"] || 0,
    counts["Good"] || 0,
    counts["Average"] || 0,
    counts["Needs Attention"] || 0
  ];

  return new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: ["Excellent (90-100%)", "Good (70-89%)", "Average (50-69%)", "Needs Attention (<50%)"],
      datasets: [{
        data: dataVals,
        backgroundColor: ["#10b981", "#3b82f6", "#f59e0b", "#ef4444"],
        borderWidth: 0,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "72%",
      plugins: {
        legend: { display: false }
      }
    }
  });
}

function renderSubjectBarChart(canvasId, subjectPerf, targetPct, existingInstance) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return existingInstance;
  if (existingInstance) existingInstance.destroy();

  const labels = subjectPerf.map(s => s.subject);
  const values = subjectPerf.map(s => s.avg_pct);
  const targetLine = labels.map(() => targetPct);

  return new Chart(ctx, {
    data: {
      labels,
      datasets: [
        {
          type: "bar",
          label: "Class Avg (%)",
          data: values,
          backgroundColor: "#3b82f6",
          borderRadius: 6,
          barPercentage: 0.55
        },
        {
          type: "line",
          label: `Target (${targetPct}%)`,
          data: targetLine,
          borderColor: "rgba(226, 232, 240, 0.75)",
          borderWidth: 1.5,
          borderDash: [6, 5],
          pointRadius: 0,
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          ticks: { stepSize: 25, color: "#94a3b8", callback: v => `${v}%` },
          grid: { color: "rgba(255,255,255,0.06)" }
        },
        x: {
          ticks: { color: "#cbd5e1" },
          grid: { display: false }
        }
      }
    }
  });
}

function renderTrendChart(canvasId, labels, values, label, strokeColor, fillColor, existingInstance, compact = false) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return existingInstance;
  if (existingInstance) existingInstance.destroy();

  return new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label,
        data: values,
        borderColor: strokeColor,
        backgroundColor: fillColor,
        borderWidth: 2.5,
        pointRadius: compact ? 3 : 4,
        pointBackgroundColor: strokeColor,
        fill: true,
        tension: 0.35
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          display: !compact,
          ticks: { color: "#94a3b8", callback: v => `${v}%` },
          grid: { color: "rgba(255,255,255,0.06)" }
        },
        x: {
          ticks: { color: "#94a3b8", font: { size: compact ? 10 : 11 } },
          grid: { display: false }
        }
      }
    }
  });
}

function renderAttentionTable(students) {
  const tbody = document.getElementById("attention-table-body");
  const emptyEl = document.getElementById("attention-list-empty");
  const tableWrap = document.getElementById("attention-table-wrap");
  const badge = document.getElementById("attention-count-badge");

  if (badge) badge.textContent = `${students.length}`;

  if (!students || students.length === 0) {
    if (emptyEl) emptyEl.style.display = "block";
    if (tableWrap) tableWrap.style.display = "none";
    if (tbody) tbody.innerHTML = "";
    return;
  }

  if (emptyEl) emptyEl.style.display = "none";
  if (tableWrap) tableWrap.style.display = "block";

  tbody.innerHTML = students.map(s => `
    <tr>
      <td>
        <div style="font-weight: 600; color: #f8fafc;">${escapeHtml(s.name)}</div>
        <div style="font-size: 0.74rem; color: #94a3b8;">${escapeHtml((s.reasons || []).slice(0, 1).join(""))}</div>
      </td>
      <td><code style="font-size: 0.8rem; color: #cbd5e1;">${escapeHtml(s.usn || "—")}</code></td>
      <td>
        <span class="badge ${s.academic_badge || 'badge-neutral'}">
          ${escapeHtml(s.academic_status || "No data")}
        </span>
      </td>
      <td>
        <span class="badge ${s.wellbeing_badge || 'badge-neutral'}">
          ${escapeHtml(s.wellbeing_status || "Not enough data")}
        </span>
      </td>
      <td><span style="font-size: 0.78rem; color: #94a3b8;">${formatDate(s.last_updated)}</span></td>
      <td>
        <button class="btn btn-primary btn-sm" onclick="openStudentProfile(${s.id})">View</button>
      </td>
    </tr>
  `).join("");
}

// ─────────────────────────────────────────────
//  Dedicated Sub-Views: Academic, Well-being, Analytics, Reports, Settings
// ─────────────────────────────────────────────

async function loadTeacherAcademicView() {
  try {
    const analytics = await apiFetch(`/api/teacher/analytics${buildAnalyticsQuery()}`);
    latestTeacherAnalytics = analytics;
    populateTeacherGlobalFilters(analytics.filters);

    const acad = analytics.academic_distribution || {};
    document.getElementById("acad-page-avg").textContent =
      analytics.avg_academic_pct !== null ? `${analytics.avg_academic_pct}%` : "Not enough data";
    const pcts = acad.percentages || {};
    document.getElementById("acad-page-top").textContent =
      acad.has_data ? `${Math.round((pcts["Excellent"] || 0) + (pcts["Good"] || 0))}%` : "—";
    if (acad.previous_avg_pct !== null && acad.current_avg_pct !== null) {
      document.getElementById("acad-page-comparison").textContent = `${acad.previous_avg_pct}% → ${acad.current_avg_pct}%`;
    } else {
      document.getElementById("acad-page-comparison").textContent = "Not enough history";
    }
    document.getElementById("acad-page-attn-count").textContent = (acad.counts && acad.counts["Needs Attention"]) || 0;

    const donutEmpty = document.getElementById("acad-page-donut-empty");
    const donutWrap = document.getElementById("acad-page-donut-wrap");
    if (!acad.has_data) {
      donutEmpty.style.display = "block";
      donutWrap.style.display = "none";
    } else {
      donutEmpty.style.display = "none";
      donutWrap.style.display = "flex";
      document.getElementById("acad-page-donut-center").textContent = `${analytics.avg_academic_pct}%`;
      document.getElementById("acad-page-legend").innerHTML = [
        ["Excellent (90–100%)", "#10b981", pcts["Excellent"] || 0, acad.counts["Excellent"] || 0],
        ["Good (70–89%)", "#3b82f6", pcts["Good"] || 0, acad.counts["Good"] || 0],
        ["Average (50–69%)", "#f59e0b", pcts["Average"] || 0, acad.counts["Average"] || 0],
        ["Needs Attention (<50%)", "#ef4444", pcts["Needs Attention"] || 0, acad.counts["Needs Attention"] || 0]
      ].map(([lbl, col, pct, cnt]) => `
        <div class="acad-legend-item">
          <span class="acad-legend-left"><span class="legend-dot" style="background: ${col};"></span> ${lbl}</span>
          <strong>${cnt} (${pct}%)</strong>
        </div>
      `).join("");
      academicPageDonutInstance = renderAcademicDoughnut("academicPageDonutChart", acad.counts, academicPageDonutInstance);
    }

    const subjEmpty = document.getElementById("acad-page-subject-empty");
    const subjWrap = document.getElementById("acad-page-subject-wrap");
    if (!analytics.subject_performance || !analytics.subject_performance.length) {
      subjEmpty.style.display = "block";
      subjWrap.style.display = "none";
    } else {
      subjEmpty.style.display = "none";
      subjWrap.style.display = "block";
      academicPageSubjectInstance = renderSubjectBarChart(
        "academicPageSubjectChart",
        analytics.subject_performance,
        analytics.target_pct || 70,
        academicPageSubjectInstance
      );
    }

    const tbody = document.getElementById("acad-page-students-body");
    const rows = analytics.student_summaries || [];
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No students assigned yet.</td></tr>`;
    } else {
      tbody.innerHTML = rows.map(s => `
        <tr>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td><code>${escapeHtml(s.usn || "—")}</code></td>
          <td><span class="badge badge-neutral">${escapeHtml(s.class_name)}</span></td>
          <td><strong>${s.academic_avg !== null ? `${s.academic_avg}%` : "Not enough data"}</strong></td>
          <td><span class="badge ${s.academic_badge}">${escapeHtml(s.academic_status)}</span></td>
          <td>${s.attendance_pct !== null ? `${s.attendance_pct}%` : "—"}</td>
          <td><button class="btn btn-outline btn-sm" onclick="openStudentProfile(${s.id})">View Profile →</button></td>
        </tr>
      `).join("");
    }
  } catch (err) {
    console.error("Error loading Academic Performance view:", err);
  }
}

async function loadTeacherWellbeingView() {
  try {
    const [analytics, dash] = await Promise.all([
      apiFetch(`/api/teacher/analytics${buildAnalyticsQuery()}`),
      apiFetch("/api/dashboard")
    ]);
    latestTeacherAnalytics = analytics;
    populateTeacherGlobalFilters(analytics.filters);

    setCircularGauge("wb-page", analytics.avg_wellbeing_pct, analytics.wellbeing_status, analytics.wellbeing_ring_color);

    const wb = analytics.wellbeing_distribution || {};
    const counts = wb.counts || {};
    const pcts = wb.percentages || {};
    document.getElementById("wb-count-positive").textContent = `${counts["Positive"] || 0} (${pcts["Positive"] || 0}%)`;
    document.getElementById("wb-count-moderate").textContent = `${counts["Moderate"] || 0} (${pcts["Moderate"] || 0}%)`;
    document.getElementById("wb-count-support").textContent = `${counts["Needs Support"] || 0} (${pcts["Needs Support"] || 0}%)`;
    document.getElementById("wb-page-coverage").textContent = `${wb.included_count || 0} / ${analytics.total_students || 0} students`;

    const trend = analytics.monthly_wellbeing_trend || [];
    const trendEmpty = document.getElementById("wb-page-trend-empty");
    const trendWrap = document.getElementById("wb-page-trend-wrap");
    if (!trend.length) {
      trendEmpty.style.display = "block";
      trendWrap.style.display = "none";
    } else {
      trendEmpty.style.display = "none";
      trendWrap.style.display = "block";
      wbPageTrendInstance = renderTrendChart(
        "wellbeingPageTrendChart",
        trend.map(t => t.label),
        trend.map(t => t.avg_pct),
        "Well-being %",
        "#8b5cf6",
        "rgba(139, 92, 246, 0.2)",
        wbPageTrendInstance,
        false
      );
    }

    // Preserved Teaching & Learning Insights
    const insights = (dash && dash.teaching_insights) || {};
    document.getElementById("insight-understanding").textContent =
      insights.average_lesson_understanding_pct != null ? `${insights.average_lesson_understanding_pct}%` : "—";
    document.getElementById("insight-participation").textContent =
      insights.classroom_participation_pct != null ? `${insights.classroom_participation_pct}%` : "—";
    const pace = insights.teaching_pace_feedback || {};
    document.getElementById("insight-pace-headline").textContent =
      pace.just_right ? `${pace.just_right}% Just Right` : (pace.fast ? `${pace.fast}% Fast` : "Steady");
    document.getElementById("insight-pace-sub").textContent = `${pace.fast || 0}% Fast • ${pace.slow || 0}% Slow`;
    document.getElementById("insight-support-count").textContent = insights.academic_support_required_count || 0;

    const diffEl = document.getElementById("insight-difficult-subjects");
    diffEl.innerHTML = (insights.difficult_subjects && insights.difficult_subjects.length)
      ? insights.difficult_subjects.map(s => `<span class="badge badge-coral">${escapeHtml(s.subject)} (${s.count})</span>`).join("")
      : `<span style="font-size: 0.85rem; color: var(--text-dim);">No specific subject difficulties flagged.</span>`;

    const prefEl = document.getElementById("insight-preferred-methods");
    prefEl.innerHTML = (insights.preferred_learning_methods && insights.preferred_learning_methods.length)
      ? insights.preferred_learning_methods.map(m => `<span class="badge badge-primary">${escapeHtml(m.method)} (${m.count})</span>`).join("")
      : `<span style="font-size: 0.85rem; color: var(--text-dim);">No learning preferences recorded yet.</span>`;

    const tbody = document.getElementById("wb-page-students-body");
    const rows = analytics.student_summaries || [];
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No students assigned yet.</td></tr>`;
    } else {
      tbody.innerHTML = rows.map(s => `
        <tr>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td><span class="badge badge-neutral">${escapeHtml(s.class_name)}</span></td>
          <td><strong>${s.wellbeing_pct !== null ? `${s.wellbeing_pct}%` : "Not enough data"}</strong></td>
          <td><span class="badge ${s.wellbeing_badge}">${escapeHtml(s.wellbeing_status)}</span></td>
          <td>
            <div style="display: flex; gap: 0.4rem;">
              <button class="btn btn-outline btn-sm" onclick="openStudentProfile(${s.id})">View Profile</button>
              <button class="btn btn-outline btn-sm" onclick="openFollowUpModal(${s.id}, '${escapeHtml(s.name)}', 'new')">Follow-Up</button>
            </div>
          </td>
        </tr>
      `).join("");
    }
  } catch (err) {
    console.error("Error loading Mental Well-being view:", err);
  }
}

async function loadTeacherAnalyticsView() {
  try {
    const classSel = document.getElementById("analytics-filter-class");
    const semSel = document.getElementById("analytics-filter-semester");
    const monthSel = document.getElementById("analytics-filter-month");

    const cVal = classSel ? classSel.value : teacherGlobalClass;
    const sVal = semSel ? semSel.value : teacherGlobalSemester;
    const mVal = monthSel ? monthSel.value : "";

    const params = new URLSearchParams();
    if (cVal) params.set("class_name", cVal);
    if (sVal) params.set("semester", sVal);
    if (mVal) params.set("month", mVal);
    const qs = params.toString() ? `?${params.toString()}` : "";

    const analytics = await apiFetch(`/api/teacher/analytics${qs}`);
    latestTeacherAnalytics = analytics;
    const filters = analytics.filters || {};

    if (classSel) {
      classSel.innerHTML = `<option value="">All Classes</option>` +
        (filters.classes || []).map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
      classSel.value = cVal;
    }
    if (semSel) {
      semSel.innerHTML = `<option value="">All Semesters</option>` +
        (filters.semesters || []).map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
      semSel.value = sVal;
    }
    if (monthSel) {
      monthSel.innerHTML = `<option value="">All Months</option>` +
        (filters.months || []).map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");
      monthSel.value = mVal;
    }

    // 1. Academic Trend
    const aTrend = analytics.monthly_academic_trend || [];
    document.getElementById("analytics-acad-empty").style.display = aTrend.length ? "none" : "block";
    document.getElementById("analytics-acad-wrap").style.display = aTrend.length ? "block" : "none";
    if (aTrend.length) {
      analyticsAcadChartInstance = renderTrendChart(
        "analyticsAcademicTrendChart", aTrend.map(x => x.label), aTrend.map(x => x.avg_pct),
        "Academic Avg %", "#3b82f6", "rgba(59, 130, 246, 0.2)", analyticsAcadChartInstance, false
      );
    }

    // 2. Well-being Trend
    const wTrend = analytics.monthly_wellbeing_trend || [];
    document.getElementById("analytics-wb-empty").style.display = wTrend.length ? "none" : "block";
    document.getElementById("analytics-wb-wrap").style.display = wTrend.length ? "block" : "none";
    if (wTrend.length) {
      analyticsWbChartInstance = renderTrendChart(
        "analyticsWellbeingTrendChart", wTrend.map(x => x.label), wTrend.map(x => x.avg_pct),
        "Well-being %", "#8b5cf6", "rgba(139, 92, 246, 0.2)", analyticsWbChartInstance, false
      );
    }

    // 3. Subject Performance
    const subj = analytics.subject_performance || [];
    document.getElementById("analytics-subj-empty").style.display = subj.length ? "none" : "block";
    document.getElementById("analytics-subj-wrap").style.display = subj.length ? "block" : "none";
    if (subj.length) {
      analyticsSubjChartInstance = renderSubjectBarChart(
        "analyticsSubjectChart", subj, analytics.target_pct || 70, analyticsSubjChartInstance
      );
    }

    // 4. Monthly Attendance
    const att = analytics.monthly_attendance_trend || [];
    document.getElementById("analytics-att-empty").style.display = att.length ? "none" : "block";
    document.getElementById("analytics-att-wrap").style.display = att.length ? "block" : "none";
    if (att.length) {
      analyticsAttChartInstance = renderTrendChart(
        "analyticsAttendanceChart", att.map(x => x.label), att.map(x => x.attendance_pct),
        "Attendance %", "#10b981", "rgba(16, 185, 129, 0.2)", analyticsAttChartInstance, false
      );
    }

    // Activity History
    const actBox = document.getElementById("analytics-activity-list");
    const acts = analytics.activity_history || [];
    if (!acts.length) {
      actBox.innerHTML = `<div class="empty-state-box">No teacher remarks or observations recorded yet.</div>`;
    } else {
      actBox.innerHTML = acts.map(a => `
        <div style="background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 0.85rem;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.25rem;">
            <strong style="cursor: pointer; color: var(--primary);" onclick="openStudentProfile(${a.student_id})">${escapeHtml(a.student_name)}</strong>
            <span class="badge badge-neutral">${escapeHtml(a.type)} • ${escapeHtml(a.status)}</span>
          </div>
          <div style="font-size: 0.86rem; color: var(--text-main);">${escapeHtml(a.summary)}</div>
          <div style="font-size: 0.74rem; color: var(--text-dim); margin-top: 0.3rem;">${formatDate(a.timestamp)}</div>
        </div>
      `).join("");
    }
  } catch (err) {
    console.error("Error loading Analytics view:", err);
  }
}

function resetAnalyticsFilters() {
  const cSel = document.getElementById("analytics-filter-class");
  const sSel = document.getElementById("analytics-filter-semester");
  const mSel = document.getElementById("analytics-filter-month");
  if (cSel) cSel.value = "";
  if (sSel) sSel.value = "";
  if (mSel) mSel.value = "";
  loadTeacherAnalyticsView();
}

async function loadTeacherReportsView() {
  try {
    const rep = await apiFetch(`/api/teacher/reports${buildAnalyticsQuery()}`);
    latestTeacherReport = rep;
    const tbody = document.getElementById("teacher-reports-body");
    const rows = rep.student_rows || [];
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">No students assigned yet.</td></tr>`;
    } else {
      tbody.innerHTML = rows.map(s => `
        <tr>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td><code>${escapeHtml(s.usn || "—")}</code></td>
          <td>${escapeHtml(s.class_name)}</td>
          <td>${s.academic_avg !== null ? `${s.academic_avg}%` : "Not enough data"}</td>
          <td><span class="badge ${s.academic_badge}">${escapeHtml(s.academic_status)}</span></td>
          <td><span class="badge ${s.wellbeing_badge}">${s.wellbeing_pct !== null ? `${s.wellbeing_pct}% (${s.wellbeing_status})` : "Not enough data"}</span></td>
          <td>${s.attendance_pct !== null ? `${s.attendance_pct}%` : "—"}</td>
          <td><button class="btn btn-outline btn-sm" onclick="openStudentProfile(${s.id})">View</button></td>
        </tr>
      `).join("");
    }
  } catch (err) {
    console.error("Error loading reports:", err);
  }
}

function exportTeacherReportCSV() {
  const rows = (latestTeacherReport && latestTeacherReport.student_rows) || [];
  if (!rows.length) {
    alert("No student records to export.");
    return;
  }
  const header = ["Student Name", "USN/Roll", "Class", "Academic Avg %", "Academic Status", "Well-being %", "Well-being Status", "Attendance %"];
  const lines = [header.join(",")].concat(rows.map(r => [
    `"${(r.name || "").replace(/"/g, '""')}"`,
    `"${(r.usn || "").replace(/"/g, '""')}"`,
    `"${(r.class_name || "").replace(/"/g, '""')}"`,
    r.academic_avg !== null ? r.academic_avg : "",
    `"${r.academic_status || ""}"`,
    r.wellbeing_pct !== null ? r.wellbeing_pct : "",
    `"${r.wellbeing_status || ""}"`,
    r.attendance_pct !== null ? r.attendance_pct : ""
  ].join(",")));

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `mindmate-class-report-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

async function loadTeacherSettingsView() {
  try {
    const s = await apiFetch("/api/teacher/settings");
    document.getElementById("teacher-set-pin").value = s.check_in_pin || "1234";
    document.getElementById("teacher-set-target").value = s.academic_target_pct || 70;
    const sg = s.safeguarding_contact || {};
    const sgText = sg.name
      ? `School Safeguarding Lead: ${sg.name}${sg.phone ? ` • ${sg.phone}` : ""}${sg.email ? ` • ${sg.email}` : ""}`
      : "No school safeguarding lead contact configured yet (managed in Admin Settings).";
    document.getElementById("teacher-set-safeguarding-info").textContent = sgText;
    document.getElementById("teacher-settings-msg").style.display = "none";
  } catch (err) {
    console.error("Error loading teacher settings:", err);
  }
}

async function handleSaveTeacherSettings(e) {
  e.preventDefault();
  const msgEl = document.getElementById("teacher-settings-msg");
  msgEl.style.display = "none";
  const check_in_pin = document.getElementById("teacher-set-pin").value.trim();
  const academic_target_pct = parseInt(document.getElementById("teacher-set-target").value, 10);

  try {
    await apiFetch("/api/teacher/settings", {
      method: "PUT",
      body: JSON.stringify({ check_in_pin, academic_target_pct })
    });
    msgEl.textContent = "Settings saved successfully.";
    msgEl.style.display = "block";
  } catch (err) {
    alert(err.message);
  }
}

// ─────────────────────────────────────────────
//  Teacher Students List & Profile
// ─────────────────────────────────────────────

let teacherStudentsList = [];

async function loadTeacherStudents() {
  try {
    const includeArch = document.getElementById("teacher-include-archived")?.checked ? "true" : "false";
    teacherStudentsList = await apiFetch(`/api/students?include_archived=${includeArch}`);
    populateTeacherClassFilter();
    filterTeacherStudents();
  } catch (err) {
    console.error("Error loading teacher students:", err);
  }
}

function populateTeacherClassFilter() {
  const classes = Array.from(new Set(teacherStudentsList.map(s => s.class_name).filter(Boolean))).sort();
  const sel = document.getElementById("teacher-class-filter");
  if (!sel) return;
  const cur = sel.value || teacherGlobalClass || "";
  sel.innerHTML = `<option value="">All My Classes</option>` +
    classes.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  if (classes.includes(cur)) sel.value = cur;
}

function renderTeacherStudents(students) {
  const tbody = document.getElementById("teacher-students-table-body");
  const emptyBox = document.getElementById("teacher-students-empty");
  const tableWrap = document.getElementById("teacher-students-table-wrap");

  if (!students || students.length === 0) {
    emptyBox.style.display = "block";
    emptyBox.textContent = "No students are currently assigned to this teacher.";
    tableWrap.style.display = "none";
    return;
  }

  emptyBox.style.display = "none";
  tableWrap.style.display = "block";

  tbody.innerHTML = students.map(s => `
    <tr>
      <td>
        <strong style="cursor: pointer; color: var(--primary);" onclick="openStudentProfile(${s.id})">
          ${escapeHtml(s.name)}
        </strong>
      </td>
      <td><code>${escapeHtml(s.usn_display || s.usn || s.roll_number || '—')}</code></td>
      <td><span class="badge badge-neutral">${escapeHtml(s.class_name)}</span></td>
      <td>
        <span class="badge ${s.academic_badge || 'badge-neutral'}">
          ${s.academic_avg !== null && s.academic_avg !== undefined ? `${s.academic_avg}% • ${escapeHtml(s.academic_status)}` : 'No data'}
        </span>
      </td>
      <td>
        <span class="badge ${s.wellbeing_badge || 'badge-neutral'}">
          ${s.wellbeing_pct !== null && s.wellbeing_pct !== undefined ? `${s.wellbeing_pct}% • ${escapeHtml(s.wellbeing_status)}` : 'Not enough data'}
        </span>
      </td>
      <td>${s.attendance_pct !== null && s.attendance_pct !== undefined ? `${s.attendance_pct}%` : '—'}</td>
      <td>
        <div style="display: flex; gap: 0.35rem;">
          <button class="btn btn-primary btn-sm" onclick="openStudentProfile(${s.id})">View Profile</button>
        </div>
      </td>
    </tr>
  `).join("");
}

function filterTeacherStudents() {
  const q = (document.getElementById("teacher-student-search")?.value || "").toLowerCase();
  const classFilter = document.getElementById("teacher-class-filter")?.value || "";
  const filtered = teacherStudentsList.filter(s => {
    const matchesQ = s.name.toLowerCase().includes(q)
      || (s.roll_number && s.roll_number.toLowerCase().includes(q))
      || (s.usn && s.usn.toLowerCase().includes(q));
    const matchesClass = !classFilter || s.class_name === classFilter;
    return matchesQ && matchesClass;
  });
  renderTeacherStudents(filtered);
}

async function openStudentProfile(studentId) {
  activeStudentProfileId = studentId;
  try {
    const data = await apiFetch(`/api/students/${studentId}`);
    renderStudentProfileView(data);
    navigate("student-profile");
  } catch (err) {
    alert(err.message);
  }
}

function returnFromStudentProfile() {
  if (currentUser && currentUser.role === "admin") {
    navigate("admin-students");
  } else {
    navigate("teacher-students");
  }
}

function renderStudentProfileView(data) {
  const s = data.student;
  const acad = data.academic_profile || {};
  const wb = data.wellbeing_profile || {};

  document.getElementById("profile-student-name").textContent = s.name;
  document.getElementById("profile-class-badge").textContent = s.class_name;
  const usnOrRoll = (s.usn && s.usn.trim()) ? s.usn : (s.roll_number || "—");
  document.getElementById("profile-roll-badge").textContent = `USN / Roll: ${usnOrRoll}`;
  document.getElementById("profile-guardian-info").textContent = `Guardian: ${s.guardian_name || '—'} (${s.guardian_contact || '—'})`;
  document.getElementById("profile-teacher-assigned").textContent = s.teacher_name ? `Mentor: ${s.teacher_name}` : 'Mentor: Unassigned';

  const consentBadge = document.getElementById("profile-consent-badge");
  consentBadge.textContent = s.consent_given ? "Consent Given" : "Consent Pending";
  consentBadge.className = `badge ${s.consent_given ? 'badge-green' : 'badge-coral'}`;

  // Header Well-Being Badge
  const supBadge = document.getElementById("profile-support-badge");
  supBadge.textContent = wb.has_data ? `${wb.wellbeing_pct}% • ${wb.wellbeing_status}` : "Not enough data";
  supBadge.className = `badge ${wb.badge_class || 'badge-neutral'}`;
  document.getElementById("profile-support-reason").textContent = wb.support_reason || wb.status_note || "—";

  // Section A: Academic Profile KPIs
  document.getElementById("profile-acad-avg").textContent =
    acad.overall_avg !== null && acad.overall_avg !== undefined ? `${acad.overall_avg}%` : "Not enough data";
  const acadStatusEl = document.getElementById("profile-acad-status");
  acadStatusEl.textContent = acad.academic_status || "No data";
  acadStatusEl.className = `badge ${acad.badge_class || 'badge-neutral'}`;

  document.getElementById("profile-attendance-pct").textContent =
    acad.attendance_pct !== null && acad.attendance_pct !== undefined
      ? `${acad.attendance_pct}% (${acad.attendance_present}/${acad.attendance_total})`
      : "No records";

  if (acad.previous_semester_avg !== null && acad.current_semester_avg !== null) {
    const sign = acad.semester_delta >= 0 ? "+" : "";
    document.getElementById("profile-sem-compare").textContent =
      `${acad.previous_semester_avg}% → ${acad.current_semester_avg}% (${sign}${acad.semester_delta}%)`;
  } else {
    document.getElementById("profile-sem-compare").textContent = "Not enough history";
  }

  // Learning Gaps Chips
  const gapsContainer = document.getElementById("profile-gaps-container");
  if (!data.learning_gaps || data.learning_gaps.length === 0) {
    gapsContainer.innerHTML = `<span style="font-size: 0.85rem; color: var(--text-dim);">No academic learning gaps currently flagged.</span>`;
  } else {
    gapsContainer.innerHTML = data.learning_gaps.map(g => `
      <div class="chip chip-gap">
        ⚠️ <strong>${escapeHtml(g.subject)}</strong>: ${escapeHtml(g.reason)}
      </div>
    `).join("");
  }

  // Academic Remarks list
  const acadRemarks = acad.academic_remarks || [];
  const acadRemarksEl = document.getElementById("profile-academic-remarks");
  if (!acadRemarks.length) {
    acadRemarksEl.innerHTML = `<div class="empty-state-box" style="margin: 0;">No academic remarks recorded yet.</div>`;
  } else {
    acadRemarksEl.innerHTML = acadRemarks.map(o => `
      <div style="background-color: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 0.75rem;">
        <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.25rem;">
          <strong>${escapeHtml(o.teacher_name || 'Teacher')}</strong>
          <span>${formatDate(o.created_at)}</span>
        </div>
        <div style="font-size: 0.85rem; color: var(--text-main);">${escapeHtml(o.observation_text)}</div>
      </div>
    `).join("");
  }

  // Assessments Table
  const assBody = document.getElementById("profile-assessments-body");
  if (!data.assessments || data.assessments.length === 0) {
    assBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No assessments recorded yet.</td></tr>`;
  } else {
    assBody.innerHTML = data.assessments.map(a => {
      const pct = Math.round((a.score / a.max_score) * 100);
      return `
        <tr>
          <td>${escapeHtml(a.date)}</td>
          <td><span class="badge badge-neutral">${escapeHtml(a.semester || 'Current')}</span></td>
          <td><strong>${escapeHtml(a.subject)}</strong></td>
          <td>${a.score} / ${a.max_score}</td>
          <td><span class="badge ${pct < 50 ? 'badge-coral' : (pct >= 90 ? 'badge-green' : 'badge-blue')}">${pct}%</span></td>
          <td><span style="font-size: 0.82rem; color: var(--text-muted);">${escapeHtml(a.notes || '—')}</span></td>
        </tr>
      `;
    }).join("");
  }

  renderStudentAcademicChart(data.assessments || []);

  // Section B: Mental Well-being Profile
  setCircularGauge("profile-wb", wb.wellbeing_pct, wb.wellbeing_status, wb.ring_color);
  document.getElementById("profile-wb-status-note").textContent = wb.status_note || "Not enough check-in data yet.";
  if (wb.previous_pct !== null && wb.current_pct !== null) {
    const sign = wb.delta_pct >= 0 ? "+" : "";
    document.getElementById("profile-wb-comparison").textContent =
      `Previous vs Current check-in: ${wb.previous_pct}% → ${wb.current_pct}% (${sign}${wb.delta_pct}%)`;
  } else {
    document.getElementById("profile-wb-comparison").textContent =
      wb.has_data ? "Previous check-in comparison: First recorded check-in." : "Previous check-in comparison: Not enough data.";
  }

  const wbTrend = wb.monthly_trend || [];
  const wbTrendEmpty = document.getElementById("profile-wb-trend-empty");
  const wbTrendWrap = document.getElementById("profile-wb-trend-wrap");
  if (!wbTrend.length) {
    wbTrendEmpty.style.display = "block";
    wbTrendWrap.style.display = "none";
  } else {
    wbTrendEmpty.style.display = "none";
    wbTrendWrap.style.display = "block";
    studentWellbeingChartInstance = renderTrendChart(
      "studentWellbeingChart",
      wbTrend.map(x => x.label),
      wbTrend.map(x => x.avg_pct),
      "Well-being %",
      "#8b5cf6",
      "rgba(139, 92, 246, 0.2)",
      studentWellbeingChartInstance,
      false
    );
  }

  // Recommendations / Support Requirements
  const recContainer = document.getElementById("profile-recommendations-container");
  if (!data.recommendations || data.recommendations.length === 0) {
    recContainer.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-dim);">No specific action items required.</p>`;
  } else {
    recContainer.innerHTML = data.recommendations.map(r => `
      <div style="background-color: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 0.85rem;">
        <div style="font-weight: 600; color: var(--primary); margin-bottom: 0.25rem;">${escapeHtml(r.title)}</div>
        <div style="font-size: 0.85rem; color: var(--text-muted); line-height: 1.4;">${escapeHtml(r.action)}</div>
      </div>
    `).join("");
  }

  // Observations & Follow-Ups
  const obsContainer = document.getElementById("profile-observations-container");
  if (!data.observations || data.observations.length === 0) {
    obsContainer.innerHTML = `<div class="empty-state-box" style="margin: 0.5rem 0;">No teacher observations or follow-ups recorded yet.</div>`;
  } else {
    obsContainer.innerHTML = data.observations.map(o => `
      <div style="background-color: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 0.85rem;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 0.25rem; gap: 0.4rem;">
          <span style="font-weight: 600; font-size: 0.88rem;">${escapeHtml(o.teacher_name || 'Teacher')}</span>
          <div style="display: flex; gap: 0.35rem;">
            <span class="badge badge-neutral">${escapeHtml(o.remark_type || 'wellbeing')}</span>
            <span class="badge ${o.status === 'resolved' ? 'badge-green' : (o.status === 'in_progress' ? 'badge-primary' : 'badge-amber')}">${escapeHtml(o.status)}</span>
          </div>
        </div>
        <p style="font-size: 0.85rem; color: var(--text-main); line-height: 1.4;">${escapeHtml(o.observation_text)}</p>
        ${o.follow_up_action ? `<p style="font-size: 0.8rem; color: var(--primary); margin-top: 0.35rem;">↳ Plan: ${escapeHtml(o.follow_up_action)}</p>` : ''}
        <span style="font-size: 0.75rem; color: var(--text-dim); display: block; margin-top: 0.35rem;">${formatDate(o.created_at)}</span>
      </div>
    `).join("");
  }

  // Checkins Table
  const checkBody = document.getElementById("profile-checkins-body");
  if (!data.checkins || data.checkins.length === 0) {
    checkBody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-muted);">Not enough check-in records yet.</td></tr>`;
  } else {
    checkBody.innerHTML = data.checkins.map(c => {
      const pct = c.score ? Math.round((c.score / 5.0) * 100) : null;
      return `
        <tr>
          <td><span style="font-size: 0.82rem;">${formatDate(c.created_at)}</span></td>
          <td><strong>${pct !== null ? `${pct}% (${c.score.toFixed(1)}/5)` : '—'}</strong></td>
          <td>${c.mood || '—'}</td>
          <td>${c.stress || '—'}</td>
          <td>${c.sleep || '—'}</td>
          <td>${c.focus || '—'}</td>
          <td>${c.belonging || '—'}</td>
          <td><span style="font-size: 0.82rem; color: var(--text-muted);">${escapeHtml(c.note || 'None')}</span></td>
        </tr>
      `;
    }).join("");
  }
}

function renderStudentAcademicChart(assessments) {
  const ctx = document.getElementById("studentAcademicChart");
  if (!ctx) return;
  if (studentChartInstance) studentChartInstance.destroy();

  if (!assessments || assessments.length === 0) {
    return;
  }

  const bySubject = {};
  assessments.forEach(a => {
    if (!bySubject[a.subject]) bySubject[a.subject] = [];
    const pct = Math.round((a.score / a.max_score) * 100);
    bySubject[a.subject].push({ date: a.date, pct });
  });

  const allDates = Array.from(new Set(assessments.map(a => a.date))).sort();
  const colors = ["#8b5cf6", "#3b82f6", "#10b981", "#f59e0b", "#fb7185"];
  let colorIdx = 0;

  const datasets = Object.keys(bySubject).map(subj => {
    const c = colors[colorIdx % colors.length];
    colorIdx++;
    const dataPoints = allDates.map(d => {
      const entry = bySubject[subj].find(x => x.date === d);
      return entry ? entry.pct : null;
    });
    return {
      label: subj,
      data: dataPoints,
      borderColor: c,
      backgroundColor: c,
      spanGaps: true,
      tension: 0.25
    };
  });

  studentChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: allDates,
      datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "top", labels: { color: "#94a3b8" } }
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          ticks: { color: "#94a3b8" },
          grid: { color: "rgba(255,255,255,0.06)" }
        },
        x: {
          ticks: { color: "#94a3b8" },
          grid: { display: false }
        }
      }
    }
  });
}

// ─────────────────────────────────────────────
//  Teacher Follow-Up Workflow Modal
// ─────────────────────────────────────────────

function openFollowUpModal(studentId, studentName, currentStatus) {
  document.getElementById("followup-student-id").value = studentId;
  document.getElementById("followup-student-name").textContent = `Follow-Up for: ${studentName}`;
  document.getElementById("followup-status-select").value = currentStatus || "new";
  document.getElementById("followup-notes").value = "";
  document.getElementById("modal-followup").style.display = "flex";
}

function closeFollowUpModal() {
  document.getElementById("modal-followup").style.display = "none";
}

async function handleFollowUpSubmit(e) {
  e.preventDefault();
  const studentId = document.getElementById("followup-student-id").value;
  const status = document.getElementById("followup-status-select").value;
  const notes = document.getElementById("followup-notes").value.trim();

  try {
    await apiFetch(`/api/students/${studentId}/follow-up`, {
      method: "PUT",
      body: JSON.stringify({ status, notes })
    });
    closeFollowUpModal();
    if (currentView === "teacher-wellbeing") loadTeacherWellbeingView();
    else loadTeacherDashboard();
  } catch (err) {
    alert(err.message);
  }
}

// ─────────────────────────────────────────────
//  Teacher Observations, Marks & Attendance Modals
// ─────────────────────────────────────────────

function openAddObservationModal() {
  document.getElementById("obs-student-id").value = activeStudentProfileId;
  const typeSel = document.getElementById("obs-remark-type");
  if (typeSel) typeSel.value = "wellbeing";
  document.getElementById("obs-text").value = "";
  document.getElementById("obs-action").value = "";
  document.getElementById("obs-status").value = "new";
  document.getElementById("modal-observation").style.display = "flex";
}

function closeObservationModal() {
  document.getElementById("modal-observation").style.display = "none";
}

async function saveObservation(e) {
  e.preventDefault();
  const studentId = document.getElementById("obs-student-id").value;
  const remark_type = document.getElementById("obs-remark-type")?.value || "wellbeing";
  const observation_text = document.getElementById("obs-text").value.trim();
  const follow_up_action = document.getElementById("obs-action").value.trim();
  const status = document.getElementById("obs-status").value;

  try {
    await apiFetch(`/api/students/${studentId}/observations`, {
      method: "POST",
      body: JSON.stringify({ observation_text, follow_up_action, status, remark_type })
    });
    closeObservationModal();
    openStudentProfile(studentId);
  } catch (err) {
    alert(err.message);
  }
}

function openAddMarkModal() {
  document.getElementById("mark-form-student-id").value = activeStudentProfileId;
  document.getElementById("mark-form-subject").value = "";
  document.getElementById("mark-form-semester").value = teacherGlobalSemester || "Current";
  document.getElementById("mark-form-score").value = "";
  document.getElementById("mark-form-max").value = "100";
  document.getElementById("mark-form-date").value = new Date().toISOString().split("T")[0];
  document.getElementById("mark-form-notes").value = "";
  document.getElementById("modal-mark").style.display = "flex";
}

function closeAddMarkModal() {
  document.getElementById("modal-mark").style.display = "none";
}

async function saveMark(e) {
  e.preventDefault();
  const student_id = parseInt(document.getElementById("mark-form-student-id").value, 10);
  const subject = document.getElementById("mark-form-subject").value.trim();
  const semester = document.getElementById("mark-form-semester")?.value.trim() || "Current";
  const score = parseFloat(document.getElementById("mark-form-score").value);
  const max_score = parseFloat(document.getElementById("mark-form-max").value);
  const date = document.getElementById("mark-form-date").value;
  const notes = document.getElementById("mark-form-notes").value.trim();

  try {
    await apiFetch("/api/assessments", {
      method: "POST",
      body: JSON.stringify({ student_id, subject, semester, score, max_score, date, notes })
    });
    closeAddMarkModal();
    openStudentProfile(student_id);
  } catch (err) {
    alert(err.message);
  }
}

function openAttendanceModal() {
  document.getElementById("att-form-student-id").value = activeStudentProfileId;
  document.getElementById("att-form-date").value = new Date().toISOString().split("T")[0];
  document.getElementById("att-form-status").value = "present";
  document.getElementById("att-form-semester").value = teacherGlobalSemester || "Current";
  document.getElementById("modal-attendance").style.display = "flex";
}

function closeAttendanceModal() {
  document.getElementById("modal-attendance").style.display = "none";
}

async function saveAttendance(e) {
  e.preventDefault();
  const student_id = parseInt(document.getElementById("att-form-student-id").value, 10);
  const date = document.getElementById("att-form-date").value;
  const status = document.getElementById("att-form-status").value;
  const semester = document.getElementById("att-form-semester")?.value.trim() || "Current";

  try {
    await apiFetch("/api/attendance", {
      method: "POST",
      body: JSON.stringify({ student_id, date, status, semester })
    });
    closeAttendanceModal();
    openStudentProfile(student_id);
  } catch (err) {
    alert(err.message);
  }
}

// ─────────────────────────────────────────────
//  Teacher Alerts
// ─────────────────────────────────────────────

let teacherAlertsList = [];

async function loadTeacherAlerts() {
  try {
    teacherAlertsList = await apiFetch("/api/alerts");
    const openCnt = teacherAlertsList.filter(a => a.status !== "resolved").length;
    updateAlertBadges(openCnt);
    filterAlerts("all");
  } catch (err) {
    console.error("Error loading alerts:", err);
  }
}

function filterAlerts(status) {
  document.querySelectorAll("[id^='filter-alert-']").forEach(b => b.classList.remove("active"));
  const btn = document.getElementById(`filter-alert-${status}`);
  if (btn) btn.classList.add("active");

  const filtered = status === "all" ? teacherAlertsList : teacherAlertsList.filter(a => a.status === status);
  renderAlerts(filtered);
}

function renderAlerts(alerts) {
  const container = document.getElementById("alerts-list-container");
  if (!alerts || alerts.length === 0) {
    container.innerHTML = `<div class="empty-state-box">No alerts found matching this filter.</div>`;
    return;
  }

  container.innerHTML = alerts.map(a => `
    <div style="background-color: var(--bg-elevated); border: 1px solid ${a.severity === 'urgent' ? 'var(--status-urgent)' : 'var(--border-color)'}; border-radius: var(--radius-sm); padding: 1rem;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem;">
        <div>
          <span class="badge ${a.severity === 'urgent' ? 'badge-coral' : 'badge-neutral'}">${a.severity.toUpperCase()}</span>
          <strong style="margin-left: 0.5rem; color: var(--text-main); font-size: 1rem;">${escapeHtml(a.title)}</strong>
        </div>
        <span class="badge ${a.status === 'open' ? 'badge-coral' : (a.status === 'resolved' ? 'badge-green' : 'badge-amber')}">${escapeHtml(a.status)}</span>
      </div>
      <p style="color: var(--text-muted); font-size: 0.9rem; line-height: 1.5;">${escapeHtml(a.message)}</p>
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 1rem; border-top: 1px solid var(--border-color); padding-top: 0.75rem;">
        <span style="font-size: 0.75rem; color: var(--text-dim);">${formatDate(a.created_at)}</span>
        <div style="display: flex; gap: 0.4rem;">
          ${a.status !== 'acknowledged' ? `<button class="btn btn-outline btn-sm" onclick="setAlertStatus(${a.id}, 'acknowledged')">Acknowledge</button>` : ''}
          ${a.status !== 'snoozed' ? `<button class="btn btn-outline btn-sm" onclick="setAlertStatus(${a.id}, 'snoozed')">Snooze</button>` : ''}
          ${a.status !== 'resolved' ? `<button class="btn btn-primary btn-sm" onclick="setAlertStatus(${a.id}, 'resolved')">Resolve</button>` : ''}
        </div>
      </div>
    </div>
  `).join("");
}

async function setAlertStatus(alertId, newStatus) {
  try {
    await apiFetch(`/api/alerts/${alertId}/status`, {
      method: "POST",
      body: JSON.stringify({ status: newStatus })
    });
    loadTeacherAlerts();
  } catch (err) {
    alert(err.message);
  }
}

// ─────────────────────────────────────────────
//  Student Portal Engine (Strict Privacy)
// ─────────────────────────────────────────────

async function loadStudentPortal() {
  try {
    const data = await apiFetch("/api/dashboard");
    const st = data.student;
    if (st) {
      document.getElementById("student-portal-welcome").textContent = `Welcome, ${st.name}!`;
      document.getElementById("student-mentor-info").textContent = `Class: ${st.class_name}${st.roll_number ? ` • Roll: ${st.roll_number}` : ''}${data.mentor_name ? ` • Mentor: ${data.mentor_name}` : ''}`;
    }

    // Assessments
    const assContainer = document.getElementById("student-assessments-container");
    if (!data.assessments || data.assessments.length === 0) {
      assContainer.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-dim);">No academic assessments posted yet.</p>`;
    } else {
      assContainer.innerHTML = data.assessments.map(a => {
        const pct = Math.round((a.score / a.max_score) * 100);
        return `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.6rem 0; border-bottom: 1px solid var(--border-color);">
            <div>
              <strong>${escapeHtml(a.subject)}</strong>
              <div style="font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(a.date)}</div>
            </div>
            <span class="badge ${pct < 40 ? 'badge-coral' : 'badge-green'}">${pct}%</span>
          </div>
        `;
      }).join("");
    }

    // Recommendations & Guidance (Supportive strength-based tips)
    const recContainer = document.getElementById("student-recommendations-container");
    if (!data.recommendations || data.recommendations.length === 0) {
      recContainer.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-dim);">Complete your daily check-in to receive personalized learning and well-being strategies!</p>`;
    } else {
      recContainer.innerHTML = data.recommendations.map(r => `
        <div style="background-color: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 0.85rem;">
          <div style="font-weight: 600; color: var(--primary); margin-bottom: 0.25rem;">🌱 ${escapeHtml(r.title)}</div>
          <div style="font-size: 0.85rem; color: var(--text-muted); line-height: 1.5;">${escapeHtml(r.action)}</div>
        </div>
      `).join("");
    }

    // Student History (Dates & Submitted Notes Only, NO internal concern scores)
    if (currentUser && currentUser.student_id) {
      const profile = await apiFetch(`/api/students/${currentUser.student_id}`);
      const historyBody = document.getElementById("student-history-body");
      if (!profile.checkins || profile.checkins.length === 0) {
        historyBody.innerHTML = `<tr><td colspan="2" style="text-align: center; color: var(--text-muted);">No check-in submissions yet.</td></tr>`;
      } else {
        historyBody.innerHTML = profile.checkins.map(c => `
          <tr>
            <td><span style="font-size: 0.85rem;">${formatDate(c.created_at)}</span></td>
            <td><span style="font-size: 0.82rem; color: var(--text-muted);">${escapeHtml(c.note || 'None recorded')}</span></td>
          </tr>
        `).join("");
      }
    }
  } catch (err) {
    console.error("Error loading student portal:", err);
  }
}

// ─────────────────────────────────────────────
//  Phase 4: Adaptive Mental Health Check-In Engine
// ─────────────────────────────────────────────

async function startStudentAdaptiveCheckIn() {
  isClassroomDeviceSession = false;
  try {
    const res = await apiFetch("/api/checkins/start", { method: "POST" });
    activeAdaptiveSessionId = res.session_id;
    currentQuestionData = res.question;
    selectedAdaptiveAnswers = [];

    document.getElementById("checkin-step-launch").style.display = "none";
    document.getElementById("checkin-step-complete").style.display = "none";
    document.getElementById("checkin-step-questions").style.display = "block";
    document.getElementById("checkin-overlay").style.display = "flex";

    renderAdaptiveQuestion(res);
  } catch (err) {
    alert(err.message);
  }
}

async function openClassroomCheckInLauncher() {
  isClassroomDeviceSession = true;
  document.getElementById("checkin-teacher-pin").value = "";
  const errEl = document.getElementById("checkin-launch-error");
  errEl.style.display = "none";

  const sel = document.getElementById("checkin-student-select");
  const launchBtn = document.getElementById("checkin-launch-btn");
  sel.innerHTML = `<option value="">Loading students...</option>`;
  if (launchBtn) launchBtn.disabled = true;

  document.getElementById("checkin-step-launch").style.display = "block";
  document.getElementById("checkin-step-questions").style.display = "none";
  document.getElementById("checkin-step-complete").style.display = "none";
  document.getElementById("checkin-overlay").style.display = "flex";

  // Always fetch fresh assigned students so dropdown works even before visiting My Students tab
  try {
    teacherStudentsList = await apiFetch("/api/students");
  } catch (err) {
    errEl.textContent = err.message || "Could not load assigned students.";
    errEl.style.display = "block";
    sel.innerHTML = `<option value="">Failed to load students</option>`;
    return;
  }

  if (!teacherStudentsList || teacherStudentsList.length === 0) {
    sel.innerHTML = `<option value="">No students assigned to you yet</option>`;
    errEl.textContent = "No students are currently assigned to this teacher.";
    errEl.style.display = "block";
    if (launchBtn) launchBtn.disabled = true;
    return;
  }

  sel.innerHTML = `<option value="">-- Select a student --</option>` + teacherStudentsList.map(s =>
    `<option value="${s.id}">${escapeHtml(s.name)} (${escapeHtml(s.class_name)}${s.roll_number ? ` • Roll ${s.roll_number}` : ''})</option>`
  ).join("");
  if (launchBtn) launchBtn.disabled = false;
}

async function startClassroomCheckInSession() {
  const pin = document.getElementById("checkin-teacher-pin").value.trim();
  const studentId = document.getElementById("checkin-student-select").value;
  const errEl = document.getElementById("checkin-launch-error");
  errEl.style.display = "none";

  if (!studentId) {
    errEl.textContent = "Please select a student.";
    errEl.style.display = "block";
    return;
  }
  if (!pin) {
    errEl.textContent = "Please enter your Teacher PIN.";
    errEl.style.display = "block";
    return;
  }

  try {
    await apiFetch("/api/auth/verify-pin", {
      method: "POST",
      body: JSON.stringify({ pin })
    });

    const res = await apiFetch("/api/checkins/start", {
      method: "POST",
      body: JSON.stringify({ student_id: parseInt(studentId, 10), teacher_pin: pin })
    });
    activeAdaptiveSessionId = res.session_id;
    currentQuestionData = res.question;
    selectedAdaptiveAnswers = [];

    document.getElementById("checkin-step-launch").style.display = "none";
    document.getElementById("checkin-step-questions").style.display = "block";
    renderAdaptiveQuestion(res);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.style.display = "block";
  }
}

function renderAdaptiveQuestion(payload) {
  const q = payload.question;
  currentQuestionData = q;
  selectedAdaptiveAnswers = [];

  document.getElementById("checkin-q-domain").textContent = q.domain;
  document.getElementById("checkin-q-progress").textContent = `Step ${payload.total_answered + 1}`;
  document.getElementById("checkin-progress-bar").style.width = `${payload.progress_pct || 10}%`;
  document.getElementById("checkin-q-text").textContent = q.question_text;
  document.getElementById("checkin-error-msg").style.display = "none";

  const container = document.getElementById("checkin-options-container");
  const noteWrap = document.getElementById("checkin-note-wrap");
  const freeText = document.getElementById("checkin-free-text");
  const preferNotBtn = document.getElementById("checkin-prefer-not-btn");
  const submitBtn = document.getElementById("checkin-submit-btn");

  freeText.value = "";
  submitBtn.disabled = true;

  preferNotBtn.style.display = q.prefer_not_to_answer ? "inline-block" : "none";

  if (q.answer_type === "optional_free_text") {
    container.innerHTML = "";
    noteWrap.style.display = "block";
    submitBtn.disabled = false;
    return;
  }

  noteWrap.style.display = "none";

  const isMulti = q.answer_type === "multi_choice";
  container.innerHTML = (q.options || []).map(opt => `
    <div class="adaptive-option-item" id="opt-item-${opt.id}" onclick="handleOptionClick('${opt.id}', ${isMulti})">
      <div class="option-checkbox-indicator">${isMulti ? '✓' : '●'}</div>
      <span>${escapeHtml(opt.label)}</span>
    </div>
  `).join("");
}

function handleOptionClick(optId, isMulti) {
  const submitBtn = document.getElementById("checkin-submit-btn");

  if (isMulti) {
    const idx = selectedAdaptiveAnswers.indexOf(optId);
    if (idx > -1) {
      selectedAdaptiveAnswers.splice(idx, 1);
      document.getElementById(`opt-item-${optId}`).classList.remove("selected");
    } else {
      selectedAdaptiveAnswers.push(optId);
      document.getElementById(`opt-item-${optId}`).classList.add("selected");
    }
  } else {
    selectedAdaptiveAnswers = [optId];
    document.querySelectorAll(".adaptive-option-item").forEach(el => el.classList.remove("selected"));
    const target = document.getElementById(`opt-item-${optId}`);
    if (target) target.classList.add("selected");
  }

  submitBtn.disabled = selectedAdaptiveAnswers.length === 0;
}

async function submitAdaptiveAnswer() {
  const submitBtn = document.getElementById("checkin-submit-btn");
  const errBox = document.getElementById("checkin-error-msg");
  errBox.style.display = "none";
  submitBtn.disabled = true;

  let answerVal = null;
  if (currentQuestionData.answer_type === "optional_free_text") {
    answerVal = document.getElementById("checkin-free-text").value.trim();
  } else if (currentQuestionData.answer_type === "multi_choice") {
    answerVal = selectedAdaptiveAnswers;
  } else {
    answerVal = selectedAdaptiveAnswers[0] || null;
  }

  const note = document.getElementById("checkin-free-text").value.trim() || null;

  try {
    const res = await apiFetch(`/api/checkins/${activeAdaptiveSessionId}/answer`, {
      method: "POST",
      body: JSON.stringify({
        question_id: currentQuestionData.id,
        answer: answerVal,
        preferred_not_to_answer: false,
        note
      })
    });

    if (res.status === "completed") {
      renderCheckInCompletion(res);
    } else {
      renderAdaptiveQuestion(res);
    }
  } catch (err) {
    errBox.textContent = err.message;
    errBox.style.display = "block";
    submitBtn.disabled = false;
  }
}

async function submitPreferNotToAnswer() {
  try {
    const res = await apiFetch(`/api/checkins/${activeAdaptiveSessionId}/answer`, {
      method: "POST",
      body: JSON.stringify({
        question_id: currentQuestionData.id,
        answer: null,
        preferred_not_to_answer: true
      })
    });

    if (res.status === "completed") {
      renderCheckInCompletion(res);
    } else {
      renderAdaptiveQuestion(res);
    }
  } catch (err) {
    alert(err.message);
  }
}

function renderCheckInCompletion(res) {
  document.getElementById("checkin-step-questions").style.display = "none";
  document.getElementById("checkin-step-complete").style.display = "block";

  const sgBox = document.getElementById("checkin-safeguarding-calm");
  const sgText = document.getElementById("checkin-safeguarding-text");

  if (res.urgent_flag && res.safeguarding_message) {
    sgText.textContent = res.safeguarding_message;
    sgBox.style.display = "flex";
  } else {
    sgBox.style.display = "none";
  }

  const guidanceBox = document.getElementById("checkin-completion-guidance");
  if (res.recommendations && res.recommendations.length > 0) {
    guidanceBox.innerHTML = res.recommendations.map(r => `
      <div style="background-color: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 0.85rem;">
        <div style="font-weight: 600; color: var(--primary); margin-bottom: 0.25rem;">🌱 ${escapeHtml(r.title)}</div>
        <div style="font-size: 0.85rem; color: var(--text-muted); line-height: 1.5;">${escapeHtml(r.action)}</div>
      </div>
    `).join("");
  } else {
    guidanceBox.innerHTML = `<p style="font-size: 0.85rem; color: var(--text-dim);">No specific strategies needed. Keep shining!</p>`;
  }
}

function finishCheckInSession() {
  document.getElementById("checkin-overlay").style.display = "none";
  activeAdaptiveSessionId = null;
  currentQuestionData = null;
  if (isClassroomDeviceSession) {
    loadTeacherDashboard();
  } else {
    loadStudentPortal();
  }
}

function exitCheckInOverlay() {
  const inLauncherStep = document.getElementById("checkin-step-launch").style.display !== "none";
  if (isClassroomDeviceSession && !inLauncherStep && activeAdaptiveSessionId) {
    document.getElementById("prompt-exit-pin").value = "";
    document.getElementById("pin-prompt-error").style.display = "none";
    document.getElementById("modal-pin-prompt").style.display = "flex";
    setTimeout(() => document.getElementById("prompt-exit-pin").focus(), 50);
  } else {
    document.getElementById("checkin-overlay").style.display = "none";
    activeAdaptiveSessionId = null;
    currentQuestionData = null;
    if (isClassroomDeviceSession) {
      loadTeacherDashboard();
    } else {
      loadStudentPortal();
    }
  }
}

function closePinPrompt() {
  document.getElementById("modal-pin-prompt").style.display = "none";
}

async function confirmCheckInExit(e) {
  e.preventDefault();
  const pin = document.getElementById("prompt-exit-pin").value.trim();
  const errEl = document.getElementById("pin-prompt-error");
  errEl.style.display = "none";

  try {
    await apiFetch("/api/auth/verify-pin", {
      method: "POST",
      body: JSON.stringify({ pin })
    });
    closePinPrompt();
    document.getElementById("checkin-overlay").style.display = "none";
    activeAdaptiveSessionId = null;
    currentQuestionData = null;
    loadTeacherDashboard();
  } catch (err) {
    errEl.textContent = "Invalid PIN.";
    errEl.style.display = "block";
  }
}

// ─────────────────────────────────────────────
//  Password Reset Modal (Admin)
// ─────────────────────────────────────────────

function openResetPasswordModal(id, type, name) {
  document.getElementById("reset-target-id").value = id;
  document.getElementById("reset-target-type").value = type;
  document.getElementById("reset-target-name").textContent = `Resetting password for ${type}: ${name}`;
  document.getElementById("reset-new-password").value = "";
  document.getElementById("modal-reset-password").style.display = "flex";
}

function closeResetPasswordModal() {
  document.getElementById("modal-reset-password").style.display = "none";
}

async function handleAdminResetPassword(e) {
  e.preventDefault();
  const id = document.getElementById("reset-target-id").value;
  const type = document.getElementById("reset-target-type").value;
  const new_password = document.getElementById("reset-new-password").value;

  try {
    const endpoint = type === "teacher"
      ? `/api/admin/teachers/${id}/reset-password`
      : `/api/admin/students/${id}/reset-password`;

    await apiFetch(endpoint, {
      method: "POST",
      body: JSON.stringify({ new_password })
    });

    closeResetPasswordModal();
    alert("Password reset successfully. The user will be prompted to change it on their next login.");
  } catch (err) {
    alert(err.message);
  }
}

// ─────────────────────────────────────────────
//  Audit Logs Loader
// ─────────────────────────────────────────────

async function loadAuditLogs() {
  try {
    const logs = await apiFetch("/api/admin/audit-logs");
    const tbody = document.getElementById("admin-audit-table-body");
    if (!logs || logs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No audit log events recorded yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = logs.map(l => `
      <tr>
        <td><span style="font-size: 0.8rem;">${formatDate(l.timestamp)}</span></td>
        <td><code>${escapeHtml(l.user_email || 'System')}</code></td>
        <td><span class="badge badge-neutral">${escapeHtml(l.action)}</span></td>
        <td><span style="font-size: 0.82rem; color: var(--text-muted);">${escapeHtml(l.resource_type || '—')}</span></td>
        <td><span style="font-size: 0.85rem; color: var(--text-main);">${escapeHtml(l.details)}</span></td>
      </tr>
    `).join("");
  } catch (err) {
    console.error("Error loading audit logs:", err);
  }
}

// ─────────────────────────────────────────────
//  Utility Functions
// ─────────────────────────────────────────────

function escapeHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatDate(isoString) {
  if (!isoString) return "—";
  try {
    const d = new Date(isoString);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch (e) {
    return isoString;
  }
}
