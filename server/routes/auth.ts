import { RequestHandler } from "express";
import { userStore } from "../lib/user-store";

/**
 * Register a new user
 */
export const handleRegister: RequestHandler = async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      birth_date,
      gender,
      user_phone,
      patrol_id,
      role_id,
      is_high_patrol,
      guardian_first_name,
      guardian_last_name,
      guardian_relationship,
      guardian_relationship_other,
      guardian_cin,
      father_phone,
      mother_phone,
      home_phone,
      additional_info,
      password,
    } = req.body;

    // Validate required fields
    if (
      !first_name ||
      !last_name ||
      !birth_date ||
      !gender ||
      !user_phone ||
      !patrol_id ||
      !role_id ||
      !password
    ) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    console.log('📝 Registering user:', { first_name, last_name, gender });

    // Create user in store
    const user = userStore.createUser({
      first_name,
      last_name,
      birth_date,
      gender,
      user_phone,
      patrol_id,
      role_id,
      is_high_patrol: is_high_patrol || false,
      guardian_first_name,
      guardian_last_name,
      guardian_relationship,
      guardian_relationship_other,
      guardian_cin,
      father_phone,
      mother_phone,
      home_phone,
      additional_info,
      password,
    });

    // Return user data
    res.json({
      id: user.id,
      generated_id: user.generated_id,
      first_name: user.first_name,
      last_name: user.last_name,
      user_phone: user.user_phone,
      gender: user.gender,
    });
  } catch (error) {
    console.error("❌ Error registering user:", error);
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * Login user
 */
export const handleLogin: RequestHandler = async (req, res) => {
  const startTime = Date.now();

  try {
    const { first_name, last_name, generated_id, password } = req.body;

    console.log('🔐 Login attempt:', { first_name, last_name, generated_id });

    // Validate required fields
    if (!first_name || !last_name || !generated_id || !password) {
      return res.status(400).json({
        error: "First name, last name, ID, and password are required"
      });
    }

    // Find user in store
    console.log('🔍 Searching for user with:', { first_name, last_name, generated_id });
    const user = userStore.findUser(first_name, last_name, generated_id);

    console.log('📊 Query result:', user ? 'User found' : 'User NOT found');

    if (!user) {
      console.error("❌ Login error - user not found with:", { first_name, last_name, generated_id });
      return res.status(401).json({
        error: "بيانات الدخول غير صحيحة - تأكد من الاسم ورقم العضو"
      });
    }

    // Verify password
    if (password !== user.password) {
      return res.status(401).json({
        error: "كلمة المرور غير صحيحة"
      });
    }

    const duration = Date.now() - startTime;
    console.log(`✅ Login successful for ${first_name} ${last_name} (${duration}ms)`);

    // Return user data on successful login
    res.json({
      id: user.id,
      generated_id: user.generated_id,
      first_name: user.first_name,
      last_name: user.last_name,
      user_phone: user.user_phone,
      gender: user.gender,
    });
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error("❌ Login error:", {
      error: error instanceof Error ? error.message : String(error),
      duration: `${duration}ms`
    });
    res.status(500).json({
      error: "حدث خطأ في الخادم. حاول مجددا",
      details: error instanceof Error ? error.message : undefined
    });
  }
};

/**
 * Get user profile
 * Returns logged-in user's data
 */
export const handleGetProfile: RequestHandler = async (req, res) => {
  try {
    const { generated_id } = req.query;

    if (!generated_id || typeof generated_id !== "string") {
      return res.status(400).json({ error: "Generated ID is required" });
    }

    const user = userStore.findUserById(generated_id);

    if (!user) {
      console.log("❌ User not found:", generated_id);
      return res.status(404).json({ error: "User not found" });
    }

    console.log("✅ Profile retrieved:", user.generated_id);

    // Return all user data
    res.json({
      id: user.id,
      generated_id: user.generated_id,
      first_name: user.first_name,
      last_name: user.last_name,
      birth_date: user.birth_date || "",
      gender: user.gender || "",
      user_phone: user.user_phone || "",
      patrol_id: user.patrol_id || "",
      role_id: user.role_id || "",
      is_high_patrol: user.is_high_patrol || false,
      guardian_first_name: user.guardian_first_name || "",
      guardian_last_name: user.guardian_last_name || "",
      guardian_relationship: user.guardian_relationship || "",
      guardian_relationship_other: user.guardian_relationship_other || "",
      guardian_cin: user.guardian_cin || "",
      father_phone: user.father_phone || "",
      mother_phone: user.mother_phone || "",
      home_phone: user.home_phone || "",
      additional_info: user.additional_info || "",
      pdf_url: (user as any).pdf_url || "",
      qr_code_url: (user as any).qr_code_url || "",
      documents_generated_at: "",
      created_at: user.created_at || "",
      updated_at: "",
    });
  } catch (error) {
    console.error("❌ Error getting profile:", error instanceof Error ? error.message : String(error));
    res.status(500).json({ error: "Server error" });
  }
};

/**
 * Save PDF and QR code for a user
 */
export const handleSavePdfQrCode: RequestHandler = async (req, res) => {
  try {
    const {
      generated_id,
      pdf_url,
      qr_code_url,
    } = req.body;

    console.log('💾 Saving PDF/QR code for user:', generated_id);

    if (!generated_id || !pdf_url || !qr_code_url) {
      console.error('❌ Missing required fields:', { generated_id, pdf_url: !!pdf_url, qr_code_url: !!qr_code_url });
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Update user with PDF and QR code URLs
    const user = userStore.updateUser(generated_id, {
      pdf_url,
      qr_code_url,
    } as any);

    if (!user) {
      console.error('❌ User not found:', generated_id);
      return res.status(404).json({ error: "User not found" });
    }

    console.log('✅ PDF/QR code saved successfully for user:', generated_id);

    res.json({
      success: true,
      message: "PDF and QR code saved successfully",
      user: {
        id: user.id,
        generated_id: user.generated_id,
        pdf_url: (user as any).pdf_url ? "saved" : undefined,
        qr_code_url: (user as any).qr_code_url ? "saved" : undefined,
      },
    });
  } catch (error) {
    console.error("❌ Error saving PDF/QR code:", error instanceof Error ? error.message : String(error));
    res.status(500).json({
      error: "Server error",
      details: error instanceof Error ? error.message : undefined
    });
  }
};
