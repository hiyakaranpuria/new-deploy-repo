const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { authenticate } = require("../middleware/auth");
const { authLimiter, registerLimiter } = require("../middleware/rateLimiter");
const {
  validateRegistration,
  validateLogin,
  sanitizeInput,
} = require("../middleware/validation");

const router = express.Router();

router.post(
  "/register",
  registerLimiter,
  sanitizeInput,
  validateRegistration,
  async (req, res) => {
    try {
      const { name, email, phone, password, role, marketingConsent } = req.body;

      // Check if email already exists
      const existingEmail = await User.findOne({ email });
      if (existingEmail) {
        return res.status(400).json({ 
          message: "Email already registered",
          code: "EMAIL_EXISTS"
        });
      }

      // Check if phone already exists
      const existingPhone = await User.findOne({ phone });
      if (existingPhone) {
        return res.status(400).json({ 
          message: "Phone number already registered",
          code: "PHONE_EXISTS"
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await User.create({
        name,
        email,
        phone,
        passwordHash,
        role: role || "customer",
        marketingConsent: marketingConsent || false,
      });

      const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
        expiresIn: "7d",
      });

      res.status(201).json({
        token,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
        },
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({
        message: "Registration failed",
        code: "REGISTRATION_ERROR",
      });
    }
  }
);

router.post("/login", authLimiter, sanitizeInput, validateLogin, async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        message: "Invalid credentials",
        code: "INVALID_CREDENTIALS",
      });
    }

    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      return res.status(401).json({
        message: "Invalid credentials",
        code: "INVALID_CREDENTIALS",
      });
    }

    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      message: "Login failed",
      code: "LOGIN_ERROR",
    });
  }
});

router.get("/me", authenticate, async (req, res) => {
  try {
    if (req.userType === "user") {
      res.json({
        user: {
          _id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          phone: req.user.phone,
          role: req.user.role,
        },
        type: "user",
      });
    } else if (req.userType === "restaurant") {
      res.json({
        restaurant: {
          _id: req.restaurant._id,
          restaurantName: req.restaurant.restaurantName,
          email: req.restaurant.owner.email,
          phone: req.restaurant.phone,
          verificationStatus: req.restaurant.verification.status,
        },
        type: "restaurant",
      });
    }
  } catch (error) {
    console.error("Get user error:", error);
    res.status(500).json({
      message: "Failed to get user information",
      code: "GET_USER_ERROR",
    });
  }
});

router.post("/logout", authenticate, async (req, res) => {
  try {
    // In a real implementation, you might want to blacklist the token
    res.json({
      message: "Logged out successfully",
      code: "LOGOUT_SUCCESS",
    });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({
      message: "Logout failed",
      code: "LOGOUT_ERROR",
    });
  }
});

router.post("/refresh", authenticate, async (req, res) => {
  try {
    let token;
    
    if (req.userType === "user") {
      token = jwt.sign({ userId: req.user._id }, process.env.JWT_SECRET, {
        expiresIn: "7d",
      });
    } else if (req.userType === "restaurant") {
      token = jwt.sign({ restaurantId: req.restaurant._id }, process.env.JWT_SECRET, {
        expiresIn: "7d",
      });
    }

    res.json({
      token,
      message: "Token refreshed successfully",
    });
  } catch (error) {
    console.error("Token refresh error:", error);
    res.status(500).json({
      message: "Token refresh failed",
      code: "REFRESH_ERROR",
    });
  }
});

module.exports = router;