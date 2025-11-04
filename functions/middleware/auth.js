const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Restaurant = require("../models/Restaurant");

// Main authentication middleware
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({
        message: "Authentication required",
        code: "NO_TOKEN",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check token expiration
    if (decoded.exp && decoded.exp < Date.now() / 1000) {
      return res.status(401).json({
        message: "Token expired",
        code: "TOKEN_EXPIRED",
      });
    }

    // Check if it's a restaurant token
    if (decoded.restaurantId) {
      const restaurant = await Restaurant.findById(decoded.restaurantId).select(
        "-owner.passwordHash"
      );

      if (!restaurant) {
        return res.status(401).json({
          message: "Restaurant not found",
          code: "INVALID_RESTAURANT",
        });
      }

      // Check if restaurant is active
      if (!restaurant.isActive) {
        return res.status(403).json({
          message: "Restaurant account is inactive",
          code: "RESTAURANT_INACTIVE",
        });
      }

      // Check verification status
      if (restaurant.verification.status === "rejected") {
        return res.status(403).json({
          message: "Restaurant verification was rejected",
          code: "RESTAURANT_REJECTED",
        });
      }

      req.restaurant = restaurant;
      req.restaurantId = restaurant._id;
      req.userType = "restaurant";
      req.isVerified = restaurant.verification.status === "approved";
    } else if (decoded.userId) {
      // Regular user token
      const user = await User.findById(decoded.userId).select("-passwordHash");

      if (!user) {
        return res.status(401).json({
          message: "User not found",
          code: "INVALID_USER",
        });
      }

      req.user = user;
      req.userId = user._id;
      req.userType = "user";
      req.userRole = user.role;
    } else {
      return res.status(401).json({
        message: "Invalid token format",
        code: "INVALID_TOKEN",
      });
    }

    next();
  } catch (error) {
    console.error("Authentication error:", error);
    
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        message: "Invalid token",
        code: "INVALID_TOKEN",
      });
    }
    
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        message: "Token expired",
        code: "TOKEN_EXPIRED",
      });
    }

    return res.status(500).json({
      message: "Authentication error",
      code: "AUTH_ERROR",
    });
  }
};

// Optional authentication middleware
const optionalAuth = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return next(); // Continue without authentication
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.restaurantId) {
      const restaurant = await Restaurant.findById(decoded.restaurantId);
      if (restaurant) {
        req.restaurant = restaurant;
        req.restaurantId = restaurant._id;
        req.userType = "restaurant";
      }
    } else if (decoded.userId) {
      const user = await User.findById(decoded.userId);
      if (user) {
        req.user = user;
        req.userId = user._id;
        req.userType = "user";
        req.userRole = user.role;
      }
    }

    next();
  } catch (error) {
    // If token is invalid, continue without authentication
    next();
  }
};

// Require restaurant authentication
const requireRestaurant = (req, res, next) => {
  if (req.userType !== "restaurant") {
    return res.status(403).json({
      message: "Restaurant access required",
      code: "RESTAURANT_ACCESS_REQUIRED",
    });
  }
  next();
};

// Require admin role
const requireAdmin = (req, res, next) => {
  if (req.userType !== "user" || req.userRole !== "admin") {
    return res.status(403).json({
      message: "Admin access required",
      code: "ADMIN_ACCESS_REQUIRED",
    });
  }
  next();
};

// Require staff or admin role
const requireStaff = (req, res, next) => {
  if (req.userType !== "user" || !["staff", "admin"].includes(req.userRole)) {
    return res.status(403).json({
      message: "Staff access required",
      code: "STAFF_ACCESS_REQUIRED",
    });
  }
  next();
};

module.exports = {
  authenticate,
  optionalAuth,
  requireRestaurant,
  requireAdmin,
  requireStaff,
};