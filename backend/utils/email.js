import nodemailer from 'nodemailer';

function getTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

export async function sendReminderEmail(toEmail, toName, fromName, amountPaise) {
  const transporter = getTransporter();
  if (!transporter) {
    console.log(
      `[Reminder Log] Email to ${toEmail}: ${fromName} reminded you to settle ₹${(
        amountPaise / 100
      ).toFixed(2)}`
    );
    return;
  }

  await transporter.sendMail({
    from: process.env.SMTP_FROM || 'MonyMate <noreply@monymate.app>',
    to: toEmail,
    subject: `Payment Reminder from ${fromName} on MonyMate`,
    text: `Hi ${toName},\n\n${fromName} sent you a friendly reminder to settle ₹${(
      amountPaise / 100
    ).toFixed(2)} on MonyMate.\n\nLog in to settle via your in-app wallet or cash.`,
  });
}

export async function sendInviteEmail(toEmail, inviterName, inviteUrl) {
  const transporter = getTransporter();
  if (!transporter) {
    console.log(`[Invite Log] Email to ${toEmail}: ${inviterName} invited you -> ${inviteUrl}`);
    return;
  }

  await transporter.sendMail({
    from: process.env.SMTP_FROM || 'MonyMate <noreply@monymate.app>',
    to: toEmail,
    subject: `${inviterName} invited you to MonyMate`,
    text: `Hi!\n\n${inviterName} invited you to split expenses on MonyMate.\nJoin using this link: ${inviteUrl}`,
  });
}
