import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";

const { Client } = pg;

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const ENV_LOCAL_PATH = path.join(PROJECT_ROOT, ".env.local");
const SCHEMA_PATH = path.join(PROJECT_ROOT, "supabase-schema.sql");

const DEFAULT_PASSWORD = "reservation1234";
const TODAY_ISO = "2026-12-14";
const CUSTOMER_COUNT = 650;

function loadEnvLocal() {
  if (!fs.existsSync(ENV_LOCAL_PATH)) return;
  const raw = fs.readFileSync(ENV_LOCAL_PATH, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function createRng(seed = 20261214) {
  let t = seed >>> 0;
  return function next() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function weightedPick(rng, items, weights) {
  const total = weights.reduce((s, w) => s + w, 0);
  let target = rng() * total;
  for (let i = 0; i < items.length; i++) {
    target -= weights[i];
    if (target <= 0) return items[i];
  }
  return items[items.length - 1];
}

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(startIso, endIso) {
  const s = new Date(`${startIso}T00:00:00Z`).getTime();
  const e = new Date(`${endIso}T00:00:00Z`).getTime();
  return Math.round((e - s) / 86_400_000);
}

function isoAtHour(isoDate, hour, minute = 0) {
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${isoDate}T${hh}:${mm}:00+08:00`;
}

function generateCode(rng) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "KNT";
  for (let i = 0; i < 7; i++) {
    code += chars[Math.floor(rng() * chars.length)];
  }
  return code;
}

const ROOM_SEED = [
  {
    slug: "garden-deluxe",
    name: "Garden Deluxe",
    description:
      "Bright tropical room near the main pool with rattan accents and garden terrace.",
    image_url: "/images/rooms/garden-deluxe.jpg",
    base_price: 4800,
    base_capacity: 2,
    max_capacity: 3,
    quantity: 8,
    amenities: ["Wifi", "Breakfast", "Pool access", "Garden patio"],
    is_active: true,
  },
  {
    slug: "poolside-cabana",
    name: "Poolside Cabana",
    description:
      "Private ground-level cabana with teak loungers and direct step-out to the resort pool.",
    image_url: "/images/rooms/poolside-cabana.jpg",
    base_price: 6200,
    base_capacity: 2,
    max_capacity: 4,
    quantity: 6,
    amenities: ["Wifi", "Breakfast", "Direct pool access", "Private daybed"],
    is_active: true,
  },
  {
    slug: "family-villa",
    name: "Family Villa",
    description:
      "Spacious coastal villa for families with vaulted timber ceilings and lounge veranda.",
    image_url: "/images/rooms/family-villa.jpg",
    base_price: 8900,
    base_capacity: 4,
    max_capacity: 6,
    quantity: 5,
    amenities: ["Wifi", "Breakfast", "Living area", "Parking"],
    is_active: true,
  },
  {
    slug: "barkada-loft",
    name: "Barkada Loft",
    description:
      "Two-level airy group suite with mezzanine sleeping deck for friends and reunions.",
    image_url: "/images/rooms/barkada-loft.jpg",
    base_price: 9800,
    base_capacity: 4,
    max_capacity: 8,
    quantity: 4,
    amenities: ["Wifi", "Breakfast", "Mezzanine loft", "Group dining"],
    is_active: true,
  },
  {
    slug: "ocean-view-suite",
    name: "Ocean View Suite",
    description:
      "Elevated coastal suite with wide balcony overlooking the sea and priority check-in.",
    image_url: "/images/rooms/ocean-view-suite.jpg",
    base_price: 12500,
    base_capacity: 2,
    max_capacity: 4,
    quantity: 3,
    amenities: ["Wifi", "Breakfast", "Ocean balcony", "Late checkout"],
    is_active: true,
  },
  {
    slug: "beachfront-penthouse",
    name: "Beachfront Penthouse",
    description:
      "Top-floor sunset penthouse with panoramic sea terrace, plunge deck, and airport transfer.",
    image_url: "/images/rooms/beachfront-penthouse.jpg",
    base_price: 16800,
    base_capacity: 2,
    max_capacity: 6,
    quantity: 2,
    amenities: ["Wifi", "Breakfast", "Sunset terrace", "Airport transfer"],
    is_active: true,
  },
];

const FIRST_NAMES = [
  "Maria", "Juan", "Jose", "Angela", "Paolo", "Camille", "Rafael", "Sofia",
  "Miguel", "Beatrice", "Carlo", "Patricia", "Marco", "Bianca", "Gabriel", "Isabella",
  "Daniel", "Clarisse", "Christian", "Jasmine", "Lorenzo", "Nicole", "Ethan", "Hannah",
  "Joshua", "Katrina", "Andres", "Michelle", "Vincent", "Trisha", "Francis", "Danielle",
  "Nathaniel", "Aileen", "Jerome", "Kristine", "Kevin", "Rowena", "Mark", "Christine",
  "Adrian", "Therese", "Jericho", "Andrea", "Bryan", "Stephanie", "Kenji", "Alyssa",
  "Dominic", "Rachelle", "Patrick", "Marianne", "Anton", "Valerie", "Derrick", "Monique",
  "Lucas", "Tessa", "Liam", "Chloe", "Oliver", "Maya", "Noah", "Elena",
];

const LAST_NAMES = [
  "Santos", "Reyes", "Cruz", "Bautista", "Ocampo", "Garcia", "Mendoza", "Torres",
  "Tomas", "Andrada", "Castillo", "Flores", "Rivera", "Aquino", "Ramos", "Villanueva",
  "Navarro", "Salazar", "Delos Santos", "Fernandez", "Gonzales", "De Leon", "Lim", "Tan",
  "Uy", "Chua", "Sy", "Go", "Velasco", "Cabrera", "Soriano", "Perez",
  "Morales", "Alvarez", "Dizon", "Pineda", "Manalo", "Pangilinan", "Estrada", "Santiago",
  "Mercado", "Corpuz", "Evangelista", "Valdez", "Miranda", "Serrano", "Ilagan", "Magno",
  "Cordero", "Alcantara", "Pascual", "De Guzman", "Romero", "Enriquez", "Padilla", "Abad",
  "Domingo", "Arellano", "Macapagal", "Vergara", "Rosales", "Guerrero", "Yap", "Magsaysay",
];

const EMAIL_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "icloud.com",
  "kntguest.ph",
];

const SPECIAL_REQUESTS = [
  "Early check-in if room is ready around 12:30 PM",
  "Airport pickup from Mactan-Cebu International Airport",
  "Extra pillows and baby crib",
  "Anniversary setup with flower petals",
  "Quiet room away from the main walkway",
  "Ground-floor access preferred for senior guests",
  "Late check-out request until 2:00 PM",
  "Vegetarian breakfast option for 1 guest",
  "Birthday cake coordination with front desk",
  "Extra bath towels and beach mats",
  "High-floor ocean view preferred",
  "Connecting rooms near family group",
];

function buildAccountRoster(rng) {
  const admins = [
    {
      email: "admin@kntresort.ph",
      fullName: "Katrina Velasco",
      phone: "+63 917 555 0101",
      role: "admin",
    },
    {
      email: "frontdesk@kntresort.ph",
      fullName: "Tomas Navarro",
      phone: "+63 917 555 0102",
      role: "admin",
    },
  ];

  const customers = [
    {
      email: "guest@kntresort.ph",
      fullName: "Maria Clara Santos",
      phone: "+63 917 555 0200",
      role: "customer",
    },
  ];

  const usedEmails = new Set([
    ...admins.map((a) => a.email),
    ...customers.map((c) => c.email),
  ]);

  let index = 1;
  while (customers.length < CUSTOMER_COUNT) {
    const first = pick(rng, FIRST_NAMES);
    const last = pick(rng, LAST_NAMES);
    const fullName = `${first} ${last}`;
    const slug = `${first}.${last}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".");
    const domain = pick(rng, EMAIL_DOMAINS);
    let email = `${slug}.${index}@${domain}`;
    while (usedEmails.has(email)) {
      index += 1;
      email = `${slug}.${index}@${domain}`;
    }
    usedEmails.add(email);
    const prefix = pick(rng, ["917", "918", "919", "920", "927", "945", "995"]);
    const mid = String(randInt(rng, 100, 999));
    const tail = String(randInt(rng, 1000, 9999));
    customers.push({
      email,
      fullName,
      phone: `+63 ${prefix} ${mid} ${tail}`,
      role: "customer",
    });
    index += 1;
  }

  return { admins, customers };
}

async function listAllAuthUsers(supabase) {
  const emailToId = new Map();
  let page = 1;
  const perPage = 1000;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) throw error;
    const users = data?.users ?? [];
    for (const user of users) {
      if (user.email) {
        emailToId.set(user.email.toLowerCase(), user.id);
      }
    }
    if (users.length < perPage) break;
    page += 1;
  }
  return emailToId;
}

async function createUserWithRetry(supabase, account, attempts = 5) {
  for (let i = 0; i < attempts; i++) {
    const { data, error } = await supabase.auth.admin.createUser({
      email: account.email,
      password: DEFAULT_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: account.fullName,
        phone: account.phone,
      },
    });
    if (!error && data?.user) {
      return data.user.id;
    }
    if (error?.message?.toLowerCase().includes("already")) {
      return null;
    }
    await new Promise((resolve) => setTimeout(resolve, 400 * (i + 1)));
  }
  throw new Error(`Failed creating auth user ${account.email}`);
}

async function main() {
  loadEnvLocal();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  const databaseUrl = process.env.DATABASE_URL;
  const shouldReset = process.argv.includes("--reset");

  if (!supabaseUrl || !serviceKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY in .env.local",
    );
    process.exit(1);
  }

  if (databaseUrl) {
    const pgClient = new Client({
      connectionString: databaseUrl,
      ssl: { rejectUnauthorized: false },
    });
    await pgClient.connect();
    try {
      const schemaSql = fs.readFileSync(SCHEMA_PATH, "utf8");
      await pgClient.query(schemaSql);
      console.log("Applied supabase-schema.sql via DATABASE_URL.");
    } finally {
      await pgClient.end();
    }
  } else {
    console.log(
      "No DATABASE_URL set; seeding via Supabase Admin REST/Auth API.",
    );
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // 1. Upsert all 6 room types (include image_url if column exists)
  let { error: roomUpsertError } = await supabase
    .from("room_types")
    .upsert(ROOM_SEED, { onConflict: "slug" });

  if (roomUpsertError?.message?.includes("image_url")) {
    const legacyRooms = ROOM_SEED.map((room) => {
      const copy = { ...room };
      delete copy.image_url;
      return copy;
    });
    const retry = await supabase
      .from("room_types")
      .upsert(legacyRooms, { onConflict: "slug" });
    roomUpsertError = retry.error;
  }

  if (roomUpsertError) {
    throw new Error(`Room upsert failed: ${roomUpsertError.message}`);
  }
  console.log(`Synced ${ROOM_SEED.length} room types.`);

  // 2. Load existing auth users and create missing accounts
  const rng = createRng(20261214);
  const { admins, customers } = buildAccountRoster(rng);
  const allAccounts = [...admins, ...customers];

  const emailToId = await listAllAuthUsers(supabase);
  const missing = allAccounts.filter(
    (acc) => !emailToId.has(acc.email.toLowerCase()),
  );

  console.log(
    `Accounts: ${allAccounts.length} target (${emailToId.size} already exist, ${missing.length} to create).`,
  );

  const CONCURRENCY = 8;
  let createdCount = 0;
  for (let i = 0; i < missing.length; i += CONCURRENCY) {
    const batch = missing.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (acc) => {
        const id = await createUserWithRetry(supabase, acc);
        return { acc, id };
      }),
    );
    for (const { acc, id } of results) {
      if (id) {
        emailToId.set(acc.email.toLowerCase(), id);
        createdCount += 1;
      }
    }
    if ((i + CONCURRENCY) % 80 === 0 || i + CONCURRENCY >= missing.length) {
      console.log(`Created ${createdCount}/${missing.length} auth users...`);
    }
  }

  if (missing.length > 0 && emailToId.size < allAccounts.length) {
    const refreshed = await listAllAuthUsers(supabase);
    for (const [email, id] of refreshed.entries()) {
      emailToId.set(email, id);
    }
  }

  // 3. Upsert profiles in batches (ensures admin roles & contact details are set)
  const profileRows = allAccounts
    .map((acc) => {
      const id = emailToId.get(acc.email.toLowerCase());
      if (!id) return null;
      return {
        id,
        full_name: acc.fullName,
        phone: acc.phone,
        email: acc.email,
        role: acc.role,
      };
    })
    .filter(Boolean);

  for (let i = 0; i < profileRows.length; i += 200) {
    const slice = profileRows.slice(i, i + 200);
    const { error } = await supabase
      .from("profiles")
      .upsert(slice, { onConflict: "id" });
    if (error) throw new Error(`Profile upsert failed: ${error.message}`);
  }
  console.log(
    `Synced ${profileRows.length} profiles (2 admins, ${customers.length} customers).`,
  );

  // 4. Check existing reservations
  const { count: existingResCount, error: countError } = await supabase
    .from("reservations")
    .select("id", { count: "exact", head: true });

  if (countError) throw new Error(countError.message);

  if ((existingResCount ?? 0) > 0 && !shouldReset) {
    console.log(
      `Found ${existingResCount} existing reservations. Skipping reservation seed (pass --reset to replace).`,
    );
    return;
  }

  if (shouldReset && (existingResCount ?? 0) > 0) {
    const { error: delErr } = await supabase
      .from("reservations")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (delErr) throw new Error(`Reset failed: ${delErr.message}`);
    console.log("Cleared existing reservations (--reset).");
  }

  // 5. Load room types
  const { data: roomTypes, error: roomLoadErr } = await supabase
    .from("room_types")
    .select("id, slug, name, base_price, base_capacity, max_capacity, quantity")
    .eq("is_active", true)
    .order("base_price", { ascending: true });

  if (roomLoadErr || !roomTypes?.length) {
    throw new Error(`Could not load room types: ${roomLoadErr?.message}`);
  }

  const adminIds = admins
    .map((a) => emailToId.get(a.email.toLowerCase()))
    .filter(Boolean);

  const customerIds = customers
    .map((c) => emailToId.get(c.email.toLowerCase()))
    .filter(Boolean);

  const customerWeights = customerIds.map((_, idx) => {
    if (idx === 0) return 0; // guest@kntresort.ph gets curated stays separately
    if (idx < 95) return 6;
    if (idx < 385) return 2.5;
    return 1;
  });

  const roomWeights = roomTypes.map((rt) => {
    if (rt.slug === "garden-deluxe") return 34;
    if (rt.slug === "poolside-cabana") return 24;
    if (rt.slug === "family-villa") return 18;
    if (rt.slug === "barkada-loft") return 11;
    if (rt.slug === "ocean-view-suite") return 9;
    return 4;
  });

  const seasonFactor = {
    1: 1.0,
    2: 0.95,
    3: 1.35,
    4: 1.45,
    5: 1.3,
    6: 0.9,
    7: 0.72,
    8: 0.7,
    9: 0.75,
    10: 0.92,
    11: 1.05,
    12: 1.4,
  };

  const monthPlans = [];
  for (const [year, baseMonthly] of [
    [2024, 39],
    [2025, 56],
    [2026, 67],
  ]) {
    for (let month = 1; month <= 12; month++) {
      monthPlans.push({
        year,
        month,
        count: Math.round(baseMonthly * seasonFactor[month]),
      });
    }
  }
  monthPlans.push({ year: 2027, month: 1, count: 28 });

  const occupancy = new Map();
  for (const rt of roomTypes) {
    occupancy.set(rt.id, new Map());
  }

  function canBook(roomId, quantity, checkIn, checkOut) {
    const cal = occupancy.get(roomId);
    const nights = daysBetween(checkIn, checkOut);
    for (let d = 0; d < nights; d++) {
      const day = addDays(checkIn, d);
      if ((cal.get(day) ?? 0) >= quantity) return false;
    }
    return true;
  }

  function markBooked(roomId, checkIn, checkOut) {
    const cal = occupancy.get(roomId);
    const nights = daysBetween(checkIn, checkOut);
    for (let d = 0; d < nights; d++) {
      const day = addDays(checkIn, d);
      cal.set(day, (cal.get(day) ?? 0) + 1);
    }
  }

  const reservations = [];
  const activities = [];
  const usedCodes = new Set();

  function nextUniqueCode() {
    let code = generateCode(rng);
    while (usedCodes.has(code)) {
      code = generateCode(rng);
    }
    usedCodes.add(code);
    return code;
  }

  function pushReservationWithHistory({
    customerId,
    room,
    checkIn,
    nights,
    guestCount,
    status,
    paymentStatus,
    specialRequests,
    leadDays,
    cancelledByGuest = false,
  }) {
    const checkOut = addDays(checkIn, nights);
    if (
      status !== "cancelled" &&
      !canBook(room.id, room.quantity, checkIn, checkOut)
    ) {
      return false;
    }
    if (status !== "cancelled") {
      markBooked(room.id, checkIn, checkOut);
    }

    const id = crypto.randomUUID();
    const totalAmount = nights * Number(room.base_price);
    const rawCreatedDate = addDays(checkIn, -leadDays);
    const createdDate = rawCreatedDate > TODAY_ISO ? TODAY_ISO : rawCreatedDate;
    const createdAt = isoAtHour(
      createdDate,
      randInt(rng, 8, 22),
      randInt(rng, 0, 59),
    );
    const adminId = pick(rng, adminIds);

    reservations.push({
      id,
      reservation_code: nextUniqueCode(),
      customer_id: customerId,
      room_type_id: room.id,
      check_in: checkIn,
      check_out: checkOut,
      guest_count: guestCount,
      total_amount: totalAmount,
      special_requests: specialRequests,
      status,
      payment_method: "pay-at-resort",
      payment_status: paymentStatus,
      created_at: createdAt,
      updated_at: createdAt,
    });

    activities.push({
      id: crypto.randomUUID(),
      reservation_id: id,
      action: "created -> pending",
      notes: "Reservation request submitted online.",
      created_by: customerId,
      created_at: createdAt,
    });

    const confirmDate = addDays(createdDate, randInt(rng, 0, 1));
    const cappedConfirmDate =
      confirmDate > TODAY_ISO ? TODAY_ISO : confirmDate;
    const confirmedAt = isoAtHour(
      cappedConfirmDate,
      randInt(rng, 9, 19),
      randInt(rng, 0, 59),
    );

    if (["confirmed", "checked_in", "completed"].includes(status)) {
      activities.push({
        id: crypto.randomUUID(),
        reservation_id: id,
        action: "pending -> confirmed",
        notes: "Confirmed by front desk; room held.",
        created_by: adminId,
        created_at: confirmedAt,
      });
    }

    if (["checked_in", "completed"].includes(status)) {
      activities.push({
        id: crypto.randomUUID(),
        reservation_id: id,
        action: "confirmed -> checked_in",
        notes: "Guest checked in and settled balance at front desk.",
        created_by: adminId,
        created_at: isoAtHour(
          checkIn,
          randInt(rng, 14, 17),
          randInt(rng, 0, 59),
        ),
      });
    }

    if (status === "completed") {
      activities.push({
        id: crypto.randomUUID(),
        reservation_id: id,
        action: "checked_in -> completed",
        notes: "Check-out completed cleanly.",
        created_by: adminId,
        created_at: isoAtHour(
          checkOut,
          randInt(rng, 10, 12),
          randInt(rng, 0, 59),
        ),
      });
    }

    if (status === "cancelled") {
      const cancelDate = addDays(
        createdDate,
        randInt(rng, 1, Math.max(leadDays - 1, 1)),
      );
      const cappedCancelDate =
        cancelDate > TODAY_ISO ? TODAY_ISO : cancelDate;
      activities.push({
        id: crypto.randomUUID(),
        reservation_id: id,
        action:
          rng() < 0.55 ? "confirmed -> cancelled" : "pending -> cancelled",
        notes: cancelledByGuest
          ? "Cancelled by guest from dashboard."
          : "Cancelled after guest schedule change.",
        created_by: cancelledByGuest ? customerId : adminId,
        created_at: isoAtHour(
          cappedCancelDate,
          randInt(rng, 9, 20),
          randInt(rng, 0, 59),
        ),
      });
    }

    return true;
  }

  // Curated demo guest stays
  const demoGuestId = emailToId.get("guest@kntresort.ph");
  if (demoGuestId) {
    const demoPlans = [
      {
        roomSlug: "garden-deluxe",
        checkIn: "2024-04-12",
        nights: 2,
        status: "completed",
        paymentStatus: "paid",
        guests: 2,
        req: "Near main pool",
      },
      {
        roomSlug: "family-villa",
        checkIn: "2024-12-26",
        nights: 3,
        status: "completed",
        paymentStatus: "paid",
        guests: 5,
        req: "Family holiday breakfast",
      },
      {
        roomSlug: "poolside-cabana",
        checkIn: "2025-05-09",
        nights: 2,
        status: "cancelled",
        paymentStatus: "not_required",
        guests: 3,
        req: null,
      },
      {
        roomSlug: "ocean-view-suite",
        checkIn: "2025-11-14",
        nights: 2,
        status: "completed",
        paymentStatus: "paid",
        guests: 2,
        req: "Late checkout request",
      },
      {
        roomSlug: "poolside-cabana",
        checkIn: "2026-12-22",
        nights: 2,
        status: "confirmed",
        paymentStatus: "pending",
        guests: 2,
        req: "Early check-in if available",
      },
      {
        roomSlug: "beachfront-penthouse",
        checkIn: "2027-01-08",
        nights: 2,
        status: "pending",
        paymentStatus: "pending",
        guests: 4,
        req: "Airport transfer from Mactan",
      },
    ];
    for (const plan of demoPlans) {
      const room =
        roomTypes.find((r) => r.slug === plan.roomSlug) ?? roomTypes[0];
      pushReservationWithHistory({
        customerId: demoGuestId,
        room,
        checkIn: plan.checkIn,
        nights: plan.nights,
        guestCount: plan.guests,
        status: plan.status,
        paymentStatus: plan.paymentStatus,
        specialRequests: plan.req,
        leadDays: randInt(rng, 10, 30),
        cancelledByGuest: plan.status === "cancelled",
      });
    }
  }

  // Authentic in-house stays right now (spanning 2026-12-14)
  for (let i = 0; i < 12; i++) {
    const room = weightedPick(rng, roomTypes, roomWeights);
    const checkIn = addDays(TODAY_ISO, -randInt(rng, 0, 2));
    const nights = randInt(rng, 2, 4);
    const customerId = weightedPick(rng, customerIds, customerWeights);
    pushReservationWithHistory({
      customerId,
      room,
      checkIn,
      nights,
      guestCount: randInt(rng, 1, room.max_capacity),
      status: "checked_in",
      paymentStatus: "paid",
      specialRequests: rng() < 0.25 ? pick(rng, SPECIAL_REQUESTS) : null,
      leadDays: randInt(rng, 5, 30),
    });
  }

  // 3-year monthly distribution
  for (const plan of monthPlans) {
    const daysInThisMonth = new Date(
      Date.UTC(plan.year, plan.month, 0),
    ).getUTCDate();
    let placed = 0;
    let attempts = 0;

    while (placed < plan.count && attempts < plan.count * 8) {
      attempts += 1;
      const day =
        plan.year === 2027
          ? randInt(rng, 1, 18)
          : randInt(rng, 1, daysInThisMonth);
      const checkIn = `${plan.year}-${String(plan.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dow = new Date(`${checkIn}T00:00:00Z`).getUTCDay();
      const nights =
        dow === 5 || dow === 6
          ? weightedPick(rng, [1, 2, 3, 4], [15, 45, 28, 12])
          : weightedPick(rng, [1, 2, 3, 4, 5], [32, 38, 18, 8, 4]);
      const checkOut = addDays(checkIn, nights);

      const room = weightedPick(rng, roomTypes, roomWeights);
      const customerId = weightedPick(rng, customerIds, customerWeights);
      const guestCount = randInt(
        rng,
        Math.min(room.base_capacity, room.max_capacity),
        room.max_capacity,
      );

      let status = "completed";
      let paymentStatus = "paid";

      if (checkOut <= TODAY_ISO) {
        if (rng() < 0.14) {
          status = "cancelled";
          paymentStatus = rng() < 0.35 ? "refunded" : "not_required";
        } else {
          status = "completed";
          paymentStatus = "paid";
        }
      } else if (checkIn <= TODAY_ISO && checkOut > TODAY_ISO) {
        status = "checked_in";
        paymentStatus = "paid";
      } else {
        const roll = rng();
        if (roll < 0.56) {
          status = "confirmed";
          paymentStatus = "pending";
        } else if (roll < 0.9) {
          status = "pending";
          paymentStatus = "pending";
        } else {
          status = "cancelled";
          paymentStatus = "not_required";
        }
      }

      const ok = pushReservationWithHistory({
        customerId,
        room,
        checkIn,
        nights,
        guestCount,
        status,
        paymentStatus,
        specialRequests: rng() < 0.2 ? pick(rng, SPECIAL_REQUESTS) : null,
        leadDays: randInt(rng, 2, 42),
        cancelledByGuest: status === "cancelled" && rng() < 0.65,
      });

      if (ok) placed += 1;
    }
  }

  for (let i = 0; i < reservations.length; i += 200) {
    const slice = reservations.slice(i, i + 200);
    const { error } = await supabase.from("reservations").insert(slice);
    if (error) {
      throw new Error(`Reservation batch insert failed: ${error.message}`);
    }
  }

  for (let i = 0; i < activities.length; i += 300) {
    const slice = activities.slice(i, i + 300);
    const { error } = await supabase.from("reservation_activity").insert(slice);
    if (error) {
      throw new Error(`Activity batch insert failed: ${error.message}`);
    }
  }

  console.log(
    `Seeded ${reservations.length} reservations and ${activities.length} activity log entries across 2024–2027!`,
  );
  console.log(
    `Admin login: admin@kntresort.ph / ${DEFAULT_PASSWORD}\n` +
      `Front-desk admin: frontdesk@kntresort.ph / ${DEFAULT_PASSWORD}\n` +
      `Demo guest login: guest@kntresort.ph / ${DEFAULT_PASSWORD}`,
  );
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
