const functions = require("firebase-functions");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const path = require("path");
const helmet = require("helmet");

// Import your existing routes (you'll need to convert these to CommonJS)
const authRoutes = require("./routes/auth");
const menuRoutes = require("./routes/menu");
const tableRoutes = require("./routes/tables");
const orderRoutes = require("./routes/orders");
const restaurantRoutes = require("./routes/restaurant");
const uploadRoutes = require("./routes/upload");
const seedRoutes = require("./routes/seed");
const feedbackRoutes = require("./routes/feedback");
const migrationRoutes = require("./routes/migration");
const { apiLimiter } = require("./middleware/rateLimiter");
const { sanitizeInput } = require("./middleware/validation");

const app = express();

// Security middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// CORS configuration - Firebase Functions needs specific CORS setup
app.use(cors({ 
  origin: true, // Allow all origins for Firebase Functions
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// Body parsing with size limits
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Global rate limiting
app.use("/api/", apiLimiter);

// Global input sanitization
app.use(sanitizeInput);

// Serve uploaded files (Note: Firebase Functions has limitations with file storage)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// MongoDB connection - use environment variables for Firebase
let isConnected = false;

const connectToDatabase = async () => {
  if (isConnected) {
    return;
  }
  
  try {
    // Use environment variables (modern approach)
    const mongoUri = process.env.MONGODB_URI || 
                     "mongodb://localhost:27017/restaurant-qr-menu";
    
    await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    isConnected = true;
    console.log("MongoDB connected");
  } catch (err) {
    console.error("MongoDB connection error:", err);
    throw err;
  }
};

// Middleware to ensure database connection
app.use(async (req, res, next) => {
  try {
    await connectToDatabase();
    next();
  } catch (error) {
    res.status(500).json({
      message: "Database connection failed",
      code: "DB_CONNECTION_ERROR"
    });
  }
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/tables", tableRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/restaurant", restaurantRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/seed", seedRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/migration", migrationRoutes);

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    platform: "Firebase Functions"
  });
});

// Root endpoint
app.get("/", (req, res) => {
  res.json({
    message: "Restaurant QR Menu API",
    version: "1.0.0",
    platform: "Firebase Functions"
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    message: "Endpoint not found",
    code: "NOT_FOUND",
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Error:", err);

  // Don't leak error details in production
  const isDevelopment = process.env.NODE_ENV === "development";

  res.status(err.status || 500).json({
    message: err.message || "Internal server error",
    code: err.code || "INTERNAL_ERROR",
    ...(isDevelopment && { stack: err.stack }),
  });
});

// Export the Express app as a Firebase Function
exports.api = functions.https.onRequest(app);
