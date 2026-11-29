export function verificationEmail(code, purpose) {
  if (!/^\d{6}$/.test(code) || typeof code !== 'string') throw new TypeError('Expected a six-digit verification code');
  const reset = purpose === 'reset';
  const subject = reset ? 'Your NSCT password reset code' : 'Your NSCT email verification code';
  const instruction = reset ? 'Use this code to choose a new password for your NSCT Preparation Portal account.'
    : 'Use this code to verify your email address for the NSCT Preparation Portal.';
  const text = [
    'NSCT Preparation Portal',
    instruction,
    '',
    code,
    '',
    'This code expires in 10 minutes.',
    'If you did not request this code, you can ignore this email.'
  ].join('\n');
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:24px;background:#f6f8f9;color:#183447;font-family:Arial,sans-serif">
  <main style="max-width:520px;margin:auto;padding:28px;background:#fff;border:1px solid #dbe3e6">
    <p style="margin:0 0 18px;font-size:14px;color:#526675">NSCT Preparation Portal · Riphah Sahiwal</p>
    <h1 style="margin:0 0 12px;font-size:22px">${reset ? 'Password reset code' : 'Email verification code'}</h1>
    <p style="margin:0;line-height:1.55">${instruction}</p>
    <p dir="ltr" style="margin:22px 0;padding:14px 8px;text-align:center;background:#f0f4f5;font:bold 38px/1.2 monospace;letter-spacing:5px;color:#103246">${code}</p>
    <p style="margin:0;font-size:14px">This code expires in 10 minutes.</p>
    <p style="margin:22px 0 0;font-size:13px;line-height:1.5;color:#526675">If you did not request this code, you can ignore this email.</p>
  </main></body></html>`;
  return {subject, text, html};
}
