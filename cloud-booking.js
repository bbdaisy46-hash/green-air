"use strict";

const bookingCloud = window.GreenAirCloud;
const appScope = location.pathname.replace(/index\.html$/, "");
const runStorageKey = "green-air-test-run:" + appScope;
const eventStorageKey = "green-air-test-events:" + appScope;
const readTab = (key) => {
  try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
};
const writeTab = (key, value) => {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* In-memory fallback. */ }
};
const newIdentifier = () => crypto.randomUUID();
let testRunId = readTab(runStorageKey);
let eventQueue = readTab(eventStorageKey) || [];
let eventFlush;
let analyticsRetryAt = 0;
let stopWatching;
let orderLoad;
let orderRevision = 0;
let orderLoadState = "idle";
let liveOrders = false;
let bookingBusy = false;
let bookingNotice = "";
let accountMode = "signin";
let accountNotice = "";
let accountReturn = "";
let accountBusy = false;
let accountEmail = "";
let seatNotice = "";
let seatAvailability = { trip: null, out: new Set(), back: new Set() };
let seatLoad;

function runId() {
  if (!testRunId) {
    testRunId = newIdentifier();
    writeTab(runStorageKey, testRunId);
  }
  return testRunId;
}
function trackEvent(name) {
  if (!bookingCloud.configured) return;
  eventQueue = eventQueue.slice(-99);
  eventQueue.push({ owner: bookingCloud.user?.id || null, p_id: newIdentifier(), p_run: runId(),
    p_name: name, p_time: new Date().toISOString() });
  writeTab(eventStorageKey, eventQueue);
  void flushEvents(true);
}
function flushEvents(allowGuest = false) {
  if (!bookingCloud.configured || !eventQueue.length || eventFlush) return eventFlush;
  if (!bookingCloud.user && (!allowGuest || Date.now() < analyticsRetryAt)) return undefined;
  eventFlush = (async () => {
    const user = bookingCloud.user || await bookingCloud.ensureGuest();
    if (!user) return;
    while (eventQueue.length && bookingCloud.user?.id === user.id) {
      const event = eventQueue[0];
      const { owner, ...args } = event;
      if (!owner || owner === user.id) {
        event.owner = user.id;
        writeTab(eventStorageKey, eventQueue);
        await bookingCloud.rpc("green_air_record_event", args, { keepalive: true, owner: user.id });
      }
      eventQueue = eventQueue.filter((item) => item.p_id !== event.p_id);
      writeTab(eventStorageKey, eventQueue);
    }
  })().catch(() => { analyticsRetryAt = Date.now() + 30000; })
    .finally(() => { eventFlush = null; });
  return eventFlush;
}

function updateAccountLink() {
  const nav = document.querySelector(".account-link");
  nav.textContent = bookingCloud.user ? "帳號" : "登入";
  if (locationHash() === "account") nav.setAttribute("aria-current", "page");
  else nav.removeAttribute("aria-current");
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (symbol) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[symbol]);
}
function accountPage() {
  const user = bookingCloud.user;
  const message = accountNotice ? '<p class="account-message" role="status">' + escapeHtml(accountNotice) + '</p>' : "";
  return title("旅客帳號", "登入後可從其他裝置查看自己的模擬訂單。", ["返回購票", "#flights"]) +
    '<section class="panel narrow account-panel">' + (!bookingCloud.configured ?
      part("等待連線設定", "請由專案管理者填寫 Supabase 連線設定。") :
      message + (user ? '<p>' + (user.is_anonymous ? "目前以訪客身分使用。此瀏覽器保留訪客行程。" :
        "已登入 " + escapeHtml(user.email)) + '</p>' +
        '<div class="action-stack">' + (accountReturn ? button("返回付款", "account-continue") : link("前往我的行程", "#trips", "primary")) +
        button("登出", "account-signout", "outline") + '</div>' +
        (user.is_anonymous ? '<p class="small-note">如需跨裝置查看訂單，請在結帳前切換至電子郵件帳號。訪客訂單會留在原訪客帳號。</p>' : "") : "") +
      (!user || user.is_anonymous ? '<form id="account-form">' +
        '<div class="segments" role="group" aria-label="帳號操作">' +
        '<button type="button" id="account-signin" data-action="account-mode" data-value="signin" aria-pressed="' + (accountMode === "signin") + '">登入</button>' +
        '<button type="button" id="account-signup" data-action="account-mode" data-value="signup" aria-pressed="' + (accountMode === "signup") + '">註冊</button></div>' +
        '<div class="field"><label for="account-email">電子郵件</label><input required id="account-email" name="email" type="email" autocomplete="email" maxlength="254" value="' + escapeHtml(accountEmail) + '"></div>' +
        '<div class="field"><label for="account-password">密碼</label><input required id="account-password" name="password" type="password" autocomplete="' +
        (accountMode === "signup" ? "new-password" : "current-password") + '"' + (accountMode === "signup" ? ' minlength="8"' : '') +
        ' maxlength="128"></div><div class="action-stack"><button class="button primary" type="submit"' +
        (accountBusy || bookingBusy ? " disabled" : "") + '>' + (accountBusy ? "處理中…" : accountMode === "signup" ? "建立帳號" : "登入") +
        '</button>' + (!user && !accountBusy && !bookingBusy ? button("以訪客繼續", "account-guest", "outline") : "") + '</div></form>' : "")) + '</section>';
}
function handleAccountAction(action, target) {
  if (action === "account-mode") {
    if (accountBusy || bookingBusy) return;
    accountEmail = document.querySelector("#account-email")?.value || "";
    accountMode = target.dataset.value;
    accountNotice = "";
    render(target.id);
  } else if (action === "account-continue") {
    const next = accountReturn || "trips";
    accountReturn = "";
    go(next);
  } else if (action === "account-guest") {
    void accountOperation(() => bookingCloud.ensureGuest(), "guest");
  } else if (action === "account-signout" && !accountBusy && !bookingBusy) {
    eventQueue = [];
    testRunId = null;
    writeTab(eventStorageKey, eventQueue);
    writeTab(runStorageKey, testRunId);
    state.rental = null;
    state.editing = null;
    state.seats = resetSeats();
    state.activePassenger = 0;
    state.leg = "out";
    state.chosen = false;
    state.requestId = null;
    accountReturn = "";
    accountEmail = "";
    save();
    void accountOperation(() => bookingCloud.signOut(), "signout");
  }
}
function handleAccountForm(event) {
  event.preventDefault();
  if (accountBusy || bookingBusy) return;
  const values = new FormData(event.target);
  accountEmail = values.get("email").trim();
  const password = values.get("password");
  const mode = accountMode;
  void accountOperation(() => mode === "signup"
    ? bookingCloud.signUp(accountEmail, password)
    : bookingCloud.signIn(accountEmail, password), mode);
}
async function accountOperation(operation, mode) {
  if (accountBusy || bookingBusy) return;
  accountBusy = true;
  accountNotice = "";
  render();
  try {
    const user = await operation();
    if (mode === "signout") {
      accountNotice = "已登出。";
    } else if (mode === "signup" && !user) {
      accountMode = "signin";
      accountNotice = "請開啟驗證信完成註冊，再回來登入。";
    } else if (user) {
      accountNotice = mode === "guest" ? "已建立訪客工作階段。" : "已登入。";
      if (accountReturn) {
        const next = accountReturn;
        accountReturn = "";
        go(next);
      }
    } else accountNotice = "目前無法建立工作階段。";
  } catch (error) {
    const messages = {
      invalid_credentials: "電子郵件或密碼有誤，請再確認。",
      email_not_confirmed: "請先開啟驗證信完成電子郵件驗證。",
      over_email_send_rate_limit: "寄信頻率暫時受限，請稍後再試。",
      anonymous_provider_disabled: "此專案尚未開啟訪客登入，請以電子郵件登入。",
      user_already_exists: "此電子郵件已註冊，請改用登入。",
      weak_password: "這組密碼未達專案設定的安全條件。"
    };
    accountNotice = messages[error.code] || "無法完成帳號操作，請確認連線或聯絡專案管理者。";
  } finally {
    accountBusy = false;
    if (locationHash() === "account") render();
  }
}

const orderRoutes = ["trips", "trip", "success", "supplement"];
const isOrderRoute = () => orderRoutes.includes(locationHash().split("/")[0]);
function cloudOrder(row) {
  if (!row?.id || !row?.booking?.trip?.out) throw new Error("Malformed booking response");
  return { ...row.booking, id: row.id, ticket: row.id.slice(3), status: row.status,
    testRunId: row.test_run_id };
}
function showOrdersIfOpen() {
  if (isOrderRoute() && !bookingBusy) render();
}
function refreshOrders() {
  const owner = bookingCloud.user?.id;
  if (!owner || orderLoad?.owner === owner) return orderLoad?.promise;
  const revision = orderRevision;
  const operation = { owner };
  orderLoad = operation;
  operation.promise = bookingCloud.listOrders().then((rows) => {
    if (orderLoad !== operation || bookingCloud.user?.id !== owner) return;
    if (revision !== orderRevision) {
      orderLoad = null;
      void refreshOrders();
      return;
    }
    state.orders = rows.map(cloudOrder);
    orderLoadState = "ready";
    showOrdersIfOpen();
  }).catch(() => {
    if (orderLoad !== operation || bookingCloud.user?.id !== owner) return;
    orderLoadState = "error";
    showOrdersIfOpen();
  }).finally(() => { if (orderLoad === operation) orderLoad = null; });
  return operation.promise;
}
function rememberOrder(row) {
  const order = cloudOrder(Array.isArray(row) ? row[0] : row);
  orderRevision++;
  state.orders = [order, ...state.orders.filter((item) => item.id !== order.id)];
  orderLoadState = "ready";
  return order;
}
function orderLanding() {
  if (!bookingCloud.configured) return part("等待連線設定", "設定 Supabase 後即可儲存與查看訂單。");
  if (!bookingCloud.user) return part("請登入查看行程", "電子郵件帳號可以在不同裝置查看自己的訂單。") + link("旅客帳號", "#account", "primary");
  if (orderLoadState === "idle") return '<p role="status">正在載入雲端訂單…</p>';
  if (orderLoadState === "error" && !state.orders.length) return '<p class="error" role="alert">暫時無法載入訂單。</p>' +
    button("重新整理訂單", "refresh-orders", "outline");
  return "";
}
function updateWatch() {
  stopWatching?.();
  stopWatching = null;
  liveOrders = false;
  if (!bookingCloud.user) return;
  stopWatching = bookingCloud.watchOrders(refreshOrders, (connected) => {
    if (liveOrders === connected) return;
    liveOrders = connected;
    showOrdersIfOpen();
  });
}
function onCloudUserChanged() {
  orderRevision++;
  orderLoad = null;
  orderLoadState = "idle";
  state.orders = [];
  updateAccountLink();
  updateWatch();
  void flushEvents();
  if (isOrderRoute()) { showOrdersIfOpen(); void refreshOrders(); }
  if (route().page === "seats") void refreshSeatAvailability();
}

function refreshSeatAvailability() {
  const owner = bookingCloud.user?.id;
  if (!owner || !state.chosen) return;
  const trip = state.trip;
  if (seatLoad?.trip === trip && seatLoad.owner === owner) return seatLoad.promise;
  const operation = { trip, owner };
  seatLoad = operation;
  operation.promise = bookingCloud.rpc("green_air_reserved_seats", { p_trip: trip }, { owner }).then((result) => {
    if (seatLoad !== operation || !state.chosen || state.trip !== trip || bookingCloud.user?.id !== owner) return;
    const next = { trip, out: new Set(result.out), back: new Set(result.back) };
    const changed = seatAvailability.trip !== trip || ["out", "back"].some((leg) =>
      next[leg].size !== seatAvailability[leg].size || [...next[leg]].some((seat) => !seatAvailability[leg].has(seat)));
    seatAvailability = next;
    let conflict = false;
    for (const leg of ["out", "back"]) {
      state.seats[leg] = state.seats[leg].map((seat) => {
        if (!next[leg].has(seat)) return seat;
        conflict = true;
        return null;
      });
    }
    if (conflict) {
      seatNotice = "有一個原選座位已被其他旅客預訂，請重新選擇。";
      save();
    }
    if ((changed || conflict) && !bookingBusy && route().page === "seats") render(document.activeElement?.id);
  }).catch(() => { /* Checkout still validates selected seats against the database. */ })
    .finally(() => { if (seatLoad === operation) seatLoad = null; });
  return operation.promise;
}
function watchCloudForms() {
  bookingCloud.onUserChange(onCloudUserChanged);
  updateWatch();
  if (isOrderRoute()) void refreshOrders();
  if (route().page === "seats") void refreshSeatAvailability();
  void bookingCloud.confirmFromAddress().then((notice) => {
    if (notice) { accountNotice = notice; render(); }
  }).catch(() => {
    accountNotice = "驗證連結無法完成登入，請再用電子郵件與密碼登入。";
    if (locationHash() === "account") render();
  });
  const resume = () => {
    if (isOrderRoute()) void refreshOrders();
    if (route().page === "seats") void refreshSeatAvailability();
    void flushEvents(true);
  };
  addEventListener("online", resume);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) resume(); });
  setInterval(() => {
    if (document.hidden) return;
    if (isOrderRoute() && !liveOrders) void refreshOrders();
    void flushEvents(true);
  }, 30000);
}

async function submitBooking(status, supplement = null) {
  if (bookingBusy || accountBusy || (!supplement && !state.chosen)) return;
  if (!bookingCloud.configured) {
    bookingNotice = "此網站尚未設定 Supabase。設定後即可儲存模擬訂單。";
    render("booking-feedback");
    return;
  }
  const originalPage = locationHash();
  bookingNotice = "";
  bookingBusy = true;
  render();
  try {
    let user = bookingCloud.user;
    if (!user) {
      try { user = await bookingCloud.ensureGuest(); } catch { /* A signed-in account is an alternative. */ }
      if (!user) {
        accountReturn = originalPage;
        accountNotice = "登入後可返回付款並儲存模擬訂單。";
        go("account");
        return;
      }
    }
    if (locationHash() !== originalPage || bookingCloud.user?.id !== user.id) return;
    if (!supplement && !state.requestId) { state.requestId = newIdentifier(); save(); }
    const request = state.requestId;
    const owner = user.id;
    const row = supplement ? await bookingCloud.rpc("green_air_complete_hold", { p_order: supplement.id }, { owner })
      : await bookingCloud.rpc("green_air_create_order", {
        p_request: request, p_run: runId(), p_trip: state.trip, p_passengers: state.passengers,
        p_seats: state.seats, p_rental: status === "ticket" ? null : state.rental, p_status: status
      }, { owner });
    if (bookingCloud.user?.id !== user.id) return;
    const order = rememberOrder(row);
    if (!supplement && request === state.requestId) {
      state.requestId = null;
      state.chosen = false;
      state.seats = resetSeats();
      state.activePassenger = 0;
      state.leg = "out";
      state.rental = null;
      state.editing = null;
      save();
    }
    state.authFailed = false;
    if (locationHash() === originalPage) go("success/" + order.id);
  } catch (error) {
    if (error.message === "seat_unavailable") {
      state.requestId = null;
      save();
      seatNotice = "有一個原選座位已被其他旅客預訂，請重新選擇。";
      bookingNotice = "所選座位已被預訂，請返回選座頁重新選擇。";
      void refreshSeatAvailability();
    } else bookingNotice = error.message === "order_not_found" ? "找不到可補做預授權的訂單，請重新整理我的行程。" :
      error.status === 400 && ["22023","22007","22008"].includes(error.code) ? "網站與資料庫的行程資料不符。請重新查詢航班後再試。" :
      "暫時無法確認雲端寫入。請保持目前選項並重試，系統會沿用同一筆結帳請求。";
  } finally {
    bookingBusy = false;
    if (locationHash() === originalPage || locationHash() === "account") render(bookingNotice ? "booking-feedback" : undefined);
  }
}
