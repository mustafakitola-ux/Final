

"use strict";

/* =========================================
   MUSTARA CRM
   Local prototype - browser storage
========================================= */

const DB_KEY = "mustara_crm_database_v1";
const SESSION_KEY = "mustara_crm_session";

const emptyDatabase = {
  customers: [],
  products: [],
  movements: [],
  sales: [],
  payments: [],
  expenses: [],
  suppliers: [],
  settings: {
    businessName: "MUSTARA",
    tagline: "Rooted in Beauty",
    phone: "",
    email: ""
  }
};

let db = loadDatabase();

function loadDatabase() {
  try {
    const saved = JSON.parse(localStorage.getItem(DB_KEY));
    return saved ? { ...emptyDatabase, ...saved } : structuredClone(emptyDatabase);
  } catch {
    return structuredClone(emptyDatabase);
  }
}

function saveDatabase() {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  renderAll();
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function money(value) {
  return "TZS " + Number(value || 0).toLocaleString("en-TZ");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function resetForm(form) {
  form.reset();
  const idField = form.querySelector('[name="id"]');
  if (idField) idField.value = "";
}

function showMessage(message) {
  alert(message);
}

/* =========================================
   LOGIN
   Prototype login only - not secure auth
========================================= */

const loginForm = document.getElementById("login-form");
const loginScreen = document.getElementById("login-screen");
const mainApp = document.getElementById("main-app");

function showApplication() {
  if (loginScreen) loginScreen.hidden = true;
  if (mainApp) mainApp.hidden = false;
  renderAll();
}

if (sessionStorage.getItem(SESSION_KEY) === "active") {
  showApplication();
}

loginForm?.addEventListener("submit", event => {
  event.preventDefault();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  if (!email || !password) {
    document.getElementById("login-error").textContent =
      "Enter your email and password.";
    return;
  }

  // Temporary demonstration login.
  // Replace with secure server-side authentication before real use.
  sessionStorage.setItem(SESSION_KEY, "active");
  document.getElementById("login-error").textContent = "";
  showApplication();
});

document.getElementById("logout-button")?.addEventListener("click", () => {
  sessionStorage.removeItem(SESSION_KEY);
  location.reload();
});

/* =========================================
   PAGE NAVIGATION
========================================= */

document.querySelectorAll("#main-navigation [data-page]").forEach(button => {
  button.addEventListener("click", () => {
    const page = button.dataset.page;

    document.querySelectorAll(".page").forEach(section => {
      section.hidden = section.id !== "page-" + page;
    });

    document.querySelectorAll("#main-navigation [data-page]").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    renderAll();
  });
});

/* =========================================
   FORM OPEN / CLOSE
========================================= */

document.querySelectorAll("[data-open-form]").forEach(button => {
  button.addEventListener("click", () => {
    const form = document.getElementById(button.dataset.openForm);
    if (form) form.hidden = false;
  });
});

document.querySelectorAll("[data-cancel-form]").forEach(button => {
  button.addEventListener("click", () => {
    const form = button.closest("form");
    if (form) {
      resetForm(form);
      form.hidden = true;
    }
  });
});

/* =========================================
   CUSTOMER MANAGEMENT
========================================= */

const customerForm = document.getElementById("customer-form");

customerForm?.addEventListener("submit", event => {
  event.preventDefault();
  const data = formData(customerForm);

  const existing = db.customers.find(item => item.id === data.id);

  if (existing) {
    Object.assign(existing, data);
  } else {
    db.customers.push({ ...data, id: makeId() });
  }

  resetForm(customerForm);
  customerForm.hidden = true;
  saveDatabase();
});

document.getElementById("customer-search")?.addEventListener("input", renderCustomers);

function renderCustomers() {
  const container = document.getElementById("customers-list");
  if (!container) return;

  const query = (document.getElementById("customer-search")?.value || "")
    .toLowerCase();

  const customers = db.customers.filter(customer =>
    [customer.name, customer.phone, customer.region]
      .some(value => String(value || "").toLowerCase().includes(query))
  );

  container.innerHTML = customers.length ? customers.map(customer => `
    <article class="record-card">
      <div>
        <h3>${escapeHTML(customer.name)}</h3>
        <p>${escapeHTML(customer.phone)}</p>
        <p>${escapeHTML(customer.region)} ${escapeHTML(customer.district)}</p>
        <p>Skin: ${escapeHTML(customer.skinType || "Not recorded")}</p>
        <p>Status: ${escapeHTML(customer.status || "New")}</p>
      </div>
      <div class="record-actions">
        <button type="button" data-edit-customer="${customer.id}">Edit</button>
        <button type="button" class="danger" data-delete-customer="${customer.id}">Delete</button>
      </div>
    </article>
  `).join("") : "<p>No customers found.</p>";
}

document.addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit-customer]");
  const deleteButton = event.target.closest("[data-delete-customer]");

  if (editButton) {
    const customer = db.customers.find(item => item.id === editButton.dataset.editCustomer);
    if (!customer) return;

    customerForm.hidden = false;
    Object.entries(customer).forEach(([key, value]) => {
      if (customerForm.elements[key]) customerForm.elements[key].value = value ?? "";
    });
    customerForm.scrollIntoView({ behavior: "smooth" });
  }

  if (deleteButton) {
    const id = deleteButton.dataset.deleteCustomer;
    if (!confirm("Delete this customer?")) return;
    db.customers = db.customers.filter(item => item.id !== id);
    saveDatabase();
  }
});

/* =========================================
   PRODUCT MANAGEMENT
========================================= */

const productForm = document.getElementById("product-form");

productForm?.addEventListener("submit", event => {
  event.preventDefault();
  const data = formData(productForm);
  const existing = db.products.find(item => item.id === data.id);

  if (existing) {
    const oldOpeningStock = Number(existing.openingStock || 0);
    Object.assign(existing, data);
    existing.stock = Number(existing.stock ?? oldOpeningStock);
  } else {
    db.products.push({
      ...data,
      id: makeId(),
      stock: Number(data.openingStock || 0)
    });
  }

  resetForm(productForm);
  productForm.hidden = true;
  saveDatabase();
});

document.getElementById("product-search")?.addEventListener("input", renderProducts);

function renderProducts() {
  const container = document.getElementById("products-list");
  if (!container) return;

  const query = (document.getElementById("product-search")?.value || "").toLowerCase();

  const products = db.products.filter(product =>
    [product.name, product.brand, product.category, product.sku]
      .some(value => String(value || "").toLowerCase().includes(query))
  );

  container.innerHTML = products.length ? products.map(product => `
    <article class="record-card">
      <div>
        <h3>${escapeHTML(product.name)}</h3>
        <p>${escapeHTML(product.brand)} · ${escapeHTML(product.category)}</p>
        <p>Buying: ${money(product.buyPrice)}</p>
        <p>Selling: ${money(product.sellPrice)}</p>
        <p>Available stock: <strong>${Number(product.stock || 0)}</strong></p>
        <p>Expiry: ${escapeHTML(product.expiryDate || "Not recorded")}</p>
      </div>
      <div class="record-actions">
        <button type="button" data-edit-product="${product.id}">Edit</button>
        <button type="button" class="danger" data-delete-product="${product.id}">Delete</button>
      </div>
    </article>
  `).join("") : "<p>No products found.</p>";
}

document.addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit-product]");
  const deleteButton = event.target.closest("[data-delete-product]");

  if (editButton) {
    const product = db.products.find(item => item.id === editButton.dataset.editProduct);
    if (!product) return;

    productForm.hidden = false;
    Object.entries(product).forEach(([key, value]) => {
      if (productForm.elements[key]) productForm.elements[key].value = value ?? "";
    });
    productForm.scrollIntoView({ behavior: "smooth" });
  }

  if (deleteButton) {
    const id = deleteButton.dataset.deleteProduct;
    if (!confirm("Delete this product?")) return;
    db.products = db.products.filter(item => item.id !== id);
    saveDatabase();
  }
});

/* =========================================
   SELECT OPTIONS
========================================= */

function fillSelect(id, items, labelFunction, firstOption = null) {
  const select = document.getElementById(id);
  if (!select) return;

  const previousValue = select.value;
  select.innerHTML = "";

  if (firstOption) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = firstOption;
    select.appendChild(option);
  }

  items.forEach(item => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = labelFunction(item);
    select.appendChild(option);
  });

  if ([...select.options].some(option => option.value === previousValue)) {
    select.value = previousValue;
  }
}

function renderSelects() {
  fillSelect("stock-product", db.products,
    item => `${item.name} (Stock: ${item.stock || 0})`);

  fillSelect("sale-product", db.products,
    item => `${item.name} (Stock: ${item.stock || 0})`);

  fillSelect("sale-customer", db.customers,
    item => `${item.name} - ${item.phone}`, "Walk-in Customer");

  fillSelect("payment-customer", db.customers,
    item => `${item.name} - ${item.phone}`);
}

/* =========================================
   INVENTORY
========================================= */

document.getElementById("stock-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const form = event.currentTarget;
  const data = formData(form);
  const product = db.products.find(item => item.id === data.productId);
  const quantity = Number(data.quantity);

  if (!product || quantity <= 0) {
    showMessage("Select a valid product and quantity.");
    return;
  }

  if (data.type === "out" && quantity > Number(product.stock || 0)) {
    showMessage("Not enough stock available.");
    return;
  }

  if (data.type === "in") {
    product.stock = Number(product.stock || 0) + quantity;
  } else if (data.type === "out") {
    product.stock = Number(product.stock || 0) - quantity;
  } else {
    product.stock = quantity;
  }

  db.movements.push({
    id: makeId(),
    productId: product.id,
    productName: product.name,
    type: data.type,
    quantity,
    reason: data.reason,
    date: data.date
  });

  resetForm(form);
  saveDatabase();
});

function renderInventory() {
  const inventory = document.getElementById("inventory-list");
  const history = document.getElementById("stock-movement-history");

  if (inventory) {
    inventory.innerHTML = "<h3>Current Stock</h3>" +
      db.products.map(product => `
        <article class="record-card">
          <div>
            <strong>${escapeHTML(product.name)}</strong>
            <p>Stock: ${Number(product.stock || 0)}</p>
            <p>Minimum: ${Number(product.minimumStock || 0)}</p>
          </div>
        </article>
      `).join("");
  }

  if (history) {
    history.innerHTML = "<h3>Stock Movement History</h3>" +
      (db.movements.slice().reverse().map(item => `
        <article class="record-card">
          <div>
            <strong>${escapeHTML(item.productName)}</strong>
            <p>${escapeHTML(item.type)}: ${item.quantity}</p>
            <p>${escapeHTML(item.reason)} · ${escapeHTML(item.date)}</p>
          </div>
        </article>
      `).join("") || "<p>No stock movements recorded.</p>");
  }
}

/* =========================================
   SALES
========================================= */

document.getElementById("sale-product")?.addEventListener("change", event => {
  const product = db.products.find(item => item.id === event.target.value);
  const priceInput = document.querySelector('#sale-form [name="unitPrice"]');
  if (product && priceInput) priceInput.value = product.sellPrice || 0;
});

document.getElementById("sale-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const form = event.currentTarget;
  const data = formData(form);
  const product = db.products.find(item => item.id === data.productId);

  const quantity = Number(data.quantity);
  const unitPrice = Number(data.unitPrice);
  const discount = Number(data.discount || 0);
  const amountPaid = Number(data.amountPaid);
  const total = Math.max(0, quantity * unitPrice - discount);

  if (!product || quantity <= 0 || quantity > Number(product.stock || 0)) {
    showMessage("Invalid product or insufficient stock.");
    return;
  }

  if (discount > quantity * unitPrice || amountPaid > total) {
    showMessage("Check discount and amount paid.");
    return;
  }

  const customer = db.customers.find(item => item.id === data.customerId);

  db.sales.push({
    id: makeId(),
    customerId: data.customerId,
    customerName: customer?.name || "Walk-in Customer",
    productId: product.id,
    productName: product.name,
    quantity,
    unitPrice,
    discount,
    total,
    amountPaid,
    balance: total - amountPaid,
    paymentMethod: data.paymentMethod,
    date: data.date,
    notes: data.notes
  });

  product.stock = Number(product.stock || 0) - quantity;

  db.movements.push({
    id: makeId(),
    productId: product.id,
    productName: product.name,
    type: "out",
    quantity,
    reason: "Sale",
    date: data.date
  });

  resetForm(form);
  saveDatabase();
});

function renderSales() {
  const container = document.getElementById("sales-list");
  const recent = document.getElementById("recent-sales");

  const html = db.sales.slice().reverse().map(sale => `
    <article class="record-card">
      <div>
        <strong>${escapeHTML(sale.productName)}</strong>
        <p>Customer: ${escapeHTML(sale.customerName)}</p>
        <p>Quantity: ${sale.quantity} · Total: ${money(sale.total)}</p>
        <p>Paid: ${money(sale.amountPaid)} · Balance: ${money(sale.balance)}</p>
        <p>${escapeHTML(sale.date)}</p>
      </div>
    </article>
  `).join("") || "<p>No sales recorded.</p>";

  if (container) container.innerHTML = html;
  if (recent) recent.innerHTML = html;
}

/* =========================================
   CUSTOMER PAYMENTS
========================================= */

document.getElementById("payment-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const form = event.currentTarget;
  const data = formData(form);
  const customer = db.customers.find(item => item.id === data.customerId);

  if (!customer) {
    showMessage("Select a customer.");
    return;
  }

  let remaining = Number(data.amount);
  const relatedSales = db.sales.filter(sale =>
    sale.customerId === customer.id && sale.balance > 0
  );

  for (const sale of relatedSales) {
    const applied = Math.min(remaining, sale.balance);
    sale.balance -= applied;
    sale.amountPaid += applied;
    remaining -= applied;
    if (remaining <= 0) break;
  }

  db.payments.push({
    id: makeId(),
    customerId: customer.id,
    customerName: customer.name,
    amount: Number(data.amount),
    method: data.method,
    date: data.date
  });

  resetForm(form);
  saveDatabase();

  if (remaining > 0) {
    showMessage("Payment saved. Some amount was not matched to an outstanding sale.");
  }
});

function renderPayments() {
  const container = document.getElementById("payments-list");
  if (!container) return;

  container.innerHTML = db.payments.slice().reverse().map(payment => `
    <article class="record-card">
      <div>
        <strong>${escapeHTML(payment.customerName)}</strong>
        <p>${money(payment.amount)} · ${escapeHTML(payment.method)}</p>
        <p>${escapeHTML(payment.date)}</p>
      </div>
    </article>
  `).join("") || "<p>No payments recorded.</p>";
}

/* =========================================
   EXPENSES
========================================= */

document.getElementById("expense-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const form = event.currentTarget;
  const data = formData(form);

  db.expenses.push({
    ...data,
    id: makeId(),
    amount: Number(data.amount)
  });

  resetForm(form);
  saveDatabase();
});

function renderExpenses() {
  const container = document.getElementById("expenses-list");
  if (!container) return;

  container.innerHTML = db.expenses.slice().reverse().map(expense => `
    <article class="record-card">
      <div>
        <strong>${escapeHTML(expense.name)}</strong>
        <p>${escapeHTML(expense.category)} · ${money(expense.amount)}</p>
        <p>${escapeHTML(expense.date)}</p>
        <p>${escapeHTML(expense.notes)}</p>
      </div>
    </article>
  `).join("") || "<p>No expenses recorded.</p>";
}

/* =========================================
   SUPPLIERS
========================================= */

document.getElementById("supplier-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const form = event.currentTarget;
  const data = formData(form);
  const existing = db.suppliers.find(item => item.id === data.id);

  if (existing) Object.assign(existing, data);
  else db.suppliers.push({ ...data, id: makeId() });

  resetForm(form);
  saveDatabase();
});

function renderSuppliers() {
  const container = document.getElementById("suppliers-list");
  if (!container) return;

  container.innerHTML = db.suppliers.map(supplier => `
    <article class="record-card">
      <div>
        <strong>${escapeHTML(supplier.name)}</strong>
        <p>${escapeHTML(supplier.phone)} · ${escapeHTML(supplier.location)}</p>
        <p>${escapeHTML(supplier.products)}</p>
        <p>${escapeHTML(supplier.paymentNotes)}</p>
      </div>
      <button type="button" data-delete-supplier="${supplier.id}" class="danger">Delete</button>
    </article>
  `).join("") || "<p>No suppliers recorded.</p>";
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-delete-supplier]");
  if (!button) return;

  if (!confirm("Delete this supplier?")) return;

  db.suppliers = db.suppliers.filter(item => item.id !== button.dataset.deleteSupplier);
  saveDatabase();
});

/* =========================================
   FINANCE & DASHBOARD
========================================= */

function totalSales() {
  return db.sales.reduce((sum, sale) => sum + Number(sale.total || 0), 0);
}

function totalCostOfGoods() {
  return db.sales.reduce((sum, sale) => {
    const product = db.products.find(item => item.id === sale.productId);
    return sum + Number(product?.buyPrice || 0) * Number(sale.quantity || 0);
  }, 0);
}

function totalExpenses() {
  return db.expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
}

function totalDebts() {
  return db.sales.reduce((sum, sale) => sum + Number(sale.balance || 0), 0);
}

function renderDashboard() {
  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };

  const revenue = totalSales();
  const grossProfit = revenue - totalCostOfGoods();
  const netProfit = grossProfit - totalExpenses();
  const stock = db.products.reduce((sum, item) => sum + Number(item.stock || 0), 0);
  const lowStock = db.products.filter(item =>
    Number(item.stock || 0) <= Number(item.minimumStock || 0)
  );

  setText("total-customers", db.customers.length);
  setText("total-products", db.products.length);
  setText("total-stock", stock);
  setText("total-revenue", money(revenue));
  setText("gross-profit", money(grossProfit));
  setText("net-profit", money(netProfit));
  setText("customer-debts", money(totalDebts()));
  setText("low-stock-count", lowStock.length);

  const alerts = document.getElementById("dashboard-stock-alerts");
  if (alerts) {
    alerts.innerHTML = lowStock.map(item => `
      <p>${escapeHTML(item.name)} — Stock: ${Number(item.stock || 0)}</p>
    `).join("") || "<p>No low stock alerts.</p>";
  }
}

function renderFinance() {
  const container = document.getElementById("finance-summary");
  if (!container) return;

  const revenue = totalSales();
  const cost = totalCostOfGoods();
  const expenses = totalExpenses();

  container.innerHTML = `
    <div class="dashboard-grid">
      <article class="stat-card"><span>Revenue</span><strong>${money(revenue)}</strong></article>
      <article class="stat-card"><span>Cost of Goods Sold</span><strong>${money(cost)}</strong></article>
      <article class="stat-card"><span>Gross Profit</span><strong>${money(revenue - cost)}</strong></article>
      <article class="stat-card"><span>Expenses</span><strong>${money(expenses)}</strong></article>
      <article class="stat-card"><span>Net Profit</span><strong>${money(revenue - cost - expenses)}</strong></article>
      <article class="stat-card"><span>Outstanding Debts</span><strong>${money(totalDebts())}</strong></article>
    </div>
  `;
}

/* =========================================
   MARKETING
========================================= */

function renderMarketing() {
  const segments = document.getElementById("customer-segments");
  const followups = document.getElementById("marketing-followups");

  if (segments) {
    const counts = {};
    db.customers.forEach(customer => {
      const status = customer.status || "New";
      counts[status] = (counts[status] || 0) + 1;
    });

    segments.innerHTML = Object.entries(counts).map(([status, count]) =>
      `<p>${escapeHTML(status)}: ${count}</p>`
    ).join("") || "<p>No customer segments yet.</p>";
  }

  if (followups) {
    followups.innerHTML = "<h3>Customer Follow-up List</h3>" +
      db.customers.filter(customer =>
        ["New", "Potential", "Inactive"].includes(customer.status)
      ).map(customer => `
        <p>${escapeHTML(customer.name)} — ${escapeHTML(customer.phone)}</p>
      `).join("") || "<p>No follow-ups pending.</p>";
  }
}

document.getElementById("prepare-marketing-message")?.addEventListener("click", () => {
  const message = document.getElementById("marketing-message")?.value || "";
  if (!message.trim()) {
    showMessage("Write a message first.");
    return;
  }

  const url = "https://wa.me/?text=" + encodeURIComponent(message);
  window.open(url, "_blank", "noopener");
});

/* =========================================
   REPORTS
========================================= */

function filteredSales() {
  const start = document.getElementById("report-start")?.value;
  const end = document.getElementById("report-end")?.value;

  return db.sales.filter(sale =>
    (!start || sale.date >= start) &&
    (!end || sale.date <= end)
  );
}

document.getElementById("generate-report")?.addEventListener("click", () => {
  const sales = filteredSales();
  const revenue = sales.reduce((sum, sale) => sum + Number(sale.total || 0), 0);
  const container = document.getElementById("reports-content");

  if (!container) return;

  container.innerHTML = `
    <h3>Sales Report</h3>
    <p>Number of sales: ${sales.length}</p>
    <p>Total revenue: ${money(revenue)}</p>
    <p>Outstanding balance: ${money(
      sales.reduce((sum, sale) => sum + Number(sale.balance || 0), 0)
    )}</p>
  `;
});

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function exportCSV(filename, rows) {
  if (!rows.length) {
    showMessage("No data to export.");
    return;
  }

  const headers = [...new Set(rows.flatMap(row => Object.keys(row)))];
  const csv = [
    headers.join(","),
    ...rows.map(row => headers.map(key =>
      `"${String(row[key] ?? "").replace(/"/g, '""')}"`
    ).join(","))
  ].join("\n");

  downloadFile(filename, "\uFEFF" + csv, "text/csv;charset=utf-8");
}

document.getElementById("export-report-csv")?.addEventListener("click", () => {
  exportCSV("mustara-sales-report.csv", filteredSales());
});

document.getElementById("export-report-pdf")?.addEventListener("click", () => {
  window.print();
});

/* =========================================
   SETTINGS
========================================= */

const settingsForm = document.getElementById("business-settings-form");

function loadSettings() {
  if (!settingsForm) return;

  Object.entries(db.settings).forEach(([key, value]) => {
    if (settingsForm.elements[key]) {
      settingsForm.elements[key].value = value ?? "";
    }
  });
}

settingsForm?.addEventListener("submit", event => {
  event.preventDefault();
  db.settings = { ...db.settings, ...formData(settingsForm) };
  saveDatabase();
  showMessage("Business settings saved.");
});

/* =========================================
   BACKUP & RESTORE
========================================= */

document.getElementById("backup-json")?.addEventListener("click", () => {
  downloadFile(
    "MUSTARA-backup-" + today() + ".json",
    JSON.stringify(db, null, 2),
    "application/json"
  );
});

document.getElementById("restore-json")?.addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const restored = JSON.parse(reader.result);

      const requiredArrays = [
        "customers", "products", "movements", "sales",
        "payments", "expenses", "suppliers"
      ];

      if (!requiredArrays.every(key => Array.isArray(restored[key]))) {
        throw new Error("Invalid backup structure.");
      }

      if (!confirm("Restore backup? Current CRM data will be replaced.")) return;

      db = { ...emptyDatabase, ...restored };
      saveDatabase();
      loadSettings();
      showMessage("Backup restored successfully.");
    } catch {
      showMessage("Invalid backup file.");
    }
  };

  reader.readAsText(file);
  event.target.value = "";
});

document.getElementById("export-customers")?.addEventListener("click", () =>
  exportCSV("mustara-customers.csv", db.customers));

document.getElementById("export-products")?.addEventListener("click", () =>
  exportCSV("mustara-products.csv", db.products));

document.getElementById("export-sales")?.addEventListener("click", () =>
  exportCSV("mustara-sales.csv", db.sales));

document.getElementById("export-stock")?.addEventListener("click", () =>
  exportCSV("mustara-stock.csv", db.movements));

/* =========================================
   AI ASSISTANT - LOCAL DEMONSTRATION ONLY
========================================= */

document.getElementById("ai-chat-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const input = document.getElementById("ai-message");
  const history = document.getElementById("ai-chat-history");
  const question = input.value.trim();

  if (!question || !history) return;

  const userMessage = document.createElement("p");
  userMessage.className = "chat-user";
  userMessage.textContent = "You: " + question;
  history.appendChild(userMessage);

  const answer = document.createElement("p");
  answer.className = "chat-assistant";
  answer.textContent =
    "MUSTARA AI is not connected to an AI service yet. " +
    "This prototype can store CRM information, but it cannot independently analyse your business data using AI.";

  history.appendChild(answer);
  input.value = "";
});

/* =========================================
   NOTIFICATIONS
========================================= */

document.getElementById("notification-button")?.addEventListener("click", () => {
  const lowStock = db.products.filter(item =>
    Number(item.stock || 0) <= Number(item.minimumStock || 0)
  );

  const expired = db.products.filter(item =>
    item.expiryDate && item.expiryDate < today()
  );

  showMessage(
    `Low stock products: ${lowStock.length}\nExpired products: ${expired.length}`
  );
});

/* =========================================
   RENDER EVERYTHING
========================================= */

function renderAll() {
  renderCustomers();
  renderProducts();
  renderSelects();
  renderInventory();
  renderSales();
  renderPayments();
  renderExpenses();
  renderSuppliers();
  renderDashboard();
  renderFinance();
  renderMarketing();
  loadSettings();
}

renderAll();
