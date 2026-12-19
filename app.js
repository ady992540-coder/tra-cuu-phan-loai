/* Website tra cứu phân loại chức năng — không phụ thuộc thư viện ngoài. */

let DATA = null;
const state = { query: "", keyword: null };

const $ = (selector) => document.querySelector(selector);

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

/* Bỏ dấu tiếng Việt để tìm được cả khi gõ không dấu. */
function norm(value) {
  return String(value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

function countLeaves(node) {
  if (node.nhiem_vu) return 1;
  return (node.con || []).reduce((sum, child) => sum + countLeaves(child), 0);
}

function countTasks(node) {
  if (node.nhiem_vu) return node.nhiem_vu.length;
  return (node.con || []).reduce((sum, child) => sum + countTasks(child), 0);
}

function prepare(data) {
  data.nhom = data.nhom || [];
  data.tu_khoa_nhanh = data.tu_khoa_nhanh || [];

  function prep(node) {
    const ownParts = [
      node.so,
      node.ten,
      node.ma_cu,
      ...(node.tu_khoa || []),
      ...(node.file_chinh || [])
    ];
    node._own = norm(ownParts.join(" "));

    if (node.nhiem_vu) {
      node.nhiem_vu.forEach((task) => {
        task._search = norm(`${task.run} ${task.ten}`);
      });
      node._all = `${node._own} ${node.nhiem_vu.map((t) => t._search).join(" ")}`;
    } else {
      (node.con || []).forEach(prep);
      node._all = `${node._own} ${(node.con || []).map((c) => c._all).join(" ")}`;
    }
  }

  data.nhom.forEach(prep);
  return data;
}

function renderStats() {
  const stats = DATA.thong_ke || {};
  const groups = stats.nhom_cap_1 ?? DATA.nhom.length;
  const leaves = stats.nhom_la ?? DATA.nhom.reduce((s, g) => s + countLeaves(g), 0);
  const tasks = stats.nhiem_vu ?? DATA.nhom.reduce((s, g) => s + countTasks(g), 0);
  const version = DATA.phien_ban ?? "?";

  const items = [
    [groups, "nhóm cấp 1"],
    [leaves, "nhóm lá"],
    [tasks, "nhiệm vụ"],
    [DATA.tu_khoa_nhanh.length, "từ khóa nhanh"],
    [`v${version}`, DATA.ngay_cap_nhat ? `bản ${DATA.ngay_cap_nhat}` : "phiên bản"]
  ];

  $("#stats").innerHTML = items
    .map(([value, label]) => `<div class="stat"><b>${esc(value)}</b><span>${esc(label)}</span></div>`)
    .join("");
}

function chipNumbers(keyword) {
  return (keyword.nhom || []).join("–");
}

function renderChips() {
  const active = state.keyword ? state.keyword.khoa : "";
  $("#chips").innerHTML = DATA.tu_khoa_nhanh
    .map((keyword, index) => {
      const isActive = keyword.khoa === active;
      return `<button type="button" class="chip${isActive ? " active" : ""}" data-index="${index}" title="${esc(keyword.nhan_dien || keyword.mo_ta || "")}">${esc(keyword.khoa)} <span>${esc(chipNumbers(keyword))}</span></button>`;
    })
    .join("");
}

function renderTasks(tasks) {
  return tasks
    .map((task) => `<li><span class="run">${esc(task.run)}</span><span>${esc(task.ten)}</span></li>`)
    .join("");
}

function renderLeaf(node, q, stats, forcedAll) {
  const ownMatch = !q || node._own.includes(q);
  let tasks = node.nhiem_vu;

  if (q && !forcedAll && !ownMatch) {
    tasks = node.nhiem_vu.filter((task) => task._search.includes(q));
  }
  if (q && !forcedAll && !ownMatch && tasks.length === 0) return "";
  if (forcedAll) tasks = node.nhiem_vu;

  stats.leaves += 1;
  stats.tasks += tasks.length;

  const countLabel = tasks.length === node.nhiem_vu.length
    ? `${node.nhiem_vu.length} việc`
    : `${tasks.length}/${node.nhiem_vu.length} việc`;

  return `<div class="leaf">
    <div class="leaf-head">
      <span class="so">${esc(node.so)}</span>
      <span class="leaf-title">${esc(node.ten)}</span>
      <span class="pill">${esc(countLabel)}</span>
    </div>
    <ul class="tasks">${renderTasks(tasks)}</ul>
  </div>`;
}

function renderBranch(node, depth, q, stats, forcedAll) {
  if (node.nhiem_vu) return renderLeaf(node, q, stats, forcedAll);

  const ownMatch = forcedAll || !q || node._own.includes(q);
  if (q && !forcedAll && !node._all.includes(q)) return "";

  let inner = "";
  for (const child of node.con || []) {
    inner += renderBranch(child, depth + 1, q, stats, ownMatch);
  }
  if (!inner) return "";

  const count = node.tong_nhiem_vu ?? countTasks(node);
  return `<section class="branch depth-${depth}">
    <div class="branch-head">
      <span class="so">${esc(node.so)}</span>
      <span>${esc(node.ten)}</span>
      <span class="pill">${esc(count)} việc</span>
    </div>
    <div class="branch-body">${inner}</div>
  </section>`;
}

function renderGroup(root, q, stats, openAll) {
  if (q && !root._all.includes(q)) return "";

  const ownMatch = !q || root._own.includes(q);
  let inner = "";
  for (const child of root.con || []) {
    inner += renderBranch(child, 2, q, stats, ownMatch);
  }
  if (!inner) return "";

  stats.groups += 1;

  const tags = (root.tu_khoa || [])
    .map((tag) => `<span class="tag">${esc(tag)}</span>`)
    .join("");
  const files = (root.file_chinh || [])
    .map((file) => `<code>${esc(file)}</code>`)
    .join(" ");

  return `<details class="group-card"${openAll ? " open" : ""}>
    <summary class="group-head">
      <span class="group-no">${esc(root.so)}</span>
      <span class="group-heading">
        <strong>${esc(root.ten)}</strong>
        <small>Mã cũ: ${esc(root.ma_cu || "—")} · ${esc(root.tong_nhiem_vu ?? countTasks(root))} việc</small>
      </span>
      <span class="group-count">${esc(root.tong_nhiem_vu ?? countTasks(root))} việc</span>
    </summary>
    <div class="group-body">
      <div class="group-meta">
        <div><span class="meta-label">Từ khóa:</span> ${tags || "—"}</div>
        <div><span class="meta-label">File chính:</span> ${files || "—"}</div>
      </div>
      <div class="tree">${inner}</div>
    </div>
  </details>`;
}

function updateMeta(stats, q) {
  const keyword = state.keyword;
  const totalGroups = DATA.nhom.length;
  const totalTasks = DATA.thong_ke?.nhiem_vu ?? DATA.nhom.reduce((s, g) => s + countTasks(g), 0);
  const shownTasks = q
    ? stats.tasks
    : stats.tasks;

  if (q) {
    const keywordText = keyword ? ` · từ khóa ${keyword.khoa}` : "";
    $("#resultMeta").textContent = `🔎 Tìm thấy ${shownTasks} nhiệm vụ trong ${stats.groups} nhóm cho “${state.query}”${keywordText}.`;
  } else if (keyword) {
    $("#resultMeta").textContent = `🏷️ Đang lọc theo từ khóa ${keyword.khoa}: ${stats.groups} nhóm, ${shownTasks} nhiệm vụ.`;
  } else {
    $("#resultMeta").textContent = `📚 Đang hiển thị tất cả ${stats.groups}/${totalGroups} nhóm · ${shownTasks}/${totalTasks} nhiệm vụ.`;
  }
}

function render() {
  if (!DATA) return;

  const q = norm(state.query);
  const allowed = state.keyword ? new Set(state.keyword.nhom || []) : null;
  const openAll = Boolean(q || state.keyword);
  const stats = { groups: 0, leaves: 0, tasks: 0 };
  let html = "";

  for (const root of DATA.nhom) {
    if (allowed && !allowed.has(String(root.so))) continue;
    html += renderGroup(root, q, stats, openAll);
  }

  $("#groups").innerHTML = html;
  $("#noResult").classList.toggle("hidden", html !== "");
  updateMeta(stats, q);
}

function clearFilters() {
  state.query = "";
  state.keyword = null;
  const input = $("#search");
  if (input) input.value = "";
  renderChips();
  render();
}

function bindEvents() {
  const input = $("#search");
  input.addEventListener("input", () => {
    state.query = input.value.trim();
    if (state.query) state.keyword = null;
    renderChips();
    render();
  });

  $("#clearBtn").addEventListener("click", clearFilters);

  $("#chips").addEventListener("click", (event) => {
    const button = event.target.closest(".chip");
    if (!button) return;
    const index = Number(button.dataset.index);
    const keyword = DATA.tu_khoa_nhanh[index];
    if (!keyword) return;

    if (state.keyword && state.keyword.khoa === keyword.khoa) {
      state.keyword = null;
    } else {
      state.keyword = keyword;
      state.query = "";
      input.value = "";
    }
    renderChips();
    render();
  });

  $("#printBtn").addEventListener("click", () => window.print());

  window.addEventListener("beforeprint", () => {
    document.querySelectorAll("details.group-card").forEach((details) => {
      details.dataset.wasOpen = details.open ? "1" : "0";
      details.open = true;
    });
  });
  window.addEventListener("afterprint", () => {
    document.querySelectorAll("details.group-card").forEach((details) => {
      details.open = details.dataset.wasOpen === "1";
    });
  });
}

async function init() {
  try {
    bindEvents();
    const response = await fetch("data.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    DATA = prepare(await response.json());

    renderStats();
    renderChips();

    const checklistLink = $("#checklistLink");
    if (DATA.checklist_url) {
      checklistLink.href = DATA.checklist_url;
    } else {
      checklistLink.classList.add("hidden");
    }

    render();
  } catch (error) {
    $("#groups").innerHTML = `<div class="empty">🔴 Không tải được dữ liệu: ${esc(error.message)}</div>`;
    $("#resultMeta").textContent = "Lỗi tải dữ liệu.";
  }
}

init();
