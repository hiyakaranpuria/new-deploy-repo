const express = require("express");
const Order = require("../models/Order");
const MenuItem = require("../models/MenuItem");
const Restaurant = require("../models/Restaurant");
const { authenticate, requireRestaurant, optionalAuth } = require("../middleware/auth");
const { orderLimiter } = require("../middleware/rateLimiter");
const { sanitizeInput } = require("../middleware/validation");

const router = express.Router();

// Create order (Public - Rate Limited)
router.post("/", orderLimiter, sanitizeInput, async (req, res) => {
  try {
    const {
      restaurantId,
      tableNumber,
      items,
      specialInstructions,
      totalAmount,
      customerEmail,
    } = req.body;

    // Validate required fields
    if (!restaurantId || !tableNumber || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "Restaurant ID, table number, and items are required",
        code: "MISSING_REQUIRED_FIELDS",
      });
    }

    if (!totalAmount || totalAmount <= 0) {
      return res.status(400).json({
        message: "Valid total amount is required",
        code: "INVALID_TOTAL_AMOUNT",
      });
    }

    // Verify restaurant exists
    const restaurant = await Restaurant.findById(restaurantId);
    if (!restaurant) {
      return res.status(404).json({
        message: "Restaurant not found",
        code: "RESTAURANT_NOT_FOUND",
      });
    }

    // Verify menu items exist and calculate total
    let calculatedTotal = 0;
    const validatedItems = [];

    for (const item of items) {
      if (!item.menuItemId || !item.quantity || item.quantity <= 0) {
        return res.status(400).json({
          message: "Each item must have a valid menu item ID and quantity",
          code: "INVALID_ITEM_DATA",
        });
      }

      const menuItem = await MenuItem.findOne({
        _id: item.menuItemId,
        restaurantId: restaurantId,
        availability: true,
      });

      if (!menuItem) {
        return res.status(400).json({
          message: `Menu item ${item.menuItemId} not found or unavailable`,
          code: "MENU_ITEM_NOT_FOUND",
        });
      }

      const itemTotal = menuItem.price * item.quantity;
      calculatedTotal += itemTotal;

      validatedItems.push({
        menuItemId: menuItem._id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: item.quantity,
      });
    }

    // Verify total amount matches calculated total (allow small rounding differences)
    if (Math.abs(calculatedTotal - totalAmount) > 0.01) {
      return res.status(400).json({
        message: "Total amount does not match item prices",
        code: "TOTAL_AMOUNT_MISMATCH",
        calculated: calculatedTotal,
        provided: totalAmount,
      });
    }

    // Create the order
    const order = await Order.create({
      restaurantId,
      tableNumber: tableNumber.toString(),
      items: validatedItems,
      specialInstructions: specialInstructions?.trim(),
      totalAmount: calculatedTotal,
      customerEmail: customerEmail?.trim(),
      status: "placed",
    });

    // Populate the order with restaurant details
    const populatedOrder = await Order.findById(order._id)
      .populate("restaurantId", "restaurantName phone")
      .populate("items.menuItemId", "name description");

    res.status(201).json(populatedOrder);
  } catch (error) {
    console.error("Order creation error:", error);
    res.status(500).json({
      message: "Failed to create order",
      code: "ORDER_CREATION_ERROR",
    });
  }
});

// Get all orders (Restaurant only)
router.get("/", authenticate, requireRestaurant, async (req, res) => {
  try {
    const { status, page = 1, limit = 50 } = req.query;

    let query = { restaurantId: req.restaurantId };

    if (status) {
      const statusArray = status.split(",").map(s => s.trim());
      query.status = { $in: statusArray };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const orders = await Order.find(query)
      .populate("items.menuItemId", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const totalOrders = await Order.countDocuments(query);
    const totalPages = Math.ceil(totalOrders / parseInt(limit));

    res.json({
      orders,
      totalPages,
      currentPage: parseInt(page),
      totalOrders,
    });
  } catch (error) {
    console.error("Get orders error:", error);
    res.status(500).json({
      message: "Failed to fetch orders",
      code: "GET_ORDERS_ERROR",
    });
  }
});

// Get single order (Public)
router.get("/:orderId", async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await Order.findById(orderId)
      .populate("restaurantId", "restaurantName phone address")
      .populate("items.menuItemId", "name description imageUrl");

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
        code: "ORDER_NOT_FOUND",
      });
    }

    res.json(order);
  } catch (error) {
    console.error("Get order error:", error);
    res.status(500).json({
      message: "Failed to fetch order",
      code: "GET_ORDER_ERROR",
    });
  }
});

// Update order status (Restaurant only)
router.patch("/:orderId/status", authenticate, requireRestaurant, sanitizeInput, async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status, estimatedWaitTime, estimatedReadyTime } = req.body;

    const validStatuses = ["placed", "preparing", "ready", "delivered", "cancelled"];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid status. Must be one of: " + validStatuses.join(", "),
        code: "INVALID_STATUS",
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      restaurantId: req.restaurantId,
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
        code: "ORDER_NOT_FOUND",
      });
    }

    const updateData = { status };

    if (estimatedWaitTime !== undefined) {
      updateData.estimatedWaitTime = parseInt(estimatedWaitTime);
    }

    if (estimatedReadyTime) {
      updateData.estimatedReadyTime = new Date(estimatedReadyTime);
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      orderId,
      { $set: updateData },
      { new: true, runValidators: true }
    )
      .populate("restaurantId", "restaurantName phone")
      .populate("items.menuItemId", "name");

    res.json(updatedOrder);
  } catch (error) {
    console.error("Update order status error:", error);
    res.status(500).json({
      message: "Failed to update order status",
      code: "UPDATE_ORDER_ERROR",
    });
  }
});

module.exports = router;