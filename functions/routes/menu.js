const express = require("express");
const jwt = require("jsonwebtoken");
const MenuItem = require("../models/MenuItem");
const MenuCategory = require("../models/MenuCategory");
const Table = require("../models/Table");
const {
  authenticate,
  requireRestaurant,
  optionalAuth,
} = require("../middleware/auth");
const { sanitizeInput } = require("../middleware/validation");

const router = express.Router();

// Get categories (public or authenticated)
router.get("/categories", async (req, res) => {
  try {
    const { restaurantId } = req.query;

    // If restaurantId is provided in query (public access)
    if (restaurantId) {
      const categories = await MenuCategory.find({
        restaurantId: restaurantId,
        active: true,
      }).sort("displayOrder");
      return res.json(categories);
    }

    // Otherwise require authentication (restaurant owner)
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({ message: "No token provided" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.restaurantId) {
      return res.status(403).json({ message: "Not a restaurant account" });
    }

    const categories = await MenuCategory.find({
      restaurantId: decoded.restaurantId,
      active: true,
    }).sort("displayOrder");

    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create category (Restaurant only)
router.post("/categories", authenticate, requireRestaurant, sanitizeInput, async (req, res) => {
  try {
    const { name } = req.body;

    if (!name || name.trim().length < 1) {
      return res.status(400).json({ message: "Category name is required" });
    }

    const category = await MenuCategory.create({
      name: name.trim(),
      restaurantId: req.restaurantId,
    });

    res.status(201).json(category);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get menu items
router.get("/items", async (req, res) => {
  try {
    const { restaurantId, search, category, page = 1, limit = 100, sort } = req.query;

    let query = {};
    
    if (restaurantId) {
      query.restaurantId = restaurantId;
      query.availability = true;
    } else {
      // Require authentication for restaurant-specific queries
      const token = req.headers.authorization?.split(" ")[1];
      if (!token) {
        return res.status(401).json({ message: "Restaurant ID or authentication required" });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (!decoded.restaurantId) {
        return res.status(403).json({ message: "Not a restaurant account" });
      }

      query.restaurantId = decoded.restaurantId;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    if (category && category !== "all") {
      query.categoryId = category;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    let sortQuery = {};
    if (sort) {
      sortQuery[sort] = 1;
    } else {
      sortQuery = { displayOrder: 1, name: 1 };
    }

    const items = await MenuItem.find(query)
      .populate("categoryId", "name")
      .sort(sortQuery)
      .skip(skip)
      .limit(parseInt(limit));

    const totalItems = await MenuItem.countDocuments(query);
    const totalPages = Math.ceil(totalItems / parseInt(limit));

    res.json({
      items,
      totalPages,
      currentPage: parseInt(page),
      totalItems,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get menu by table QR code (Public)
router.get("/by-table/:qrSlug", async (req, res) => {
  try {
    const { qrSlug } = req.params;

    const table = await Table.findOne({ qrSlug }).populate("restaurantId");
    if (!table) {
      return res.status(404).json({ message: "Table not found" });
    }

    const categories = await MenuCategory.find({
      restaurantId: table.restaurantId._id,
      active: true,
    }).sort("displayOrder");

    const items = await MenuItem.find({
      restaurantId: table.restaurantId._id,
      availability: true,
    })
      .populate("categoryId", "name")
      .sort({ displayOrder: 1, name: 1 });

    res.json({
      table: {
        _id: table._id,
        number: table.number,
        qrSlug: table.qrSlug,
      },
      restaurant: {
        _id: table.restaurantId._id,
        name: table.restaurantId.restaurantName,
        description: table.restaurantId.description,
      },
      categories,
      items,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create menu item (Restaurant only)
router.post("/items", authenticate, requireRestaurant, sanitizeInput, async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      categoryId,
      imageUrl,
      availability = true,
      isVeg = true,
      tags = [],
      sizes = [],
      addOns = [],
    } = req.body;

    if (!name || !price) {
      return res.status(400).json({ message: "Name and price are required" });
    }

    const menuItem = await MenuItem.create({
      name: name.trim(),
      description: description?.trim(),
      price: parseFloat(price),
      restaurantId: req.restaurantId,
      categoryId: categoryId || null,
      imageUrl,
      availability,
      isVeg,
      tags,
      sizes,
      addOns,
    });

    const populatedItem = await MenuItem.findById(menuItem._id).populate("categoryId", "name");

    res.status(201).json(populatedItem);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update menu item (Restaurant only)
router.patch("/items/:itemId", authenticate, requireRestaurant, sanitizeInput, async (req, res) => {
  try {
    const { itemId } = req.params;

    const item = await MenuItem.findOne({
      _id: itemId,
      restaurantId: req.restaurantId,
    });

    if (!item) {
      return res.status(404).json({ message: "Menu item not found" });
    }

    const updatedItem = await MenuItem.findByIdAndUpdate(
      itemId,
      { $set: req.body },
      { new: true, runValidators: true }
    ).populate("categoryId", "name");

    res.json(updatedItem);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete menu item (Restaurant only)
router.delete("/items/:itemId", authenticate, requireRestaurant, async (req, res) => {
  try {
    const { itemId } = req.params;

    const item = await MenuItem.findOneAndDelete({
      _id: itemId,
      restaurantId: req.restaurantId,
    });

    if (!item) {
      return res.status(404).json({ message: "Menu item not found" });
    }

    res.json({ message: "Menu item deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;