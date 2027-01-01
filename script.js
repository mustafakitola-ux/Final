
"use strict";

/*
 MUSTARA CRM
 Initial browser-storage version.
 Production cloud database and secure authentication
 will be configured in the backend stage.
*/

const DB_KEY = "mustara_crm_v1";
const SESSION_KEY = "mustara_session";

const emptyDB = {
  customers: [],
  products: [],
  movements: [],
  sales: [],
  expenses: [],
  suppliers: [],
  payments: [],
  settings: {
    businessName: "MUSTARA",
    tagline: "Rooted in Beauty",
    phone: "",
    email: ""
  }
};

let db = loadDB();

function loadDB() {
  try {
    const saved = localStorage.getItem(DB_KEY);
    return saved ? { ...structuredClone(emptyDB), ...JSON.parse(saved) }
      : structuredClone(emptyDB);
  } catch {
    return structuredClone(emptyDB);
  }
}

function saveDB() {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  renderAll();
}

function id() {
  return crypto.randomUUID();
}

function money(value) {
  return "TZS " + Number(value || 0).toLocaleString("en-TZ");
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function toast(message) {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function number(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function stockOf(productId) {
  const product = db.products.find(p => p.id === productId);
  if (!product) return 0;

  return number(product.openingStock) +
    db.movements.filter(m => m.productId === productId)
      .reduce((sum, m) => {
        if (m.type === "in") return sum + number(m.quantity);
        if (m.type === "out") return sum - number(m.quantity);
        if (m.type === "adjustment") return number(m.quantity);
        return sum;
      }, 0) -
    db.sales.filter(s => s.productId === productId && !s.reversed)
      .reduce((sum, s) => sum + number(s.quantity), 0);
}

function emptyList(message) {
  return `<div class="empty-state">${safe(message)}</div>`;
}

function recordActions(type, record) {
  return `
    <div class="record-actions">
      <button type="button" data-edit="${type}" data-id="${record.id}">Edit</button>
      <button type="button" class="danger" data-delete="${type}" data-id="${record.id}">Delete</button>
    </div>`;
}

/* LOGIN
   Temporary local login only.
   Replace with Supabase authentication before real customer data.
*/
const loginScreen = document.getElementById("login-screen");
const mainApp = document.getElementById("main-app");

function showApp() {
  loginScreen.hidden = true;
  mainApp.hidden = false;
  renderAll();
}

if (sessionStorage.getItem(SESSION_KEY) === "active") {
  showApp();
}

document.getElementById("login-form").addEventListener("submit", e => {
  e.preventDefault();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  // Temporary local-only access.
  // This is NOT secure authentication.
  if (email && password.length >= 8) {
    sessionStorage.setItem(SESSION_KEY, "active");
    document.getElementById("login-error").textContent = "";
    showApp();
  } else {
    document.getElementById("login-error").textContent =
      "Enter an email and a password of at least 8 characters.";
  }
});

document.getElementById("logout-button").addEventListener("click", () => {
  sessionStorage.removeItem(SESSION_KEY);
  mainApp.hidden = true;
  loginScreen.hidden = false;
});

/* NAVIGATION */

document.getElementById("main-navigation").addEventListener("click", e => {
  const button = e.target.closest("[data-page]");
  if (!button) return;

  document.querySelectorAll(".sidebar nav button")
    .forEach(b => b.classList.toggle("active", b === button));

  document.querySelectorAll(".page").forEach(page => {
    page.hidden = page.id !== "page-" + button.dataset.page;
  });

  renderAll();
});

/* FORM OPEN/CLOSE */

document.addEventListener("click", e => {
  const open = e.target.closest("[data-open-form]");
  if (open) {
    const form = document.getElementById(open.dataset.openForm);
    form.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const cancel = e.target.closest("[data-cancel-form]");
  if (cancel) {
    const form = cancel.closest("form");
    form.reset();
    form.hidden = true;
  }
});

function resetForm(form) {
  form.reset();
  const hiddenId = form.querySelector('[name="id"]');
  if (hiddenId) hiddenId.value = "";
}

/* CUSTOMERS */

const customerForm = document.getElementById("customer-form");

customerForm.addEventListener("submit", e => {
  e.preventDefault();
  const data = formData(customerForm);

  if (!data.name.trim() || !data.phone.trim()) {
    return toast("Customer name and phone are required.");
  }

  if (data.id) {
    const index = db.customers.findIndex(x => x.id === data.id);
    if (index >= 0) db.customers[index] = { ...db.customers[index], ...data };
  } else {
    db.customers.push({
      ...data,
      id: id(),
      createdAt: new Date().toISOString()
    });
  }

  resetForm(customerForm);
  customerForm.hidden = true;
  saveDB();
  toast("Customer saved.");
});

function renderCustomers() {
  const search = document.getElementById("customer-search").value.toLowerCase();

  const list = db.customers.filter(c =>
    [c.name, c.phone, c.region, c.district, c.skinConcerns, c.hairConcerns]
      .join(" ").toLowerCase().includes(search)
  );

  document.getElementById("customers-list").innerHTML = list.length
    ? list.map(c => `
      <article class="record-card">
        <h3>${safe(c.name)}</h3>
        <p>Phone: ${safe(c.phone)}</p>
        <p>Location: ${safe([c.region, c.district, c.area].filter(Boolean).join(", "))}</p>
        <p>Skin type: ${safe(c.skinType)}</p>
        <p>Skin concerns: ${safe(c.skinConcerns)}</p>
        <p>Hair type: ${safe(c.hairType)}</p>
        <p>Hair concerns: ${safe(c.hairConcerns)}</p>
        <p>Allergies: ${safe(c.allergies)}</p>
        <p>Current products: ${safe(c.currentProducts)}</p>
        <p>Previous products: ${safe(c.previousProducts)}</p>
        <p>Problem products: ${safe(c.problemProducts)}</p>
        <p>Preferences: ${safe(c.preferences)}</p>
        <p>Status: ${safe(c.status)}</p>
        <p>Notes: ${safe(c.notes)}</p>
        <p>Purchases: ${db.sales.filter(s => s.customerId === c.id && !s.reversed).length}</p>
        ${recordActions("customer", c)}
      </article>`).join("")
    : emptyList("No customers found.");
}

document.getElementById("customer-search").addEventListener("input", renderCustomers);

/* PRODUCTS */

const productForm = document.getElementById("product-form");

productForm.addEventListener("submit", e => {
  e.preventDefault();
  const data = formData(productForm);

  if (!data.name.trim()) return toast("Product name is required.");

  if (data.id) {
    const index = db.products.findIndex(p => p.id === data.id);
    if (index >= 0) {
      const old = db.products[index];
      db.products[index] = { ...old, ...data };
    }
  } else {
    db.products.push({
      ...data,
      id: id(),
      openingStock: number(data.openingStock)
    });
  }

  resetForm(productForm);
  productForm.hidden = true;
  saveDB();
  toast("Product saved.");
});

function renderProducts() {
  const search = document.getElementById("product-search").value.toLowerCase();

  const list = db.products.filter(p =>
    [p.name, p.brand, p.category, p.sku].join(" ").toLowerCase().includes(search)
  );

  document.getElementById("products-list").innerHTML = list.length
    ? list.map(p => `
      <article class="record-card">
        <h3>${safe(p.name)}</h3>
        <p>Brand: ${safe(p.brand)}</p>
        <p>Category: ${safe(p.category)}</p>
        <p>SKU: ${safe(p.sku)}</p>
        <p>Buying price: ${money(p.buyPrice)}</p>
        <p>Selling price: ${money(p.sellPrice)}</p>
        <p>Wholesale: ${money(p.wholesalePrice)}</p>
        <p>Current stock: <strong>${stockOf(p.id)}</strong></p>
        <p>Expiry: ${safe(p.expiryDate)}</p>
        <p>Batch: ${safe(p.batchNumber)}</p>
        <p>Ingredients: ${safe(p.ingredients)}</p>
        <p>Directions: ${safe(p.directions)}</p>
        <p>Warnings: ${safe(p.warnings)}</p>
        <p>Description: ${safe(p.description)}</p>
        ${recordActions("product", p)}
      </article>`).join("")
    : emptyList("No products found.");
}

document.getElementById("product-search").addEventListener("input", renderProducts);

/* STOCK */

document.getElementById("stock-form").addEventListener("submit", e => {
  e.preventDefault();
  const data = formData(e.currentTarget);
  const qty = number(data.quantity);

  if (qty <= 0) return toast("Enter a valid quantity.");

  if (data.type === "out" && qty > stockOf(data.productId)) {
    return toast("Not enough stock available.");
  }

  if (data.type === "adjustment" && qty < 0) {
    return toast("Adjustment cannot be negative.");
  }

  db.movements.push({ ...data, id: id(), quantity: qty });
  e.currentTarget.reset();
  saveDB();
  toast("Stock movement saved.");
});

function renderInventory() {
  const productOptions = db.products.map(p =>
    `<option value="${p.id}">${safe(p.name)} — Stock: ${stockOf(p.id)}</option>`
  ).join("");

  document.getElementById("stock-product").innerHTML =
    '<option value="">Select product</option>' + productOptions;

  document.getElementById("sale-product").innerHTML =
    '<option value="">Select product</option>' + productOptions;

  document.getElementById("inventory-list").innerHTML =
    db.products.length ? db.products.map(p => {
      const stock = stockOf(p.id);
      const low = stock <= number(p.minimumStock);
      return `<article class="record-card">
        <h3>${safe(p.name)}</h3>
        <p>Available: <strong>${stock}</strong></p>
        <p>${low ? '<span class="status warning">Low stock</span>' :
          '<span class="status success">Stock available</span>'}</p>
      </article>`;
    }).join("") : emptyList("No products registered.");

  document.getElementById("stock-movement-history").innerHTML =
    "<h3>Stock Movement History</h3>" +
    (db.movements.length ? db.movements.slice().reverse().map(m => {
      const p = db.products.find(x => x.id === m.productId);
      return `<article class="record-card">
        <p>${safe(p?.name || "Deleted product")}</p>
        <p>${safe(m.type)} — ${safe(m.quantity)}</p>
        <p>${safe(m.reason)} — ${safe(m.date)}</p>
      </article>`;
    }).join("") : emptyList("No stock movements."));
}

/* SALES */

document.getElementById("sale-form").addEventListener("submit", e => {
  e.preventDefault();
  const data = formData(e.currentTarget);
  const product = db.products.find(p => p.id === data.productId);

  if (!product) return toast("Select a valid product.");

  const qty = number(data.quantity);
  const price = number(data.unitPrice);
  const discount = number(data.discount);
  const total = qty * price - discount;
  const paid = number(data.amountPaid);

  if (qty <= 0 || price < 0 || discount < 0 || total < 0) {
    return toast("Check quantity, price and discount.");
  }

  if (qty > stockOf(product.id)) {
    return toast("Insufficient stock.");
  }

  if (paid < 0 || paid > total) {
    return toast("Amount paid must be between zero and total.");
  }

  db.sales.push({
    ...data,
    id: id(),
    quantity: qty,
    unitPrice: price,
    discount,
    total,
    amountPaid: paid,
    balance: total - paid,
    cost: qty * number(product.buyPrice),
    reversed: false
  });

  e.currentTarget.reset();
  saveDB();
  toast("Sale recorded.");
});

function renderSales() {
  document.getElementById("sale-customer").innerHTML =
    '<option value="">Walk-in Customer</option>' +
    db.customers.map(c => `<option value="${c.id}">${safe(c.name)}</option>`).join("");

  document.getElementById("sales-list").innerHTML =
    db.sales.length ? db.sales.slice().reverse().map(s => {
      const p = db.products.find(x => x.id === s.productId);
      const c = db.customers.find(x => x.id === s.customerId);
      return `<article class="record-card">
        <h3>${safe(p?.name || "Product")}</h3>
        <p>Customer: ${safe(c?.name || "Walk-in")}</p>
        <p>Date: ${safe(s.date)}</p>
        <p>Quantity: ${s.quantity}</p>
        <p>Total: ${money(s.total)}</p>
        <p>Paid: ${money(s.amountPaid)}</p>
        <p>Balance: ${money(s.balance)}</p>
        <p>${s.reversed ? '<span class="status danger">Reversed</span>' :
          '<span class="status success">Completed</span>'}</p>
        ${!s.reversed ? `<div class="record-actions">
          <button class="danger" data-reverse-sale="${s.id}">Reverse Sale</button>
        </div>` : ""}
      </article>`;
    }).join("") : emptyList("No sales recorded.");
}

/* FINANCE AND CUSTOMER PAYMENTS */

document.getElementById("payment-form").addEventListener("submit", e => {
  e.preventDefault();
  const data = formData(e.currentTarget);
  const customer = db.customers.find(c => c.id === data.customerId);
  const amount = number(data.amount);

  if (!customer || amount <= 0) return toast("Check customer and amount.");

  db.payments.push({ ...data, id: id(), amount });
  e.currentTarget.reset();
  saveDB();
  toast("Payment recorded.");
});

function renderFinance() {
  document.getElementById("payment-customer").innerHTML =
    '<option value="">Select customer</option>' +
    db.customers.map(c => `<option value="${c.id}">${safe(c.name)}</option>`).join("");

  const outstanding = db.sales.filter(s => !s.reversed)
    .reduce((sum, s) => sum + number(s.balance), 0);

  document.getElementById("finance-summary").innerHTML = `
    <div class="dashboard-grid">
      <article class="stat-card"><span>Outstanding Sale Balances</span><strong>${money(outstanding)}</strong></article>
      <article class="stat-card"><span>Recorded Payments</span><strong>${money(db.payments.reduce((a,p)=>a+number(p.amount),0))}</strong></article>
    </div>`;

  document.getElementById("payments-list").innerHTML =
    db.payments.slice().reverse().map(p => {
      const c = db.customers.find(x => x.id === p.customerId);
      return `<article class="record-card">
        <p>${safe(c?.name || "Customer")}</p>
        <p>${money(p.amount)} — ${safe(p.method)} — ${safe(p.date)}</p>
      </article>`;
    }).join("") || emptyList("No payments recorded.");
}

/* EXPENSES */

document.getElementById("expense-form").addEventListener("submit", e => {
  e.preventDefault();
  const data = formData(e.currentTarget);

  if (number(data.amount) <= 0) return toast("Enter a valid expense amount.");

  db.expenses.push({ ...data, id: id(), amount: number(data.amount) });
  e.currentTarget.reset();
  saveDB();
  toast("Expense saved.");
});

function renderExpenses() {
  document.getElementById("expenses-list").innerHTML =
    db.expenses.slice().reverse().map(x => `
      <article class="record-card">
        <h3>${safe(x.name)}</h3>
        <p>${safe(x.category)} — ${money(x.amount)}</p>
        <p>${safe(x.date)} — ${safe(x.notes)}</p>
        <button class="danger" data-delete="expense" data-id="${x.id}">Delete</button>
      </article>`).join("") || emptyList("No expenses recorded.");
}

/* SUPPLIERS */

document.getElementById("supplier-form").addEventListener("submit", e => {
  e.preventDefault();
  const data = formData(e.currentTarget);

  if (!data.name.trim()) return toast("Supplier name is required.");

  if (data.id) {
    const i = db.suppliers.findIndex(x => x.id === data.id);
    if (i >= 0) db.suppliers[i] = { ...db.suppliers[i], ...data };
  } else {
    db.suppliers.push({ ...data, id: id() });
  }

  resetForm(e.currentTarget);
  saveDB();
  toast("Supplier saved.");
});

function renderSuppliers() {
  document.getElementById("suppliers-list").innerHTML =
    db.suppliers.map(s => `
      <article class="record-card">
        <h3>${safe(s.name)}</h3>
        <p>${safe(s.phone)} — ${safe(s.location)}</p>
        <p>${safe(s.products)}</p>
        ${recordActions("supplier", s)}
      </article>`).join("") || emptyList("No suppliers registered.");
}

/* MARKETING */

function renderMarketing() {
  const groups = ["New", "Active", "Returning", "VIP", "Inactive", "Potential"];
  document.getElementById("customer-segments").innerHTML =
    groups.map(status => {
      const count = db.customers.filter(c => c.status === status).length;
      return `<p>${safe(status)} customers: <strong>${count}</strong></p>`;
    }).join("");

  const inactive = db.customers.filter(c => {
    const purchases = db.sales.filter(s => s.customerId === c.id && !s.reversed);
    if (!purchases.length) return true;
    const last = purchases.map(s => s.date).sort().at(-1);
    return (Date.now() - new Date(last).getTime()) / 86400000 >= 30;
  });

  document.getElementById("marketing-followups").innerHTML =
    "<h3>Customers to Follow Up</h3>" +
    (inactive.map(c => `<p>${safe(c.name)} — ${safe(c.phone)}</p>`).join("") ||
      emptyList("No follow-ups pending."));
}

document.getElementById("prepare-marketing-message").addEventListener("click", () => {
  const message = document.getElementById("marketing-message").value.trim();
  if (!message) return toast("Write a message first.");

  const url = "https://wa.me/?text=" + encodeURIComponent(message);
  window.open(url, "_blank", "noopener");
});

/* REPORTS */

function reportData() {
  const start = document.getElementById("report-start").value;
  const end = document.getElementById("report-end").value;

  return db.sales.filter(s =>
    !s.reversed &&
    (!start || s.date >= start) &&
    (!end || s.date <= end)
  );
}

function generateReport() {
  const sales = reportData();
  const revenue = sales.reduce((a,s) => a + number(s.total), 0);
  const cost = sales.reduce((a,s) => a + number(s.cost), 0);
  const expenses = db.expenses.filter(x =>
    (!document.getElementById("report-start").value ||
      x.date >= document.getElementById("report-start").value) &&
    (!document.getElementById("report-end").value ||
      x.date <= document.getElementById("report-end").value)
  ).reduce((a,x) => a + number(x.amount), 0);

  const profit = revenue - cost;

  document.getElementById("reports-content").innerHTML = `
    <div class="dashboard-grid">
      <article class="stat-card"><span>Revenue</span><strong>${money(revenue)}</strong></article>
      <article class="stat-card"><span>Cost of Goods</span><strong>${money(cost)}</strong></article>
      <article class="stat-card"><span>Gross Profit</span><strong>${money(profit)}</strong></article>
      <article class="stat-card"><span>Expenses</span><strong>${money(expenses)}</strong></article>
      <article class="stat-card"><span>Net Profit Estimate</span><strong>${money(profit-expenses)}</strong></article>
    </div>
    <h3>Transactions: ${sales.length}</h3>
    ${sales.map(s => {
      const p = db.products.find(x => x.id === s.productId);
      return `<p>${safe(s.date)} — ${safe(p?.name)} — ${money(s.total)}</p>`;
    }).join("")}`;
}

document.getElementById("generate-report").addEventListener("click", generateReport);

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function csv(rows) {
  return rows.map(row => row.map(v =>
    '"' + String(v ?? "").replace(/"/g, '""') + '"'
  ).join(",")).join("\n");
}

document.getElementById("export-report-csv").addEventListener("click", () => {
  const rows = [["Date","Product","Quantity","Revenue","Cost","Profit"]];
  reportData().forEach(s => {
    const p = db.products.find(x => x.id === s.productId);
    rows.push([s.date, p?.name, s.quantity, s.total, s.cost, s.total-s.cost]);
  });
  downloadFile("mustara-report.csv", csv(rows), "text/csv;charset=utf-8");
});

document.getElementById("export-report-pdf").addEventListener("click", () => window.print());

/* DASHBOARD */

function renderDashboard() {
  const activeSales = db.sales.filter(s => !s.reversed);
  const revenue = activeSales.reduce((a,s) => a + number(s.total), 0);
  const cost = activeSales.reduce((a,s) => a + number(s.cost), 0);
  const expenses = db.expenses.reduce((a,x) => a + number(x.amount), 0);
  const debts = activeSales.reduce((a,s) => a + number(s.balance), 0);
  const stockTotal = db.products.reduce((a,p) => a + stockOf(p.id), 0);
  const low = db.products.filter(p => stockOf(p.id) <= number(p.minimumStock));

  document.getElementById("total-customers").textContent = db.customers.length;
  document.getElementById("total-products").textContent = db.products.length;
  document.getElementById("total-stock").textContent = stockTotal;
  document.getElementById("total-revenue").textContent = money(revenue);
  document.getElementById("gross-profit").textContent = money(revenue-cost);
  document.getElementById("net-profit").textContent = money(revenue-cost-expenses);
  document.getElementById("customer-debts").textContent = money(debts);
  document.getElementById("low-stock-count").textContent = low.length;

  document.getElementById("recent-sales").innerHTML =
    activeSales.slice(-5).reverse().map(s => {
      const p = db.products.find(x => x.id === s.productId);
      return `<p>${safe(p?.name)} — ${money(s.total)} — ${safe(s.date)}</p>`;
    }).join("") || emptyList("No sales yet.");

  document.getElementById("dashboard-stock-alerts").innerHTML =
    low.map(p => `<p>${safe(p.name)}: ${stockOf(p.id)} remaining</p>`).join("") ||
    emptyList("No low-stock products.");
}

/* SETTINGS */

document.getElementById("business-settings-form").addEventListener("submit", e => {
  e.preventDefault();
  db.settings = { ...db.settings, ...formData(e.currentTarget) };
  saveDB();
  toast("Business settings saved.");
});

/* BACKUP AND RESTORE */

document.getElementById("backup-json").addEventListener("click", () => {
  downloadFile("MUSTARA-backup.json", JSON.stringify(db, null, 2), "application/json");
});

document.getElementById("restore-json").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file) return;

  try {
    const imported = JSON.parse(await file.text());
    if (!imported || !Array.isArray(imported.customers) ||
        !Array.isArray(imported.products) ||
        !Array.isArray(imported.sales)) {
      throw new Error("Invalid backup");
    }

    if (!confirm("Restore backup? Current browser data will be replaced.")) return;

    db = { ...structuredClone(emptyDB), ...imported };
    saveDB();
    toast("Backup restored.");
  } catch {
    toast("Invalid backup file.");
  }

  e.target.value = "";
});

function exportCSV(type) {
  const data = db[type] || [];
  if (!data.length) return toast("No records to export.");

  const keys = [...new Set(data.flatMap(x => Object.keys(x)))];
  const rows = [keys, ...data.map(x => keys.map(k => x[k]))];
  downloadFile(`mustara-${type}.csv`, csv(rows), "text/csv;charset=utf-8");
}

document.getElementById("export-customers").addEventListener("click", () => exportCSV("customers"));
document.getElementById("export-products").addEventListener("click", () => exportCSV("products"));
document.getElementById("export-sales").addEventListener("click", () => exportCSV("sales"));
document.getElementById("export-stock").addEventListener("click", () => exportCSV("movements"));

/* EDIT AND DELETE */

document.addEventListener("click", e => {
  const edit = e.target.closest("[data-edit]");
  if (edit) {
    const type = edit.dataset.edit;
    const form = document.getElementById(type + "-form");
    const collection = type === "customer" ? db.customers :
      type === "product" ? db.products : db.suppliers;
    const record = collection.find(x => x.id === edit.dataset.id);
    if (!record) return;

    form.hidden = false;
    Object.entries(record).forEach(([key, value]) => {
      if (form.elements.namedItem(key)) form.elements.namedItem(key).value = value ?? "";
    });
    form.scrollIntoView({ behavior: "smooth" });
  }

  const del = e.target.closest("[data-delete]");
  if (del) {
    if (!confirm("Delete this record?")) return;

    const type = del.dataset.delete;
    const key = type === "customer" ? "customers" :
      type === "product" ? "products" :
      type === "supplier" ? "suppliers" : "expenses";

    db[key] = db[key].filter(x => x.id !== del.dataset.id);
    saveDB();
    toast("Record deleted.");
  }

  const reverse = e.target.closest("[data-reverse-sale]");
  if (reverse) {
    const sale = db.sales.find(s => s.id === reverse.dataset.reverseSale);
    if (!sale || sale.reversed) return;
    if (!confirm("Reverse this sale and return its quantity to stock?")) return;

    sale.reversed = true;
    sale.reversedAt = new Date().toISOString();
    saveDB();
    toast("Sale reversed and stock restored.");
  }
});

/* AI PLACEHOLDER */

document.getElementById("ai-chat-form").addEventListener("submit", async e => {
  e.preventDefault();
  const input = document.getElementById("ai-message");
  const history = document.getElementById("ai-chat-history");
  const message = input.value.trim();
  if (!message) return;

  const user = document.createElement("div");
  user.className = "chat-message user";
  user.textContent = message;
  history.appendChild(user);

  const reply = document.createElement("div");
  reply.className = "chat-message bot";
  reply.textContent =
    "AI integration has not been connected yet. This assistant will be connected through a secure backend in the next development stage.";
  history.appendChild(reply);

  input.value = "";
  history.scrollTop = history.scrollHeight;
});

/* APP INITIALIZATION */

function renderAll() {
  renderDashboard();
  renderCustomers();
  renderProducts();
  renderInventory();
  renderSales();
  renderFinance();
  renderExpenses();
  renderSuppliers();
  renderMarketing();
}

renderAll();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(err =>
      console.error("Service worker registration failed:", err)
    );
  });
}
