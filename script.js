const USERS_KEY = "kp_demo_users_v1";
const SESSION_KEY = "kp_demo_session_v1";
const TRANSACTION_PREFIX = "kp_demo_transactions_v1_";
const TARGET_PREFIX = "kp_demo_target_v1_";

let currentUser = null;
let transactions = [];

function showPage(pageId) {
    ["loginPage", "registerPage", "appPage"].forEach(id => {
        document.getElementById(id).classList.add("hidden");
    });
    document.getElementById(pageId).classList.remove("hidden");
    document.getElementById("loginMessage").textContent = "";
    document.getElementById("registerMessage").textContent = "";
}

function showView(viewId) {
    document.querySelectorAll(".app-view").forEach(view => view.classList.add("hidden"));
    document.getElementById(viewId).classList.remove("hidden");
    document.querySelectorAll(".menu-item").forEach(item => item.classList.toggle("active", item.dataset.view === viewId));
    closeMenu();
    if (viewId === "statementView") renderStatement();
    if (viewId === "targetView") renderTarget();
}

function closeMenu() {
    const menu = document.getElementById("sideMenu");
    const toggle = document.getElementById("menuToggle");
    menu.classList.add("hidden");
    toggle.setAttribute("aria-expanded", "false");
}

function getTarget() {
    if (!currentUser) return null;
    try { return JSON.parse(localStorage.getItem(TARGET_PREFIX + currentUser)) || null; }
    catch { return null; }
}

function saveTarget(target) {
    if (currentUser) localStorage.setItem(TARGET_PREFIX + currentUser, JSON.stringify(target));
}

function togglePassword(inputId, button) {
    const input = document.getElementById(inputId);

    if (input.type === "password") {
        input.type = "text";
        button.textContent = "Sembunyikan";
    } else {
        input.type = "password";
        button.textContent = "Tampilkan";
    }
}

function getUsers() {
    try {
        return JSON.parse(localStorage.getItem(USERS_KEY)) || {};
    } catch {
        return {};
    }
}

function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

async function hashPassword(password) {
    if (!window.crypto?.subtle) {
        throw new Error(
            "Fitur keamanan tidak tersedia. Buka index.html melalui browser modern atau localhost."
        );
    }

    const data = new TextEncoder().encode(password);
    const hash = await crypto.subtle.digest("SHA-256", data);

    return Array.from(new Uint8Array(hash))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

function dataKey(username) {
    return TRANSACTION_PREFIX + username;
}

function loadTransactions(username) {
    try {
        return JSON.parse(localStorage.getItem(dataKey(username))) || [];
    } catch {
        return [];
    }
}

function saveTransactions() {
    if (!currentUser) return;

    localStorage.setItem(
        dataKey(currentUser),
        JSON.stringify(transactions)
    );
}

function toLocalDateTimeValue(date) {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
}

function formatTransactionDate(value) {
    const date = new Date(value.length === 10 ? value + "T12:00:00" : value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: value.length > 10 ? "short" : undefined }).format(date);
}

function formatRupiah(amount) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(amount);
}

function enterDashboard(username) {
    currentUser = username;
    transactions = loadTransactions(username);

    document.getElementById("headerGreeting").textContent = "Halo, " + username + "! Kelola tabunganmu hari ini.";
    document.getElementById("profileUsername").textContent = username;
    document.getElementById("profileAvatar").textContent = username.charAt(0).toUpperCase();
    document.getElementById("transactionDate").value = toLocalDateTimeValue(new Date());
    showPage("appPage");
    showView("dashboardView");
    renderTransactions();
}

function showMessage(elementId, message, type = "error") {
    const element = document.getElementById(elementId);
    element.textContent = message;
    element.className = "message " + type;
}


// NAVIGASI MENU
 document.getElementById("menuToggle").addEventListener("click", function() {
    const menu = document.getElementById("sideMenu");
    const isOpening = menu.classList.contains("hidden");
    menu.classList.toggle("hidden", !isOpening);
    this.setAttribute("aria-expanded", String(isOpening));
});

document.querySelectorAll(".menu-item").forEach(item => {
    item.addEventListener("click", () => showView(item.dataset.view));
});

document.addEventListener("click", event => {
    if (!event.target.closest(".menu-area")) closeMenu();
});

// TOMBOL TAMBAH TARGET
 document.getElementById("addTargetBtn").addEventListener("click", function() {
    const form = document.getElementById("targetForm");
    const opening = form.classList.contains("hidden");
    form.classList.toggle("hidden", !opening);
    this.setAttribute("aria-expanded", String(opening));
    this.textContent = opening ? "×" : "＋";
    if (opening) document.getElementById("targetName").focus();
});

// SIMPAN TARGET TABUNGAN PER AKUN
document.getElementById("targetForm").addEventListener("submit", function(event) {
    event.preventDefault();
    if (!currentUser) return;
    const name = document.getElementById("targetName").value.trim();
    const amount = Number(document.getElementById("targetAmount").value);
    if (!name || !Number.isSafeInteger(amount) || amount <= 0) {
        return showMessage("targetMessage", "Masukkan nama dan nominal target yang valid.");
    }
    saveTarget({ name, amount });
    renderTarget();
    document.getElementById("targetForm").classList.add("hidden");
    document.getElementById("addTargetBtn").textContent = "＋";
    document.getElementById("addTargetBtn").setAttribute("aria-expanded", "false");
    showMessage("targetMessage", "Target tabungan berhasil disimpan.", "success");
});

function renderTarget() {
    const target = getTarget();
    const balance = transactions.reduce((sum, item) => sum + (item.type === "income" ? item.amount : -item.amount), 0);
    if (!target) {
        document.getElementById("savedTargetName").textContent = "Belum ada target";
        document.getElementById("targetProgressText").textContent = formatRupiah(Math.max(0, balance));
        document.getElementById("targetGoalText").textContent = "dari Rp0";
        document.getElementById("targetProgressBar").style.width = "0%";
        document.getElementById("targetPercent").textContent = "Atur target tabunganmu untuk melihat progres.";
        return;
    }
    const saved = Math.max(0, balance);
    const percent = Math.min(100, Math.round(saved / target.amount * 100));
    document.getElementById("savedTargetName").textContent = target.name;
    document.getElementById("targetProgressText").textContent = formatRupiah(saved);
    document.getElementById("targetGoalText").textContent = "dari " + formatRupiah(target.amount);
    document.getElementById("targetProgressBar").style.width = percent + "%";
    document.getElementById("targetPercent").textContent = percent + "% tercapai" + (percent >= 100 ? ". Target tercapai!" : ". Semangat menabung!");
    document.getElementById("targetName").value = target.name;
    document.getElementById("targetAmount").value = target.amount;
}

function renderStatement() {
    let income = 0, expense = 0;
    transactions.forEach(item => item.type === "income" ? income += item.amount : expense += item.amount);
    document.getElementById("statementIncome").textContent = formatRupiah(income);
    document.getElementById("statementExpense").textContent = formatRupiah(expense);
    document.getElementById("statementBalance").textContent = formatRupiah(income - expense);

    // Grafik 12 bulan pada tahun berjalan, berdasarkan tanggal transaksi.
    const year = new Date().getFullYear();
    const monthly = Array.from({ length: 12 }, () => ({ income: 0, expense: 0 }));
    transactions.forEach(item => {
        const date = new Date(item.date.length === 10 ? item.date + "T12:00:00" : item.date);
        if (!Number.isNaN(date.getTime()) && date.getFullYear() === year) {
            monthly[date.getMonth()][item.type] += Number(item.amount) || 0;
        }
    });
    const maxValue = Math.max(1, ...monthly.flatMap(m => [m.income, m.expense]));
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const chart = document.getElementById("monthlyChart");
    chart.replaceChildren();
    monthly.forEach((month, index) => {
        const group = document.createElement("div"); group.className = "month-column";
        const bars = document.createElement("div"); bars.className = "month-bars";
        [[month.income, "income-bar", "Pemasukan"], [month.expense, "expense-bar", "Pengeluaran"]].forEach(([value, className, label]) => {
            const bar = document.createElement("div"); bar.className = "month-bar " + className;
            bar.style.height = Math.max(value ? 3 : 0, value / maxValue * 150) + "px";
            bar.title = label + " " + monthNames[index] + ": " + formatRupiah(value);
            bar.setAttribute("aria-label", bar.title); bars.appendChild(bar);
        });
        const label = document.createElement("span"); label.className = "month-label"; label.textContent = monthNames[index];
        group.append(bars, label); chart.appendChild(group);
    });

    const list = document.getElementById("statementList");
    list.replaceChildren();
    document.getElementById("statementEmpty").classList.toggle("hidden", transactions.length > 0);
    [...transactions].sort((a,b) => b.date.localeCompare(a.date)).forEach(item => {
        const row = document.createElement("tr");
        const dateText = formatTransactionDate(item.date);
        [dateText, item.name, item.type === "income" ? "Pemasukan" : "Pengeluaran", formatRupiah(item.amount)].forEach((value, index) => {
            const cell = document.createElement("td"); cell.textContent = value;
            if (index === 2) cell.className = item.type === "income" ? "income" : "expense";
            row.appendChild(cell);
        });
        list.appendChild(row);
    });
}

// REGISTRASI
document.getElementById("registerForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const username = document.getElementById("registerUsername")
        .value.trim();
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (username.length < 3) {
        return showMessage(
            "registerMessage",
            "Username minimal 3 karakter."
        );
    }

    if (password.length < 6) {
        return showMessage(
            "registerMessage",
            "Kata sandi minimal 6 karakter."
        );
    }

    if (password !== confirmPassword) {
        return showMessage(
            "registerMessage",
            "Konfirmasi kata sandi tidak cocok."
        );
    }

    try {
        const users = getUsers();

        if (users[username]) {
            return showMessage(
                "registerMessage",
                "Username sudah digunakan."
            );
        }

        const passwordHash = await hashPassword(password);

        // Periksa kembali data sebelum menyimpan.
        const latestUsers = getUsers();

        if (latestUsers[username]) {
            return showMessage(
                "registerMessage",
                "Username sudah digunakan."
            );
        }

        latestUsers[username] = { passwordHash };
        saveUsers(latestUsers);

        this.reset();

        showMessage(
            "loginMessage",
            "Registrasi berhasil! Silakan login.",
            "success"
        );

        showPage("loginPage");
        showMessage(
            "loginMessage",
            "Registrasi berhasil! Silakan login.",
            "success"
        );
    } catch (error) {
        showMessage("registerMessage", error.message);
    }
});


// LOGIN
document.getElementById("loginForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const username = document.getElementById("loginUsername")
        .value.trim();
    const password = document.getElementById("loginPassword").value;

    try {
        const users = getUsers();
        const user = users[username];

        if (!user || !user.passwordHash) {
            return showMessage(
                "loginMessage",
                "Username tidak ditemukan. Pastikan menggunakan akun yang didaftarkan."
            );
        }

        const passwordHash = await hashPassword(password);

        if (passwordHash !== user.passwordHash) {
            return showMessage(
                "loginMessage",
                "Kata sandi salah. Periksa kembali huruf besar, huruf kecil, dan angka."
            );
        }

        sessionStorage.setItem(SESSION_KEY, username);
        this.reset();

        enterDashboard(username);
    } catch (error) {
        showMessage("loginMessage", error.message);
    }
});


// TAMBAH TRANSAKSI
document.getElementById("transactionForm").addEventListener("submit", function(event) {
    event.preventDefault();

    if (!currentUser) return;

    const type = document.getElementById("transactionType").value;
    const name = document.getElementById("transactionName").value.trim();
    const amount = Number(
        document.getElementById("transactionAmount").value
    );
    const date = document.getElementById("transactionDate").value;

    if (!name || !Number.isSafeInteger(amount) || amount <= 0 || !date) {
        return showMessage(
            "transactionMessage",
            "Periksa nama, tanggal, dan nominal transaksi."
        );
    }

    transactions.push({
        id: Date.now().toString() + Math.random().toString(16).slice(2),
        type,
        name,
        amount,
        date
    });

    saveTransactions();
    renderTransactions();
    this.reset();

    document.getElementById("transactionDate").value = toLocalDateTimeValue(new Date());

    showMessage(
        "transactionMessage",
        "Transaksi berhasil disimpan.",
        "success"
    );
});


// TAMPILKAN TRANSAKSI
function renderTransactions() {
    let income = 0;
    let expense = 0;

    transactions.forEach(transaction => {
        if (transaction.type === "income") {
            income += transaction.amount;
        } else {
            expense += transaction.amount;
        }
    });

    document.getElementById("totalIncome").textContent =
        formatRupiah(income);

    document.getElementById("totalExpense").textContent =
        formatRupiah(expense);

    document.getElementById("balance").textContent =
        formatRupiah(income - expense);

    const list = document.getElementById("transactionList");
    const emptyMessage = document.getElementById("emptyMessage");

    list.replaceChildren();

    emptyMessage.classList.toggle("hidden", transactions.length > 0);

    const sortedTransactions = [...transactions].sort((a, b) => {
        return b.date.localeCompare(a.date);
    });

    sortedTransactions.forEach(transaction => {
        const row = document.createElement("tr");

        const values = [
            formatTransactionDate(transaction.date),
            transaction.name,
            transaction.type === "income" ? "Pemasukan" : "Pengeluaran",
            formatRupiah(transaction.amount)
        ];

        values.forEach((value, index) => {
            const cell = document.createElement("td");
            cell.textContent = value;

            if (index === 2) {
                cell.className =
                    transaction.type === "income" ? "income" : "expense";
            }

            row.appendChild(cell);
        });

        const actionCell = document.createElement("td");
        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Hapus";
        deleteButton.className = "danger delete-btn";

        deleteButton.addEventListener("click", function() {
            if (!confirm("Hapus transaksi ini?")) return;

            transactions = transactions.filter(item =>
                item.id !== transaction.id
            );

            saveTransactions();
            renderTransactions();
        });

        actionCell.appendChild(deleteButton);
        row.appendChild(actionCell);
        list.appendChild(row);
    });
    renderTarget();
    renderStatement();
}


// LOGOUT
function logout() {
    sessionStorage.removeItem(SESSION_KEY);

    currentUser = null;
    transactions = [];

    document.getElementById("loginForm").reset();
    document.getElementById("registerForm").reset();
    document.getElementById("transactionForm").reset();

    document.querySelectorAll(".password-wrap input").forEach(input => {
        input.type = "password";
    });

    document.querySelectorAll(".password-wrap button").forEach(button => {
        button.textContent = "Tampilkan";
    });

    closeMenu();
    showPage("loginPage");
}


// PULIHKAN SESI JIKA MASIH ADA
(function restoreSession() {
    try {
        const savedSession = sessionStorage.getItem(SESSION_KEY);
        const savedUsers = getUsers();

        if (savedSession && savedUsers[savedSession]) {
            enterDashboard(savedSession);
        } else {
            sessionStorage.removeItem(SESSION_KEY);
            showPage("loginPage");
        }
    } catch {
        showPage("loginPage");
    }
})();
