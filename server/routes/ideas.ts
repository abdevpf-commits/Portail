import { RequestHandler } from "express";
import { queryMany, query } from "../lib/db";

/**
 * Fetch all ideas from WhatsApp
 * GET /api/ideas
 */
export const handleGetIdeas: RequestHandler = async (req, res) => {
  try {
    const ideas = await queryMany(
      `SELECT * FROM ideas ORDER BY created_at DESC`
    );

    res.json({ success: true, ideas: ideas || [] });
  } catch (error) {
    console.error("Error fetching ideas:", error);
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * Check Twilio configuration status
 * GET /api/ideas/twilio-status
 */
export const handleCheckTwilioStatus: RequestHandler = async (req, res) => {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER;
  const adminWhatsApp = process.env.ADMIN_WHATSAPP;

  const status = {
    configured: !!(accountSid && authToken && fromNumber && adminWhatsApp),
    accountSid: accountSid ? `${accountSid.substring(0, 5)}...` : "Missing",
    authToken: authToken ? "Set (hidden)" : "Missing",
    fromNumber: fromNumber || "Missing",
    adminWhatsApp: adminWhatsApp || "Missing",
    issues: [] as string[],
  };

  if (!accountSid) status.issues.push("TWILIO_ACCOUNT_SID not set");
  if (!authToken) status.issues.push("TWILIO_AUTH_TOKEN not set");
  if (!fromNumber) status.issues.push("TWILIO_WHATSAPP_NUMBER not set");
  if (!adminWhatsApp) status.issues.push("ADMIN_WHATSAPP not set");

  console.log("📊 Twilio Status Check:", status);
  res.json(status);
};

/**
 * Envoyer une notification WhatsApp quand une idée est soumise
 * POST /api/ideas/send-notification
 */
export const handleSendIdeaNotification: RequestHandler = async (req, res) => {
  try {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER;
    const adminWhatsApp = process.env.ADMIN_WHATSAPP;

    console.log("🔍 Checking Twilio configuration:");
    console.log("  - TWILIO_ACCOUNT_SID:", accountSid ? "✓ Set" : "✗ Missing");
    console.log("  - TWILIO_AUTH_TOKEN:", authToken ? "✓ Set" : "✗ Missing");
    console.log("  - TWILIO_WHATSAPP_NUMBER:", fromNumber ? `✓ ${fromNumber}` : "✗ Missing");
    console.log("  - ADMIN_WHATSAPP:", adminWhatsApp ? `✓ ${adminWhatsApp}` : "✗ Missing");

    // Vérifier que Twilio est configuré
    if (!accountSid || !authToken || !fromNumber || !adminWhatsApp) {
      console.warn("❌ Twilio not configured - notification skipped");
      console.warn("Please set environment variables:");
      console.warn("  - TWILIO_ACCOUNT_SID");
      console.warn("  - TWILIO_AUTH_TOKEN");
      console.warn("  - TWILIO_WHATSAPP_NUMBER (format: whatsapp:+1234567890)");
      console.warn("  - ADMIN_WHATSAPP (format: whatsapp:+212612989463)");

      return res.status(200).json({
        success: false,
        message: "Service Twilio non disponible - configuration manquante",
        configured: false,
      });
    }

    const { ideaTitle, ideaDescription, authorName } = req.body;

    // Validation basique
    if (!ideaTitle || !ideaDescription) {
      return res.status(400).json({
        error: "ideaTitle et ideaDescription sont requis",
      });
    }

    // Composer le message WhatsApp (sans emojis pour éviter les problèmes d'encodage)
    const message = `
*NOUVELLE IDÉE REÇUE*

*Titre:* ${ideaTitle}

*Description:*
${ideaDescription}

*Auteur:* ${authorName || "Anonyme"}

*Date/Heure:* ${new Date().toLocaleString("fr-MA")}
    `.trim();

    // Envoyer via Twilio REST API
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString(
            "base64"
          )}`,
        },
        body: new URLSearchParams({
          From: fromNumber,
          To: adminWhatsApp,
          Body: message,
        }).toString(),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("❌ Twilio API Error:", {
        status: response.status,
        statusText: response.statusText,
        to: adminWhatsApp,
        from: fromNumber,
        messageLength: message.length,
      });

      // Log more details for debugging
      try {
        const errorData = JSON.parse(errorText);
        console.error("Twilio Error JSON:", JSON.stringify(errorData, null, 2));
      } catch (e) {
        console.error("Twilio Raw error response:", errorText.substring(0, 500));
      }

      // Still return success because idea was received
      return res.status(200).json({
        success: false,
        message: "Idée reçue mais notification non envoyée",
        error: "Failed to send WhatsApp message",
        twilioStatus: response.status,
        twilioError: errorText.substring(0, 200),
      });
    }

    const data = await response.json();
    console.log(`✅ Message Twilio envoyé avec succès: ${(data as any).sid}`);

    res.json({
      success: true,
      message: "Notification WhatsApp envoyée à l'admin",
      messageSid: (data as any).sid,
    });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error("❌ Erreur lors de l'envoi Twilio:", errorMsg);
    res.status(200).json({
      success: false,
      message: "Idée reçue mais notification non envoyée",
      error: "Erreur lors de l'envoi de la notification WhatsApp",
      details: errorMsg,
    });
  }
};
