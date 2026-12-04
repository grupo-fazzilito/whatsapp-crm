// Assisted setup: the platform team configures the account with the
// customer over Google Meet. Requested by WhatsApp; paid apart.
// The price is a platform setting (billing.setup_help_price, Superadmin →
// Facturación), served by /api/support/config.

/** wa.me link to the platform's support number with a prefilled message. */
export function setupHelpWhatsAppUrl(number: string, message: string): string {
  return `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
}
