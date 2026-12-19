const crypto = require("crypto");
const cors = require("cors");
const express = require("express");
const morgan = require("morgan");
const { requireAuth } = require("./auth");
const { AppError, errorHandler, notFoundHandler } = require("./errors");
const { hashPassword, verifyPassword } = require("./passwords");
const { createSessionMiddleware, sessionCookieName } = require("./session");
const { verifyTotp } = require("./totp");
const { validateBody } = require("./validation");

const loginSchema = {
  username: { required: true, type: "string", maxLength: 32 },
  password: { required: true, type: "string", maxLength: 512 },
};

const vulnerableLoginSchema = {
  username: { required: true, type: "string", maxLength: 32 },
  password: { required: true, maxLength: 512 },
};

const twoFactorSchema = {
  code: { required: true, type: "string", maxLength: 6 },
};

const messageSchema = {
  message: { required: true, type: "string", maxLength: 256, trim: true },
};

const reviewSchema = {
  bookId: { required: true, type: "string", maxLength: 16 },
  review: { required: true, type: "string", maxLength: 256, trim: true },
};

const userSchema = {
  username: { required: true, type: "string", maxLength: 32, trim: true },
  password: { required: true, type: "string", maxLength: 512, trim: true },
};

const base32Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function createTotpSecret() {
  let secret = "";
  const randomBytes = crypto.randomBytes(20);

  for (const byte of randomBytes) {
    secret += base32Alphabet[byte % base32Alphabet.length];
  }

  return secret;
}

async function insertUser(db, username, plainPassword) {
  const { password, salt } = await hashPassword(plainPassword);
  const totpSecret = createTotpSecret();
  const result = await db.query(
    `INSERT INTO users (username, password, salt, totp_secret, role)
     VALUES ($1, $2, $3, $4, 'user')
     RETURNING username, role`,
    [username.trim(), password, salt, totpSecret]
  );

  return { ...result.rows[0], totpSecret };
}

function regenerateSession(request) {
  return new Promise((resolve, reject) => {
    request.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function saveSession(request) {
  return new Promise((resolve, reject) => {
    request.session.save((error) => (error ? reject(error) : resolve()));
  });
}

function parsePaginationValue(value, name, defaultValue, maximum) {
  if (value === undefined) {
    return defaultValue;
  }

  if (!/^\d+$/.test(value)) {
    throw new AppError(400, `${name} must be a non-negative integer`);
  }

  const parsed = Number(value);

  if (parsed > maximum) {
    throw new AppError(400, `${name} must be at most ${maximum}`);
  }

  return parsed;
}

function parseMessageId(value) {
  if (!/^\d+$/.test(value)) {
    throw new AppError(400, "messageId must be a positive integer");
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new AppError(400, "messageId must be a positive integer");
  }

  return parsed;
}

function parseBookId(value) {
  if (!/^\d+$/.test(value)) {
    throw new AppError(400, "bookId must be a positive integer");
  }

  const parsed = Number(value);

  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new AppError(400, "bookId must be a positive integer");
  }

  return parsed;
}

function createLoginRateLimiter({ windowMs, maxAttempts }) {
  const attempts = new Map();

  return (req, _res, next) => {
    const username = typeof req.body?.username === "string" ? req.body.username : "unknown";
    const key = `${req.ip}:${username}`;
    const now = Date.now();
    const current = attempts.get(key);

    if (!current || now - current.startedAt >= windowMs) {
      attempts.set(key, { startedAt: now, count: 1 });
      next();
      return;
    }

    current.count += 1;

    if (current.count > maxAttempts) {
      const retryAfterSeconds = Math.ceil((windowMs - (now - current.startedAt)) / 1000);
      next(new AppError(429, "Too many login attempts", { retryAfterSeconds }));
      return;
    }

    next();
  };
}

function buildBookFilters(query) {
  const columns = {
    title: "title",
    authors: "authors",
    category: "category",
    keywords: "keywords",
  };
  const filters = [];
  const values = [];

  function addValue(value) {
    values.push(value);
    return `$${values.length}`;
  }

  function addTextSearch(term, searchColumns, match) {
    const terms = match === "exact" ? [term] : term.split(/\s+/).filter(Boolean);
    const groups = terms.map((word) => {
      const placeholders = searchColumns.map((column) => `${column} ILIKE ${addValue(`%${word}%`)}`);
      return `(${placeholders.join(" OR ")})`;
    });

    filters.push(`(${groups.join(match === "any" ? " OR " : " AND ")})`);
  }

  for (const [parameter, column] of Object.entries(columns)) {
    const value = query[parameter];

    if (value === undefined) {
      continue;
    }

    if (typeof value !== "string" || value.length > 128) {
      throw new AppError(400, `${parameter} must be a string with at most 128 characters`);
    }

    const term = value.trim();

    if (!term) {
      continue;
    }

    values.push(`%${term}%`);
    filters.push(`${column} ILIKE $${values.length}`);
  }

  if (query.searchFor !== undefined) {
    if (typeof query.searchFor !== "string" || query.searchFor.length > 128) {
      throw new AppError(400, "searchFor must be a string with at most 128 characters");
    }

    if (query.searchFor.trim()) {
      const withinColumns = {
        title: ["title"],
        authors: ["authors"],
        category: ["category"],
        keywords: ["keywords"],
        anywhere: ["title", "authors", "category", "keywords", "description"],
      };
      const within = query.within || "anywhere";
      const match = query.match || "any";

      if (!withinColumns[within] || !["any", "all", "exact"].includes(match)) {
        throw new AppError(400, "Invalid advanced search option");
      }

      addTextSearch(query.searchFor.trim(), withinColumns[within], match);
    }
  }

  const numericFilters = [
    ["priceMin", ">=", "price"],
    ["priceMax", "<=", "price"],
  ];

  for (const [parameter, operator, column] of numericFilters) {
    const value = query[parameter];

    if (value === undefined || value === "") {
      continue;
    }

    if (typeof value !== "string" || !/^\d+(\.\d{1,2})?$/.test(value)) {
      throw new AppError(400, `${parameter} must be a non-negative number`);
    }

    filters.push(`${column} ${operator} ${addValue(Number(value))}`);
  }

  for (const [parameter, operator] of [["dateFrom", ">="], ["dateTo", "<="]]) {
    const value = query[parameter];

    if (value === undefined || value === "") {
      continue;
    }

    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new AppError(400, `${parameter} must be a valid date`);
    }

    filters.push(`book_date ${operator} ${addValue(value)}`);
  }

  const sortColumns = {
    relevance: "book_id DESC",
    title: "title ASC",
    author: "authors ASC",
    price: "price ASC",
    date: "book_date DESC",
  };

  if (query.sort !== undefined && !sortColumns[query.sort]) {
    throw new AppError(400, "Invalid sort option");
  }

  return {
    clause: filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : "",
    values,
    orderBy: sortColumns[query.sort || "relevance"],
  };
}

function buildVulnerableBookFilters(query) {
  const columns = {
    title: "title",
    authors: "authors",
    category: "category",
    keywords: "keywords",
  };
  const filters = [];
  let injectionAttempt = false;

  function addRawTextSearch(term, searchColumns, match) {
    const terms = match === "exact" ? [term] : term.split(/\s+/).filter(Boolean);
    const groups = terms.map((word) => {
      if (word.includes("'") || word.includes("--")) {
        injectionAttempt = true;
      }

      return `(${searchColumns.map((column) => `${column} ILIKE '%${word}%'`).join(" OR ")})`;
    });

    filters.push(`(${groups.join(match === "any" ? " OR " : " AND ")})`);
  }

  for (const [parameter, column] of Object.entries(columns)) {
    const value = query[parameter];

    if (value === undefined) {
      continue;
    }

    if (typeof value !== "string") {
      throw new AppError(400, `${parameter} must be a string`);
    }

    const term = value.trim();

    if (!term) {
      continue;
    }

    if (term.includes("'") || term.includes("--")) {
      injectionAttempt = true;
    }

    filters.push(`${column} ILIKE '%${term}%'`);
  }

  if (query.searchFor !== undefined && typeof query.searchFor === "string" && query.searchFor.trim()) {
    const withinColumns = {
      title: ["title"],
      authors: ["authors"],
      category: ["category"],
      keywords: ["keywords"],
      anywhere: ["title", "authors", "category", "keywords", "description"],
    };
    const within = query.within || "anywhere";
    const match = query.match || "any";

    if (!withinColumns[within] || !["any", "all", "exact"].includes(match)) {
      throw new AppError(400, "Invalid advanced search option");
    }

    addRawTextSearch(query.searchFor.trim(), withinColumns[within], match);
  }

  for (const [parameter, operator] of [["priceMin", ">="], ["priceMax", "<="]]) {
    const value = query[parameter];

    if (value !== undefined && value !== "") {
      filters.push(`price ${operator} ${value}`);
    }
  }

  for (const [parameter, operator] of [["dateFrom", ">="], ["dateTo", "<="]]) {
    const value = query[parameter];

    if (value !== undefined && value !== "") {
      filters.push(`book_date ${operator} '${value}'`);
    }
  }

  const sortColumns = {
    relevance: "book_id DESC",
    title: "title ASC",
    author: "authors ASC",
    price: "price ASC",
    date: "book_date DESC",
  };

  return {
    clause: filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : "",
    injectionAttempt,
    orderBy: sortColumns[query.sort || "relevance"] || "book_id DESC",
  };
}

function variantOnly(currentVariant, expectedVariant) {
  return (_req, _res, next) => {
    if (currentVariant !== expectedVariant && currentVariant !== "combined") {
      next(new AppError(404, "Route not found"));
      return;
    }

    next();
  };
}

function createApp({
  db,
  frontendOrigin = "http://localhost:5173",
  sessionSecret,
  nodeEnv = "development",
  appVariant = "secure",
}) {
  const app = express();
  const secureOnly = variantOnly(appVariant, "secure");
  const vulnerableOnly = variantOnly(appVariant, "vulnerable");
  const secureLoginRateLimiter = createLoginRateLimiter({ windowMs: 60 * 1000, maxAttempts: 5 });
  const vulnerableLoginAttempts = new Map();

  function requireCsrfToken(req, _res, next) {
    const expectedToken = req.session.csrfToken;
    const receivedToken = req.get("x-csrf-token");

    if (!expectedToken || receivedToken !== expectedToken) {
      next(new AppError(403, "CSRF token is required"));
      return;
    }

    next();
  }

  function requireAdmin(req, _res, next) {
    if (req.session.user.role !== "admin") {
      next(new AppError(403, "Administrator access required"));
      return;
    }

    next();
  }

  app.use(cors({ origin: frontendOrigin, credentials: true }));
  app.use(express.json({ limit: "16kb" }));
  app.use(morgan("dev"));
  app.use(createSessionMiddleware({ pool: db, secret: sessionSecret, nodeEnv }));

  app.get("/api", (_req, res) => {
    res.json({ service: "mec-ss-node-backend", status: "ok" });
  });

  app.get("/api/health", async (_req, res, next) => {
    try {
      await db.query("SELECT 1");
      res.json({ service: "backend", database: "ok", status: "ok", variant: appVariant });
    } catch (_error) {
      next(new AppError(503, "Database unavailable"));
    }
  });

  app.post(
    "/api/auth/login",
    secureOnly,
    secureLoginRateLimiter,
    validateBody(loginSchema),
    async (req, res, next) => {
      try {
        const result = await db.query(
          "SELECT username, password, salt, role FROM users WHERE username = $1",
          [req.body.username]
        );
        const user = result.rows[0];

        if (!user || !(await verifyPassword(req.body.password, user.password, user.salt))) {
          next(new AppError(401, "Invalid username or password"));
          return;
        }

        await regenerateSession(req);
        req.session.pendingTwoFactorUsername = user.username;
        req.session.pendingTwoFactorExpiresAt = Date.now() + 5 * 60 * 1000;
        await saveSession(req);
        res.json({ twoFactorRequired: true, username: user.username });
      } catch (error) {
        next(error);
      }
    }
  );

  app.post(
    "/api/auth/2fa/verify",
    secureOnly,
    validateBody(twoFactorSchema),
    async (req, res, next) => {
      try {
        const username = req.session.pendingTwoFactorUsername;
        const expiresAt = req.session.pendingTwoFactorExpiresAt;

        if (!username || !expiresAt || expiresAt < Date.now()) {
          next(new AppError(401, "Two-factor verification is not pending"));
          return;
        }

        const result = await db.query(
          "SELECT username, totp_secret, role FROM users WHERE username = $1",
          [username]
        );
        const user = result.rows[0];

        if (!user?.totp_secret || !verifyTotp(req.body.code, user.totp_secret)) {
          next(new AppError(401, "Invalid or expired verification code"));
          return;
        }

        await regenerateSession(req);
        req.session.user = { username: user.username, role: user.role };
        req.session.loginVariant = "secure";
        await saveSession(req);
        res.json({ username: user.username, loginVariant: "secure" });
      } catch (error) {
        next(error);
      }
    }
  );

  app.post(
    "/api/vulnerable/auth/login",
    vulnerableOnly,
    validateBody(vulnerableLoginSchema),
    async (req, res, next) => {
      try {
        const username = typeof req.body.username === "string" ? req.body.username : "unknown";
        const attemptKey = `${req.ip}:${username}`;
        const currentAttempts = vulnerableLoginAttempts.get(attemptKey) || 0;
        const attemptCount = currentAttempts + 1;
        vulnerableLoginAttempts.set(attemptKey, attemptCount);
        const challenges = [];
        let result;
        let usedSqlInjection = false;
        const typeCoercionBypass = req.body.password == true || req.body.password == 0;

        if (typeCoercionBypass) {
          result = await db.query(
            "SELECT username, password, role FROM users WHERE username = $1",
            [req.body.username]
          );
          challenges.push({ id: "V-04", solved: true });
        } else {
          const query = `SELECT username, password, role
                         FROM users
                         WHERE username = '${req.body.username}'
                           AND password = '${req.body.password}'`;
          result = await db.query(query);

          if (result.rows.length === 0) {
            const normalLogin = await db.query(
              "SELECT username, password, salt, role FROM users WHERE username = $1",
              [req.body.username]
            );
            const candidate = normalLogin.rows[0];

            if (candidate && await verifyPassword(req.body.password, candidate.password, candidate.salt)) {
              result = { rows: [candidate] };
            }
          } else {
            usedSqlInjection = true;
          }
        }

        const user = result.rows[0];

        if (!user) {
          next(new AppError(401, "Invalid username or password", {
            attempts: attemptCount,
            challenges: attemptCount >= 5 ? [{ id: "V-12", solved: true }] : [],
          }));
          return;
        }

        await regenerateSession(req);
        req.session.user = { username: user.username, role: user.role };
        req.session.loginVariant = "vulnerable";
        await saveSession(req);
        if (usedSqlInjection) {
          challenges.push({ id: "V-01", solved: true });
        }
        if (attemptCount >= 5) {
          challenges.push({ id: "V-12", solved: true });
        }

        const redirect = typeof req.body.redirect === "string" ? req.body.redirect : null;
        res.json({ username: user.username, challenges, redirect, loginVariant: "vulnerable" });
      } catch (error) {
        next(error);
      }
    }
  );

  app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({ ...req.session.user, loginVariant: req.session.loginVariant || null });
  });

  app.get("/api/auth/csrf-token", secureOnly, requireAuth, async (req, res, next) => {
    try {
      if (!req.session.csrfToken) {
        req.session.csrfToken = crypto.randomBytes(32).toString("hex");
        await saveSession(req);
      }

      res.json({ token: req.session.csrfToken });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/auth/logout", (req, res, next) => {
    req.session.destroy((error) => {
      if (error) {
        next(error);
        return;
      }

      res.clearCookie(sessionCookieName);
      res.status(204).end();
    });
  });

  app.get("/api/messages", secureOnly, requireAuth, async (_req, res, next) => {
    try {
      const result = await db.query(
        "SELECT message_id, author, message FROM messages ORDER BY message_id DESC"
      );
      res.json({ messages: result.rows });
    } catch (error) {
      next(error);
    }
  });

  app.post(
    "/api/messages",
    secureOnly,
    requireAuth,
    requireCsrfToken,
    validateBody(messageSchema),
    async (req, res, next) => {
      try {
        const result = await db.query(
          `INSERT INTO messages (author, message)
           VALUES ($1, $2)
           RETURNING message_id, author, message`,
          [req.session.user.username, req.body.message.trim()]
        );
        res.status(201).json(result.rows[0]);
      } catch (error) {
        next(error);
      }
    }
  );

  app.get("/api/messages/:messageId", secureOnly, requireAuth, async (req, res, next) => {
    try {
      const messageId = parseMessageId(req.params.messageId);
      const result = await db.query(
        `SELECT message_id, author, message
         FROM messages
         WHERE message_id = $1 AND author = $2`,
        [messageId, req.session.user.username]
      );

      if (!result.rows[0]) {
        next(new AppError(404, "Message not found"));
        return;
      }

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/vulnerable/messages", vulnerableOnly, requireAuth, async (_req, res, next) => {
    try {
      const result = await db.query(
        "SELECT message_id, author, message FROM messages ORDER BY message_id DESC"
      );
      res.json({ messages: result.rows });
    } catch (error) {
      next(error);
    }
  });

  app.post(
    "/api/vulnerable/messages",
    vulnerableOnly,
    requireAuth,
    validateBody(messageSchema),
    async (req, res, next) => {
      try {
        const result = await db.query(
          `INSERT INTO messages (author, message)
           VALUES ($1, $2)
           RETURNING message_id, author, message`,
          [req.session.user.username, req.body.message.trim()]
        );
        res.status(201).json({ ...result.rows[0], challenges: [{ id: "V-06", solved: true }] });
      } catch (error) {
        next(error);
      }
    }
  );

  app.get("/api/vulnerable/messages/:messageId", vulnerableOnly, requireAuth, async (req, res, next) => {
    try {
      const messageId = parseMessageId(req.params.messageId);
      const result = await db.query(
        `SELECT message_id, author, message
         FROM messages
         WHERE message_id = $1`,
        [messageId]
      );

      if (!result.rows[0]) {
        next(new AppError(404, "Message not found"));
        return;
      }

      const challenges = result.rows[0].author === req.session.user.username
        ? []
        : [{ id: "V-05", solved: true }];
      res.json({ message: result.rows[0], challenges });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin", secureOnly, requireAuth, requireAdmin, (_req, res) => {
    res.json({ area: "administration", message: "Secure administrator area", canManageUsers: true });
  });

  app.post(
    "/api/admin/users",
    secureOnly,
    requireAuth,
    requireAdmin,
    requireCsrfToken,
    validateBody(userSchema),
    async (req, res, next) => {
      try {
        const user = await insertUser(db, req.body.username, req.body.password);
        res.status(201).json(user);
      } catch (error) {
        if (error.code === "23505") {
          next(new AppError(409, "Username already exists"));
          return;
        }

        next(error);
      }
    }
  );

  app.get("/api/vulnerable/admin", vulnerableOnly, requireAuth, (_req, res) => {
    res.json({ area: "administration", message: "Vulnerable administrator area", canManageUsers: true, challenges: [{ id: "V-08", solved: true }] });
  });

  app.post(
    "/api/vulnerable/admin/users",
    vulnerableOnly,
    requireAuth,
    validateBody(userSchema),
    async (req, res, next) => {
      try {
        const user = await insertUser(db, req.body.username, req.body.password);
        res.status(201).json({ ...user, challenges: [{ id: "V-08", solved: true }] });
      } catch (error) {
        if (error.code === "23505") {
          next(new AppError(409, "Username already exists"));
          return;
        }

        next(error);
      }
    }
  );

  app.get("/api/reviews", secureOnly, requireAuth, async (req, res, next) => {
    try {
      const bookId = req.query.bookId === undefined ? null : parseBookId(req.query.bookId);
      const result = bookId === null
        ? await db.query(
          `SELECT review_id, book_id, author, review
           FROM reviews
           ORDER BY review_id DESC`
        )
        : await db.query(
          `SELECT review_id, book_id, author, review
           FROM reviews
           WHERE book_id = $1
           ORDER BY review_id DESC`,
          [bookId]
        );
      res.json({ reviews: result.rows });
    } catch (error) {
      next(error);
    }
  });

  app.post(
    "/api/reviews",
    secureOnly,
    requireAuth,
    requireCsrfToken,
    validateBody(reviewSchema),
    async (req, res, next) => {
      try {
        const bookId = parseBookId(req.body.bookId);
        const result = await db.query(
          `INSERT INTO reviews (book_id, author, review)
           VALUES ($1, $2, $3)
           RETURNING review_id, book_id, author, review`,
          [bookId, req.session.user.username, req.body.review.trim()]
        );
        res.status(201).json(result.rows[0]);
      } catch (error) {
        next(error);
      }
    }
  );

  app.post(
    "/api/vulnerable/reviews",
    vulnerableOnly,
    requireAuth,
    validateBody(reviewSchema),
    async (req, res, next) => {
      try {
        const bookId = parseBookId(req.body.bookId);
        const result = await db.query(
          `INSERT INTO reviews (book_id, author, review)
           VALUES ($1, $2, $3)
           RETURNING review_id, book_id, author, review`,
          [bookId, req.session.user.username, req.body.review.trim()]
        );
        res.status(201).json({ ...result.rows[0], challenges: [] });
      } catch (error) {
        next(error);
      }
    }
  );

  app.get("/api/vulnerable/reviews/report", vulnerableOnly, requireAuth, async (_req, res, next) => {
    try {
      const reviewsResult = await db.query(
        `SELECT review_id, book_id, author, review
         FROM reviews
         ORDER BY review_id DESC`
      );
      const latestReview = reviewsResult.rows[0];

      if (!latestReview) {
        res.json({ reviews: [], books: [], challenges: [] });
        return;
      }

      const query = `SELECT book_id, title, authors, category
                     FROM books
                     WHERE title = '${latestReview.review}'`;
      const booksResult = await db.query(query);
      const challenges = latestReview.review.includes("'")
        ? [{ id: "V-09", solved: true }]
        : [];

      res.json({ reviews: reviewsResult.rows, books: booksResult.rows, challenges });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/books/search", secureOnly, requireAuth, async (req, res, next) => {
    try {
      const { clause, values, orderBy } = buildBookFilters(req.query);
      const limit = parsePaginationValue(req.query.limit, "limit", 20, 50);
      const offset = parsePaginationValue(req.query.offset, "offset", 0, 10000);
      const dataValues = [...values, limit, offset];
      const limitParameter = values.length + 1;
      const offsetParameter = values.length + 2;

      const [booksResult, countResult] = await Promise.all([
        db.query(
          `SELECT book_id, title, authors, category, price, book_date,
                  description, keywords, notes, recomendation AS recommendation
           FROM books
           ${clause}
           ORDER BY ${orderBy}
           LIMIT $${limitParameter} OFFSET $${offsetParameter}`,
          dataValues
        ),
        db.query(`SELECT COUNT(*)::integer AS total FROM books ${clause}`, values),
      ]);

      res.json({
        books: booksResult.rows,
        total: countResult.rows[0].total,
        limit,
        offset,
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/vulnerable/books/search", vulnerableOnly, requireAuth, async (req, res, next) => {
    try {
      const { clause, injectionAttempt, orderBy } = buildVulnerableBookFilters(req.query);
      const reflectedTerm = typeof req.query.title === "string"
        ? req.query.title
        : typeof req.query.searchFor === "string" ? req.query.searchFor : "";
      const limit = parsePaginationValue(req.query.limit, "limit", 20, 50);
      const offset = parsePaginationValue(req.query.offset, "offset", 0, 10000);
      const query = `
        SELECT book_id, title, authors, category, price, book_date,
               description, keywords, notes, recomendation AS recommendation
        FROM books
        ${clause}
        ORDER BY ${orderBy}
        LIMIT ${limit} OFFSET ${offset}`;
      const countQuery = `SELECT COUNT(*)::integer AS total FROM books ${clause}`;
      const [booksResult, countResult] = await Promise.all([
        db.query(query),
        db.query(countQuery),
      ]);
      const challenges = [];
      if (injectionAttempt) {
        challenges.push({ id: "V-03", solved: true });
      }
      if (/[<>]/.test(reflectedTerm)) {
        challenges.push({ id: "V-07", solved: true });
      }

      res.json({
        books: booksResult.rows,
        total: countResult.rows[0].total,
        limit,
        offset,
        reflectedTerm,
        challenges,
      });
    } catch (error) {
      if (error instanceof AppError) {
        next(error);
        return;
      }

      const details = {
        challenges: [{ id: "V-11", solved: true }],
        databaseCode: error.code,
      };
      const exposedError = new AppError(500, error.message, details);
      exposedError.expose = true;
      next(exposedError);
    }
  });

  app.get("/api/books/options", requireAuth, async (_req, res, next) => {
    try {
      const [titles, authors, categories, keywords] = await Promise.all([
        db.query("SELECT DISTINCT title AS value FROM books WHERE title IS NOT NULL ORDER BY title"),
        db.query("SELECT DISTINCT authors AS value FROM books WHERE authors IS NOT NULL ORDER BY authors"),
        db.query("SELECT DISTINCT category AS value FROM books WHERE category IS NOT NULL ORDER BY category"),
        db.query(
          `SELECT DISTINCT trim(keyword) AS value
           FROM books
           CROSS JOIN LATERAL regexp_split_to_table(COALESCE(keywords, ''), ';') AS keyword
           WHERE trim(keyword) <> ''
           ORDER BY value`
        ),
      ]);

      res.json({
        titles: titles.rows.map((row) => row.value),
        authors: authors.rows.map((row) => row.value),
        categories: categories.rows.map((row) => row.value),
        keywords: keywords.rows.map((row) => row.value),
      });
    } catch (error) {
      next(error);
    }
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  buildBookFilters,
  buildVulnerableBookFilters,
  createApp,
  parseBookId,
  parseMessageId,
  parsePaginationValue,
};
