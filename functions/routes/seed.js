const express = require("express");
const { authenticate, requireAdmin } = require("../middleware/auth");

const router = express.Router();

// Basic seed endpoint (Admin only)
router.post("/", authenticate, requireAdmin, async (req, res) => {
  try {
    // TODO: Implement seeding logic here
    // This would typically create sample data for development/testing
    
    res.json({
      message: "Seeding completed successfully",
      code: "SEED_SUCCESS",
    });
  } catch (error) {
    console.error("Seed error:", error);
    res.status(500).json({
      message: "Seeding failed",
      code: "SEED_ERROR",
    });
  }
});

module.exports = router;