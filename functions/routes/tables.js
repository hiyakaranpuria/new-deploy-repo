const express = require("express");
const QRCode = require("qrcode");
const Table = require("../models/Table");
const { authenticate, requireAdmin, requireRestaurant } = require("../middleware/auth");
const { sanitizeInput } = require("../middleware/validation");

const router = express.Router();

// Get all tables (Restaurant/Admin only)
router.get("/", authenticate, async (req, res) => {
  try {
    let query = {};

    if (req.userType === "restaurant") {
      query.restaurantId = req.restaurantId;
    } else if (req.userType === "user" && !["admin", "staff"].includes(req.userRole)) {
      return res.status(403).json({
        message: "Access denied",
        code: "ACCESS_DENIED",
      });
    }

    const tables = await Table.find(query)
      .populate("restaurantId", "restaurantName")
      .sort({ number: 1 });

    res.json(tables);
  } catch (error) {
    console.error("Get tables error:", error);
    res.status(500).json({
      message: "Failed to fetch tables",
      code: "GET_TABLES_ERROR",
    });
  }
});

// Create table (Restaurant/Admin only)
router.post("/", authenticate, sanitizeInput, async (req, res) => {
  try {
    const { number } = req.body;

    if (!number) {
      return res.status(400).json({
        message: "Table number is required",
        code: "MISSING_TABLE_NUMBER",
      });
    }

    let restaurantId;
    if (req.userType === "restaurant") {
      restaurantId = req.restaurantId;
    } else if (req.userType === "user" && ["admin", "staff"].includes(req.userRole)) {
      restaurantId = req.body.restaurantId;
      if (!restaurantId) {
        return res.status(400).json({
          message: "Restaurant ID is required",
          code: "MISSING_RESTAURANT_ID",
        });
      }
    } else {
      return res.status(403).json({
        message: "Access denied",
        code: "ACCESS_DENIED",
      });
    }

    // Check if table number already exists for this restaurant
    const existingTable = await Table.findOne({
      restaurantId,
      number: number.toString(),
    });

    if (existingTable) {
      return res.status(400).json({
        message: "Table number already exists",
        code: "TABLE_EXISTS",
      });
    }

    // Generate unique QR slug
    const qrSlug = `table-${number}-${Date.now()}`;

    const table = await Table.create({
      restaurantId,
      number: number.toString(),
      qrSlug,
    });

    const populatedTable = await Table.findById(table._id).populate("restaurantId", "restaurantName");

    res.status(201).json(populatedTable);
  } catch (error) {
    console.error("Create table error:", error);
    res.status(500).json({
      message: "Failed to create table",
      code: "CREATE_TABLE_ERROR",
    });
  }
});

// Get QR code for table (Restaurant/Admin only)
router.get("/:tableId/qr", authenticate, async (req, res) => {
  try {
    const { tableId } = req.params;

    const table = await Table.findById(tableId).populate("restaurantId", "restaurantName");

    if (!table) {
      return res.status(404).json({
        message: "Table not found",
        code: "TABLE_NOT_FOUND",
      });
    }

    // Check access permissions
    if (req.userType === "restaurant" && table.restaurantId._id.toString() !== req.restaurantId.toString()) {
      return res.status(403).json({
        message: "Access denied",
        code: "ACCESS_DENIED",
      });
    } else if (req.userType === "user" && !["admin", "staff"].includes(req.userRole)) {
      return res.status(403).json({
        message: "Access denied",
        code: "ACCESS_DENIED",
      });
    }

    // Generate QR code URL (you'll need to replace with your actual frontend URL)
    const frontendUrl = process.env.CLIENT_URL || "http://localhost:3000";
    const qrUrl = `${frontendUrl}/m/${table.qrSlug}`;

    // Generate QR code
    const qrCode = await QRCode.toDataURL(qrUrl, {
      width: 300,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
    });

    res.json({
      qrCode,
      url: qrUrl,
      table: {
        _id: table._id,
        number: table.number,
        qrSlug: table.qrSlug,
        restaurant: table.restaurantId.restaurantName,
      },
    });
  } catch (error) {
    console.error("Get QR code error:", error);
    res.status(500).json({
      message: "Failed to generate QR code",
      code: "QR_CODE_ERROR",
    });
  }
});

// Delete table (Restaurant/Admin only)
router.delete("/:tableId", authenticate, async (req, res) => {
  try {
    const { tableId } = req.params;

    const table = await Table.findById(tableId);

    if (!table) {
      return res.status(404).json({
        message: "Table not found",
        code: "TABLE_NOT_FOUND",
      });
    }

    // Check access permissions
    if (req.userType === "restaurant" && table.restaurantId.toString() !== req.restaurantId.toString()) {
      return res.status(403).json({
        message: "Access denied",
        code: "ACCESS_DENIED",
      });
    } else if (req.userType === "user" && !["admin", "staff"].includes(req.userRole)) {
      return res.status(403).json({
        message: "Access denied",
        code: "ACCESS_DENIED",
      });
    }

    await Table.findByIdAndDelete(tableId);

    res.json({
      message: "Table deleted successfully",
      code: "TABLE_DELETED",
    });
  } catch (error) {
    console.error("Delete table error:", error);
    res.status(500).json({
      message: "Failed to delete table",
      code: "DELETE_TABLE_ERROR",
    });
  }
});

module.exports = router;