const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Restaurant = require("../models/Restaurant");
const { authenticate, requireAdmin } = require("../middleware/auth");
const { registerLimiter, authLimiter } = require("../middleware/rateLimiter");
const { sanitizeInput } = require("../middleware/validation");

const router = express.Router();

// Register restaurant
router.post("/register", registerLimiter, sanitizeInput, async (req, res) => {
  try {
    const {
      restaurantName,
      businessType,
      cuisineType,
      description,
      address,
      phone,
      owner,
      verification,
      website,
      socialMedia,
      operatingHours,
      numberOfTables,
    } = req.body;

    // Validate required fields
    if (!restaurantName || !businessType || !cuisineType || !address || !phone || !owner) {
      return res.status(400).json({
        message: "Missing required fields",
        code: "MISSING_REQUIRED_FIELDS",
      });
    }

    if (!owner.name || !owner.email || !owner.phone || !owner.password) {
      return res.status(400).json({
        message: "Owner information is incomplete",
        code: "INCOMPLETE_OWNER_INFO",
      });
    }

    // Check if email already exists
    const existingRestaurant = await Restaurant.findOne({ "owner.email": owner.email });
    if (existingRestaurant) {
      return res.status(400).json({
        message: "Email already registered",
        code: "EMAIL_EXISTS",
      });
    }

    // Hash owner password
    const passwordHash = await bcrypt.hash(owner.password, 10);

    // Create restaurant
    const restaurant = await Restaurant.create({
      restaurantName: restaurantName.trim(),
      businessType,
      cuisineType,
      description: description?.trim(),
      address,
      phone: phone.trim(),
      owner: {
        ...owner,
        passwordHash,
        password: undefined, // Remove plain password
      },
      verification: {
        businessLicense: verification?.businessLicense || "",
        taxId: verification?.taxId || "",
        documents: verification?.documents || [],
        status: "pending",
      },
      website: website?.trim(),
      socialMedia: socialMedia || {},
      operatingHours: operatingHours || {},
      numberOfTables: numberOfTables || 0,
    });

    res.status(201).json({
      message: "Restaurant registration submitted successfully",
      restaurantId: restaurant._id,
      status: "pending",
    });
  } catch (error) {
    console.error("Restaurant registration error:", error);
    res.status(500).json({
      message: "Registration failed",
      code: "REGISTRATION_ERROR",
    });
  }
});

// Restaurant login
router.post("/login", authLimiter, sanitizeInput, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
        code: "MISSING_CREDENTIALS",
      });
    }

    const restaurant = await Restaurant.findOne({ "owner.email": email });
    if (!restaurant) {
      return res.status(401).json({
        message: "Invalid credentials",
        code: "INVALID_CREDENTIALS",
      });
    }

    const isValidPassword = await bcrypt.compare(password, restaurant.owner.passwordHash);
    if (!isValidPassword) {
      return res.status(401).json({
        message: "Invalid credentials",
        code: "INVALID_CREDENTIALS",
      });
    }

    // Check if restaurant is active
    if (!restaurant.isActive) {
      return res.status(403).json({
        message: "Restaurant account is inactive",
        code: "RESTAURANT_INACTIVE",
      });
    }

    const token = jwt.sign({ restaurantId: restaurant._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({
      token,
      restaurant: {
        _id: restaurant._id,
        restaurantName: restaurant.restaurantName,
        email: restaurant.owner.email,
        phone: restaurant.phone,
        verificationStatus: restaurant.verification.status,
        isActive: restaurant.isActive,
      },
    });
  } catch (error) {
    console.error("Restaurant login error:", error);
    res.status(500).json({
      message: "Login failed",
      code: "LOGIN_ERROR",
    });
  }
});

// Get restaurant profile
router.get("/me", authenticate, async (req, res) => {
  try {
    if (req.userType !== "restaurant") {
      return res.status(403).json({
        message: "Restaurant access required",
        code: "RESTAURANT_ACCESS_REQUIRED",
      });
    }

    const restaurant = await Restaurant.findById(req.restaurantId).select("-owner.passwordHash");

    res.json(restaurant);
  } catch (error) {
    console.error("Get restaurant profile error:", error);
    res.status(500).json({
      message: "Failed to get restaurant profile",
      code: "GET_PROFILE_ERROR",
    });
  }
});

// Update restaurant profile
router.patch("/profile", authenticate, sanitizeInput, async (req, res) => {
  try {
    if (req.userType !== "restaurant") {
      return res.status(403).json({
        message: "Restaurant access required",
        code: "RESTAURANT_ACCESS_REQUIRED",
      });
    }

    // Remove sensitive fields that shouldn't be updated via this endpoint
    const { owner, verification, isActive, ...updateData } = req.body;

    const updatedRestaurant = await Restaurant.findByIdAndUpdate(
      req.restaurantId,
      { $set: updateData },
      { new: true, runValidators: true }
    ).select("-owner.passwordHash");

    res.json(updatedRestaurant);
  } catch (error) {
    console.error("Update restaurant profile error:", error);
    res.status(500).json({
      message: "Failed to update restaurant profile",
      code: "UPDATE_PROFILE_ERROR",
    });
  }
});

// Get all restaurants (Admin only)
router.get("/", authenticate, requireAdmin, async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;

    let query = {};
    if (status) {
      query["verification.status"] = status;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const restaurants = await Restaurant.find(query)
      .select("-owner.passwordHash")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const totalRestaurants = await Restaurant.countDocuments(query);
    const totalPages = Math.ceil(totalRestaurants / parseInt(limit));

    res.json({
      restaurants,
      totalPages,
      currentPage: parseInt(page),
      totalRestaurants,
    });
  } catch (error) {
    console.error("Get restaurants error:", error);
    res.status(500).json({
      message: "Failed to fetch restaurants",
      code: "GET_RESTAURANTS_ERROR",
    });
  }
});

// Get restaurant by ID (Public)
router.get("/:restaurantId", async (req, res) => {
  try {
    const { restaurantId } = req.params;

    const restaurant = await Restaurant.findById(restaurantId).select(
      "restaurantName businessType cuisineType description address phone website socialMedia operatingHours verification.status"
    );

    if (!restaurant) {
      return res.status(404).json({
        message: "Restaurant not found",
        code: "RESTAURANT_NOT_FOUND",
      });
    }

    // Only return approved restaurants for public access
    if (restaurant.verification.status !== "approved") {
      return res.status(404).json({
        message: "Restaurant not found",
        code: "RESTAURANT_NOT_FOUND",
      });
    }

    res.json(restaurant);
  } catch (error) {
    console.error("Get restaurant by ID error:", error);
    res.status(500).json({
      message: "Failed to fetch restaurant",
      code: "GET_RESTAURANT_ERROR",
    });
  }
});

// Approve/Reject restaurant (Admin only)
router.patch("/:restaurantId/verify", authenticate, requireAdmin, sanitizeInput, async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const { status, rejectionReason, notes } = req.body;

    const validStatuses = ["approved", "rejected"];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid status. Must be 'approved' or 'rejected'",
        code: "INVALID_STATUS",
      });
    }

    if (status === "rejected" && !rejectionReason) {
      return res.status(400).json({
        message: "Rejection reason is required when rejecting",
        code: "MISSING_REJECTION_REASON",
      });
    }

    const updateData = {
      "verification.status": status,
      "verification.reviewedBy": req.userId,
      "verification.reviewedAt": new Date(),
    };

    if (rejectionReason) {
      updateData["verification.rejectionReason"] = rejectionReason.trim();
    }

    if (notes) {
      updateData["verification.notes"] = notes.trim();
    }

    const restaurant = await Restaurant.findByIdAndUpdate(
      restaurantId,
      { $set: updateData },
      { new: true, runValidators: true }
    ).select("-owner.passwordHash");

    if (!restaurant) {
      return res.status(404).json({
        message: "Restaurant not found",
        code: "RESTAURANT_NOT_FOUND",
      });
    }

    res.json({
      message: `Restaurant ${status} successfully`,
      restaurant,
    });
  } catch (error) {
    console.error("Verify restaurant error:", error);
    res.status(500).json({
      message: "Failed to verify restaurant",
      code: "VERIFY_RESTAURANT_ERROR",
    });
  }
});

module.exports = router;