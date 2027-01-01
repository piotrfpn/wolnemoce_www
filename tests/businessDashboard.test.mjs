import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const REPO_ROOT = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return {
        shortCircuit: true,
        url: "data:text/javascript,export default undefined;",
      };
    }
    if (specifier.startsWith("@/")) {
      const targetBase = path.join(REPO_ROOT, specifier.slice(2));
      for (const candidate of [
        `${targetBase}.ts`,
        `${targetBase}.tsx`,
        path.join(targetBase, "index.ts"),
      ]) {
        if (fs.existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const bi = await import("../lib/admin/businessDashboard.ts");

function createSyntheticClient({
  tables = {},
  authUsers = [],
  errors = {},
  authError = null,
  maxRowsPerPage = Infinity,
  includeExactCount = true,
  nullDataTables = [],
  throwTables = [],
  throwAuth = false,
  includeAuthTotal = true,
  repeatFirstAuthPage = false,
} = {}) {
  const capturedSelects = [];
  const capturedOrders = [];
  const authPages = [];

  return {
    capturedSelects,
    capturedOrders,
    authPages,
    from(table) {
      return {
        select(columns, options) {
          capturedSelects.push({ table, columns, options });
          return {
            order(column, orderOptions) {
              capturedOrders.push({ table, column, options: orderOptions });
              return {
                async range(from, to) {
                  if (throwTables.includes(table)) {
                    throw new Error(`RAW_DB_SECRET_EXCEPTION_${table}`);
                  }
                  if (errors[table]) {
                    return { data: null, count: null, error: { message: errors[table] } };
                  }
                  if (nullDataTables.includes(table)) {
                    return { data: null, count: 0, error: null };
                  }
                  const allRows = tables[table] ?? [];
                  const effectiveTo = Math.min(to, from + maxRowsPerPage - 1);
                  return {
                    data: allRows.slice(from, effectiveTo + 1),
                    count: includeExactCount ? allRows.length : null,
                    error: null,
                  };
                },
              };
            },
          };
        },
      };
    },
    auth: {
      admin: {
        async listUsers({ page, perPage }) {
          authPages.push({ page, perPage });
          if (throwAuth) {
            throw new Error("RAW_AUTH_SECRET_EXCEPTION");
          }
          if (authError) {
            return { data: null, error: { message: authError } };
          }
          const effectivePerPage = Math.min(perPage, maxRowsPerPage);
          const start = repeatFirstAuthPage ? 0 : (page - 1) * effectivePerPage;
          const slice = authUsers.slice(start, start + effectivePerPage);
          return {
            data: {
              users: slice,
              total: includeAuthTotal ? authUsers.length : 0,
              nextPage: start + effectivePerPage < authUsers.length ? page + 1 : null,
              lastPage: Math.max(1, Math.ceil(authUsers.length / effectivePerPage)),
            },
            error: null,
          };
        },
      },
    },
  };
}

function createAuthClient({ user = null, authError = null, role = null, profileError = null } = {}) {
  return {
    auth: {
      async getUser() {
        return { data: { user }, error: authError };
      },
    },
    from() {
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  return { data: role ? { role } : null, error: profileError };
                },
              };
            },
          };
        },
      };
    },
  };
}

function createBaselineDataset() {
  // Reference time: 2027-01-01 12:00 UTC = 13:00 Europe/Warsaw (CET, +01:00)
  const now = new Date("2027-01-01T12:00:00.000Z");

  return {
    now,
    tables: {
      profiles: [
        { id: "u-1", referral_source: "linkedin", created_at: "2026-12-30T10:00:00.000Z", email: "secret1@example.test", full_name: "Jan Tajny" },
        { id: "u-2", referral_source: "google", created_at: "2026-12-10T10:00:00.000Z", email: "secret2@example.test", full_name: "Anna Prywatna" },
        { id: "u-3", referral_source: null, created_at: "2026-11-01T10:00:00.000Z", email: "secret3@example.test", full_name: "Piotr Ukryty" },
        { id: "u-4", referral_source: "recommendation", created_at: "2026-08-01T10:00:00.000Z", email: "secret4@example.test", full_name: "Ewa BezFirmy" },
      ],
      companies: [
        // u-1 owns TWO companies (1:N relationship!)
        { id: "c-1", user_id: "u-1", name: "Beta CNC", country_code: "PL", is_verified: true, created_at: "2026-12-31T08:00:00.000Z" },
        { id: "c-2", user_id: "u-1", name: "Alpha Stal", country_code: "DE", is_verified: false, created_at: "2026-12-15T08:00:00.000Z" },
        { id: "c-3", user_id: "u-2", name: "Gamma Spaw", country_code: "PL", is_verified: true, created_at: "2026-11-15T08:00:00.000Z" },
        { id: "c-4", user_id: "u-3", name: "Delta Odlew", country_code: "CZ", is_verified: false, created_at: "2026-09-01T08:00:00.000Z" },
      ],
      offers: [
        { id: "o-1", status: "active", created_at: "2026-12-28T10:00:00.000Z" },
        { id: "o-2", status: "active", created_at: "2026-12-05T10:00:00.000Z" },
        { id: "o-3", status: "pending", created_at: "2026-12-29T10:00:00.000Z" },
        { id: "o-4", status: "archived", created_at: "2026-09-01T10:00:00.000Z" },
      ],
      capacity_requests: [
        // Active & NOT expired
        { id: "cr-1", status: "active", expires_at: "2027-02-01T00:00:00.000Z", created_at: "2026-12-29T10:00:00.000Z" },
        // Active status BUT already expired -> must NOT count as active!
        { id: "cr-2", status: "active", expires_at: "2026-12-31T00:00:00.000Z", created_at: "2026-12-12T10:00:00.000Z" },
        // Pending -> not active
        { id: "cr-3", status: "pending", expires_at: "2027-02-01T00:00:00.000Z", created_at: "2026-11-10T10:00:00.000Z" },
      ],
      capacity_request_interests: [
        { id: "i-1", status: "new" },
        { id: "i-2", status: "archived" },
      ],
      inquiries: [
        { id: "q-1", created_at: "2026-12-30T10:00:00.000Z" },
        { id: "q-2", created_at: "2026-12-10T10:00:00.000Z" },
        { id: "q-3", created_at: "2026-10-15T10:00:00.000Z" },
      ],
    },
    authUsers: [
      { id: "u-1", email: "secret1@example.test", last_sign_in_at: "2026-12-31T10:00:00.000Z" }, // 1 day ago (7d/30d/90d)
      { id: "u-2", email: "secret2@example.test", last_sign_in_at: "2026-11-20T10:00:00.000Z" }, // 42 days ago (90d only, >30d)
      { id: "u-3", email: "secret3@example.test", last_sign_in_at: null }, // exists in Auth, NEVER logged in
      // u-4 intentionally OMITTED from authUsers to test missing_auth_record vs never_logged_in!
    ],
  };
}

test("BI.1 auth guard fails closed for anon, user, auth error, profile error; allows admin", async () => {
  assert.deepEqual(
    await bi.authorizeBusinessDashboardAccess(createAuthClient({ user: null })),
    { allowed: false, reason: "unauthenticated" }
  );
  assert.deepEqual(
    await bi.authorizeBusinessDashboardAccess(
      createAuthClient({ user: { id: "u-1" }, authError: new Error("expired") })
    ),
    { allowed: false, reason: "unauthenticated" }
  );
  assert.deepEqual(
    await bi.authorizeBusinessDashboardAccess(
      createAuthClient({ user: { id: "u-1" }, role: "user" })
    ),
    { allowed: false, reason: "forbidden" }
  );
  assert.deepEqual(
    await bi.authorizeBusinessDashboardAccess(
      createAuthClient({ user: { id: "u-1" }, role: "admin", profileError: { message: "boom" } })
    ),
    { allowed: false, reason: "error" }
  );
  assert.deepEqual(
    await bi.authorizeBusinessDashboardAccess(
      createAuthClient({ user: { id: "u-admin" }, role: "admin" })
    ),
    { allowed: true }
  );
});

test("BI.1 computes exact KPIs, distinguishes accounts vs 1:N companies, deduplicates PKs, and leaks zero PII", async () => {
  const ds = createBaselineDataset();
  const client = createSyntheticClient({ tables: ds.tables, authUsers: ds.authUsers });

  const report = await bi.fetchBusinessDashboardReport(
    { rangeDays: 30, sort: "last_login_desc", now: ds.now },
    { adminClient: client }
  );

  // Acquisition
  assert.equal(report.acquisition.totalAccounts, 4);
  assert.equal(report.acquisition.accountsWithCompany, 3);
  assert.equal(report.acquisition.accountsWithoutCompany, 1);
  assert.equal(report.acquisition.accountsWithCompanySharePct, 75);
  assert.equal(report.acquisition.totalCompanies, 4);
  assert.equal(report.acquisition.verifiedCompanies, 2);
  assert.equal(report.acquisition.multipleCompaniesPerAccountCount, 1);

  // Marketplace
  assert.equal(report.marketplace.activeOffers, 2);
  assert.equal(report.marketplace.activeCapacityRequests, 1);
  assert.equal(report.marketplace.sentRfqs, 3);
  assert.equal(report.marketplace.submittedInterests, 2);
  assert.equal(report.marketplace.activeInterests, 1);

  // Growth (30 calendar days in Europe/Warsaw: 2026-12-03 00:00 CET .. 2027-01-01 13:00 CET)
  assert.equal(report.growth.newAccounts, 2); // u-1, u-2
  assert.equal(report.growth.newCompanies, 2); // c-1, c-2
  assert.equal(report.growth.newOffers, 3); // o-1, o-2, o-3 (pending created in period counts as new offer event)
  assert.equal(report.growth.newCapacityRequests, 2); // cr-1, cr-2
  assert.equal(report.growth.newRfqs, 2); // q-1, q-2

  // Geography
  assert.deepEqual(
    report.geography.byCountry.map((x) => [x.code, x.count]),
    [
      ["PL", 2],
      ["CZ", 1],
      ["DE", 1],
    ]
  );

  // Referrals
  assert.equal(report.referrals.accountsWithReferral, 3);
  assert.equal(report.referrals.accountsWithoutReferral, 1);

  // Activity (BI-R02: 4 mutually exclusive categories — never lump never/missing Auth into >30d!)
  assert.equal(report.activity.activeAccounts7d, 1); // u-1
  assert.equal(report.activity.activeAccounts30d, 1); // u-1
  assert.equal(report.activity.activeAccounts90d, 2); // u-1, u-2
  assert.equal(report.activity.accountsLoggedInOver30dAgo, 1); // ONLY u-2
  assert.equal(report.activity.accountsNeverLoggedIn, 1); // ONLY u-3
  assert.equal(report.activity.accountsMissingAuthRecord, 1); // ONLY u-4
  assert.equal(
    report.activity.activeAccounts30d +
      report.activity.accountsLoggedInOver30dAgo +
      report.activity.accountsNeverLoggedIn +
      report.activity.accountsMissingAuthRecord,
    report.acquisition.totalAccounts
  );
  assert.equal(report.activity.companiesLoggedInOver30dAgo, 1); // ONLY c-3 (u-2)
  assert.equal(report.activity.companiesNeverLoggedIn, 1); // ONLY c-4 (u-3)
  assert.equal(report.activity.companiesMissingAuthRecord, 0);
  assert.equal(report.activity.accountsWithoutCompanyProfile, 1); // u-4

  const deltaRow = report.activity.companyRows.find((r) => r.companyName === "Delta Odlew");
  assert.equal(deltaRow.loginState, "never_logged_in");
  assert.equal(deltaRow.inactiveOver30d, false);

  const gammaRow = report.activity.companyRows.find((r) => r.companyName === "Gamma Spaw");
  assert.equal(gammaRow.loginState, "logged_in");
  assert.equal(gammaRow.inactiveOver30d, true);

  // Also verify every paginated table query uses deterministic ORDER BY id ASC
  for (const tbl of ["profiles", "companies", "offers", "capacity_requests", "capacity_request_interests", "inquiries"]) {
    assert.ok(
      client.capturedOrders.some((o) => o.table === tbl && o.column === "id" && o.options?.ascending === true),
      `Missing deterministic ORDER BY id ASC on table ${tbl}`
    );
  }

  // Test company created 1 day ago with NO login yet -> never_logged_in, NOT >30d!
  const newCompanyNoLoginClient = createSyntheticClient({
    tables: {
      profiles: [{ id: "u-new", referral_source: null, created_at: "2026-12-31T10:00:00.000Z" }],
      companies: [
        { id: "c-new", user_id: "u-new", name: "Nowa Firma Sp. z o.o.", country_code: "PL", is_verified: false, created_at: "2026-12-31T10:00:00.000Z" },
      ],
      offers: [],
      capacity_requests: [],
      capacity_request_interests: [],
      inquiries: [],
    },
    authUsers: [{ id: "u-new", last_sign_in_at: null }],
  });
  const newCompanyReport = await bi.fetchBusinessDashboardReport(
    { rangeDays: 30, now: ds.now },
    { adminClient: newCompanyNoLoginClient }
  );
  assert.equal(newCompanyReport.activity.companiesLoggedInOver30dAgo, 0);
  assert.equal(newCompanyReport.activity.companiesNeverLoggedIn, 1);
  assert.equal(newCompanyReport.activity.companyRows[0].loginState, "never_logged_in");
  assert.equal(newCompanyReport.activity.companyRows[0].inactiveOver30d, false);

  // Test company with missing Auth record distinctly (NOT >30d, NOT never_logged_in)
  const missingAuthClient = createSyntheticClient({
    tables: {
      ...ds.tables,
      companies: [
        { id: "c-orphan", user_id: "u-missing-auth", name: "Orphan Sp. z o.o.", country_code: "PL", is_verified: false, created_at: "2026-12-20T08:00:00.000Z" },
      ],
    },
    authUsers: ds.authUsers,
  });
  const orphanReport = await bi.fetchBusinessDashboardReport(
    { rangeDays: 30, now: ds.now },
    { adminClient: missingAuthClient }
  );
  assert.equal(orphanReport.activity.companiesMissingAuthRecord, 1);
  assert.equal(orphanReport.activity.companiesNeverLoggedIn, 0);
  assert.equal(orphanReport.activity.companiesLoggedInOver30dAgo, 0);
  assert.equal(orphanReport.activity.companyRows[0].loginState, "missing_auth_record");
  assert.equal(orphanReport.activity.companyRows[0].inactiveOver30d, false);

  // Sort default: last_login_desc (null last)
  assert.deepEqual(
    report.activity.companyRows.map((r) => r.companyName),
    ["Alpha Stal", "Beta CNC", "Gamma Spaw", "Delta Odlew"]
  );

  // Zero PII / user IDs / emails / personal names anywhere in serialized report payload
  const serialized = JSON.stringify(report);
  for (const forbidden of [
    "secret1@example.test",
    "secret2@example.test",
    "Jan Tajny",
    "Anna Prywatna",
    "Piotr Ukryty",
    "Ewa BezFirmy",
    '"u-1"',
    '"u-2"',
    '"u-3"',
    '"u-4"',
    "utm_source",
    "email",
  ]) {
    assert.ok(!serialized.includes(forbidden), `Leaked forbidden string in report: ${forbidden}`);
  }
});

test("BI.1 supports 7/30/90 ranges, Warsaw DST boundaries, and activity sorting", async () => {
  const ds = createBaselineDataset();
  const client = createSyntheticClient({ tables: ds.tables, authUsers: ds.authUsers });

  const r7 = await bi.fetchBusinessDashboardReport(
    { rangeDays: 7, sort: "last_login_asc", now: ds.now },
    { adminClient: client }
  );
  assert.equal(r7.growth.newAccounts, 1); // only u-1
  assert.equal(r7.growth.newCompanies, 1); // only c-1
  assert.equal(r7.growth.newOffers, 2); // o-1, o-3
  assert.equal(r7.growth.newCapacityRequests, 1); // cr-1
  assert.equal(r7.growth.newRfqs, 1); // q-1
  // last_login_asc places never-logged-in first
  assert.equal(r7.activity.companyRows[0].companyName, "Delta Odlew");
  assert.equal(r7.activity.companyRows[0].lastSignInAt, null);

  const r90 = await bi.fetchBusinessDashboardReport(
    { rangeDays: 90, sort: "name_asc", now: ds.now },
    { adminClient: client }
  );
  assert.equal(r90.growth.newAccounts, 3); // u-1, u-2, u-3
  assert.equal(r90.growth.newRfqs, 3); // q-1, q-2, q-3
  assert.deepEqual(
    r90.activity.companyRows.map((r) => r.companyName),
    ["Alpha Stal", "Beta CNC", "Delta Odlew", "Gamma Spaw"]
  );

  // DST verification: summer CEST (+02:00) vs winter CET (+01:00)
  const summerStart = bi.getWarsawDayStartUtc(new Date("2026-07-15T12:00:00Z"), 0);
  assert.equal(summerStart.toISOString(), "2026-07-14T22:00:00.000Z");
  const winterStart = bi.getWarsawDayStartUtc(new Date("2027-01-01T12:00:00Z"), 0);
  assert.equal(winterStart.toISOString(), "2026-12-31T23:00:00.000Z");

  // Defaults for invalid query params
  assert.equal(bi.parseDashboardRange("999"), 30);
  assert.equal(bi.parseDashboardRange(["7", "90"]), 7);
  assert.equal(bi.parseActivitySort("evil"), "last_login_desc");
});

test("BI.1 BI-R01 paginates 1005 records when API caps pages at 500 rows (with and without exact count)", async () => {
  const profiles = Array.from({ length: 1005 }, (_, i) => ({
    id: `p-${String(i).padStart(4, "0")}`,
    referral_source: i % 2 === 0 ? "google" : null,
    created_at: "2026-12-20T10:00:00.000Z",
  }));
  const authUsers = Array.from({ length: 1005 }, (_, i) => ({
    id: `p-${String(i).padStart(4, "0")}`,
    last_sign_in_at: i < 1002 ? "2026-12-30T10:00:00.000Z" : null,
  }));

  // Case A: 500-row cap WITH exact count metadata
  const clientCapped = createSyntheticClient({
    tables: { profiles, companies: [], offers: [], capacity_requests: [], capacity_request_interests: [], inquiries: [] },
    authUsers,
    maxRowsPerPage: 500,
    includeExactCount: true,
    includeAuthTotal: true,
  });
  const reportCapped = await bi.fetchBusinessDashboardReport(
    { rangeDays: 30, now: new Date("2027-01-01T12:00:00Z") },
    { adminClient: clientCapped }
  );
  assert.equal(reportCapped.acquisition.totalAccounts, 1005);
  assert.equal(reportCapped.referrals.accountsWithReferral, 503);
  assert.equal(reportCapped.activity.activeAccounts7d, 1002);
  assert.equal(reportCapped.activity.accountsNeverLoggedIn, 3);
  assert.equal(clientCapped.authPages.length, 3);

  // Case B: 500-row cap WITHOUT exact count metadata (must still fetch all 1005 rows!)
  const clientNoCount = createSyntheticClient({
    tables: { profiles, companies: [], offers: [], capacity_requests: [], capacity_request_interests: [], inquiries: [] },
    authUsers,
    maxRowsPerPage: 500,
    includeExactCount: false,
    includeAuthTotal: false,
  });
  const reportNoCount = await bi.fetchBusinessDashboardReport(
    { rangeDays: 30, now: new Date("2027-01-01T12:00:00Z") },
    { adminClient: clientNoCount }
  );
  assert.equal(reportNoCount.acquisition.totalAccounts, 1005);
  assert.equal(reportNoCount.activity.activeAccounts7d, 1002);

  // Case C: Duplicate PK conflicting with exact count MUST fail closed as inconsistent
  const mismatchClient = createSyntheticClient({
    tables: {
      profiles: [
        { id: "dup-1", referral_source: null, created_at: "2026-12-20T10:00:00Z" },
        { id: "dup-1", referral_source: null, created_at: "2026-12-20T10:00:00Z" },
      ],
      companies: [],
      offers: [],
      capacity_requests: [],
      capacity_request_interests: [],
      inquiries: [],
    },
    includeExactCount: true,
    authUsers: [],
  });
  const mismatchReport = await bi.fetchBusinessDashboardReport(
    { rangeDays: 30, now: new Date("2027-01-01T12:00:00Z") },
    { adminClient: mismatchClient }
  );
  assert.equal(mismatchReport.acquisition.totalAccounts, null);
  assert.ok(mismatchReport.errors.profiles);

  // Case D: Duplicate PK with count:null still deduplicates without double counting
  const dedupNoCountClient = createSyntheticClient({
    tables: {
      profiles: [
        { id: "dup-1", referral_source: null, created_at: "2026-12-20T10:00:00Z" },
        { id: "dup-2", referral_source: null, created_at: "2026-12-20T10:00:00Z" },
        { id: "dup-1", referral_source: null, created_at: "2026-12-20T10:00:00Z" },
      ],
      companies: [],
      offers: [],
      capacity_requests: [],
      capacity_request_interests: [],
      inquiries: [],
    },
    includeExactCount: false,
    authUsers: [],
  });
  const dedupNoCountReport = await bi.fetchBusinessDashboardReport(
    { rangeDays: 30, now: new Date("2027-01-01T12:00:00Z") },
    { adminClient: dedupNoCountClient }
  );
  assert.equal(dedupNoCountReport.acquisition.totalAccounts, 2);

  // Case E: Stuck duplicate auth page must fail closed with error instead of infinite loop
  const stuckAuthClient = createSyntheticClient({
    tables: { profiles, companies: [], offers: [], capacity_requests: [], capacity_request_interests: [], inquiries: [] },
    authUsers,
    maxRowsPerPage: 500,
    repeatFirstAuthPage: true,
  });
  const stuckReport = await bi.fetchBusinessDashboardReport(
    { rangeDays: 30, now: new Date("2027-01-01T12:00:00Z") },
    { adminClient: stuckAuthClient }
  );
  assert.equal(stuckReport.activity.activeAccounts7d, null);
  assert.ok(stuckReport.errors.authUsers);
});

test("BI.1 BI-R03 handles null data, rejected promises, init failure, safe errors, and safe referral_source allowlist", async () => {
  // 1. Empty dataset cleanly returns 0 / null share
  const emptyClient = createSyntheticClient({
    tables: { profiles: [], companies: [], offers: [], capacity_requests: [], capacity_request_interests: [], inquiries: [] },
    authUsers: [],
  });
  const emptyReport = await bi.fetchBusinessDashboardReport(
    { now: new Date("2027-01-01T12:00:00Z") },
    { adminClient: emptyClient }
  );
  assert.equal(emptyReport.acquisition.totalAccounts, 0);
  assert.equal(emptyReport.acquisition.accountsWithCompanySharePct, null);
  assert.deepEqual(emptyReport.geography.byCountry, []);
  assert.deepEqual(emptyReport.activity.companyRows, []);

  // 2. data:null, raw Supabase errors, and thrown exceptions never leak raw strings or fake zeros
  const errClient = createSyntheticClient({
    tables: { profiles: [{ id: "u-1", referral_source: null, created_at: "2026-12-30T10:00:00Z" }] },
    errors: { companies: "RAW_SENSITIVE_SQL_DETAILS" },
    nullDataTables: ["offers"],
    throwTables: ["inquiries"],
    throwAuth: true,
  });
  const errReport = await bi.fetchBusinessDashboardReport(
    { now: new Date("2027-01-01T12:00:00Z") },
    { adminClient: errClient }
  );
  assert.equal(errReport.acquisition.totalAccounts, 1);
  assert.equal(errReport.acquisition.totalCompanies, null);
  assert.equal(errReport.marketplace.activeOffers, null); // data:null is error, NOT 0!
  assert.equal(errReport.marketplace.sentRfqs, null); // thrown error is isolated
  assert.equal(errReport.activity.activeAccounts30d, null);
  assert.equal(errReport.activity.companyRows, null);
  const errJson = JSON.stringify(errReport);
  assert.ok(!errJson.includes("RAW_SENSITIVE_SQL_DETAILS"));
  assert.ok(!errJson.includes("RAW_DB_SECRET_EXCEPTION"));
  assert.ok(!errJson.includes("RAW_AUTH_SECRET_EXCEPTION"));

  // 3. createAdminClient() initialization failure does NOT throw
  const initFailReport = await bi.fetchBusinessDashboardReport(
    { now: new Date("2027-01-01T12:00:00Z") },
    {
      createClientFn() {
        throw new Error("MISSING_SECRET_ENV_KEY");
      },
    }
  );
  assert.equal(initFailReport.acquisition.totalAccounts, null);
  assert.ok(initFailReport.errors.profiles);
  assert.ok(!JSON.stringify(initFailReport).includes("MISSING_SECRET_ENV_KEY"));

  // 4. Prototype keys ("constructor", "__proto__") and unknown referral_source map safely
  const refClient = createSyntheticClient({
    tables: {
      profiles: [
        { id: "r-1", referral_source: "constructor", created_at: "2026-12-30T10:00:00Z" },
        { id: "r-2", referral_source: "toString", created_at: "2026-12-30T10:00:00Z" },
        { id: "r-3", referral_source: "raw_secret_value", created_at: "2026-12-30T10:00:00Z" },
        { id: "r-4", referral_source: "linkedin", created_at: "2026-12-30T10:00:00Z" },
      ],
      companies: [],
      offers: [],
      capacity_requests: [],
      capacity_request_interests: [],
      inquiries: [],
    },
    authUsers: [],
  });
  const refReport = await bi.fetchBusinessDashboardReport(
    { now: new Date("2027-01-01T12:00:00Z") },
    { adminClient: refClient }
  );
  assert.deepEqual(refReport.referrals.bySource, [
    { code: "unknown", label: "Nieznane źródło", count: 3 },
    { code: "linkedin", label: "LinkedIn", count: 1 },
  ]);
  assert.ok(!JSON.stringify(refReport).includes("raw_secret_value"));
  assert.ok(!JSON.stringify(refReport).includes("constructor"));
});

test("BI.1 static hygiene: no tracking, no UTM, server-only, force-dynamic, link from /admin", () => {
  const helperSrc = fs.readFileSync(
    path.join(REPO_ROOT, "lib/admin/businessDashboard.ts"),
    "utf8"
  );
  const pageSrc = fs.readFileSync(
    path.join(REPO_ROOT, "app/(legacy)/admin/dashboard/page.tsx"),
    "utf8"
  );
  const adminPageSrc = fs.readFileSync(
    path.join(REPO_ROOT, "app/(legacy)/admin/page.tsx"),
    "utf8"
  );

  assert.match(helperSrc, /import "server-only";/);
  for (const banned of [
    "page_visits",
    "wm_visit_sid",
    "PageVisitTracker",
    "/api/track/visit",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "user_metadata",
  ]) {
    assert.ok(!helperSrc.includes(banned), `Banned token in helper: ${banned}`);
    assert.ok(!pageSrc.includes(banned), `Banned token in page: ${banned}`);
  }
  assert.ok(!pageSrc.includes("createAdminClient"));
  assert.ok(!pageSrc.includes("SUPABASE_SERVICE_ROLE_KEY"));
  assert.match(pageSrc, /export const dynamic = "force-dynamic";/);
  assert.match(pageSrc, /await createClient\(\)/);
  assert.match(pageSrc, /authorizeBusinessDashboardAccess/);
  assert.match(pageSrc, /redirect\("\/logowanie"\)/);
  assert.match(pageSrc, /redirect\("\/panel"\)/);
  assert.match(adminPageSrc, /href: "\/admin\/dashboard"/);
});
