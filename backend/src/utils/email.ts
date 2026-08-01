/**
 * Mock email sender. Swap this out for a real provider (SES, Postmark, etc.)
 * before shipping. For the hackathon, we just log the verification link so
 * the flow is testable end-to-end without SMTP setup.
 */
export function sendVerificationEmail(email: string, token: string) {
  const baseUrl = process.env.APP_BASE_URL || "http://localhost:4000";
  const link = `${baseUrl}/auth/verify?token=${token}`;
  // eslint-disable-next-line no-console
  console.log(`\n[mock email] To: ${email}\nSubject: Verify your work email\nLink: ${link}\n`);
  return link;
}
