const mongoose = require("mongoose");

const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String },
    price: { type: Number, required: true },
    restaurantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MenuCategory",
    },
    imageUrl: { type: String },
    availability: { type: Boolean, default: true },
    isVeg: { type: Boolean, default: true },
    tags: [{ type: String }],

    // Customization options
    sizes: [
      {
        name: { type: String, required: true }, // Small, Medium, Large
        price: { type: Number, required: true },
        isDefault: { type: Boolean, default: false },
      },
    ],
    addOns: [
      {
        name: { type: String, required: true }, // Extra cheese, Bacon, etc.
        price: { type: Number, required: true },
        isVeg: { type: Boolean, default: true },
      },
    ],
    customizationOptions: [
      {
        name: { type: String, required: true }, // Spice Level, Cooking Preference
        type: { type: String, enum: ["single", "multiple"], default: "single" },
        required: { type: Boolean, default: false },
        options: [
          {
            label: { type: String, required: true },
            priceModifier: { type: Number, default: 0 },
          },
        ],
      },
    ],
    excludableIngredients: [{ type: String }], // Onions, Garlic, etc.

    // Nutritional information
    nutritionalInfo: {
      calories: { type: Number },
      protein: { type: Number },
      carbs: { type: Number },
      fat: { type: Number },
      allergens: [{ type: String }],
    },

    // Preparation time
    prepTime: { type: Number }, // in minutes

    // Special dietary flags
    isGlutenFree: { type: Boolean, default: false },
    isVegan: { type: Boolean, default: false },
    isKeto: { type: Boolean, default: false },
    isSpicy: { type: Boolean, default: false },

    // Display order within category
    displayOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Index for efficient queries
menuItemSchema.index({ restaurantId: 1, categoryId: 1, availability: 1 });
menuItemSchema.index({ restaurantId: 1, name: "text", description: "text" });

module.exports = mongoose.model("MenuItem", menuItemSchema);