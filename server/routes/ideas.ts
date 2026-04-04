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
 * Envoyer une notification WhatsApp quand une idée est soumise
 * POST /api/ideas/send-notification
 */
export const handleSendIdeaNotification: RequestHandler = async (req, res) => {
  try {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER;
    const adminWhatsApp = process.env.ADMIN_WHATSAPP;

    // Vérifier que Twilio est configuré
    if (!accountSid || !authToken || !fromNumber || !adminWhatsApp) {
      console.warn("Twilio non configuré - notification non envoyée");
      return res.status(200).json({
        success: false,
        message: "Service Twilio non disponible",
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
        body: errorText,
        message: message.substring(0, 100),
      });

      // Log more details for debugging
      try {
        const errorData = JSON.parse(errorText);
        console.error("Twilio Error Details:", errorData);
      } catch (e) {
        console.error("Raw error response:", errorText);
      }

      return res.status(200).json({
        success: false,
        message: "Notification WhatsApp non envoyée (Twilio indisponible)",
        error: "Failed to send WhatsApp message"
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
