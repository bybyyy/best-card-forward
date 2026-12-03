// sessionStorage / localStorage that never throws: private browsing, full
// quotas and blocked storage just mean nothing is saved.

function store(kind) {
  try {
    return globalThis[kind] ?? null;
  } catch {
    return null; // some browsers throw on mere access when storage is blocked
  }
}

function read(kind, key) {
  try {
    const raw = store(kind)?.getItem(key);
    return raw == null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function write(kind, key, value) {
  try {
    if (value === undefined) store(kind)?.removeItem(key);
    else store(kind)?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const session = {
  get: (key) => read("sessionStorage", key),
  set: (key, value) => write("sessionStorage", key, value),
  remove: (key) => write("sessionStorage", key, undefined),
};

export const local = {
  get: (key) => read("localStorage", key),
  set: (key, value) => write("localStorage", key, value),
};
