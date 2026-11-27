"use strict";

const airports = {
  TPE: ["桃園", "桃園國際機場", "台灣", "台北 臺北 taipei taoyuan"],
  TSA: ["台北松山", "台北松山機場", "台灣", "臺北 taipei songshan"],
  NRT: ["東京成田", "成田國際機場", "日本", "tokyo narita"],
  HND: ["東京羽田", "羽田國際機場", "日本", "tokyo haneda"],
  KIX: ["大阪關西", "關西國際機場", "日本", "osaka kansai"],
  ICN: ["首爾", "仁川國際機場", "韓國", "seoul incheon"],
  HKG: ["香港", "香港國際機場", "港澳", "hong kong"],
  MFM: ["澳門", "澳門國際機場", "港澳", "macau"],
  SIN: ["新加坡", "新加坡樟宜機場", "東南亞", "singapore changi"],
  BKK: ["曼谷", "曼谷蘇凡納布機場", "東南亞", "bangkok"],
  CDG: ["巴黎", "巴黎戴高樂機場", "歐洲", "paris"],
  LAX: ["洛杉磯", "洛杉磯國際機場", "北美洲", "los angeles"],
  SYD: ["雪梨", "雪梨機場", "大洋洲", "悉尼 sydney"]
};
function returnAirports(trip) {
  return [...new Set([trip.out.from, trip.out.to, trip.back?.from, trip.back?.to].filter(Boolean))];
}
const sizes = {
  20: ["登機尺寸", 480],
  24: ["中型尺寸", 680],
  28: ["大型尺寸", 880]
};
function flight(from, to, number, date, time, arrival = date) {
  return { from, to, number, date, time, arrival };
}
function roundTrip(destination, fare, outbound, inbound, origin = "TPE") {
  return {
    destination, fare,
    out: flight(origin, destination, ...outbound),
    back: flight(destination, origin, ...inbound)
  };
}
const itineraries = [
  roundTrip("NRT", 8680, ["206", "2026-12-18", "09:40 – 13:55"], ["207", "2026-12-22", "16:20 – 19:35"]),
  roundTrip("KIX", 8240, ["208", "2026-12-19", "08:20 – 11:55"], ["209", "2026-12-23", "17:15 – 19:25"]),
  roundTrip("ICN", 7920, ["210", "2026-12-18", "10:10 – 13:40"], ["211", "2026-12-21", "15:40 – 17:25"]),
  roundTrip("HKG", 5600, ["310", "2026-12-18", "08:45 – 10:40"], ["311", "2026-12-20", "18:30 – 20:20"]),
  roundTrip("MFM", 5900, ["312", "2026-12-19", "10:00 – 11:55"], ["313", "2026-12-22", "19:40 – 21:25"]),
  roundTrip("SIN", 10820, ["410", "2026-12-19", "09:00 – 13:45"], ["411", "2026-12-24", "14:40 – 19:20"]),
  roundTrip("BKK", 9750, ["412", "2026-12-20", "11:10 – 14:00"], ["413", "2026-12-25", "15:40 – 20:20"]),
  roundTrip("CDG", 31400, ["610", "2026-12-18", "23:30 – 07:20", "2026-12-19"], ["611", "2026-12-26", "11:30 – 07:50", "2026-12-27"]),
  roundTrip("LAX", 28900, ["710", "2026-12-18", "22:30 – 18:10"], ["711", "2026-12-23", "23:30 – 06:20", "2026-12-25"]),
  roundTrip("SYD", 22600, ["810", "2026-12-18", "23:20 – 11:40", "2026-12-19"], ["811", "2026-12-22", "21:10 – 03:40", "2026-12-23"]),
  roundTrip("HND", 9100, ["220", "2026-12-19", "10:00 – 13:55"], ["221", "2026-12-23", "16:05 – 19:00"], "TSA"),
  roundTrip("BKK", 11900, ["510", "2026-12-18", "09:00 – 13:05"], ["511", "2026-12-23", "14:20 – 21:35"], "ICN"),
  roundTrip("SIN", 13800, ["520", "2026-12-18", "10:15 – 16:45"], ["521", "2026-12-23", "11:25 – 19:50"], "NRT")
];
function shiftDate(iso, days) {
  const value = new Date(iso + "T00:00:00Z");
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
const flightCatalog = [...itineraries, ...itineraries.map((trip) => ({
  destination: trip.out.from, fare: trip.fare,
  out: { ...trip.back, date: shiftDate(trip.back.date, -14), arrival: shiftDate(trip.back.arrival, -14) },
  back: trip.out
}))];
const findItinerary = (origin, destination) => flightCatalog.find((trip) => trip.out.from === origin && trip.destination === destination);
const defaultItinerary = itineraries[0];
const tripType = (trip) => trip.back ? "往返" : "單程";
const oneWayFare = (fare) => Math.round((fare * 0.6) / 10) * 10;
const isOpenJaw = (trip) => Boolean(trip.back && (trip.back.from !== trip.out.to || trip.back.to !== trip.out.from));
function selectTrip(trip, oneWay, returnOrigin = trip.back.from, returnDestination = trip.back.to) {
  if (oneWay) return { ...trip, fare: oneWayFare(trip.fare), back: null };
  if (returnOrigin === trip.back.from && returnDestination === trip.back.to) return trip;

  const returnSample = findItinerary(returnDestination, returnOrigin);
  if (!returnSample) return null;
  const back = { ...returnSample.back };
  while (back.date <= trip.out.arrival) {
    back.date = shiftDate(back.date, 7);
    back.arrival = shiftDate(back.arrival, 7);
  }
  return { ...trip, fare: oneWayFare(trip.fare) + oneWayFare(returnSample.fare), back };
}
const clockMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
function clockTime(minutes) {
  const time = (minutes % 1440 + 1440) % 1440;
  return String(Math.floor(time / 60)).padStart(2, "0") + ":" + String(time % 60).padStart(2, "0");
}
function scheduleOptions(leg, rate) {
  const [departure, arrival] = leg.time.split(" – ").map(clockMinutes);
  const offsets = departure + 240 < 1440 ? [-240, 240] : [-480, -240];
  const options = [{ flight: leg, rate }];
  offsets.forEach((offset, index) => {
    const arrivalTime = arrival + offset;
    options.push({
      flight: {
        ...leg, number: String(Number(leg.number) + 1000 * (index + 1)),
        time: clockTime(departure + offset) + " – " + clockTime(arrivalTime),
        arrival: shiftDate(leg.arrival, Math.floor(arrivalTime / 1440))
      },
      rate: rate + 400 * (index + 1)
    });
  });
  return options.sort((first, second) => first.flight.time.localeCompare(second.flight.time));
}
function itineraryOptions(trip) {
  const outboundRate = trip.back ? Math.floor(trip.fare / 2) : trip.fare;
  return {
    out: scheduleOptions(trip.out, outboundRate),
    back: trip.back ? scheduleOptions(trip.back, trip.fare - outboundRate) : []
  };
}
function availableReturns(options, outbound) {
  return options.filter(({ flight }) => flight.date > outbound.arrival ||
    (flight.date === outbound.arrival && flight.from === outbound.to && flight.time.slice(0, 5) > outbound.time.slice(-5)));
}
function selectedItinerary(sample, outbound, inbound) {
  if (!outbound || (sample.back && !inbound)) return null;
  return { ...sample, out: outbound.flight, back: inbound?.flight || null, fare: outbound.rate + (inbound?.rate || 0) };
}
function restoreItinerary(sample, outboundNumber, inboundNumber) {
  if (!outboundNumber) return sample;
  const options = itineraryOptions(sample);
  const outbound = options.out.find(({ flight }) => flight.number === outboundNumber);
  if (!outbound) return sample;
  const inbound = availableReturns(options.back, outbound.flight)
    .find(({ flight }) => flight.number === inboundNumber);
  return selectedItinerary(sample, outbound, inbound) || sample;
}
const hold = 2000;
const relocationFee = 250;
const standardPassengers = { adult: 1, child: 0, infant: 0 };
const passengerTypes = { adult: "成人", child: "兒童", infant: "嬰兒" };
const seatCount = (passengers) => passengers.adult + passengers.child;
const passengerCount = (passengers) => seatCount(passengers) + passengers.infant;
const passengerSummary = (passengers) => Object.keys(passengerTypes)
  .filter((type) => passengers[type]).map((type) => passengerTypes[type] + " " + passengers[type] + " 位").join(" · ");
const fareFor = (trip, passengers) => trip.fare * seatCount(passengers);
const normalizeSeats = (seats) => Array.isArray(seats) ? seats.slice() : seats ? [seats] : [];
const resetSeats = () => ({ out: [], back: [] });
const standardRental = (trip) => ({ size: "24", airport: (trip.back || trip.out).to });
const bookingKey = "green-air-booking-draft:" + appScope;
const app = document.querySelector("#main");
const blockedSeats = new Set(["12A", "12B", "12E", "13C", "13F", "14D", "14E", "15B", "15C", "16A", "16F"]);
const money = (amount) => "NT$" + amount.toLocaleString("en-TW");

const stored = readTab(bookingKey) || {};
const savedTrip = findItinerary(stored.origin || "TPE", stored.destination);
const draftSample = selectTrip(savedTrip || defaultItinerary, stored.oneWay === true, stored.returnOrigin, stored.returnDestination) || defaultItinerary;
const draftTrip = restoreItinerary(draftSample, stored.outFlight, stored.returnFlight);
const state = {
  trip: draftTrip,
  search: {
    origin: savedTrip?.out.from || "TPE",
    destination: savedTrip?.destination || "",
    returnOrigin: savedTrip && draftTrip.back?.from || "",
    returnDestination: savedTrip && draftTrip.back?.to || "",
    customReturn: isOpenJaw(draftTrip),
    oneWay: !draftTrip.back,
    departure: savedTrip?.out.date || "",
    returning: savedTrip && draftTrip.back?.date || "",
    passengers: { ...(stored.passengers || standardPassengers) }
  },
  searchResult: null,
  searchError: "",
  passengers: { ...(stored.passengers || standardPassengers) },
  seats: { out: normalizeSeats(stored.seats?.out), back: normalizeSeats(stored.seats?.back) },
  rental: returnAirports(draftTrip).includes(stored.rental?.airport) ? stored.rental : null,
  orders: [],
  chosen: stored.chosen === true && Boolean(savedTrip),
  requestId: stored.requestId || null,
  leg: "out",
  activePassenger: 0,
  editing: null,
  authFailed: false,
  storageAvailable: true
};
function save() {
  try {
    sessionStorage.setItem(bookingKey, JSON.stringify({
      origin: state.trip.out.from, destination: state.trip.destination, oneWay: !state.trip.back,
      returnOrigin: state.trip.back?.from, returnDestination: state.trip.back?.to,
      outFlight: state.trip.out.number, returnFlight: state.trip.back?.number,
      passengers: state.passengers, seats: state.seats, rental: state.rental,
      chosen: state.chosen, requestId: state.requestId
    }));
  } catch {
    state.storageAvailable = false;
  }
}

const paths = {
  right: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  case: '<rect x="6" y="7" width="12" height="13" rx="2"/><path d="M9 7V4h6v3M9 11v5m6-5v5M8 20v1m8-1v1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  minus: '<path d="M6 12h12"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.25m0 3.5h.01"/>',
  shield: '<path d="M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Z"/><path d="m9 12 2 2 4-4"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-14 5h4"/>',
  qr: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/><path d="M8 8h2v2H8zm6 0h2v2h-2zm-6 6h2v2H8zm6 0h2v2h-2z"/>'
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths[name]}</svg>`;
const link = (label, href, kind = "quiet") => `<a class="button ${kind}" href="${href}">${label}</a>`;
const button = (label, action, kind = "primary", id = "") => `<button type="button" class="button ${kind}" data-action="${action}" ${id ? `id="${id}"` : ""}>${label}</button>`;
function statusChip(label, tone) {
  const symbol = { confirmed: "check", neutral: "minus", attention: "clock" }[tone];
  return `<span class="status-chip ${tone}">${icon(symbol)}<span>${label}</span></span>`;
}
function addOnStatus(rental) {
  return rental ? statusChip("已加購", "confirmed") : statusChip("未加購", "neutral");
}
function orderRentalStatus(order, list = false) {
  if (order.status === "pending") return statusChip("待補押金預授權", "attention");
  if (order.status === "confirmed") return statusChip(list ? "行李箱已預約" : "已預約", "confirmed");
  return list ? statusChip("機票已開立", "confirmed") : statusChip("未加購", "neutral");
}
const part = (heading, copy) => `<div class="section-heading"><h2>${heading}</h2>${copy ? `<p>${copy}</p>` : ""}</div>`;
const surcharge = (rental, trip = state.trip) => rental && rental.airport !== trip.out.from ? relocationFee : 0;
function exchangeSize(rental, trip) {
  if (!rental || !trip.back || !sizes[rental.returnSize] || rental.returnSize === rental.size) return null;
  return rental.returnSize;
}
function rentalRates(rental, trip) {
  if (!rental) return [];
  const outboundRate = sizes[rental.size][1];
  const returning = exchangeSize(rental, trip);
  if (!returning) return [["行李箱租金", outboundRate]];
  return [
    [`去程 ${rental.size} 吋租金`, outboundRate / 2],
    [`回程 ${returning} 吋租金`, sizes[returning][1] / 2]
  ];
}
const rent = (rental, trip = state.trip) => rentalRates(rental, trip).reduce((amount, [, rate]) => amount + rate, 0);
const total = (rental) => fareFor(state.trip, state.passengers) + rent(rental) + surcharge(rental);
function fullDate(iso) {
  const weekday = new Date(iso + "T00:00:00Z").getUTCDay();
  return iso.replaceAll("-", "/") + "（" + "日一二三四五六"[weekday] + "）";
}
const shortDate = (iso) => iso.slice(5).replace("-", "/");
const tripDates = (trip) => trip.back ? shortDate(trip.out.date) + " – " + shortDate(trip.back.arrival) : shortDate(trip.out.date);
const bookedTrip = (order) => order.trip || defaultItinerary;
const airportName = (code) => airports[code][1];
const airportShortName = (code) => airports[code][0];

function route() {
  const [page, id] = locationHash().split("/");
  const order = state.orders.find((item) => item.id === id);
  if (["trip", "success", "supplement"].includes(page)) {
    if (!order || (page === "supplement" && order.status !== "pending")) return { page: "trips" };
    return page === "supplement" && !bookingCloud.user ? { page: "trips" } : { page, order };
  }
  if (["seats", "rental", "payment", "authorize"].includes(page) && !state.chosen) return { page: "flights" };
  return { page: ["flights", "seats", "rental", "payment", "authorize", "trips", "account"].includes(page) ? page : "flights" };
}
function locationHash() {
  return window.location.hash.slice(1);
}
function go(page) {
  if (locationHash() === page) render();
  else window.location.hash = page;
}
function progress(current) {
  const labels = ["查詢", "航班", "座位與加購", "付款"];
  return `<ol class="progress" aria-label="購票進度">${labels.map((label, index) => {
    const step = index + 1;
    const done = step < current;
    return `<li class="${done ? "done" : step === current ? "current" : ""}" ${step === current ? 'aria-current="step"' : ""}><span class="step">${done ? icon("check") : step}</span><span>${label}</span></li>`;
  }).join("")}</ol>`;
}
function title(heading, copy, back = "") {
  return `<div class="page-heading">${back ? link(icon("left") + back[0], back[1], "back") : ""}<h1>${heading}</h1>${copy ? `<p>${copy}</p>` : ""}</div>`;
}
function tripLabel(trip) {
  if (isOpenJaw(trip)) return legLabel(trip.out) + "／" + legLabel(trip.back);
  return airportShortName(trip.out.from) + (trip.back ? "往返" : "前往") + airportShortName(trip.destination);
}
const legLabel = (leg) => airportShortName(leg.from) + " → " + airportShortName(leg.to);
const legCodes = (leg) => leg.from + " → " + leg.to;
function sameTrip(first, second) {
  return legCodes(first.out) === legCodes(second.out) && first.out.date === second.out.date &&
    first.out.number === second.out.number && first.back?.from === second.back?.from &&
    first.back?.to === second.back?.to && first.back?.date === second.back?.date && first.back?.number === second.back?.number;
}
const samePassengers = (first, second) => Object.keys(passengerTypes).every((type) => first[type] === second[type]);
function setDefaultReturn(search) {
  search.returnOrigin = search.destination;
  search.returnDestination = search.destination ? search.origin : "";
  search.customReturn = false;
}
function sampleForSearch(search) {
  const outbound = findItinerary(search.origin, search.destination);
  return outbound ? selectTrip(outbound, search.oneWay, search.returnOrigin, search.returnDestination) : null;
}
function flightsPage() {
  const { origin, destination, returnOrigin, returnDestination, oneWay, departure, returning, passengers, customReturn } = state.search;
  const dates = departure ? shortDate(departure) + (!oneWay && returning ? " – " + shortDate(returning) : "") : "選擇日期";
  const pickerField = (id, label, copy) => `<div class="field"><span class="field-label" id="${id}-label">${label}</span><button class="search-picker" type="button" data-action="open-picker" id="${id}" aria-haspopup="dialog" aria-labelledby="${id}-label ${id}-value"><span id="${id}-value">${copy}</span>${icon("down")}</button></div>`;
  const airportValue = (code, placeholder) => code ? airportShortName(code) + " <strong>" + code + "</strong>" : placeholder;
  return progress(state.searchResult?.options ? 2 : 1) + title("查詢航班", "選擇機場、日期與旅客，查詢可搭乘的示例航班。") +
    `<form id="flight-search" class="panel flight-search">
      <div class="trip-modes" role="group" aria-label="行程類型">
        <button type="button" data-action="trip-mode" data-value="round" id="trip-round" aria-pressed="${!oneWay}">往返</button>
        <button type="button" data-action="trip-mode" data-value="oneway" id="trip-oneway" aria-pressed="${oneWay}">單程</button>
      </div>
      <div class="flight-airports${oneWay ? "" : " round-trip"}">
        <fieldset class="flight-leg"><legend>去程</legend><div class="search-fields">
          ${pickerField("origin", "去程出發地", airportValue(origin, "選擇出發地"))}
          ${pickerField("destination", "去程目的地", airportValue(destination, "選擇目的地"))}
        </div></fieldset>
        ${oneWay ? "" : `<fieldset class="flight-leg"><legend>回程</legend><div class="search-fields">
          ${pickerField("returnOrigin", "回程出發地", airportValue(returnOrigin, "選擇出發地"))}
          ${pickerField("returnDestination", "回程目的地", airportValue(returnDestination, "選擇目的地"))}
        </div>${customReturn && destination ? `<div class="return-default">${button("沿用去程反向機場", "mirror-return", "quiet")}</div>` : ""}</fieldset>`}
      </div>
      <div class="search-fields search-details">
        ${pickerField("travel-dates", oneWay ? "出發日期" : "出發至回程日期", dates)}
        ${pickerField("passengers", "旅客人數", passengerSummary(passengers))}
      </div>
      ${state.searchError ? `<p class="error" role="alert">${state.searchError}</p>` : ""}
      <div class="search-footer"><p>航班與票價為示例</p>
      <button class="button ${state.searchResult?.options ? "outline" : "primary"}" id="search-submit" type="submit">查詢機票 ${icon("right")}</button></div>
    </form>${flightResults()}`;
}
function flightOptionList(leg, options, selected) {
  const type = leg === "out" ? "去程" : "回程";
  const flight = options[0]?.flight;
  return `<div class="flight-choice-group" id="${leg}-flight-options" tabindex="-1">
    <h3>選擇${type}航班</h3>
    ${flight ? `<p>${legCodes(flight)} · ${fullDate(flight.date)} · 當地時間</p>` : ""}
    <ul class="flight-choice-list">${options.map(({ flight: option, rate }) => {
      const [departure, arrival] = option.time.split(" – ");
      const active = selected?.flight.number === option.number;
      return `<li><button type="button" class="flight-choice" data-action="select-flight" data-leg="${leg}" data-value="${option.number}" id="flight-${leg}-${option.number}" aria-pressed="${active}">
        <span class="option-times"><strong>${departure} <span>→</span> ${arrival}</strong>
        <small>${option.arrival !== option.date ? shortDate(option.arrival) + " 抵達" : "當日抵達"}</small></span>
        <span class="option-number">GA ${option.number}</span>
        <span class="option-rate"><strong>${money(rate)}</strong><small>每位佔座旅客</small></span>
        <span class="option-status">${active ? icon("check") + "已選" : "選擇"}</span>
      </button></li>`;
    }).join("")}</ul>
    ${flight ? "" : "<p>目前的去程抵達時間無可搭配的回程班次，請改選去程。</p>"}
  </div>`;
}
function flightResults() {
  const result = state.searchResult;
  if (!result) return "";
  if (!result.options) {
    return `<section id="flight-results" class="panel search-results" tabindex="-1" aria-labelledby="results-title">
      <h2 id="results-title">所選日期沒有示例航班</h2>
      <p>可更改日期，或套用這組航班的示例日期。</p>
      ${button("套用示例日期並查詢", "use-sample-dates", "outline")}
    </section>`;
  }
  const { sample, trip, options, outbound, inbound } = result;
  const hasSeats = state.seats.out.some(Boolean) || state.seats.back.some(Boolean);
  const changesTrip = trip && !sameTrip(trip, state.trip);
  const changesPassengers = !samePassengers(state.search.passengers, state.passengers);
  const next = sample.back ? (outbound ? "接著選擇回程航班" : "選擇去程後即可查看回程航班") : "請先選擇去程航班";
  return `<section id="flight-results" class="panel search-results" tabindex="-1" aria-labelledby="results-title">
    <div class="result-heading"><div><h2 id="results-title">符合條件的航班</h2><p>${tripLabel(sample)} · ${tripType(sample)} · 示例班次</p></div></div>
    ${flightOptionList("out", options.out, outbound)}
    ${sample.back && outbound ? flightOptionList("back", availableReturns(options.back, outbound.flight), inbound) : ""}
    <div class="result-actions" aria-live="polite">
      ${trip ? `<div class="result-price"><span>機票合計 · ${passengerSummary(state.search.passengers)}</span><strong>${money(fareFor(trip, state.search.passengers))}</strong></div>
        ${(hasSeats || state.rental) && changesTrip ? "<p>更換航班後，請重新選座位與加購。</p>" : hasSeats && changesPassengers ? "<p>更改旅客人數後，請重新選座位。</p>" : ""}
        ${button("確認航班並選座位 " + icon("right"), "choose-route")}` : `<p>${next}</p>`}
    </div>
  </section>`;
}
function searchFlights() {
  const search = state.search;
  const { origin, destination, returnOrigin, returnDestination, departure, returning, oneWay } = search;
  const sample = sampleForSearch(search);
  const validOutbound = findItinerary(origin, destination);
  const missing = !validOutbound ? "destination" : !oneWay && !returnOrigin ? "returnOrigin" :
    !sample || (!oneWay && !returnDestination) ? "returnDestination" : !departure || (!oneWay && !returning) ? "travel-dates" : "";
  if (missing) {
    state.searchError = {
      destination: "請選擇去程目的地。", returnOrigin: "請選擇回程出發地。",
      returnDestination: "請選擇回程目的地。", "travel-dates": "請選擇完整的行程日期。"
    }[missing];
    render(missing);
    return;
  }
  state.searchError = "";
  const matches = departure === sample.out.date && (oneWay || returning === sample.back.date);
  state.searchResult = { sample, options: matches ? itineraryOptions(sample) : null, outbound: null, inbound: null, trip: null };
  trackEvent("flights_searched");
  render("flight-results");
  document.getElementById("flight-results").scrollIntoView({ block: "nearest" });
}
function routeBand(trip = state.trip, canChange = false, passengers = state.passengers) {
  const flight = trip.out;
  return `<section class="route-band" aria-label="示例航線"><div class="route-directions"><div class="route-path">
    <div class="route-point"><strong>${flight.from}</strong><span>${airportShortName(flight.from)}</span></div>
    <span class="route-line" aria-hidden="true"></span>
    <div class="route-point"><strong>${flight.to}</strong><span>${airportShortName(flight.to)}</span></div>
  </div>${isOpenJaw(trip) ? `<p class="route-return">回程 <strong>${legCodes(trip.back)}</strong> <span>${legLabel(trip.back)}</span></p>` : ""}</div>
  <div class="route-meta"><span class="pill">${tripType(trip)}</span><span>${tripDates(trip)} · ${passengerCount(passengers)} 位旅客</span>${canChange ? '<a class="route-change" href="#flights">更換航班</a>' : ""}</div></section>`;
}
function seatPicker() {
  const activeLeg = state.trip[state.leg];
  const assignments = state.seats[state.leg];
  const travelers = seatedTravelers(state.passengers);
  const picked = assignments[state.activePassenger];
  const reserved = seatAvailability.trip === state.trip ? seatAvailability[state.leg] : new Set();
  const cells = [12, 13, 14, 15, 16].map((row) => `<div class="seat-row"><span class="row-number">${row}</span>${["A", "B", "C", "D", "E", "F"].map((col) => {
    const seat = row + col;
    const blocked = blockedSeats.has(seat) || reserved.has(seat);
    const owner = assignments.indexOf(seat);
    const active = owner !== -1;
    const detail = reserved.has(seat) ? " 已有人預訂" : blocked ? " 本班不開放" : active ? "，已分配給" + travelers[owner] : "";
    return `<button type="button" class="seat${active ? " selected" : ""}" data-action="seat" data-value="${seat}" id="seat-${seat}" aria-label="座位 ${seat}${detail}" aria-pressed="${active}" ${blocked ? "disabled" : ""}>${active ? icon("check") : blocked ? "×" : col}</button>`;
  }).join("")}</div>`).join("");
  return `<section class="panel seat-panel" aria-labelledby="seat-heading">
    <div class="section-heading"><h2 id="seat-heading">選擇座位</h2><p>${state.trip.back ? "可分別選擇去程和回程座位。" : "請選擇去程座位。"}</p></div>
    ${seatNotice ? `<p class="seat-notice" role="status">${escapeHtml(seatNotice)}</p>` : ""}
    ${state.trip.back ? `<div class="segments" aria-label="航段">
      <button id="leg-out" type="button" data-action="leg" data-value="out" aria-pressed="${state.leg === "out"}">去程 <span>${state.trip.out.from} → ${state.trip.out.to}</span></button>
      <button id="leg-back" type="button" data-action="leg" data-value="back" aria-pressed="${state.leg === "back"}">回程 <span>${state.trip.back.from} → ${state.trip.back.to}</span></button>
    </div>` : ""}
    <div class="flight-line"><strong>GA ${activeLeg.number}</strong><span>${fullDate(activeLeg.date)} · ${activeLeg.time}${activeLeg.arrival !== activeLeg.date ? " · " + shortDate(activeLeg.arrival) + " 抵達" : ""}</span></div>
    ${travelers.length > 1 ? `<div class="field seat-passenger"><label for="seat-passenger">為哪位旅客選位</label><select id="seat-passenger">${travelers.map((traveler, index) => `<option value="${index}" ${index === state.activePassenger ? "selected" : ""}>${traveler}${assignments[index] ? " · " + assignments[index] : ""}</option>`).join("")}</select></div>` : ""}
    <div class="cabin">
      <div class="cabin-front"><span></span>機艙前方<span></span></div>
      <div class="map-heading" aria-hidden="true"><span></span><span>A</span><span>B</span><span>C</span><span>D</span><span>E</span><span>F</span></div>
      ${cells}
    </div>
    <div class="seat-foot"><div class="legend"><span><i></i>可選</span><span><i></i>已選</span><span><i></i>不可選</span></div><span class="selected-seat" aria-live="polite">${picked ? "已選 " + picked : "尚未選位"}</span></div>
  </section>`;
}
function seatedTravelers(passengers) {
  return ["adult", "child"].flatMap((type) => Array.from({ length: passengers[type] }, (_, index) => passengerTypes[type] + " " + (index + 1)));
}
function seatSummary(seats, leg, passengers) {
  const assignments = normalizeSeats(seats[leg]);
  const travelers = seatedTravelers(passengers);
  if (travelers.length === 1) return assignments[0] || "尚未選位";
  return travelers.map((traveler, index) => traveler + "：" + (assignments[index] || "尚未選位")).join("<br>");
}
function rentalSummary(rental, trip = state.trip) {
  if (!rental) return "";
  const returning = exchangeSize(rental, trip);
  return `<dl class="rental-mini"><div><dt>${trip.back ? "去程尺寸" : "尺寸"}</dt><dd>${rental.size} 吋</dd></div>
    ${trip.back ? `<div><dt>回程尺寸</dt><dd>${returning || rental.size} 吋${returning ? " · 換箱" : " · 沿用"}</dd></div>` : ""}
    <div><dt>取箱／還箱</dt><dd>${trip.out.from} → ${rental.airport}</dd></div><div><dt>租借費用</dt><dd>${money(rent(rental, trip) + surcharge(rental, trip))}</dd></div></dl>`;
}
function addOn() {
  return `<aside class="addon" aria-labelledby="addon-heading">
    <div class="addon-main">
      <div class="addon-top"><div class="suitcase-art" aria-hidden="true"><i></i><span></span></div>
        <div class="addon-overview"><div class="addon-title"><h2 id="addon-heading">共享行李箱</h2>${addOnStatus(state.rental)}</div>
        <p>在${airportName(state.trip.out.from)}取箱，依本次航班選擇還箱機場。</p></div></div>
      <div class="addon-actions">${button(state.rental ? "編輯租借" : "選擇行李箱", "edit-rental", "outline")}${state.rental ? button("移除", "remove-rental", "quiet") : ""}</div>
    </div>
    ${rentalSummary(state.rental)}
    <div class="assurance">${icon("shield")}<div><strong>航程碰撞免負責</strong><span>無責碰撞或正常磨損，全額解除押金預授權。</span></div></div>
    <p class="reuse-note">受損箱由 GREEN AIR 送修，修復後重新上架。</p>
  </aside>`;
}
function checkoutBar(text, amount, action) {
  return `<div class="checkout-bar"><div><span>${text}</span><strong>${money(amount)}</strong></div>${action}</div>`;
}
function seatPage() {
  return progress(3) + title("選座位、加購行李", "選擇座位，也可為這趟旅程租用共享行李箱。") + routeBand(state.trip, true) +
    addOn() + seatPicker() +
    checkoutBar("目前合計", total(state.rental), link("繼續付款 " + icon("right"), "#payment", "primary"));
}
function airportStops(rental, trip = state.trip, detailed = false) {
  const origin = trip.out.from;
  const returning = exchangeSize(rental, trip);
  return `<div class="airport-stops"><div><span>取箱 · ${fullDate(trip.out.date)}</span><strong>${origin} <small>${airportName(origin)}</small></strong>${detailed ? "<small>報到櫃台旁的租借櫃位</small>" : ""}</div>
    ${returning ? `<div class="exchange-stop"><span>回程換箱 · ${fullDate(trip.back.date)}</span><strong>${trip.back.from} <small>${airportName(trip.back.from)}</small></strong>
      <small>回程報到前到租借櫃位，交回 ${rental.size} 吋、領取 ${returning} 吋。${detailed ? "出示同一張租借預約 QR Code。" : ""}</small></div>` : ""}
    <div><span>還箱 · ${fullDate((trip.back || trip.out).arrival)}</span><strong>${rental.airport} <small>${airportName(rental.airport)}</small></strong>${detailed ? "<small>行李轉盤旁的還箱點</small>" : ""}</div></div>`;
}
function rentalPage() {
  if (!state.editing) state.editing = { ...(state.rental || standardRental(state.trip)) };
  const draft = state.editing;
  const arrivalLeg = state.trip.back ? "回程" : "去程";
  const returning = exchangeSize(draft, state.trip);
  return progress(3) + title("選擇共享行李箱", "挑選尺寸和還箱機場，還箱日期已帶入" + arrivalLeg + "抵達日。", ["返回選座位", "#seats"]) +
    `<div class="details-layout">
      <section class="panel form-panel"><fieldset><legend>${state.trip.back ? "去程行李箱尺寸" : "行李箱尺寸"}</legend><div class="size-grid">${Object.entries(sizes).map(([size, [label, price]]) => `
        <label class="choice"><input type="radio" name="size" id="size-${size}" value="${size}" ${size === draft.size ? "checked" : ""}><span class="choice-content">${icon("case")}<span class="choice-mark">${icon("check")}</span><strong>${size} 吋</strong><small>${label}</small><b>${money(price)}</b></span></label>`).join("")}</div></fieldset>
        ${state.trip.back ? `<div class="field"><label for="return-size">回程行李箱尺寸</label><select id="return-size">
          <option value="">沿用去程尺寸（${draft.size} 吋）</option>
          ${Object.entries(sizes).filter(([size]) => size !== draft.size).map(([size, [label]]) => `<option value="${size}" ${size === returning ? "selected" : ""}>換成 ${size} 吋 · ${label}</option>`).join("")}
        </select><small>可在回程出發機場換成不同尺寸。去程選項所列金額為整趟沿用該尺寸的示例租金。</small></div>` : ""}
        <div class="field"><label for="return-airport">還箱機場</label><select id="return-airport">${returnAirports(state.trip).map((code) => `<option value="${code}" ${code === draft.airport ? "selected" : ""}>${airportShortName(code)}（${code}）${code !== state.trip.out.from ? " · 異地還箱" : ""}</option>`).join("")}</select><small>依本次航班提供。異地還箱加收 ${money(relocationFee)} 調度費。</small></div>
        ${airportStops(draft)}
      </section>
      <aside class="panel summary">${part("租借費用", returning ? "換箱的示例租金按去程、回程各取所選尺寸整趟租金的一半。" : "以下為整趟旅程的示例金額。")}${charges(draft, false)}
        <div class="assurance">${icon("shield")}<div><strong>航程碰撞免負責</strong><span>無責碰撞與正常磨損，全額解除押金預授權。</span></div></div>
      </aside>
    </div>` + checkoutBar("租借費用", rent(draft) + surcharge(draft), button("確認加購 " + icon("right"), "apply-rental"));
}
function charges(rental, withFlight) {
  const fare = fareFor(state.trip, state.passengers);
  const rows = [
    ...(withFlight ? [[tripType(state.trip) + "機票", fare]] : []),
    ...rentalRates(rental, state.trip),
    ...(rental ? [["異地調度費", surcharge(rental)]] : [])
  ];
  const sum = (withFlight ? fare : 0) + rent(rental) + surcharge(rental);
  return `<dl class="amounts">${rows.map(([label, amount]) => `<div><dt>${label}</dt><dd>${money(amount)}</dd></div>`).join("")}<div class="total"><dt>${withFlight ? "本次扣款" : "租借費用小計"}</dt><dd>${money(sum)}</dd></div></dl>
  ${rental ? `<div class="hold">${icon("card")}<span>押金預授權，不會扣款<small>信用額度將暫時保留</small></span><strong>${money(hold)}</strong></div>` : ""}`;
}
function paymentPage() {
  const rentalStatus = state.rental ? "已加購" : "未加購";
  return progress(4) + title("付款確認", "核對機票、租借費用與押金預授權。", ["返回座位與加購", "#seats"]) + routeBand() +
    `<div class="details-layout"><section class="panel summary">${part("費用明細", "此為測試結帳，金額僅供操作示例。")}${charges(state.rental, true)}</section>
    <aside class="panel summary">${part("行程與加購", "")}
    <dl class="rental-mini purchase-status"><div><dt>共享行李箱</dt><dd>${addOnStatus(state.rental)}</dd></div></dl>
    <dl class="rental-mini"><div><dt>旅客</dt><dd>${passengerSummary(state.passengers)}</dd></div><div><dt>去程座位</dt><dd>${seatSummary(state.seats, "out", state.passengers)}</dd></div>${state.trip.back ? `<div><dt>回程座位</dt><dd>${seatSummary(state.seats, "back", state.passengers)}</dd></div>` : ""}</dl>
    ${state.rental ? rentalSummary(state.rental) + airportStops(state.rental) : ""}</aside></div>` +
    checkoutBar("本次扣款 · 行李箱" + rentalStatus, total(state.rental), state.rental ? button("前往模擬預授權 " + icon("right"), "start-auth") : button("模擬支付機票", "ticket-only"));
}
function authPage(order = null) {
  const pending = Boolean(order);
  const back = pending ? ["返回訂單", "#trip/" + order.id] : ["返回付款確認", "#payment"];
  return (pending ? "" : progress(4)) + title("押金預授權", "模擬信用卡預留額度。", back) +
    `<section class="panel narrow auth-panel"><div class="feature-icon">${icon("card")}</div>
      ${part("押金預授權，不會扣款", "模擬畫面 · 可直接選擇測試結果")}
      <strong class="auth-amount">${money(hold)}</strong>
      <p>無責碰撞或正常磨損，還箱後全額解除預授權。</p>
      ${state.authFailed ? `<div class="error auth-error" role="alert">${icon("alert")}<strong>預授權未成功</strong><span>${pending ? "機票訂單仍可在我的行程查看。請重新嘗試。" : "可重試，或先支付機票 " + money(fareFor(state.trip, state.passengers)) + "，再到我的行程補做。"}</span></div>` : ""}
      ${pending ? `<p>補做成功後，將模擬支付本次租借費用 <strong>${money(rent(order.rental, bookedTrip(order)) + surcharge(order.rental, bookedTrip(order)))}</strong>。</p>` : ""}
      <div class="action-stack">
        ${button(state.authFailed ? "重試並模擬成功" : "模擬預授權成功", "auth-success")}
        ${!state.authFailed ? button("模擬預授權失敗", "auth-fail", "outline") : ""}
        ${state.authFailed && !pending ? button("先完成機票付款", "ticket-pending", "outline") : ""}
      </div>
    </section>`;
}
function pickupQr(order) {
  return `<section class="panel qr-panel" aria-labelledby="qr-heading">
    <div class="feature-icon">${icon("qr")}</div><h2 id="qr-heading">取箱 QR Code</h2>
    <p>在${airportName(bookedTrip(order).out.from)}報到櫃台旁的租借櫃位出示。</p>
    <canvas id="pickup-qr" data-code="${order.id}" role="img" aria-label="取箱 QR Code，預約編號 ${order.id}"></canvas>
    <div class="code-label"><span>租借預約編號</span><strong id="rental-id">${order.id}</strong></div>
  </section>`;
}
function orderInfo(order) {
  const trip = bookedTrip(order);
  const passengers = order.passengers || standardPassengers;
  return `<section class="panel summary order-info">${part("訂單資訊", "")}
    <dl class="rental-mini">
      <div><dt>機票訂位編號</dt><dd>${order.ticket}</dd></div>
      <div><dt>模擬機票</dt><dd>已開立</dd></div>
      <div><dt>旅客</dt><dd>${passengerSummary(passengers)}</dd></div>
      <div><dt>去程出發</dt><dd>${legCodes(trip.out)}<br>GA ${trip.out.number} · ${fullDate(trip.out.date)}</dd></div>
      ${trip.back ? `<div><dt>回程抵達</dt><dd>${legCodes(trip.back)}<br>GA ${trip.back.number} · ${fullDate(trip.back.arrival)}</dd></div>` : `<div><dt>去程抵達</dt><dd>${fullDate(trip.out.arrival)}</dd></div>`}
      <div><dt>共享行李箱</dt><dd>${orderRentalStatus(order)}</dd></div>
      ${order.status === "confirmed" ? `<div><dt>押金預授權</dt><dd>已完成 · ${money(hold)}</dd></div>` : ""}
      <div><dt>去程座位</dt><dd>${seatSummary(order.seats, "out", passengers)}</dd></div>
      ${trip.back ? `<div><dt>回程座位</dt><dd>${seatSummary(order.seats, "back", passengers)}</dd></div>` : ""}
    </dl>
    ${order.rental ? `<div class="order-rental">${rentalSummary(order.rental, trip)}${airportStops(order.rental, trip, true)}</div>` : ""}
    ${order.status === "pending" ? `<p class="small-note">補做成功後確認租借與費用。</p><a class="button primary" data-action="start-supplement" href="#supplement/${order.id}">補做押金預授權</a>` : ""}
  </section>`;
}
function successPage(order) {
  const trip = bookedTrip(order);
  const detail = order.status === "confirmed" ? "機票已開立，行李箱也已預約。請在出發日到" + airportName(trip.out.from) + "取箱。" :
    order.status === "pending" ? "機票已開立。行李箱仍待補做押金預授權。" : "機票已開立，可在我的行程查看。";
  return title("購票成功", detail + " 本訂單為測試紀錄。") + routeBand(trip, false, order.passengers || standardPassengers) + `<div class="details-layout result-layout">${order.status === "confirmed" ? pickupQr(order) : ""}${orderInfo(order)}</div>
    <div class="standalone-actions">${link("前往我的行程 " + icon("right"), "#trips", "primary")}</div>`;
}
function tripsPage() {
  const landing = orderLanding();
  const heading = title("我的行程", "查看機票及共享行李箱的模擬訂單。");
  if (landing) return heading + `<section class="panel narrow empty">${landing}</section>`;
  const status = `<div class="orders-sync"><p role="status">${liveOrders ? "即時更新已連線" : orderLoadState === "error" ? "無法連線，顯示上次載入的訂單" : "雲端訂單"}</p>${button("重新整理", "refresh-orders", "outline")}</div>`;
  return heading + status + (state.orders.length ? `<div class="trip-list">${state.orders.map((order) => {
    const trip = bookedTrip(order);
    return `<a class="trip-row" href="#trip/${order.id}"><div class="trip-route"><strong>${trip.out.from} <span>${trip.back && !isOpenJaw(trip) ? "↔" : "→"}</span> ${trip.destination}</strong><span>${tripLabel(trip)} · ${tripDates(trip)}</span></div>
    <div class="trip-status">${orderRentalStatus(order, true)}<span>${order.ticket}</span></div>${icon("right")}</a>`;
  }).join("")}</div>` :
    `<section class="panel narrow empty"><div class="feature-icon">${icon("case")}</div>${part("目前沒有訂單", "完成一次示例購票後，訂單將出現在這裡。")}${link("返回購票", "#flights", "primary")}</section>`);
}
function tripPage(order) {
  const trip = bookedTrip(order);
  return title("行程詳情", tripLabel(trip) + " · " + tripDates(trip), ["返回我的行程", "#trips"]) +
    `<div class="details-layout result-layout">${orderInfo(order)}${order.status === "confirmed" ? pickupQr(order) : ""}</div>`;
}
function render(focusId) {
  const view = route();
  const pages = {
    flights: flightsPage, seats: seatPage, rental: rentalPage, payment: paymentPage, authorize: authPage,
    success: successPage, trips: tripsPage, trip: tripPage, supplement: authPage, account: accountPage
  };
  app.innerHTML = pages[view.page](view.order);
  if (["payment", "authorize", "supplement"].includes(view.page)) {
    const pendingReceipt = state.requestId && view.page !== "supplement" ? "前次寫入尚未確認。重送時會先查詢同一筆結帳。" : "";
    const feedback = bookingNotice || (bookingBusy ? "正在將模擬訂單寫入 Supabase…" : pendingReceipt);
    if (feedback) {
      app.querySelector(".page-heading").insertAdjacentHTML("afterend", `<p id="booking-feedback" class="${bookingNotice ? "error" : "sync-message"}" role="${bookingNotice ? "alert" : "status"}" tabindex="-1">${escapeHtml(feedback)}</p>`);
    }
    if (bookingBusy) app.querySelectorAll('[data-action="auth-success"], [data-action="auth-fail"], [data-action="ticket-pending"], [data-action="ticket-only"]')
      .forEach((item) => { item.disabled = true; });
  }
  if (!state.storageAvailable) {
    app.insertAdjacentHTML("afterbegin", '<p class="error" role="status">瀏覽器無法保存購票草稿，重新整理前請先完成操作。</p>');
  }
  const canvas = document.querySelector("#pickup-qr");
  if (canvas) window.greenAirQr(canvas, canvas.dataset.code);
  const tripLink = document.querySelector(".trip-link");
  if (["trips", "trip", "supplement"].includes(view.page)) tripLink.setAttribute("aria-current", "page");
  else tripLink.removeAttribute("aria-current");
  updateAccountLink();
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}
document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;
  const current = route();
  if (action.startsWith("account-")) { handleAccountAction(action, target); return; }
  if (action === "refresh-orders") { void refreshOrders(); return; }
  if (bookingBusy) return;
  switch (action) {
    case "trip-mode":
      state.search.oneWay = target.dataset.value === "oneway";
      if (!state.search.oneWay && !state.search.returning) {
        if (!state.search.customReturn) setDefaultReturn(state.search);
        state.search.returning = sampleForSearch(state.search)?.back?.date || "";
      }
      state.searchResult = null;
      state.searchError = "";
      render(target.id);
      break;
    case "use-sample-dates": {
      const sample = state.searchResult?.sample;
      if (!sample) return;
      state.search.departure = sample.out.date;
      state.search.returning = sample.back?.date || "";
      searchFlights();
      break;
    }
    case "mirror-return":
      setDefaultReturn(state.search);
      state.search.returning = sampleForSearch(state.search)?.back?.date || "";
      state.searchResult = null;
      state.searchError = "";
      render("returnOrigin");
      break;
    case "select-flight": {
      const result = state.searchResult;
      if (!result?.options) return;
      const leg = target.dataset.leg;
      const choices = leg === "out" ? result.options.out :
        result.outbound ? availableReturns(result.options.back, result.outbound.flight) : [];
      const selected = choices.find(({ flight }) => flight.number === target.dataset.value);
      if (!selected) return;
      const revealReturns = leg === "out" && result.sample.back && !result.outbound;
      if (leg === "out") {
        result.outbound = selected;
        if (result.inbound && !availableReturns(result.options.back, selected.flight).includes(result.inbound)) result.inbound = null;
      } else result.inbound = selected;
      result.trip = selectedItinerary(result.sample, result.outbound, result.inbound);
      const focus = revealReturns ? "back-flight-options" : target.id;
      render(focus);
      if (revealReturns) document.getElementById(focus).scrollIntoView({ block: "nearest" });
      break;
    }
    case "choose-route": {
      const trip = state.searchResult?.trip;
      if (!trip) return;
      const changesTrip = !sameTrip(trip, state.trip);
      if (changesTrip || !samePassengers(state.search.passengers, state.passengers)) {
        state.seats = resetSeats();
        state.activePassenger = 0;
        state.leg = "out";
      }
      if (changesTrip) {
        state.rental = null;
        state.editing = null;
      }
      state.trip = trip;
      seatNotice = "";
      state.passengers = { ...state.search.passengers };
      state.chosen = true;
      save();
      trackEvent("seats_opened");
      go("seats");
      break;
    }
    case "leg":
      if (state.trip[target.dataset.value]) state.leg = target.dataset.value;
      render(target.id);
      break;
    case "seat": {
      const seat = target.dataset.value;
      const assigned = state.seats[state.leg];
      const owner = assigned.indexOf(seat);
      if (owner >= 0 && owner !== state.activePassenger) {
        state.activePassenger = owner;
      } else {
        assigned[state.activePassenger] = owner >= 0 ? null : seat;
      }
      save();
      render(target.id);
      break;
    }
    case "edit-rental":
      state.editing = { ...(state.rental || standardRental(state.trip)) };
      trackEvent("rental_opened");
      go("rental");
      break;
    case "remove-rental":
      state.rental = null;
      state.editing = null;
      save();
      trackEvent("rental_removed");
      render();
      document.querySelector('[data-action="edit-rental"]').focus({ preventScroll: true });
      break;
    case "apply-rental":
      state.rental = { ...state.editing };
      state.editing = null;
      save();
      trackEvent("rental_added");
      go("seats");
      break;
    case "start-auth":
      state.authFailed = false;
      go("authorize");
      break;
    case "start-supplement":
      state.authFailed = false;
      break;
    case "auth-fail":
      state.authFailed = true;
      trackEvent("authorization_failed");
      render();
      document.querySelector('[data-action="auth-success"]').focus({ preventScroll: true });
      break;
    case "auth-success":
      if (current.page === "supplement") {
        void submitBooking("confirmed", current.order);
      } else if (current.page === "authorize" && state.rental) void submitBooking("confirmed");
      break;
    case "ticket-only":
      if (current.page === "payment" && !state.rental) void submitBooking("ticket");
      break;
    case "ticket-pending":
      if (current.page === "authorize" && state.authFailed && state.rental) void submitBooking("pending");
      break;
  }
});
document.addEventListener("change", (event) => {
  const target = event.target;
  if (target.id === "seat-passenger") {
    state.activePassenger = Number(target.value);
    render(target.id);
    return;
  }
  if (!state.editing) return;
  if (target.name === "size" && sizes[target.value]) {
    state.editing.size = target.value;
    if (state.editing.returnSize === target.value) delete state.editing.returnSize;
  } else if (target.id === "return-size" && state.trip.back) {
    if (sizes[target.value] && target.value !== state.editing.size) state.editing.returnSize = target.value;
    else delete state.editing.returnSize;
  }
  else if (target.id === "return-airport" && returnAirports(state.trip).includes(target.value)) state.editing.airport = target.value;
  else return;
  render(target.id);
});
document.addEventListener("submit", (event) => {
  if (event.target.id === "account-form") { handleAccountForm(event); return; }
  if (event.target.id !== "flight-search") return;
  event.preventDefault();
  searchFlights();
});
document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  app.focus();
});
window.addEventListener("hashchange", () => {
  bookingNotice = "";
  if (route().page === "authorize" && !state.rental) {
    window.location.replace("#payment");
    return;
  }
  render();
  if (route().page === "payment") trackEvent("payment_opened");
  if (route().page === "seats") void refreshSeatAvailability();
  if (isOrderRoute()) void refreshOrders();
  window.scrollTo(0, 0);
  app.focus({ preventScroll: true });
});
if (route().page === "authorize" && !state.rental) window.location.replace("#payment");
render();
watchCloudForms();
