export const securityProgressKey = "magnifique.security-progress";

export function readSecurityProgress() {
  try {
    return JSON.parse(window.localStorage.getItem(securityProgressKey) || "{}");
  } catch {
    return {};
  }
}

export function markSecurityChallengeUsed(challengeId) {
  const progress = readSecurityProgress();
  progress[challengeId] = true;
  window.localStorage.setItem(securityProgressKey, JSON.stringify(progress));
}

export const securityChallenges = [
  {
    id: "V-01",
    title: "Login SQL injection",
    area: "Authentication",
    classification: "CWE-89 · OWASP A03:2021 Injection",
    description: "Use the vulnerable login to demonstrate authentication bypass.",
    path: "/vulnerable/login",
  },
  {
    id: "V-02",
    title: "Stored cross-site scripting",
    area: "Messages",
    classification: "CWE-79 · OWASP A03:2021 Injection",
    description: "Use the vulnerable messages page to demonstrate stored script execution.",
    path: "/vulnerable/messages",
  },
  {
    id: "V-03",
    title: "Book search SQL injection",
    area: "Book search",
    classification: "CWE-89 · OWASP A03:2021 Injection",
    description: "Use the vulnerable book search to demonstrate unsafe dynamic SQL.",
    path: "/vulnerable/books",
  },
  {
    id: "V-04",
    title: "Login type coercion",
    area: "Authentication",
    classification: "CWE-704 · OWASP A04:2021 Insecure Design",
    description: "Use loose equality to bypass password validation with a zero or boolean value.",
    path: "/vulnerable/login",
  },
  {
    id: "V-05",
    title: "Insecure direct object reference",
    area: "Messages",
    classification: "CWE-639 · OWASP A01:2021 Broken Access Control",
    description: "Use the vulnerable message lookup to access another author's message.",
    path: "/vulnerable/messages/idor",
  },
  {
    id: "V-06",
    title: "Cross-site request forgery",
    area: "Messages",
    classification: "CWE-352 · OWASP A01:2021 Broken Access Control",
    description: "Submit a message from another site without a CSRF protection token.",
    path: "/vulnerable/messages",
  },
  {
    id: "V-07",
    title: "Reflected cross-site scripting",
    area: "Book search",
    classification: "CWE-79 · OWASP A03:2021 Injection",
    description: "Reflect a search value into the page without output encoding.",
    path: "/vulnerable/books",
  },
  {
    id: "V-08",
    title: "Missing function-level authorization",
    area: "Administration",
    classification: "CWE-862 · OWASP A01:2021 Broken Access Control",
    description: "Access an administrative function without the required authorization.",
    path: "/vulnerable/admin",
  },
  {
    id: "V-09",
    title: "Second-order SQL injection",
    area: "Book reviews",
    classification: "CWE-89 · OWASP A03:2021 Injection",
    description: "Store a malicious value that is used unsafely by a later database operation.",
    path: "/vulnerable/reviews",
  },
  {
    id: "V-10",
    title: "Open redirect",
    area: "Authentication",
    classification: "CWE-601 · OWASP A01:2021 Broken Access Control",
    description: "Redirect a user to an unchecked external destination after login.",
    path: "/vulnerable/login",
  },
  {
    id: "V-11",
    title: "Verbose error disclosure",
    area: "Book search",
    classification: "CWE-209 · OWASP A05:2021 Security Misconfiguration",
    description: "Expose database error details through a vulnerable endpoint.",
    path: "/vulnerable/books",
  },
  {
    id: "V-12",
    title: "Missing login rate limiting",
    area: "Authentication",
    classification: "CWE-307 · OWASP A07:2021 Identification and Authentication Failures",
    description: "Attempt repeated password guesses without throttling or lockout.",
    path: "/vulnerable/login",
  },
];
