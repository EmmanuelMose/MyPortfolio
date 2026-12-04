export const sendWhatsAppOtp = async (phoneNumber: string, code: string): Promise<boolean> => {
  if (!process.env.WHATSAPP_PHONE_NUMBER_ID || !process.env.WHATSAPP_ACCESS_TOKEN) {
    if (process.env.NODE_ENV === "development") {
      console.log(`[DEV] WhatsApp OTP to ${phoneNumber}: ${code}`);
      return true;
    }
    throw new Error("WhatsApp service not configured");
  }

  const url = `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: phoneNumber,
      type: "template",
      template: {
        name: process.env.WHATSAPP_OTP_TEMPLATE || "otp_login",
        language: { code: process.env.WHATSAPP_OTP_LANG || "en_US" },
        components: [{ type: "body", parameters: [{ type: "text", text: code }] }],
      },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`WhatsApp send failed: ${error}`);
  }

  return true;
};