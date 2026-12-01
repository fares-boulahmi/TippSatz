// End-to-end test: real HTTP requests through the whole API against a real MongoDB.
// Only Google's token check is stubbed (the "credential" is a JSON profile).
//
//   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/tippwerk_test npm test
//
// The database is DROPPED at the start, so its name must end with "_test".
const uri =
  process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/tippwerk_test";
if (!/_test$/.test(new URL(uri).pathname.slice(1))) {
  console.error(
    'Refusing to run: the test database name must end with "_test"',
  );
  process.exit(1);
}
process.env.MONGODB_URI = uri;
process.env.JWT_SECRET = "test-secret";
process.env.GOOGLE_CLIENT_ID = "test-client";
process.env.OWNER_EMAILS = "boss@example.com";

const { OAuth2Client } = await import("google-auth-library");
OAuth2Client.prototype.verifyIdToken = async ({ idToken }) => ({
  getPayload: () => JSON.parse(idToken),
});

const mongoose = (await import("mongoose")).default;
await mongoose.connect(uri);
await mongoose.connection.dropDatabase();
const { default: app } = await import("../src/app.js");
await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).init()));
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;

let pass = 0,
  fail = 0;
const ok = (name, cond, extra = "") => {
  cond ? pass++ : fail++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  " + extra}`);
};
const call = async (method, path, { token, body } = {}) => {
  const r = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  let data = null;
  try {
    data = await r.json();
  } catch {}
  return { status: r.status, data };
};
const login = (sub, email, name) =>
  call("POST", "/auth/google", {
    body: {
      credential: JSON.stringify({
        sub,
        email,
        name,
        picture: "",
        email_verified: true,
      }),
    },
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── auth ──
const boss = await login("g-boss", "boss@example.com", "The Boss");
const ann = await login("g-ann", "ann@example.com", "Ann");
const bob = await login("g-bob", "bob@example.com", "Bob");
ok("owner gets role owner", boss.data.user.role === "owner");
ok("normal user defaults to admin", ann.data.user.role === "admin");
const T = { boss: boss.data.token, ann: ann.data.token, bob: bob.data.token };
ok(
  "bad google token -> 401",
  (await call("POST", "/auth/google", { body: { credential: "not json" } }))
    .status === 401,
);
ok("no token -> 401", (await call("GET", "/collections")).status === 401);

// ── collections / sets linked list ──
const col = (
  await call("POST", "/collections", {
    token: T.ann,
    body: { title: "Alltag A2", description: "x" },
  })
).data;
ok(
  "collection starts with null first/last",
  col.firstSet === null && col.lastSet === null,
);
const words = (n, p = "w") =>
  Array.from({ length: n }, (_, i) => [`${p}${i}`, `t${i}`]);
const s1 = (
  await call("POST", `/collections/${col._id}/sets`, {
    token: T.ann,
    body: {
      words: words(20),
      sentences: ["Eins zwei.", "Drei vier.", "Fünf.", "Sechs sieben."],
    },
  })
).data;
let c = (await call("GET", `/collections/${col._id}`, { token: T.ann })).data;
ok(
  "first set fills firstSet AND lastSet",
  c.firstSet === s1._id && c.lastSet === s1._id,
);
ok(
  "first set has no previous/next",
  s1.previousSet === null && s1.nextSet === null && s1.position === 1,
);
const s2 = (
  await call("POST", `/collections/${col._id}/sets`, {
    token: T.ann,
    body: { words: [], sentences: ["Nur Satz."] },
  })
).data;
const s3 = (
  await call("POST", `/collections/${col._id}/sets`, {
    token: T.ann,
    body: { words: words(3, "z"), sentences: [] },
  })
).data;
c = (await call("GET", `/collections/${col._id}`, { token: T.ann })).data;
ok(
  "firstSet unchanged, lastSet moved",
  c.firstSet === s1._id && c.lastSet === s3._id && c.setsCount === 3,
);
const L = Object.fromEntries(c.sets.map((s) => [s._id, s]));
ok(
  "links: s1.next=s2, s2.prev=s1, s2.next=s3, s3.prev=s2, s3.next=null",
  L[s1._id].nextSet === s2._id &&
    L[s2._id].previousSet === s1._id &&
    L[s2._id].nextSet === s3._id &&
    L[s3._id].previousSet === s2._id &&
    L[s3._id].nextSet === null,
);
ok(
  "empty set rejected",
  (
    await call("POST", `/collections/${col._id}/sets`, {
      token: T.ann,
      body: { words: [], sentences: [] },
    })
  ).status === 400,
);
ok(
  "bad pair rejected",
  (
    await call("POST", `/collections/${col._id}/sets`, {
      token: T.ann,
      body: { words: [["a"]], sentences: [] },
    })
  ).status === 400,
);
// concurrency: 6 sets at once must still form one clean chain
await Promise.all(
  Array.from({ length: 6 }, (_, i) =>
    call("POST", `/collections/${col._id}/sets`, {
      token: T.ann,
      body: { words: words(1, "c" + i), sentences: [] },
    }),
  ),
);
c = (await call("GET", `/collections/${col._id}`, { token: T.ann })).data;
const seen = [];
let cur = c.firstSet;
const byId = Object.fromEntries(c.sets.map((s) => [s._id, s]));
while (cur) {
  seen.push(cur);
  cur = byId[cur].nextSet;
}
ok(
  "concurrent creates -> intact chain of 9",
  seen.length === 9 &&
    c.setsCount === 9 &&
    byId[seen[8]]._id === c.lastSet &&
    new Set(c.sets.map((s) => s.position)).size === 9,
  `${seen.length}`,
);

// ── practice flow (use a clean 3-set collection) ──
const col2 = (
  await call("POST", "/collections", { token: T.ann, body: { title: "Flow" } })
).data;
const a = (
  await call("POST", `/collections/${col2._id}/sets`, {
    token: T.ann,
    body: { words: words(20), sentences: ["S1", "S2", "S3", "S4"] },
  })
).data;
await call("POST", `/collections/${col2._id}/sets`, {
  token: T.ann,
  body: { words: [], sentences: ["Only."] },
});
await call("POST", `/collections/${col2._id}/sets`, {
  token: T.ann,
  body: { words: words(3, "z"), sentences: [] },
});
let ses = (await call("GET", `/progress/${col2._id}/session`, { token: T.bob }))
  .data;
ok(
  "starts: set1 words@0 with 15 items",
  ses.set.position === 1 &&
    ses.mode === "words" &&
    ses.index === 0 &&
    ses.items.length === 15,
);
const done = (s, wpm = 60) =>
  call("POST", `/progress/${col2._id}/complete`, {
    token: T.bob,
    body: {
      mode: s.mode,
      index: s.index,
      wpm,
      accuracy: 96,
      chars: 100,
      wordCount: s.items.length,
      date: "2026-11-24",
    },
  });
let r = await done(ses);
ses = r.data;
ok(
  "after 15 words -> words@15 with 5 items",
  ses.mode === "words" && ses.index === 15 && ses.items.length === 5,
);
const dup = await call("POST", `/progress/${col2._id}/complete`, {
  token: T.bob,
  body: {
    mode: "words",
    index: 0,
    wpm: 1,
    accuracy: 1,
    chars: 1,
    wordCount: 1,
  },
});
ok(
  "stale/duplicate submit -> 409 with real session",
  dup.status === 409 && dup.data.session.index === 15,
);
ses = (await done(ses)).data;
ok(
  "words exhausted -> sentences@0 (3 items)",
  ses.mode === "sentences" && ses.index === 0 && ses.items.length === 3,
);
ses = (await done(ses)).data;
ok(
  "sentences@3 (1 item)",
  ses.mode === "sentences" && ses.index === 3 && ses.items.length === 1,
);
ses = (await done(ses)).data;
ok(
  "set 2 has no words -> straight to its sentences",
  ses.set.position === 2 &&
    ses.mode === "sentences" &&
    ses.items[0] === "Only.",
);
ses = (await done(ses)).data;
ok(
  "set 3 words (no sentences)",
  ses.set.position === 3 && ses.mode === "words" && ses.items.length === 3,
);
ses = (await done(ses)).data;
ok("collection completed", ses.completed === true);
await call("POST", `/collections/${col2._id}/sets`, {
  token: T.ann,
  body: { words: words(2, "n"), sentences: [] },
});
ses = (await call("GET", `/progress/${col2._id}/session`, { token: T.bob }))
  .data;
ok(
  "new set added later -> bob resumes in set 4",
  ses.completed === false && ses.set.position === 4,
);
const act = (await call("GET", "/progress/activity", { token: T.bob })).data
  .activity;
ok(
  "activity row aggregated for the day (6 sessions)",
  act.length === 1 && act[0].sessions === 6 && act[0].bestWpm === 60,
  JSON.stringify(act),
);
ok(
  "no sets -> 409",
  (
    await call(
      "GET",
      `/progress/${(await call("POST", "/collections", { token: T.ann, body: { title: "Empty" } })).data._id}/session`,
      { token: T.bob },
    )
  ).status === 409,
);

await sleep(400); // let fire-and-forget logging land

// ── owner console ──
ok(
  "non-owner blocked from /owner",
  (await call("GET", "/owner/overview", { token: T.ann })).status === 403,
);
ok(
  "anonymous blocked from /owner",
  (await call("GET", "/owner/overview")).status === 401,
);
const ov = (await call("GET", "/owner/overview?days=7", { token: T.boss }))
  .data;
ok(
  "overview totals",
  ov.totals.users === 3 &&
    ov.totals.collections === 3 &&
    ov.totals.sessions === 6,
  JSON.stringify(ov.totals),
);
ok(
  "overview period",
  ov.period.sessions === 6 &&
    ov.period.practiceUsers === 1 &&
    ov.period.avgWpm === 60 &&
    ov.period.avgAccuracy === 96 &&
    ov.period.newUsers === 3,
  JSON.stringify(ov.period),
);
ok(
  "series has 7 zero-filled days incl. today",
  ov.series.length === 7 &&
    ov.series[6].sessions === 6 &&
    ov.series[6].signups === 3 &&
    ov.series[0].sessions === 0,
  JSON.stringify(ov.series[6]),
);
ok(
  "series has request counts",
  ov.series[6].requests > 20,
  String(ov.series[6].requests),
);
ok(
  "top collection + modes + wpm buckets",
  ov.topCollections[0].title === "Flow" &&
    ov.topCollections[0].learners === 1 &&
    ov.modes.words === 3 &&
    ov.modes.sentences === 3 &&
    ov.wpmBuckets.find((b) => b.label === "60–79")?.count === 6,
  JSON.stringify([ov.topCollections[0], ov.modes, ov.wpmBuckets]),
);
ok("visitors counted", ov.visitors.dau === 3, JSON.stringify(ov.visitors));

const users = (await call("GET", "/owner/users?sort=logins", { token: T.boss }))
  .data;
ok(
  "users list with practice stats",
  users.total === 3 &&
    users.items.find((u) => u.email === "bob@example.com").stats.sessions === 6,
);
ok(
  "users search + role filter",
  (await call("GET", "/owner/users?q=ann&role=admin", { token: T.boss })).data
    .total === 1,
);
const detail = (
  await call("GET", `/owner/users/${bob.data.user._id}`, { token: T.boss })
).data;
ok(
  "user detail: progress, totals, events",
  detail.progress.length === 1 &&
    detail.progress[0].collectionId.title === "Flow" &&
    detail.totals.sessions === 6 &&
    detail.events.length > 0,
);

ok(
  "owner cannot touch himself",
  (
    await call("PATCH", `/owner/users/${boss.data.user._id}/status`, {
      token: T.boss,
      body: { disabled: true },
    })
  ).status === 403,
);
ok(
  "role change",
  (
    await call("PATCH", `/owner/users/${bob.data.user._id}/role`, {
      token: T.boss,
      body: { role: "user" },
    })
  ).data.role === "user",
);
ok(
  "plain user cannot create collections",
  (
    await call("POST", "/collections", {
      token: T.bob,
      body: { title: "nope" },
    })
  ).status === 403,
);
ok(
  "invalid role rejected",
  (
    await call("PATCH", `/owner/users/${bob.data.user._id}/role`, {
      token: T.boss,
      body: { role: "owner" },
    })
  ).status === 400,
);
await call("PATCH", `/owner/users/${bob.data.user._id}/status`, {
  token: T.boss,
  body: { disabled: true },
});
ok(
  "disabled user: existing token rejected",
  (await call("GET", "/collections", { token: T.bob })).status === 403,
);
ok(
  "disabled user: cannot log in again",
  (await login("g-bob", "bob@example.com", "Bob")).status === 403,
);
await call("PATCH", `/owner/users/${bob.data.user._id}/status`, {
  token: T.boss,
  body: { disabled: false },
});
ok(
  "re-enabled user works again",
  (await call("GET", "/collections", { token: T.bob })).status === 200,
);

// server error -> ErrorLog (force one by breaking a model call)
const Collection = mongoose.model("Collection");
const orig = Collection.find;
Collection.find = () => {
  throw new Error("boom (test)");
};
const bad = await call("GET", "/collections", { token: T.ann });
Collection.find = orig;
ok(
  "5xx returns generic message",
  bad.status === 500 && bad.data.message === "Server error",
);
await sleep(300);
const errs = (await call("GET", "/owner/logs/errors", { token: T.boss })).data;
ok(
  "error logged with stack + route",
  errs.total === 1 &&
    errs.items[0].message === "boom (test)" &&
    errs.items[0].route === "/api/collections" &&
    errs.items[0].stack.includes("boom"),
  JSON.stringify(errs.items[0]),
);

const reqs = (
  await call("GET", "/owner/logs/requests?status=5xx", { token: T.boss })
).data;
ok(
  "request log filter 5xx",
  reqs.total === 1 && reqs.items[0].route === "/api/collections",
);
const r2 = (
  await call("GET", "/owner/logs/requests?route=progress&method=POST&limit=5", {
    token: T.boss,
  })
).data;
ok(
  "request log: route pattern (no raw ids), method filter, paging",
  r2.items.length === 5 &&
    r2.items.every(
      (x) =>
        x.route === "/api/progress/:collectionId/complete" &&
        x.method === "POST",
    ) &&
    r2.pages >= 2,
);
ok(
  "owner calls are not logged",
  (await call("GET", "/owner/logs/requests?route=owner", { token: T.boss }))
    .data.total === 0,
);
const ips = (
  await call("GET", "/owner/logs/requests?limit=1", { token: T.boss })
).data.items[0];
ok("ip stored hashed", /^[0-9a-f]{16}$/.test(ips.ip));
const ev = (
  await call("GET", "/owner/logs/events?type=signup", { token: T.boss })
).data;
ok(
  "events: 3 signups, populated user",
  ev.total === 3 && !!ev.items[0].user.email,
);
ok(
  "event types list",
  (
    await call("GET", "/owner/logs/event-types", { token: T.boss })
  ).data.includes("set_created"),
);
await call("DELETE", "/owner/logs/errors", { token: T.boss });
ok(
  "errors cleared",
  (await call("GET", "/owner/logs/errors", { token: T.boss })).data.total === 0,
);

const sys = (await call("GET", "/owner/system", { token: T.boss })).data;
ok(
  "system: traffic + p95 + routes",
  sys.traffic.requests > 20 &&
    sys.traffic.p95Ms >= sys.traffic.p50Ms &&
    sys.traffic.serverErrors === 1 &&
    sys.topRoutes.length > 0 &&
    sys.traffic.uniqueVisitors >= 1,
  JSON.stringify(sys.traffic),
);
ok(
  "system: process + database",
  sys.process.node.startsWith("v") &&
    sys.database.state === "connected" &&
    sys.database.counts.User === 3 &&
    sys.database.documents > 0,
);

const content = (await call("GET", "/owner/content", { token: T.boss })).data;
const flow = content.find((x) => x.title === "Flow");
ok(
  "content table: learners/completed/sessions",
  flow.learners === 1 &&
    flow.sessions === 6 &&
    flow.setsCount === 4 &&
    flow.createdBy.email === "ann@example.com",
);
const del = await call("DELETE", `/owner/content/${col2._id}`, {
  token: T.boss,
});
ok(
  "delete cascades sets + progress",
  del.data.sets === 4 &&
    del.data.progress === 1 &&
    (await mongoose
      .model("TypingSet")
      .countDocuments({ collectionId: col2._id })) === 0,
);
ok(
  "deleted collection 404",
  (await call("GET", `/collections/${col2._id}`, { token: T.ann })).status ===
    404,
);

// owner removed from OWNER_EMAILS -> demoted on next login
process.env.OWNER_EMAILS = "someone-else@example.com";
ok(
  "demoted when removed from OWNER_EMAILS",
  (await login("g-boss", "boss@example.com", "The Boss")).data.user.role ===
    "admin",
);
ok(
  "TTL indexes exist",
  (await mongoose.model("RequestLog").collection.indexes()).some(
    (i) => i.expireAfterSeconds === 30 * 86400,
  ) &&
    (await mongoose.model("Event").collection.indexes()).some(
      (i) => i.expireAfterSeconds === 400 * 86400,
    ),
);

console.log(`\n${pass} passed, ${fail} failed`);
server.close();
await mongoose.disconnect();
process.exit(fail ? 1 : 0);
