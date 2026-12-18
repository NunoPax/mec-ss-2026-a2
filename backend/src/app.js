const crypto = require("crypto");
const cors = require("cors");
const express = require("express");
const morgan = require("morgan");
const { requireAuth } = require("./auth");
const { AppError, errorHandler, notFoundHandler } = require("./errors");
const { verifyPassword } = require("./passwords");
const { createSessionMiddleware, sessionCookieName } = require("./session");
const { validateBody } = require("./validation");

const loginSchema = {
  username: { required: true, type: "string", maxLength: 32 },
  password: { required: true, type: "string", maxLength: 512 },
};

const vulnerableLoginSchema = {
  username: { required: true, type: "string", maxLength: 32 },
  password: { required: true, maxLength: 512 },
};

const messageSchema = {
  message: { required: true, type: "string", maxLength: 256, trim: true },
};

const reviewSchema = {
  bookId: { required: true, type: "string", maxLength: 16 },
  review: { required: true, type: "string", maxLength: 256, trim: true },
};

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

  return {
    clause: filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : "",
    values,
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

  return {
    clause: filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : "",
    injectionAttempt,
  };
}

function variantOnly(currentVariant, expectedVariant) {
  return (_req, _res, next) => {
    if (currentVariant !== expectedVariant) {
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
    if (req.session.user.username !== "admin") {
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
          "SELECT username, password, salt FROM users WHERE username = $1",
          [req.body.username]
        );
        const user = result.rows[0];

        if (!user || !(await verifyPassword(req.body.password, user.password, user.salt))) {
          next(new AppError(401, "Invalid username or password"));
          return;
        }

        await regenerateSession(req);
        req.session.user = { username: user.username };
        await saveSession(req);
        res.json({ username: user.username });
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
            "SELECT username, password FROM users WHERE username = $1",
            [req.body.username]
          );
          challenges.push({ id: "V-04", solved: true });
        } else {
          const query = `SELECT username, password
                         FROM users
                         WHERE username = '${req.body.username}'
                           AND password = '${req.body.password}'`;
          result = await db.query(query);

          if (result.rows.length === 0) {
            const normalLogin = await db.query(
              "SELECT username, password, salt FROM users WHERE username = $1",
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
        req.session.user = { username: user.username };
        await saveSession(req);
        if (usedSqlInjection) {
          challenges.push({ id: "V-01", solved: true });
        }
        if (attemptCount >= 5) {
          challenges.push({ id: "V-12", solved: true });
        }

        const redirect = typeof req.body.redirect === "string" ? req.body.redirect : null;
        res.json({ username: user.username, challenges, redirect });
      } catch (error) {
        next(error);
      }
    }
  );

  app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json(req.session.user);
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
    res.json({ area: "administration", message: "Secure administrator area" });
  });

  app.get("/api/vulnerable/admin", vulnerableOnly, requireAuth, (_req, res) => {
    res.json({ area: "administration", message: "Vulnerable administrator area", challenges: [{ id: "V-08", solved: true }] });
  });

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
      const { clause, values } = buildBookFilters(req.query);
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
           ORDER BY book_id DESC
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
      const { clause, injectionAttempt } = buildVulnerableBookFilters(req.query);
      const reflectedTerm = typeof req.query.title === "string" ? req.query.title : "";
      const limit = parsePaginationValue(req.query.limit, "limit", 20, 50);
      const offset = parsePaginationValue(req.query.offset, "offset", 0, 10000);
      const query = `
        SELECT book_id, title, authors, category, price, book_date,
               description, keywords, notes, recomendation AS recommendation
        FROM books
        ${clause}
        ORDER BY book_id DESC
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
