"use strict";

window.GreenAirCloud = (() => {
  const config = window.GREEN_AIR_CONFIG || {};
  const key = (config.SUPABASE_PUBLISHABLE_KEY || "").trim();
  let base = "";
  try {
    const url = new URL((config.SUPABASE_URL || "").trim());
    if (url.protocol === "https:" && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash) {
      base = url.origin;
    }
  } catch { /* Configuration is entered after extracting the ZIP. */ }
  const configured = Boolean(base && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key));
  const storageKey = "green-air-cloud-auth:" + location.pathname.replace(/index\.html$/, "") + ":" + base;
  const listeners = new Set();
  let session = configured ? readSession() : null;
  let refreshing;
  let signingIn;
  let sessionRevision = 0;

  function readSession() {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey));
      return value?.access_token && value.refresh_token && value.user?.id ? value : null;
    } catch { return null; }
  }
  function setSession(value, persist = true) {
    const oldId = session?.user.id;
    session = value;
    if (oldId !== value?.user.id) sessionRevision++;
    if (persist) {
      try {
        if (value) localStorage.setItem(storageKey, JSON.stringify(value));
        else localStorage.removeItem(storageKey);
      } catch { /* The current tab can still operate with an in-memory session. */ }
    }
    if (oldId !== value?.user.id) listeners.forEach((listener) => listener(value?.user || null));
  }
  function parseSession(value) {
    if (!value?.access_token || !value.refresh_token || !value.user?.id) return null;
    return {
      access_token: value.access_token,
      refresh_token: value.refresh_token,
      expires_at: Number(value.expires_at) || Math.floor(Date.now() / 1000) + (Number(value.expires_in) || 3600),
      user: { id: value.user.id, email: value.user.email || "", is_anonymous: value.user.is_anonymous === true }
    };
  }
  addEventListener("storage", (event) => {
    if (configured && (event.key === storageKey || event.key === null)) setSession(readSession(), false);
  });

  async function request(path, { method = "GET", body, token, headers, keepalive = false } = {}) {
    if (!configured) throw Object.assign(new Error("Supabase configuration is missing"), { code: "not_configured" });
    const response = await fetch(base + path, {
      method, signal: AbortSignal.timeout(14000), keepalive,
      headers: {
        apikey: key,
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = response.status !== 204 ? await response.json().catch(() => null) : null;
    if (!response.ok) {
      throw Object.assign(new Error(data?.msg || data?.message || data?.error_description || "Cloud request failed"), {
        status: response.status, code: data?.error_code || data?.code || data?.error
      });
    }
    return data;
  }
  async function refresh() {
    if (!session) return null;
    if (refreshing) return refreshing;
    const owner = session.user.id;
    const revision = sessionRevision;
    const perform = async () => {
      const latest = readSession();
      if (latest?.user.id === owner && sessionRevision === revision &&
          latest.expires_at > Math.floor(Date.now() / 1000) + 60) {
        setSession(latest, false);
        return latest;
      }
      if (sessionRevision !== revision) return session;
      if (latest?.user.id === owner) setSession(latest, false);
      try {
        const value = parseSession(await request("/auth/v1/token?grant_type=refresh_token", {
          method: "POST", body: { refresh_token: session.refresh_token }
        }));
        if (!value) throw new Error("Malformed refresh response");
        if (sessionRevision === revision) setSession(value);
      } catch (error) {
        if (sessionRevision === revision && [400, 401, 403].includes(error.status)) setSession(null);
        throw error;
      }
      return session;
    };
    refreshing = (navigator.locks ? navigator.locks.request(storageKey, perform) : perform())
      .finally(() => { refreshing = null; });
    return refreshing;
  }
  async function access() {
    if (session && session.expires_at <= Math.floor(Date.now() / 1000) + 60) await refresh();
    return session;
  }
  async function authenticated(path, options = {}) {
    const owner = options.owner || session?.user.id;
    const current = await access();
    if (!current || current.user.id !== owner || session?.user.id !== owner) {
      throw Object.assign(new Error("Login required"), { code: "login_required" });
    }
    try {
      return await request(path, { ...options, token: current.access_token });
    } catch (error) {
      if (error.status !== 401 || session?.user.id !== current.user.id) throw error;
      const recovered = await refresh();
      if (!recovered || recovered.user.id !== current.user.id || recovered.access_token === current.access_token) throw error;
      return request(path, { ...options, token: recovered.access_token });
    }
  }
  function signIn(email, password) {
    return authenticate("/auth/v1/token?grant_type=password", { email, password });
  }
  function signUp(email, password) {
    const next = new URL("./", location.href);
    return authenticate("/auth/v1/signup?redirect_to=" + encodeURIComponent(next.href), { email, password });
  }
  async function authenticate(path, body, guest = false) {
    const revision = sessionRevision;
    const result = await request(path, { method: "POST", body });
    if (guest && (session || revision !== sessionRevision)) return session?.user || null;
    const value = parseSession(result);
    if (value) setSession(value);
    else if (path.includes("grant_type=password")) throw new Error("Malformed sign-in response");
    return value?.user || null;
  }
  function ensureGuest() {
    if (session) return access().then((value) => value?.user);
    if (!configured) return Promise.resolve(null);
    if (signingIn) return signingIn;
    signingIn = authenticate("/auth/v1/signup", { data: {} }, true).finally(() => { signingIn = null; });
    return signingIn;
  }
  async function signOut() {
    const active = session;
    setSession(null);
    if (!active) return;
    // Local logout is immediate. Revocation applies to this session on Supabase.
    await request("/auth/v1/logout?scope=local", { method: "POST", token: active.access_token }).catch(() => {});
  }
  async function confirmFromAddress() {
    const params = new URLSearchParams(location.hash.slice(1));
    if (!params.has("access_token") && !params.has("error_code") && !params.has("error_description")) return "";
    history.replaceState(null, "", location.pathname + location.search + "#account");
    if (params.has("error") || params.has("error_code")) {
      return "驗證連結已失效或無法使用，請重新註冊或聯絡專案管理者。";
    }
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    if (!accessToken || !refreshToken) return "這個驗證連結缺少登入資訊。";
    const user = await request("/auth/v1/user", { token: accessToken });
    const result = parseSession({ user, access_token: accessToken,
      refresh_token: refreshToken, expires_in: params.get("expires_in") });
    if (!result) throw new Error("Invalid auth callback");
    setSession(result);
    return "電子郵件已驗證，並已登入。";
  }
  function rpc(name, body, options) {
    return authenticated("/rest/v1/rpc/" + name, { method: "POST", body, ...options });
  }
  async function listOrders() {
    const owner = session?.user.id;
    if (!owner) return [];
    const columns = "id,status,booking,created_at,updated_at,test_run_id";
    const rows = [];
    const query = "/rest/v1/green_air_orders?select=" + columns + "&user_id=eq." + encodeURIComponent(owner) + "&order=created_at.desc,id.desc";
    for (let offset = 0; ; offset += 100) {
      const page = await authenticated(query + "&limit=100&offset=" + offset, { owner });
      if (!Array.isArray(page)) throw new Error("Malformed order list");
      rows.push(...page);
      if (page.length < 100 || session?.user.id !== owner) return rows;
    }
  }
  function watchOrders(onChange, onStatus) {
    const owner = session?.user.id;
    const topic = "realtime:green-air-orders:" + owner;
    let closed = false;
    let socket;
    let reconnect;
    let heartbeat;
    let joinTimer;
    let retryDelay = 1500;
    let messageId = 0;
    let sentToken;
    let pendingHeartbeat;
    const send = (target, event, payload = {}) => {
      const ref = String(++messageId);
      socket.send(JSON.stringify({ topic: target, event, payload, ref,
        ...(target === topic ? { join_ref: "1" } : {}) }));
      return ref;
    };
    function retry() {
      clearInterval(heartbeat);
      clearTimeout(joinTimer);
      if (closed || session?.user.id !== owner) return;
      onStatus(false);
      reconnect = setTimeout(connect, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30000);
    }
    async function connect() {
      try {
        const active = await access();
        if (closed || !active || active.user.id !== owner) return;
        const wsUrl = new URL(base.replace(/^https:/, "wss:") + "/realtime/v1/websocket");
        wsUrl.search = new URLSearchParams({ apikey: key, vsn: "1.0.0" });
        messageId = 0;
        pendingHeartbeat = null;
        socket = new WebSocket(wsUrl);
        const current = socket;
        joinTimer = setTimeout(() => current.close(), 12000);
        current.addEventListener("open", () => {
          sentToken = active.access_token;
          send(topic, "phx_join", {
            config: { broadcast: { self: false, ack: false }, presence: { enabled: false },
              postgres_changes: [{ event: "*", schema: "public", table: "green_air_orders", filter: "user_id=eq." + owner }] },
            access_token: sentToken
          });
          heartbeat = setInterval(async () => {
            if (closed || current !== socket || current.readyState !== WebSocket.OPEN) return;
            if (pendingHeartbeat) { current.close(); return; }
            pendingHeartbeat = send("phoenix", "heartbeat");
            try {
              const next = await access();
              if (current === socket && current.readyState === WebSocket.OPEN && next &&
                  next.user.id === owner && next.access_token !== sentToken) {
                sentToken = next.access_token;
                send(topic, "access_token", { access_token: sentToken });
              }
            } catch { current.close(); }
          }, 20000);
        });
        current.addEventListener("message", ({ data }) => {
          if (closed || current !== socket) return;
          let message;
          try { message = JSON.parse(data); } catch { return; }
          if (message.topic === "phoenix" && message.event === "phx_reply" && message.ref === pendingHeartbeat) {
            pendingHeartbeat = null;
          } else if (message.topic === topic && message.event === "phx_reply" && message.ref === "1") {
            clearTimeout(joinTimer);
            if (message.payload?.status !== "ok") { current.close(); return; }
            retryDelay = 1500;
            onStatus(true);
            onChange();
          } else if (message.topic === topic && message.event === "postgres_changes") {
            onChange();
          } else if (message.topic === topic && ["phx_error", "phx_close"].includes(message.event)) {
            current.close();
          }
        });
        current.addEventListener("close", retry, { once: true });
      } catch { retry(); }
    }
    if (owner && configured) void connect();
    return () => {
      closed = true;
      clearTimeout(reconnect);
      clearTimeout(joinTimer);
      clearInterval(heartbeat);
      socket?.close();
    };
  }
  return Object.freeze({ configured, get user() { return session?.user || null; }, onUserChange: (fn) => listeners.add(fn),
    confirmFromAddress, access, signIn, signUp, signOut, ensureGuest, rpc, listOrders, watchOrders });
})();
