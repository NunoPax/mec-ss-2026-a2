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
  },
  {
    id: "V-04",
    title: "Login type coercion",
    area: "Authentication",
    classification: "CWE-704 · OWASP A04:2021 Insecure Design",
    description: "Use loose equality to bypass password validation with a zero or boolean value.",
    path: "/vulnerable/login",
  },
];
