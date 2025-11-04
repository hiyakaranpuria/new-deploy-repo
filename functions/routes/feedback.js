const express = require("express");
const { sanitizeInput } = require("../middleware/validation");

const router = express.Router();

// Submit feedback (Public)
router.post("/", sanitizeInput, async (req, res) => {
  try {
    const { orderId, rating, comment, customerEmail } = req.body;

    // TODO: Implement feedback storage logic
    // This would typically save feedback to a Feedback model
    
    res.status(201).json({
      message: "Feedback submitted successfully",
      code: "FEEDBACK_SUCCESS",
    });
  } catch (error) {
    console.error("Feedback error:", error);
    res.status(500).json({
      message: "Failed to submit feedback",
      code: "FEEDBACK_ERROR",
    });
  }
});

module.exports = router;