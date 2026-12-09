"use strict";
const SAMPLE_DATA = {
  // Danh mục: id, tên, màu, biểu tượng (emoji), loại (chi hoặc thu)
  categories: [
    { id: "c1", name: "Ăn uống",   color: "#ec4d8c", type: "expense" },
    { id: "c2", name: "Di chuyển", color: "#a855f7", type: "expense" },
    { id: "c3", name: "Mua sắm",   color: "#f59e0b", type: "expense" },
    { id: "c4", name: "Học tập",   color: "#3b82f6", type: "expense" },
    { id: "c5", name: "Giải trí",  color: "#14b8a6", type: "expense" },
    { id: "c6", name: "Lương",     color: "#22c55e", type: "income" },
    { id: "c7", name: "Làm thêm",  color: "#f472b6", type: "income" }
  ],
  // Ngân sách tháng: id danh mục -> số tiền tối đa (₫)
  budgets: { c1: 2000000, c2: 600000, c3: 1000000, c4: 800000, c5: 500000 },
  // Giao dịch mẫu
  transactions: [
    { id: "t1",  amount: 8000000, type: "income",  categoryId: "c6", day: 1,  note: "Lương tháng" },
    { id: "t2",  amount: 1500000, type: "income",  categoryId: "c7", day: 3,  note: "Dạy kèm tiếng Anh" },
    { id: "t3",  amount: 65000,   type: "expense", categoryId: "c1", day: 2,  note: "Cơm trưa" },
    { id: "t4",  amount: 45000,   type: "expense", categoryId: "c1", day: 3,  note: "Trà sữa" },
    { id: "t5",  amount: 850000,  type: "expense", categoryId: "c1", day: 5,  note: "Đi ăn với bạn" },
    { id: "t6",  amount: 120000,  type: "expense", categoryId: "c2", day: 4,  note: "Nạp thẻ xe buýt" },
    { id: "t7",  amount: 540000,  type: "expense", categoryId: "c3", day: 6,  note: "Áo khoác" },
    { id: "t8",  amount: 320000,  type: "expense", categoryId: "c4", day: 7,  note: "Mua giáo trình" },
    { id: "t9",  amount: 480000,  type: "expense", categoryId: "c5", day: 8,  note: "Xem phim và bắp nước" },
    { id: "t10", amount: 70000,   type: "expense", categoryId: "c1", day: 8,  note: "Bún bò" },
    { id: "t11", amount: 95000,   type: "expense", categoryId: "c2", day: 9,  note: "Taxi công nghệ" },
    { id: "t12", amount: 1250000, type: "expense", categoryId: "c3", day: 10, note: "Giày thể thao" }
  ]
};

// Tài khoản giả lập (không có máy chủ nên mật khẩu để sẵn trong code)
const USERS = { "Chou": { pass: "123456", name: "Chou" }, "Chou~Chou": { pass: "123456", name: "Chou~Chou" } };
const PER_PAGE = 5;

//tiện ích với luu trữ theo từng người dùng
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const money = (n) => Number(n).toLocaleString("vi-VN") + " ₫";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => "x" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// Lấy ngày theo giờ trên máy (toISOString dùng giờ UTC nên trước 7h sáng ở VN sẽ lùi 1 ngày)
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const monthKey = () => today().slice(0, 7); // dạng YYYY-MM

let user = null, db = null, page = 1, editTx = null, editCat = null;

function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove("show"), 2200);
}
function save() { localStorage.setItem("pfd_data_" + user, JSON.stringify(db)); }
function load() {
  const raw = localStorage.getItem("pfd_data_" + user);
  if (raw) { try { db = JSON.parse(raw); return; } catch (e) { /* dữ liệu hỏng thì nạp lại mẫu */ } }
  // Lần đầu: sao chép dữ liệu mẫu và đổi "day" thành ngày đầy đủ của tháng này
  db = JSON.parse(JSON.stringify(SAMPLE_DATA));
  db.transactions.forEach((t) => { t.date = monthKey() + "-" + String(t.day).padStart(2, "0"); delete t.day; });
  save();
}
const cat = (id) => db.categories.find((c) => c.id === id) || { name: "(đã xóa)", color: "#999" };

//trang chủ của chou
function show(id) { ["home", "login", "app", "bye"].forEach((k) => ($("#" + k).hidden = k !== id)); }
$("#go-login").onclick = () => { show("login"); $("#l-user").focus(); };
$("#back-home").onclick = () => { $("#login-form").reset(); $("#l-err").textContent = ""; show("home"); };
$("#exit").onclick = () => {
  window.close(); // trình duyệt chỉ cho đóng tab do code mở ra
  show("bye");    // nếu không đóng được thì hiện màn hình tạm biệt
};
$("#again").onclick = () => show("home");

$("#login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const typed = $("#l-user").value.trim(), p = $("#l-pass").value;
  // Không phân biệt chữ hoa/thường, nhưng vẫn lấy đúng tên tài khoản đã khai báo
  const u = Object.keys(USERS).find((k) => k.toLowerCase() === typed.toLowerCase());
  if (!typed || !p) { $("#l-err").textContent = "Hãy nhập đủ tên đăng nhập và mật khẩu."; return; }
  if (!u || USERS[u].pass !== p) { $("#l-err").textContent = "Sai tên đăng nhập hoặc mật khẩu."; return; }
  sessionStorage.setItem("pfd_user", u); start(u);
});
$("#logout").onclick = () => { sessionStorage.removeItem("pfd_user"); location.reload(); };

function start(u) {
  user = u; load();
  show("app");
  $("#hello").textContent = "Chào " + USERS[u].name + "!";
  $("#f-date").value = today();
  renderAll();
}


function fillCatSelect(sel, type, withAll) {
  const list = type ? db.categories.filter((c) => c.type === type) : db.categories;
  sel.innerHTML = (withAll ? '<option value="">Mọi danh mục</option>' : "") +
    list.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
}
$("#f-type").onchange = () => fillCatSelect($("#f-cat"), $("#f-type").value);

function setErr(k, m) { document.querySelector(`[data-err="${k}"]`).textContent = m || ""; }

$("#tx-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const amount = Number($("#f-amount").value), date = $("#f-date").value, note = $("#f-note").value.trim();
  const type = $("#f-type").value, cid = $("#f-cat").value;
  let ok = true;
  setErr("amount", !$("#f-amount").value ? (ok = false, "Hãy nhập số tiền.") : amount <= 0 ? (ok = false, "Số tiền phải lớn hơn 0.") : amount > 1e12 ? (ok = false, "Số tiền quá lớn.") : "");
  setErr("cat", cid ? "" : (ok = false, "Hãy chọn danh mục (thêm ở tab Danh mục nếu chưa có)."));
  setErr("date", !date || isNaN(new Date(date)) ? (ok = false, "Hãy chọn ngày hợp lệ.") : "");
  setErr("note", note.length > 100 ? (ok = false, "Ghi chú tối đa 100 ký tự.") : "");
  if (!ok) return;
  if (editTx) Object.assign(db.transactions.find((t) => t.id === editTx), { amount, type, categoryId: cid, date, note });
  else db.transactions.push({ id: uid(), amount, type, categoryId: cid, date, note });
  save(); toast(editTx ? "Đã lưu thay đổi " : "Đã thêm giao dịch");
  resetTx(); renderAll();
});
function resetTx() {
  editTx = null; $("#tx-form").reset(); $("#f-date").value = today();
  $("#tx-title").textContent = "Thêm giao dịch"; $("#tx-save").textContent = "Thêm giao dịch"; $("#tx-cancel").hidden = true;
  $("#f-type").onchange(); $$("[data-err]").forEach((s) => (s.textContent = ""));
}
$("#tx-cancel").onclick = resetTx;


["q", "q-type", "q-cat", "q-from", "q-to", "q-sort"].forEach((id) => $("#" + id).addEventListener("input", () => { page = 1; renderList(); }));
$("#prev").onclick = () => { page--; renderList(); };
$("#next").onclick = () => { page++; renderList(); };

function renderList() {
  const q = $("#q").value.trim().toLowerCase(), ty = $("#q-type").value, ca = $("#q-cat").value;
  const from = $("#q-from").value, to = $("#q-to").value, so = $("#q-sort").value;
  let rows = db.transactions.filter((t) =>
    (!q || (t.note + " " + cat(t.categoryId).name).toLowerCase().includes(q)) &&
    (!ty || t.type === ty) && (!ca || t.categoryId === ca) && (!from || t.date >= from) && (!to || t.date <= to));
  rows.sort((a, b) => ({ dd: b.date.localeCompare(a.date), da: a.date.localeCompare(b.date), ad: b.amount - a.amount, aa: a.amount - b.amount }[so]));
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE)); page = Math.min(Math.max(1, page), pages);
  $("#tx-list").innerHTML = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((t) => {
    const c = cat(t.categoryId), inc = t.type === "income";
    return `<li class="item"><div class="info"><b>${esc(t.note || c.name)}</b><small>${esc(c.name)} · ${t.date.split("-").reverse().join("/")}</small></div>
      <span class="amt ${inc ? "pos" : "neg"}">${inc ? "+" : "−"}${money(t.amount)}</span>
      <span class="acts"><button data-edit="${t.id}"> Sửa</button><button data-del="${t.id}"> Xóa</button></span></li>`;
  }).join("") || '<li class="empty"> Chưa có giao dịch nào khớp bộ lọc.</li>';
  $("#pg").textContent = `Trang ${page}/${pages} (${rows.length} giao dịch)`;
  $("#prev").disabled = page <= 1; $("#next").disabled = page >= pages;
}
// Sửa / xóa giao dịch (dùng ủy quyền sự kiện)
$("#tx-list").addEventListener("click", (e) => {
  const ed = e.target.dataset.edit, dl = e.target.dataset.del;
  if (dl && confirm("Xóa giao dịch này?")) { db.transactions = db.transactions.filter((t) => t.id !== dl); save(); toast("Đã xóa giao dịch"); if (editTx === dl) resetTx(); renderAll(); }
  if (ed) {
    const t = db.transactions.find((x) => x.id === ed); editTx = ed;
    $("#f-type").value = t.type; fillCatSelect($("#f-cat"), t.type); $("#f-cat").value = t.categoryId;
    $("#f-amount").value = t.amount; $("#f-date").value = t.date; $("#f-note").value = t.note;
    $("#tx-title").textContent = "Sửa giao dịch"; $("#tx-save").textContent = "Lưu thay đổi"; $("#tx-cancel").hidden = false;
    $("#tx-form").scrollIntoView({ behavior: "smooth" });
  }
});


$("#cat-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("#c-name").value.trim();
  const dup = db.categories.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== editCat);
  setErr("cname", !name ? "Hãy nhập tên danh mục." : dup ? "Tên danh mục đã tồn tại." : "");
  if (!name || dup) return;
  const data = { name, color: $("#c-color").value };
  if (editCat) Object.assign(db.categories.find((c) => c.id === editCat), data);
  else db.categories.push({ id: uid(), type: "expense", ...data });
  save(); toast(editCat ? "Đã cập nhật danh mục " : "Đã thêm danh mục");
  resetCat(); renderAll();
});
function resetCat() {
  editCat = null; $("#cat-form").reset(); setErr("cname", "");
  $("#cat-title").textContent = "Thêm danh mục"; $("#cat-save").textContent = "Thêm danh mục"; $("#cat-cancel").hidden = true;
}
$("#cat-cancel").onclick = resetCat;
$("#cat-list").addEventListener("click", (e) => {
  const ed = e.target.dataset.edit, dl = e.target.dataset.del;
  if (dl) {
    if (db.transactions.some((t) => t.categoryId === dl)) return toast("Danh mục đang có giao dịch, không thể xóa.");
    if (confirm("Xóa danh mục này?")) { db.categories = db.categories.filter((c) => c.id !== dl); delete db.budgets[dl]; save(); if (editCat === dl) resetCat(); renderAll(); }
  }
  if (ed) {
    const c = cat(ed); editCat = ed;
    $("#c-name").value = c.name; $("#c-color").value = c.color;
    $("#cat-title").textContent = "Sửa danh mục"; $("#cat-save").textContent = "Lưu thay đổi"; $("#cat-cancel").hidden = false;
  }
});


function renderBudgets() {
  const mk = monthKey();
  $("#bud-title").textContent = "Ngân sách tháng " + mk.slice(5) + "/" + mk.slice(0, 4);
  $("#bud-list").innerHTML = db.categories.filter((c) => c.type === "expense").map((c) => {
    const spent = db.transactions.filter((t) => t.type === "expense" && t.categoryId === c.id && t.date.startsWith(mk)).reduce((s, t) => s + t.amount, 0);
    const limit = db.budgets[c.id] || 0, pct = limit ? Math.round((spent / limit) * 100) : 0;
    // Dưới 70%: xanh | 70% đến 99%: vàng | từ 100%: đỏ
    const color = pct >= 100 ? "var(--bad)" : pct >= 70 ? "var(--warn)" : "var(--ok)";
    return `<li class="bud"><div class="bud-head"><b>${esc(c.name)}</b>
      <input type="number" min="0" step="10000" value="${limit || ""}" placeholder="Ngân sách" data-bud="${c.id}" aria-label="Ngân sách ${esc(c.name)}"></div>
      <div class="bar"><i style="width:${Math.min(pct, 100)}%;background:${limit ? color : "transparent"}"></i></div>
      <small class="muted">${limit ? `Đã chi ${money(spent)} / ${money(limit)} (${pct}%)` : `Đã chi ${money(spent)} · chưa đặt ngân sách`}</small></li>`;
  }).join("");
}
$("#bud-list").addEventListener("change", (e) => {
  const id = e.target.dataset.bud; if (!id) return;
  const v = Number(e.target.value);
  if (v < 0 || isNaN(v)) { toast("Ngân sách phải là số không âm."); return renderBudgets(); }
  db.budgets[id] = v; save(); renderBudgets();
  const c = cat(id); toast("Đã lưu ngân sách " + c.name);
});


function renderAll() {
  const sum = (ty) => db.transactions.filter((t) => t.type === ty).reduce((s, t) => s + t.amount, 0);
  const inc = sum("income"), out = sum("expense");
  $("#s-in").textContent = money(inc); $("#s-out").textContent = money(out); $("#s-bal").textContent = money(inc - out);
  const keep = $("#f-cat").value; fillCatSelect($("#f-cat"), $("#f-type").value); if (keep) $("#f-cat").value = keep;
  const q = $("#q-cat").value; fillCatSelect($("#q-cat"), "", true); $("#q-cat").value = q;
  $("#cat-list").innerHTML = db.categories.map((c) => `<li class="item"><div class="info"><b>${esc(c.name)}</b><small>${c.type === "income" ? "Thu nhập" : "Chi tiêu"}</small></div>
    <span class="acts"><button data-edit="${c.id}"> Sửa</button><button data-del="${c.id}"> Xóa</button></span></li>`).join("");
  renderList(); renderBudgets();
}

// Chuyển tab
$$(".tab").forEach((b) => (b.onclick = () => {
  $$(".tab").forEach((x) => x.classList.toggle("on", x === b));
  ["tx", "cat", "bud"].forEach((k) => ($("#tab-" + k).hidden = k !== b.dataset.tab));
}));

// Tự đăng nhập lại nếu phiên còn (đóng tab thì phải đăng nhập lại)
const saved = sessionStorage.getItem("pfd_user");
if (saved && USERS[saved]) start(saved);
