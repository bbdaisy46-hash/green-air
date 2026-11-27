"use strict";

const bookingDialog = document.querySelector("#booking-picker");
let bookingPicker;

function closeBookingPicker() {
  const trigger = bookingPicker.field;
  bookingDialog.close();
  bookingPicker = null;
  render(trigger);
}

function airportOptions(field, query = "") {
  const choosingOrigin = field === "origin" || field === "returnOrigin";
  const origin = field === "returnDestination" ? state.search.returnOrigin : state.search.origin;
  if (!choosingOrigin && !origin) return '<p class="picker-empty">請先選擇這段航班的出發地。</p>';
  const codes = choosingOrigin ? flightCatalog.map((trip) => trip.out.from) :
    flightCatalog.filter((trip) => trip.out.from === origin).map((trip) => trip.out.to);
  const term = query.trim().toLowerCase();
  const groups = new Map();
  Object.entries(airports).forEach(([code, info]) => {
    if (!codes.includes(code) || ![code, ...info].join(" ").toLowerCase().includes(term)) return;
    const [city, name, group] = info;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(`<button type="button" class="airport-option" data-picker="airport" data-value="${code}" aria-pressed="${state.search[field] === code}"><strong>${city} <span>${code}</span></strong><small>${name}</small></button>`);
  });
  if (!groups.size) return '<p class="picker-empty">找不到符合的機場，請試試其他名稱或代碼。</p>';
  return [...groups].map(([group, options]) =>
    `<section class="airport-group"><h3>${group}</h3>${options.join("")}</section>`).join("");
}

function calendarPanel() {
  const { month, departure, returning, awaitingReturn } = bookingPicker;
  const first = new Date(month + "-01T00:00:00Z");
  const dayCount = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const monthLabel = first.getUTCFullYear() + " 年 " + (first.getUTCMonth() + 1) + " 月";
  const dates = Array.from({ length: dayCount }, (_, index) => {
    const day = index + 1;
    const date = month + "-" + String(day).padStart(2, "0");
    const start = date === departure;
    const end = date === returning && !state.search.oneWay;
    const inRange = returning && !state.search.oneWay && date >= departure && date <= returning;
    const label = fullDate(date) + (start ? "，出發日" : "") + (end ? "，回程日" : "");
    return `<div class="calendar-cell${inRange ? " in-range" : ""}"><button type="button" class="calendar-day" data-picker="calendar-day" data-value="${date}" id="day-${date}" aria-label="${label}" aria-pressed="${start || end}">${day}</button></div>`;
  });
  const complete = departure && (state.search.oneWay || returning);
  const hint = complete ? "可確認日期，或重新選擇。" : state.search.oneWay ? "選擇出發日期。" :
    awaitingReturn ? "接著選擇回程出發日。" : "先選出發日，再選回程出發日。";
  return `<div class="calendar-nav">
    <button type="button" class="picker-icon" data-picker="month" data-value="-1" id="prev-month" aria-label="上一個月">${icon("left")}</button>
    <strong aria-live="polite">${monthLabel}</strong>
    <button type="button" class="picker-icon" data-picker="month" data-value="1" id="next-month" aria-label="下一個月">${icon("right")}</button></div>
    <div class="calendar-week" aria-hidden="true">${[..."日一二三四五六"].map((day) => "<span>週" + day + "</span>").join("")}</div>
    <div class="calendar-grid">${'<span></span>'.repeat(first.getUTCDay())}${dates.join("")}</div>
    <p class="picker-hint" role="status">${hint}</p>
    <div class="picker-footer"><span>${departure ? "去程 " + shortDate(departure) : ""}${returning && !state.search.oneWay ? " · 回程 " + shortDate(returning) : ""}</span>
    <button type="button" class="button primary" data-picker="confirm" ${complete ? "" : "disabled"}>確認日期</button></div>`;
}

function canChangeCount(type, amount) {
  const draft = bookingPicker.passengers;
  const next = draft[type] + amount;
  if (type === "infant") return next >= 0 && next <= draft.adult;
  if (type === "adult" && next < Math.max(1, draft.infant)) return false;
  return next >= 0 && seatCount(draft) + amount <= 9;
}
function passengerPanel() {
  return `<div class="passenger-list">${Object.entries(passengerTypes).map(([type, label]) => `
    <div class="passenger-row"><strong>${label}</strong><div class="stepper" role="group" aria-label="${label}人數">
      ${[-1, 1].map((amount, index) => `${index ? `<output aria-live="polite" aria-label="${label}人數">${bookingPicker.passengers[type]}</output>` : ""}<button type="button" data-picker="count" data-type="${type}" data-value="${amount}" id="count-${type}-${amount}" aria-label="${index ? "增加" : "減少"}${label}" ${canChangeCount(type, amount) ? "" : "disabled"}>${index ? "+" : "−"}</button>`).join("")}</div></div>`).join("")}</div>
    <p class="picker-hint">成人與兒童合計最多 9 位。每位成人可同行 1 位不佔座嬰兒。示例票價按佔座人數計算。</p>
    <div class="picker-footer"><span>${passengerSummary(bookingPicker.passengers)}</span><button type="button" class="button primary" data-picker="confirm">確認人數</button></div>`;
}
function renderBookingPicker(focusId = "") {
  const { field } = bookingPicker;
  const headings = { origin: "選擇去程出發地", destination: "選擇去程目的地", returnOrigin: "選擇回程出發地", returnDestination: "選擇回程目的地", "travel-dates": "選擇日期", passengers: "選擇旅客" };
  const isAirport = field !== "travel-dates" && field !== "passengers";
  const panel = isAirport ? `<label class="field-label" for="airport-query">搜尋城市或機場</label><input type="search" id="airport-query" class="picker-input" placeholder="城市、機場名稱或代碼" autocomplete="off"><div id="airport-options" class="airport-options">${airportOptions(field)}</div>` :
    field === "travel-dates" ? calendarPanel() : passengerPanel();
  bookingDialog.innerHTML = `<div class="picker-head"><h2 id="booking-picker-title">${headings[field]}</h2><button type="button" class="picker-icon" data-picker="close" id="picker-close" aria-label="關閉">×</button></div><div class="picker-body">${panel}</div>`;
  if (!bookingDialog.open) bookingDialog.showModal();
  const focused = document.getElementById(focusId);
  if (focused && !focused.disabled) focused.focus();
  else document.getElementById(isAirport ? "airport-query" : "picker-close").focus();
}
function openBookingPicker(field) {
  bookingPicker = { field };
  if (field === "travel-dates") {
    const { departure, returning } = state.search;
    Object.assign(bookingPicker, { departure, returning, month: departure ? departure.slice(0, 7) : "2026-12", awaitingReturn: false });
  }
  if (field === "passengers") bookingPicker.passengers = { ...state.search.passengers };
  renderBookingPicker(field === "travel-dates" ? "day-" + (bookingPicker.departure || bookingPicker.month + "-01") : "");
}
function chooseAirport(code) {
  const { field } = bookingPicker;
  const search = state.search;
  if (search[field] === code) return closeBookingPicker();
  search[field] = code;
  if (field === "origin" || field === "destination") {
    const outbound = findItinerary(search.origin, search.destination);
    if (!outbound) search.destination = "";
    search.departure = outbound?.out.date || "";
    if (!search.customReturn) setDefaultReturn(search);
  } else {
    if (!findItinerary(search.returnOrigin, search.returnDestination)) search.returnDestination = "";
    search.customReturn = search.returnOrigin !== search.destination || search.returnDestination !== search.origin;
  }
  search.returning = sampleForSearch(search)?.back?.date || "";
  commitBookingPicker();
}
function commitBookingPicker() {
  state.searchResult = null;
  state.searchError = "";
  closeBookingPicker();
}
bookingDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeBookingPicker();
});
document.addEventListener("click", (event) => {
  const opener = event.target.closest('[data-action="open-picker"]');
  if (opener) openBookingPicker(opener.id);
});
bookingDialog.addEventListener("input", (event) => {
  if (event.target.id === "airport-query") document.getElementById("airport-options").innerHTML = airportOptions(bookingPicker.field, event.target.value);
});
bookingDialog.addEventListener("click", (event) => {
  const control = event.target.closest("[data-picker]");
  if (!control) return;
  const { picker, value, type } = control.dataset;
  switch (picker) {
    case "close":
      closeBookingPicker();
      break;
    case "airport":
      chooseAirport(value);
      break;
    case "month": {
      const first = new Date(bookingPicker.month + "-01T00:00:00Z");
      first.setUTCMonth(first.getUTCMonth() + Number(value));
      bookingPicker.month = first.toISOString().slice(0, 7);
      renderBookingPicker(control.id);
      break;
    }
    case "calendar-day":
      if (bookingPicker.awaitingReturn && value >= bookingPicker.departure) {
        bookingPicker.returning = value;
        bookingPicker.awaitingReturn = false;
      } else {
        bookingPicker.departure = value;
        bookingPicker.returning = "";
        bookingPicker.awaitingReturn = !state.search.oneWay;
      }
      renderBookingPicker(control.id);
      break;
    case "count": {
      const amount = Number(value);
      if (!canChangeCount(type, amount)) return;
      bookingPicker.passengers[type] += amount;
      renderBookingPicker(canChangeCount(type, amount) ? control.id : "count-" + type + "-" + (-amount));
      break;
    }
    case "confirm":
      if (bookingPicker.field === "travel-dates") {
        state.search.departure = bookingPicker.departure;
        state.search.returning = bookingPicker.returning;
      } else {
        state.search.passengers = bookingPicker.passengers;
      }
      commitBookingPicker();
      break;
  }
});
bookingDialog.addEventListener("keydown", (event) => {
  if (event.target.dataset.picker !== "calendar-day") return;
  const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  if (!(event.key in offsets)) return;
  event.preventDefault();
  const date = shiftDate(event.target.dataset.value, offsets[event.key]);
  bookingPicker.month = date.slice(0, 7);
  renderBookingPicker("day-" + date);
});
window.addEventListener("hashchange", () => {
  if (!bookingDialog.open) return;
  bookingDialog.close();
  bookingPicker = null;
});
